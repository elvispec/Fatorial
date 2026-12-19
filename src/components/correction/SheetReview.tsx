"use client";

import { useMemo, useState } from "react";
import { CALL_NUMBER, callNumberBubbles, GRID_TOP, gridLayout, NUM_W, PITCH, ROW_H, SHEET_H, SHEET_W } from "@/lib/answer-sheet/layout";
import { MAX_VERSIONS, versionLabel } from "@/lib/exams/constants";
import {
  answerLabel,
  answersFromMarks,
  LOW_RESOLUTION_PX_PER_MM,
  versionItems,
  type SheetEntry,
  type SheetStatus,
} from "@/lib/correction/sheets";
import { MARK_LEVEL } from "@/lib/omr/marks";
import { normalizePrintCode } from "@/lib/omr/payload";
import { RECT_MARGIN_MM } from "@/lib/omr/rectify";
import type { CorrectionPrint } from "@/lib/results/data";
import { BLANK, DOUBLE, indexOfLetter, letterOf, percent, scoreAnswers, type AnswerValue, type EffectiveItem } from "@/lib/results/key";
import { MAX_CLASS_NAME } from "@/lib/results/validation";

type Props = {
  entry: SheetEntry;
  print: CorrectionPrint | undefined;
  status: SheetStatus;
  onChange: (fn: (e: SheetEntry) => SheetEntry) => void;
  onApplyCode: (code: string, version: string) => Promise<string | null>;
  onClose: () => void;
  onNext: (() => void) | null;
  onRemove: () => void;
};

const versionOptions = Array.from({ length: MAX_VERSIONS }, (_, i) => versionLabel(i));

export function SheetReview({ entry, print, status, onChange, onApplyCode, onClose, onNext, onRemove }: Props) {
  const items = versionItems(print, entry.version);
  const where = `${entry.fileName}${entry.page !== null ? ` · pág. ${entry.page}` : ""}`;

  return (
    <section className="space-y-4 rounded-lg border-2 border-indigo-300 bg-white p-4" aria-label="Conferência da folha">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Conferir folha</h2>
          <p className="text-sm text-slate-500">{where}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNext && (
            <button type="button" onClick={onNext} className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100">
              Próxima com aviso →
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
            Fechar
          </button>
          {!["salva", "salvando"].includes(status.kind) && (
            <button type="button" onClick={onRemove} className="rounded-md px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
              Tirar da lista
            </button>
          )}
        </div>
      </div>

      {entry.phase === "codigo" && <CodeForm entry={entry} onApplyCode={onApplyCode} />}
      {entry.phase === "erro" && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{entry.error}</p>}
      {entry.phase === "lida" && print && items && (
        <ReadSheet entry={entry} print={print} items={items} status={status} onChange={onChange} />
      )}
      {entry.phase !== "lida" && entry.previewUrl && <SheetImage entry={entry} items={null} onAnswer={null} />}
    </section>
  );
}

function CodeForm({ entry, onApplyCode }: { entry: SheetEntry; onApplyCode: Props["onApplyCode"] }) {
  const [code, setCode] = useState("");
  const [version, setVersion] = useState("A");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const normalized = normalizePrintCode(code);
  return (
    <form
      className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3"
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!normalized) return setError("O código tem 8 letras e números, como aparece abaixo do QR Code.");
        setBusy(true);
        setError(null);
        const err = await onApplyCode(normalized, version);
        setBusy(false);
        if (err) setError(err);
      }}
    >
      <p className="text-sm text-amber-900">
        Não consegui ler o QR Code desta folha. Digite o código impresso abaixo dele (ex.: “Código K7Q2M9TB · Versão B”) e a
        versão. Se a prova tem uma versão só, deixe a versão A.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Código</span>
          <input
            value={code}
            onChange={(ev) => setCode(ev.target.value.toUpperCase())}
            maxLength={12}
            autoComplete="off"
            className="w-36 rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm uppercase"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Versão</span>
          <select value={version} onChange={(ev) => setVersion(ev.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm">
            {versionOptions.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={busy} className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {busy ? "Lendo…" : "Ler a folha"}
        </button>
      </div>
      {(error ?? entry.error) && <p className="text-sm text-red-700">{error ?? entry.error}</p>}
    </form>
  );
}

const optionsFor = (it: EffectiveItem) => [
  ...Array.from({ length: it.alternatives ?? 0 }, (_, k) => ({ value: letterOf(k), label: letterOf(k) })),
  { value: BLANK, label: "Em branco" },
  { value: DOUBLE, label: "Duas marcas" },
];

function ReadSheet({
  entry,
  print,
  items,
  status,
  onChange,
}: {
  entry: SheetEntry;
  print: CorrectionPrint;
  items: EffectiveItem[];
  status: SheetStatus;
  onChange: Props["onChange"];
}) {
  const readAnswers = useMemo(() => (entry.marks ? answersFromMarks(items, entry.marks).answers : entry.answers), [entry.marks, entry.answers, items]);
  const score = scoreAnswers(items, entry.answers);
  const locked = ["salva", "salvando"].includes(status.kind);
  const keyChanged = items.some((it) => it.annulled || it.changed);
  const readCall = entry.marks?.callNumber.value ?? null;

  const setAnswer = (i: number, value: AnswerValue) => {
    if (locked) return;
    onChange((e) => {
      const answers = [...e.answers];
      answers[i] = value;
      const n = items[i].number;
      const others = e.adjusted.filter((x) => x !== n);
      return {
        ...e,
        answers,
        doubts: e.doubts.filter((d) => d !== i),
        adjusted: value === readAnswers[i] ? others : [...others, n],
        save: e.save.state === "erro" ? { state: "nao" } : e.save,
      };
    });
  };

  const setCallNumber = (raw: string) => {
    const n = raw.trim() === "" ? null : Number(raw);
    const value = n !== null && Number.isInteger(n) && n >= 1 && n <= 99 ? n : null;
    onChange((e) => ({ ...e, callNumber: value, callNumberDoubt: false, callNumberAdjusted: value !== readCall, save: e.save.state === "erro" ? { state: "nao" } : e.save }));
  };

  return (
    <div className="space-y-4">
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline text-slate-500">Prova: </dt>
          <dd className="inline font-medium">{print.examTitle}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">Versão: </dt>
          <dd className="inline font-medium">
            {entry.version} <span className="font-normal text-slate-500">· código {print.code}{entry.qrRead ? "" : " (digitado)"}</span>
          </dd>
        </div>
        <div>
          <dt className="inline text-slate-500">Acertos: </dt>
          <dd className="inline font-medium" data-testid="acertos-folha">
            {score.correct} de {score.total} ({percent(score.correct, score.total)}%)
          </dd>
          {keyChanged && <span className="ml-1 text-xs text-slate-500">(gabarito ajustado depois da impressão)</span>}
        </div>
        <div>
          <dt className="inline text-slate-500">Situação: </dt>
          <dd className="inline">{status.label}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-end gap-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Turma</span>
          <input
            value={entry.className}
            disabled={locked}
            onChange={(ev) => {
              const className = ev.target.value;
              onChange((e) => ({ ...e, className, save: e.save.state === "erro" ? { state: "nao" } : e.save }));
            }}
            maxLength={MAX_CLASS_NAME}
            list="turmas-usadas"
            placeholder="sem turma"
            className="w-36 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nº da chamada</span>
          <input
            type="number"
            min={1}
            max={99}
            inputMode="numeric"
            disabled={locked}
            value={entry.callNumber ?? ""}
            onChange={(ev) => setCallNumber(ev.target.value)}
            className={`w-24 rounded-md border px-3 py-1.5 text-sm ${entry.callNumber === null || entry.callNumberDoubt ? "border-amber-400 bg-amber-50" : "border-slate-300"}`}
            data-testid="numero-chamada"
          />
        </label>
        {entry.callNumberDoubt && entry.callNumber !== null && !locked && (
          <button
            type="button"
            onClick={() => onChange((e) => ({ ...e, callNumberDoubt: false }))}
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100"
          >
            Confirmar nº {entry.callNumber}
          </button>
        )}
        <p className="pb-1.5 text-xs text-slate-500">
          {readCall === null ? "Não consegui ler o nº marcado: digite." : entry.callNumberDoubt ? `Lido com dúvida: ${readCall}. Confira na imagem.` : `Lido: ${readCall}.`}
        </p>
      </div>

      {entry.pxPerMm !== null && entry.pxPerMm < LOW_RESOLUTION_PX_PER_MM && (
        <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-900">
          Imagem com pouca resolução nesta folha. Confira as respostas com atenção ou envie uma foto mais de perto.
        </p>
      )}

      {entry.doubts.length > 0 && (
        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">
            Confira {entry.doubts.length === 1 ? "esta questão" : `estas ${entry.doubts.length} questões`} (marca fraca, rasura ou duas
            marcas parecidas). Toque na resposta que vale:
          </p>
          <ul className="space-y-2">
            {entry.doubts.map((i) => (
              <li key={i} className="flex flex-wrap items-center gap-1.5" data-testid="duvida">
                <span className="w-24 text-sm font-medium">Questão {items[i].number}</span>
                {optionsFor(items[i]).map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => setAnswer(i, o.value)}
                    className={`rounded-md border px-2.5 py-1 text-sm ${entry.answers[i] === o.value ? "border-amber-500 bg-amber-200 font-semibold" : "border-slate-300 bg-white hover:bg-slate-50"}`}
                  >
                    {o.label}
                  </button>
                ))}
                <span className="text-xs text-slate-500">leitura: {answerLabel(readAnswers[i])}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <SheetImage entry={entry} items={items} onAnswer={locked ? null : setAnswer} />

      <details className="rounded-md border border-slate-200">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">Ver e corrigir todas as respostas</summary>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((it, i) => {
            if (it.alternatives === null) return null;
            const a = entry.answers[i];
            const ok = it.annulled || (it.correct !== null && a === letterOf(it.correct));
            return (
              <label key={it.number} className={`flex items-center gap-2 rounded px-1 text-sm ${entry.doubts.includes(i) ? "bg-amber-100" : ""}`}>
                <span className="w-7 text-right font-mono text-slate-500">{it.number}</span>
                <select
                  value={a ?? ""}
                  disabled={locked}
                  onChange={(ev) => setAnswer(i, ev.target.value)}
                  className={`rounded border px-1 py-0.5 text-sm ${ok ? "border-emerald-300 bg-emerald-50" : "border-red-300 bg-red-50"}`}
                  aria-label={`Resposta da questão ${it.number}`}
                >
                  {optionsFor(it).map((o) => (
                    <option key={o.label} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <span className="text-xs text-slate-500">{it.annulled ? "anulada" : it.correct !== null ? `certa: ${letterOf(it.correct)}` : ""}</span>
              </label>
            );
          })}
        </div>
      </details>
    </div>
  );
}

function SheetImage({
  entry,
  items,
  onAnswer,
}: {
  entry: SheetEntry;
  items: EffectiveItem[] | null;
  onAnswer: ((i: number, value: AnswerValue) => void) | null;
}) {
  const [zoom, setZoom] = useState(false);
  const m = RECT_MARGIN_MM;
  const grid = useMemo(() => (items ? gridLayout(items.map((it) => ({ number: it.number, alternatives: it.alternatives }))) : null), [items]);
  if (!entry.previewUrl) return null;
  const marks = entry.marks;
  const fullW = SHEET_W + 2 * m;
  const fullH = SHEET_H + 2 * m;
  // Mostra só até o fim da grade de respostas (o resto da folha fica em branco).
  const cropH = grid ? Math.min(fullH, GRID_TOP + grid.rows * ROW_H + 12 + m) : fullH;
  const callRows = callNumberBubbles();
  const cn = entry.callNumber;
  const digits = cn !== null ? [Math.floor(cn / 10), cn % 10] : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {items
            ? "Verde: resposta certa. Vermelho: errada (a certa fica contornada). Amarelo: para conferir. Toque numa bolinha para trocar a resposta."
            : "Folha encontrada na imagem."}
        </p>
        <button type="button" onClick={() => setZoom((z) => !z)} className="shrink-0 rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">
          {zoom ? "Tamanho normal" : "Ampliar"}
        </button>
      </div>
      <div className="max-h-[80vh] overflow-auto rounded-md border border-slate-200">
        <div
          className={`relative overflow-hidden ${zoom ? "w-[200%] max-w-none" : "mx-auto w-full max-w-2xl"}`}
          style={{ aspectRatio: `${fullW} / ${cropH}` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada no navegador (blob:) */}
          <img src={entry.previewUrl} alt="Folha de respostas endireitada" className="absolute left-0 top-0 block w-full select-none" draggable={false} />
          {grid && items && (
            <svg
              className="absolute left-0 top-0 h-auto w-full"
              style={{ aspectRatio: `${fullW} / ${fullH}` }}
              viewBox={`${-m} ${-m} ${fullW} ${fullH}`}
            >
              {(cn === null || entry.callNumberDoubt) && (
                <rect x={CALL_NUMBER.x} y={CALL_NUMBER.y} width={CALL_NUMBER.width} height={CALL_NUMBER.height} fill="#fbbf24" fillOpacity={0.25} stroke="#d97706" strokeWidth={0.4} />
              )}
              {digits &&
                callRows.map((row, r) => {
                  const read = r === 0 ? marks?.callNumber.tens : marks?.callNumber.units;
                  const b = row[digits[r]];
                  return <circle key={r} cx={b.cx + (read?.dx ?? 0)} cy={b.cy + (read?.dy ?? 0)} r={2.5} fill="#6366f1" fillOpacity={0.2} stroke="#4f46e5" strokeWidth={0.5} />;
                })}
              {grid.items.map((g, i) => {
                const it = items[i];
                if (it.alternatives === null || !g.bubbles.length) return null;
                const read = marks?.answers[i]?.read ?? null;
                const dx = read?.dx ?? 0;
                const dy = read?.dy ?? 0;
                const a = entry.answers[i];
                const chosen = a ? indexOfLetter(a) : -1;
                const right = it.annulled || (it.correct !== null && chosen === it.correct);
                const doubles = a === DOUBLE && read ? read.levels.flatMap((v, k) => (v >= MARK_LEVEL ? [k] : [])) : [];
                const color = it.annulled ? "#64748b" : right ? "#059669" : "#dc2626";
                return (
                  <g key={g.number}>
                    {entry.doubts.includes(i) && (
                      <rect x={g.x - 0.5 + dx} y={g.y + 0.3 + dy} width={NUM_W + g.bubbles.length * PITCH + 1} height={ROW_H - 0.6} rx={1} fill="#fbbf24" fillOpacity={0.35} stroke="#d97706" strokeWidth={0.4} />
                    )}
                    {it.annulled && (
                      <line x1={g.x + dx} x2={g.x + NUM_W + g.bubbles.length * PITCH + dx} y1={g.y + ROW_H / 2 + dy} y2={g.y + ROW_H / 2 + dy} stroke="#64748b" strokeWidth={0.4} strokeDasharray="1 1" />
                    )}
                    {!right && !it.annulled && it.correct !== null && (
                      <circle cx={g.bubbles[it.correct].cx + dx} cy={g.bubbles[it.correct].cy + dy} r={2.7} fill="none" stroke="#059669" strokeWidth={0.45} strokeDasharray="1 0.6" />
                    )}
                    {chosen >= 0 && (
                      <circle cx={g.bubbles[chosen].cx + dx} cy={g.bubbles[chosen].cy + dy} r={2.5} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={0.6} />
                    )}
                    {doubles.map((k) => (
                      <circle key={k} cx={g.bubbles[k].cx + dx} cy={g.bubbles[k].cy + dy} r={2.5} fill="#dc2626" fillOpacity={0.25} stroke="#dc2626" strokeWidth={0.6} />
                    ))}
                    {onAnswer &&
                      g.bubbles.map((b, k) => (
                        <circle
                          key={`t${k}`}
                          cx={b.cx + dx}
                          cy={b.cy + dy}
                          r={2.5}
                          fill="transparent"
                          className="cursor-pointer"
                          role="button"
                          aria-label={`Questão ${g.number}: marcar ${letterOf(k)}`}
                          onClick={() => onAnswer(i, letterOf(k))}
                        />
                      ))}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
