"use client";

import { useState, useTransition } from "react";
import { adjustKeyAction, deleteResultAction, undoAdjustmentAction } from "@/lib/results/actions";
import type { AdjustPrint, AdjustmentView } from "@/lib/results/data";
import { letterOf } from "@/lib/results/key";

export function DeleteResultButton({ examId, resultId, label }: { examId: string; resultId: string; label: string }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <span className="flex flex-wrap items-center gap-2 rounded-md bg-red-50 px-2 py-1 text-sm">
        <span className="text-red-800">Apagar o resultado de {label}?</span>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => { await deleteResultAction(examId, resultId); setConfirming(false); })}
          className="rounded bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-60"
        >
          Apagar
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded px-2 py-1 hover:bg-red-100">Não</button>
      </span>
    );
  return (
    <button type="button" onClick={() => setConfirming(true)} className="rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50">
      Apagar resultado
    </button>
  );
}

const selectCls = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

export function KeyAdjustPanel({ examId, prints, adjustments }: { examId: string; prints: AdjustPrint[]; adjustments: AdjustmentView[] }) {
  const [code, setCode] = useState(prints[0]?.code ?? "");
  const print = prints.find((p) => p.code === code) ?? prints[0];
  const [versionLabel, setVersionLabel] = useState(print?.versions[0]?.label ?? "A");
  const version = print?.versions.find((v) => v.label === versionLabel) ?? print?.versions[0];
  const [number, setNumber] = useState<number | null>(version?.questions[0]?.number ?? null);
  const question = version?.questions.find((q) => q.number === number) ?? version?.questions[0];
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!print || !version || !question) return null;
  const adjusted = question.annulled || question.correct !== question.printedCorrect;

  const apply = (value: "anular" | "restaurar" | number, done: string) =>
    start(async () => {
      setMessage(null);
      const res = await adjustKeyAction({ examId, code: print.code, versionLabel: version.label, number: question.number, value });
      setMessage(res.ok ? { ok: true, text: done } : { ok: false, text: res.error });
    });

  const positions = (questionId: string) =>
    print.versions.flatMap((v) => {
      const q = v.questions.find((x) => x.questionId === questionId);
      if (!q) return [];
      const now = q.annulled ? "anulada" : q.correct !== null ? `certa: ${letterOf(q.correct)}` : "–";
      const was = q.printedCorrect !== null ? letterOf(q.printedCorrect) : "–";
      return [`${print.versions.length > 1 ? `versão ${v.label}, ` : ""}questão ${q.number} (${now}; impressa: ${was})`];
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {prints.length > 1 && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Impressão (código na folha)</span>
            <select
              value={print.code}
              onChange={(ev) => {
                const p = prints.find((x) => x.code === ev.target.value);
                setCode(ev.target.value);
                setVersionLabel(p?.versions[0]?.label ?? "A");
                setNumber(p?.versions[0]?.questions[0]?.number ?? null);
                setMessage(null);
              }}
              className={selectCls}
            >
              {prints.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} · {p.results === 0 ? "nenhuma folha corrigida" : p.results === 1 ? "1 folha corrigida" : `${p.results} folhas corrigidas`}
                </option>
              ))}
            </select>
          </label>
        )}
        {print.versions.length > 1 && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Versão</span>
            <select
              value={version.label}
              onChange={(ev) => {
                const v = print.versions.find((x) => x.label === ev.target.value);
                setVersionLabel(ev.target.value);
                setNumber(v?.questions[0]?.number ?? null);
                setMessage(null);
              }}
              className={selectCls}
            >
              {print.versions.map((v) => (
                <option key={v.label} value={v.label}>{v.label}</option>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Questão</span>
          <select
            value={question.number}
            onChange={(ev) => {
              setNumber(Number(ev.target.value));
              setMessage(null);
            }}
            className={selectCls}
            aria-label="Questão a ajustar"
          >
            {version.questions.map((q) => (
              <option key={q.number} value={q.number}>
                {q.number} — {q.annulled ? "anulada" : q.correct !== null ? `certa: ${letterOf(q.correct)}` : "sem resposta certa"}
                {q.annulled || q.correct !== q.printedCorrect ? " (ajustada)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
        <p>
          Questão {question.number}
          {print.versions.length > 1 ? ` da versão ${version.label}` : ""}: resposta certa impressa{" "}
          <strong>{question.printedCorrect !== null ? letterOf(question.printedCorrect) : "–"}</strong>
          {adjusted && (
            <>
              ; valendo agora: <strong>{question.annulled ? "anulada" : question.correct !== null ? letterOf(question.correct) : "–"}</strong>
            </>
          )}
          .
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-slate-600">Resposta certa:</span>
          {Array.from({ length: question.alternatives }, (_, k) => (
            <button
              key={k}
              type="button"
              disabled={pending || (!question.annulled && question.correct === k) || (!question.canChange && k !== question.printedCorrect)}
              onClick={() => apply(k, `Questão ${question.number}: a resposta certa agora é ${letterOf(k)}. Os acertos foram recalculados.`)}
              className={`rounded-md border px-2.5 py-1 font-medium disabled:cursor-default ${!question.annulled && question.correct === k ? "border-emerald-500 bg-emerald-100 text-emerald-900" : "border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40"}`}
            >
              {letterOf(k)}
            </button>
          ))}
          <button
            type="button"
            disabled={pending || question.annulled}
            onClick={() => apply("anular", `Questão ${question.number} anulada: vale acerto para todos. Os acertos foram recalculados.`)}
            className="ml-2 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-amber-900 hover:bg-amber-50 disabled:opacity-40"
          >
            Anular questão
          </button>
          {adjusted && (
            <button
              type="button"
              disabled={pending}
              onClick={() => apply("restaurar", `Questão ${question.number}: voltou ao gabarito impresso.`)}
              className="rounded-md px-2.5 py-1 text-slate-700 hover:bg-slate-200"
            >
              Voltar ao gabarito impresso
            </button>
          )}
        </div>
        {!question.canChange && (
          <p className="text-xs text-slate-500">
            Esta impressão é anterior a 19/12/2026 e a questão mudou depois: dá para anular, mas não trocar a resposta.
          </p>
        )}
        {message && <p className={message.ok ? "text-emerald-700" : "text-red-700"} role="status">{message.text}</p>}
      </div>

      {adjustments.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Ajustes valendo</h3>
          <ul className="space-y-2">
            {adjustments.map((a) => {
              const where = positions(a.questionId);
              return (
                <li key={a.questionId} className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-slate-200 bg-white p-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{a.annulled ? "Anulada" : "Resposta certa trocada"}</p>
                    <p className="truncate text-slate-600" title={a.excerpt}>{a.excerpt}</p>
                    {where.length > 0 && <p className="text-xs text-slate-500">Na impressão {print.code}: {where.join(" · ")}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => start(async () => { await undoAdjustmentAction(examId, a.questionId); setMessage(null); })}
                    className="rounded-md px-2 py-1 text-slate-700 hover:bg-slate-100"
                  >
                    Desfazer
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
