"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SHEET_LAYOUT_VERSION } from "@/lib/answer-sheet/layout";
import {
  answersFromMarks,
  duplicateIds,
  newEntry,
  sheetScore,
  sheetStatus,
  toSaveInput,
  type SheetEntry,
  type Tone,
} from "@/lib/correction/sheets";
import { MIN_SHEET_RING_SCORE } from "@/lib/omr/marks";
import { parseSheetPayload } from "@/lib/omr/payload";
import { lookupPrintAction, saveResultsAction, type LookupResult } from "@/lib/results/actions";
import type { CorrectionPrint, SaveOutcome } from "@/lib/results/data";
import { percent } from "@/lib/results/key";
import { MAX_CLASS_NAME, MAX_SHEETS_PER_SAVE } from "@/lib/results/validation";
import { SheetReview } from "./SheetReview";

const toneCls: Record<Tone, string> = {
  neutro: "text-slate-500",
  aviso: "text-amber-700",
  erro: "text-red-700",
  ok: "text-emerald-700",
};

const isSaved = (e: SheetEntry) => e.save.state === "salva" || e.save.state === "substituida" || e.save.state === "mantida";

let idCounter = 0;
const nextId = () => `f${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

export function CorrectionWorkspace({ classNames }: { classNames: string[] }) {
  const [lotClass, setLotClass] = useState("");
  const [entries, setEntries] = useState<SheetEntry[]>([]);
  const [prints, setPrints] = useState<Map<string, CorrectionPrint>>(() => new Map());
  const [progress, setProgress] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showIgnored, setShowIgnored] = useState(false);

  // Só para o aviso ao sair da página (registrado uma vez).
  const entriesRef = useRef(entries);
  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);
  const queue = useRef<{ file: File; className: string }[]>([]);
  const running = useRef(false);
  const lookups = useRef(new Map<string, Promise<LookupResult>>());
  const urls = useRef(new Set<string>());
  const fileInput = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);

  const update = useCallback((id: string, fn: (e: SheetEntry) => SheetEntry) => {
    setEntries((list) => list.map((e) => (e.id === id ? fn(e) : e)));
  }, []);

  // Imagens das folhas (blob:) e aviso ao sair com folhas lidas e não salvas.
  useEffect(() => {
    const created = urls.current;
    return () => {
      for (const u of created) URL.revokeObjectURL(u);
    };
  }, []);
  useEffect(() => {
    const onBeforeUnload = (ev: BeforeUnloadEvent) => {
      if (running.current || entriesRef.current.some((e) => e.phase === "lida" && !isSaved(e))) ev.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const lookup = useCallback(async (code: string): Promise<LookupResult> => {
    let p = lookups.current.get(code);
    if (!p) {
      p = lookupPrintAction(code).catch(() => ({ ok: false as const, error: "Sem conexão com o servidor. Confira a internet e tente de novo." }));
      lookups.current.set(code, p);
    }
    const res = await p;
    if (!res.ok) lookups.current.delete(code);
    else setPrints((m) => (m.has(res.print.code) ? m : new Map(m).set(res.print.code, res.print)));
    return res;
  }, []);

  /** Com o código e a versão (do QR ou digitados), lê as bolinhas com as questões daquela versão. */
  const applyCode = useCallback(
    async (id: string, code: string, version: string, qrRead: boolean): Promise<string | null> => {
      const { readMarksInWorker, releaseSheet } = await import("@/lib/omr/browser/reader-client");
      const res = await lookup(code);
      if (!res.ok) return res.error;
      const items = res.print.versions.find((v) => v.label === version)?.items;
      if (!items) return `A prova do código ${res.print.code} não tem a versão ${version}.`;
      try {
        const marks = await readMarksInWorker(id, items.map((it) => ({ number: it.number, alternatives: it.alternatives })));
        if (marks.medianRingScore < MIN_SHEET_RING_SCORE) {
          return "Não consegui alinhar as bolinhas desta folha. Envie outra foto, com a folha inteira, reta e bem iluminada.";
        }
        releaseSheet(id);
        const { answers, doubts } = answersFromMarks(items, marks);
        const cn = marks.callNumber;
        update(id, (e) => ({
          ...e,
          phase: "lida",
          error: null,
          code: res.print.code,
          version,
          qrRead,
          marks,
          answers,
          doubts,
          adjusted: [],
          callNumber: cn.value,
          callNumberDoubt: cn.value !== null && cn.doubt,
          callNumberAdjusted: false,
        }));
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    [lookup, update],
  );

  const readPage = useCallback(
    async (id: string, image: { width: number; height: number; data: Uint8ClampedArray }) => {
      const { locateSheetInWorker, releaseSheet } = await import("@/lib/omr/browser/reader-client");
      const { grayToObjectUrl } = await import("@/lib/omr/browser/pages");
      const fail = (error: string) => update(id, (e) => ({ ...e, phase: "erro", error }));
      let reply;
      try {
        reply = await locateSheetInWorker(id, image);
      } catch (err) {
        return fail(err instanceof Error ? err.message : String(err));
      }
      if (!reply.ok) {
        if (reply.reason === "sem-folha") return update(id, (e) => ({ ...e, phase: "ignorada" }));
        return fail("Achei o QR Code, mas não os 4 quadrados pretos dos cantos. Envie outra foto, com a folha inteira e sem sombra forte.");
      }
      const previewUrl = await grayToObjectUrl(reply.preview.width, reply.preview.height, new Uint8Array(reply.preview.data));
      urls.current.add(previewUrl);
      update(id, (e) => ({ ...e, previewUrl, pxPerMm: reply.pxPerMm }));

      const payload = reply.qrText ? parseSheetPayload(reply.qrText) : null;
      if (!payload) {
        // Folha encontrada pelos cantos, mas sem o QR: o professor digita o código impresso.
        return update(id, (e) => ({ ...e, phase: "codigo", error: null }));
      }
      if (payload.layoutVersion !== SHEET_LAYOUT_VERSION) {
        releaseSheet(id);
        return fail("Esta folha é de um modelo que esta página não conhece. Recarregue a página e tente de novo.");
      }
      const error = await applyCode(id, payload.code, payload.version, true);
      if (error) {
        releaseSheet(id);
        fail(error);
      }
    },
    [applyCode, update],
  );

  const runQueue = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      const { filePages } = await import("@/lib/omr/browser/pages");
      while (queue.current.length) {
        const { file, className } = queue.current.shift()!;
        setProgress(`Abrindo ${file.name}…`);
        try {
          for await (const pg of filePages(file)) {
            const id = nextId();
            setEntries((list) => [...list, newEntry(id, file.name, pg.page, className)]);
            if (!pg.image) {
              update(id, (e) => ({ ...e, phase: "erro", error: pg.error ?? "Não foi possível ler." }));
              continue;
            }
            setProgress(pg.page ? `Lendo ${file.name}: página ${pg.page} de ${pg.total}…` : `Lendo ${file.name}…`);
            await readPage(id, pg.image);
          }
        } catch (err) {
          const id = nextId();
          const error = err instanceof Error ? err.message : String(err);
          setEntries((list) => [...list, { ...newEntry(id, file.name, null, className), phase: "erro", error }]);
        }
      }
    } finally {
      running.current = false;
      setProgress(null);
    }
  }, [readPage, update]);

  const onFiles = (files: FileList | null) => {
    if (!files?.length) return;
    setMessage(null);
    for (const file of Array.from(files)) queue.current.push({ file, className: lotClass.trim() });
    if (fileInput.current) fileInput.current.value = "";
    void runQueue();
  };

  const duplicates = useMemo(() => duplicateIds(entries, prints), [entries, prints]);
  const statuses = useMemo(() => new Map(entries.map((e) => [e.id, sheetStatus(e, duplicates)])), [entries, duplicates]);
  const visible = entries.filter((e) => showIgnored || e.phase !== "ignorada");
  const ignoredCount = entries.length - entries.filter((e) => e.phase !== "ignorada").length;
  const ready = entries.filter((e) => statuses.get(e.id)?.ready);
  const pendingReview = entries.filter((e) => ["conferir", "codigo", "repetida"].includes(statuses.get(e.id)?.kind ?? ""));
  const open = entries.find((e) => e.id === openId) ?? null;

  const applyOutcome = (id: string, examId: string, outcome: SaveOutcome) => {
    update(id, (e) => {
      switch (outcome.status) {
        case "salva":
        case "substituida":
        case "mantida":
          return { ...e, save: { state: outcome.status, examId } };
        case "conflito":
          return { ...e, save: { state: "conflito", versionLabel: outcome.existing.versionLabel, updatedAt: outcome.existing.updatedAt } };
        default:
          return { ...e, save: { state: "erro", message: outcome.message } };
      }
    });
  };

  const save = async (ids: string[], onConflict: "perguntar" | "substituir" | "manter") => {
    const list = entries.filter((e) => ids.includes(e.id));
    const items = list.flatMap((e) => {
      const input = toSaveInput(e, onConflict);
      const examId = e.code ? prints.get(e.code)?.examId : undefined;
      return input && examId ? [{ id: e.id, examId, input }] : [];
    });
    if (!items.length) return;
    setSaving(true);
    setMessage(null);
    for (const it of items) update(it.id, (e) => ({ ...e, save: { state: "salvando" } }));
    try {
      for (let i = 0; i < items.length; i += MAX_SHEETS_PER_SAVE) {
        const chunk = items.slice(i, i + MAX_SHEETS_PER_SAVE);
        const res = await saveResultsAction(chunk.map((c) => c.input));
        if (!res.ok) {
          for (const c of chunk) update(c.id, (e) => ({ ...e, save: { state: "erro", message: res.error } }));
          continue;
        }
        res.outcomes.forEach((o, k) => applyOutcome(chunk[k].id, chunk[k].examId, o));
      }
    } catch {
      for (const it of items) update(it.id, (e) => ({ ...e, save: { state: "erro", message: "Sem conexão com o servidor. Nada foi perdido: tente salvar de novo." } }));
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: string) => {
    const e = entries.find((x) => x.id === id);
    if (e?.previewUrl) {
      URL.revokeObjectURL(e.previewUrl);
      urls.current.delete(e.previewUrl);
    }
    void import("@/lib/omr/browser/reader-client").then((m) => m.releaseSheet(id));
    setEntries((list) => list.filter((x) => x.id !== id));
    if (openId === id) setOpenId(null);
  };

  const removeSaved = () => {
    for (const e of entries) if (isSaved(e)) remove(e.id);
  };

  const applyLotClass = () => {
    const value = lotClass.trim();
    setEntries((list) => list.map((e) => (isSaved(e) || e.save.state === "salvando" ? e : { ...e, className: value })));
  };

  const openSheet = (id: string) => {
    setOpenId(id);
    requestAnimationFrame(() => reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const openNext = (fromId: string | null) => {
    const list = pendingReview.filter((e) => e.id !== fromId);
    if (list.length) openSheet(list[0].id);
    else setOpenId(null);
  };

  const unsavedRead = entries.filter((e) => e.phase === "lida" && !isSaved(e)).length;
  const savedExamIds = [...new Set(entries.flatMap((e) => (e.save.state === "salva" || e.save.state === "substituida" ? [e.save.examId] : [])))];

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Turma (opcional)</span>
            <input
              value={lotClass}
              onChange={(ev) => setLotClass(ev.target.value)}
              maxLength={MAX_CLASS_NAME}
              list="turmas-usadas"
              placeholder="Ex.: 9º A"
              className="w-44 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <datalist id="turmas-usadas">
              {classNames.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <div>
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,image/*"
              multiple
              className="hidden"
              onChange={(ev) => onFiles(ev.target.files)}
              data-testid="arquivo-folhas"
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Enviar arquivo
            </button>
          </div>
          {entries.some((e) => !isSaved(e)) && (
            <button type="button" onClick={applyLotClass} className="rounded-md px-2 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50">
              Usar esta turma nas folhas não salvas
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500">
          PDF da copiadora (todas as folhas num arquivo) ou fotos (JPG ou PNG), uma folha por foto. A turma vale para as folhas
          enviadas depois de preenchê-la; use quando a mesma prova for aplicada em mais de uma turma. A leitura acontece neste
          aparelho: as imagens não vão para o servidor, só os resultados que você salvar.
        </p>
        {progress && (
          <p className="flex items-center gap-2 text-sm text-indigo-800" role="status">
            <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            {progress}
          </p>
        )}
      </section>

      {open && (
        <div ref={reviewRef} className="scroll-mt-4">
          <SheetReview
            key={open.id}
            entry={open}
            print={open.code ? prints.get(open.code) : undefined}
            status={statuses.get(open.id)!}
            onChange={(fn) => update(open.id, fn)}
            onApplyCode={async (code, version) => {
              const error = await applyCode(open.id, code, version, false);
              if (error) update(open.id, (e) => ({ ...e, error }));
              return error;
            }}
            onClose={() => setOpenId(null)}
            onNext={pendingReview.some((e) => e.id !== open.id) ? () => openNext(open.id) : null}
            onRemove={() => remove(open.id)}
          />
        </div>
      )}

      {entries.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              Folhas lidas{" "}
              <span className="text-sm font-normal text-slate-500">
                ({entries.length - ignoredCount}
                {ignoredCount ? ` · ${ignoredCount} ${ignoredCount === 1 ? "página ignorada" : "páginas ignoradas"}` : ""})
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {ignoredCount > 0 && (
                <button type="button" onClick={() => setShowIgnored((v) => !v)} className="rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-slate-100">
                  {showIgnored ? "Esconder ignoradas" : "Mostrar ignoradas"}
                </button>
              )}
              {entries.some(isSaved) && (
                <button type="button" onClick={removeSaved} className="rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-slate-100">
                  Tirar as salvas da lista
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-600">
                  <th className="px-3 py-2 font-medium">Folha</th>
                  <th className="hidden px-3 py-2 font-medium sm:table-cell">Prova</th>
                  <th className="hidden px-3 py-2 font-medium sm:table-cell">Turma</th>
                  <th className="px-3 py-2 font-medium">Nº</th>
                  <th className="px-3 py-2 font-medium">Versão</th>
                  <th className="px-3 py-2 font-medium">Acertos</th>
                  <th className="px-3 py-2 font-medium">Situação</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {visible.map((e) => {
                  const print = e.code ? prints.get(e.code) : undefined;
                  const score = sheetScore(e, print);
                  const st = statuses.get(e.id)!;
                  return (
                    <tr key={e.id} className={`border-t border-slate-100 ${openId === e.id ? "bg-indigo-50" : ""}`} data-testid="linha-folha">
                      <td className="px-3 py-2">
                        <span className="block max-w-48 truncate" title={e.fileName}>{e.fileName}</span>
                        {e.page !== null && <span className="text-xs text-slate-500">pág. {e.page}</span>}
                      </td>
                      <td className="hidden px-3 py-2 sm:table-cell">{print?.examTitle ?? "–"}</td>
                      <td className="hidden px-3 py-2 sm:table-cell">{e.phase === "lida" ? e.className || "–" : "–"}</td>
                      <td className="px-3 py-2 font-mono">{e.callNumber !== null ? String(e.callNumber).padStart(2, "0") : "–"}</td>
                      <td className="px-3 py-2">{e.version ?? "–"}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {score ? `${score.correct} de ${score.total} (${percent(score.correct, score.total)}%)` : "–"}
                      </td>
                      <td className={`px-3 py-2 ${toneCls[st.tone]}`}>
                        {st.label}
                        {e.save.state === "conflito" && (
                          <span className="mt-1 flex flex-wrap gap-1">
                            <button type="button" disabled={saving} onClick={() => save([e.id], "substituir")} className="rounded bg-amber-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-60">
                              Substituir
                            </button>
                            <button type="button" disabled={saving} onClick={() => save([e.id], "manter")} className="rounded border border-amber-300 px-2 py-0.5 text-xs text-amber-900 hover:bg-amber-50 disabled:opacity-60">
                              Manter a anterior
                            </button>
                          </span>
                        )}
                        {e.save.state === "conflito" && (
                          <span className="mt-1 block text-xs text-slate-500">
                            Já existe a correção do nº {e.callNumber}
                            {e.className ? ` (${e.className})` : " (sem turma)"}, versão {e.save.versionLabel}.
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {e.phase !== "lendo" && e.phase !== "ignorada" && (
                          <button type="button" onClick={() => openSheet(e.id)} className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">
                            {st.kind === "conferir" || st.kind === "codigo" || st.kind === "repetida" ? "Conferir" : "Abrir"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
            <button
              type="button"
              disabled={saving || ready.length === 0}
              onClick={() => save(ready.map((e) => e.id), "perguntar")}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Salvando…" : ready.length === 0 ? "Salvar folhas" : ready.length === 1 ? "Salvar 1 folha" : `Salvar ${ready.length} folhas`}
            </button>
            {pendingReview.length > 0 && (
              <button type="button" onClick={() => openNext(null)} className="rounded-md border border-amber-300 bg-white px-3 py-2 text-sm text-amber-900 hover:bg-amber-50">
                Conferir {pendingReview.length === 1 ? "1 folha com aviso" : `${pendingReview.length} folhas com aviso`}
              </button>
            )}
            <p className="basis-full text-xs text-indigo-900/80">
              Salva as folhas prontas. As que têm aviso ficam de fora até você conferir.
              {unsavedRead > 0 && !saving ? ` ${unsavedRead === 1 ? "1 folha lida ainda não foi salva" : `${unsavedRead} folhas lidas ainda não foram salvas`}.` : ""}
            </p>
            {savedExamIds.length > 0 && (
              <p className="basis-full text-sm">
                Resultados salvos:{" "}
                {savedExamIds.map((id, i) => (
                  <span key={id}>
                    {i > 0 && " · "}
                    <Link href={`/provas/${id}#resultados`} className="text-indigo-700 hover:underline">
                      {[...prints.values()].find((p) => p.examId === id)?.examTitle ?? "prova"}
                    </Link>
                  </span>
                ))}
              </p>
            )}
            {message && <p className="basis-full text-sm text-red-700">{message}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
