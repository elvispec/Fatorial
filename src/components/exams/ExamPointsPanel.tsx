"use client";

import { useState, useTransition } from "react";
import { savePointsAction } from "@/lib/exams/actions";
import { formatPoints, parsePoints, planPoints, pointsProblem } from "@/lib/exams/points";

export type PointsQuestion = { id: string; number: number; discursive: boolean; excerpt: string };

const toInput = (n: number) => String(n).replace(".", ",");
const fieldCls = "w-24 rounded-md border px-2 py-1 text-right text-sm focus:border-indigo-500 focus:outline-none";

/**
 * "Valores e nota" na página da prova: valor da prova (padrão 10) e, se o professor quiser, o valor
 * de cada questão. Questão sem valor é automática e divide igualmente o que sobra. Só salva quando a
 * soma fecha com o valor da prova.
 */
export function ExamPointsPanel({
  examId,
  total,
  custom,
  questions,
}: {
  examId: string;
  total: number;
  custom: Record<string, number>;
  questions: PointsQuestion[];
}) {
  const [totalRaw, setTotalRaw] = useState(toInput(total));
  const [raw, setRaw] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, Object.hasOwn(custom, q.id) ? toInput(custom[q.id]) : ""])),
  );
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const parsedTotal = parsePoints(totalRaw, false);
  const totalValue = typeof parsedTotal === "number" ? parsedTotal : null;
  const totalError = parsedTotal === null ? "Informe o valor da prova." : typeof parsedTotal === "object" ? parsedTotal.error : null;
  const errors: Record<string, string> = {};
  const values: Record<string, number | null> = {};
  const defined: Record<string, number> = {};
  for (const q of questions) {
    const p = parsePoints(raw[q.id] ?? "");
    if (p !== null && typeof p === "object") {
      errors[q.id] = p.error;
      continue;
    }
    values[q.id] = p;
    if (p !== null) defined[q.id] = p;
  }
  const plan = totalValue === null ? null : planPoints(questions.map((q) => q.id), totalValue, defined);
  const problem = plan ? pointsProblem(plan) : null;
  const sumOf = (discursive: boolean) =>
    plan ? questions.filter((q) => q.discursive === discursive).reduce((a, q) => a + (plan.values.get(q.id) ?? 0), 0) : 0;
  const hasDiscursive = questions.some((q) => q.discursive);
  const invalid = totalError !== null || Object.keys(errors).length > 0 || problem !== null;

  const edit = (fn: () => void) => {
    setMessage(null);
    fn();
  };
  const save = () =>
    start(async () => {
      if (totalValue === null || invalid) return;
      const res = await savePointsAction(examId, { total: totalValue, values });
      setMessage(
        res.ok
          ? { ok: true, text: "Valores salvos. As notas nos Resultados, no CSV e no relatório já usam estes valores." }
          : { ok: false, text: res.error },
      );
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Valor da prova</span>
          <input
            inputMode="decimal"
            value={totalRaw}
            onChange={(ev) => edit(() => setTotalRaw(ev.target.value))}
            aria-invalid={totalError !== null}
            className={`${fieldCls} ${totalError ? "border-red-400" : "border-slate-300"}`}
            data-testid="valor-prova"
          />
        </label>
        <p className="pb-1 text-sm text-slate-500">
          Padrão: 10. Questão com valor em branco é automática: as automáticas dividem igualmente o que sobra.
        </p>
      </div>
      {totalError && <p className="text-sm text-red-700">{totalError}</p>}

      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-500">
              <th className="px-3 py-2 font-medium">Nº</th>
              <th className="px-3 py-2 font-medium">Questão</th>
              <th className="px-3 py-2 font-medium">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {questions.map((q) => {
              const blank = (raw[q.id] ?? "").trim() === "";
              const auto = plan?.autoValue ?? null;
              return (
                <tr key={q.id}>
                  <td className="px-3 py-1.5 font-mono text-slate-500">{q.number}</td>
                  <td className="max-w-md px-3 py-1.5">
                    <span className="line-clamp-1 text-slate-700">{q.excerpt}</span>
                    {q.discursive && <span className="text-xs text-amber-700">discursiva: correção à mão, fora da nota do site</span>}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    <input
                      inputMode="decimal"
                      value={raw[q.id] ?? ""}
                      placeholder={auto === null ? "" : formatPoints(auto)}
                      onChange={(ev) => edit(() => setRaw((r) => ({ ...r, [q.id]: ev.target.value })))}
                      aria-label={`Valor da questão ${q.number}`}
                      aria-invalid={Boolean(errors[q.id])}
                      className={`${fieldCls} ${errors[q.id] ? "border-red-400" : "border-slate-300"}`}
                      data-testid="valor-questao"
                    />
                    {blank && <span className="ml-2 text-xs text-slate-500">automático</span>}
                    {errors[q.id] && <span className="block text-xs text-red-700">{errors[q.id]}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {plan && (
        <p className={`text-sm ${problem ? "text-red-700" : "text-slate-600"}`} data-testid="soma-valores">
          {problem ?? (
            <>
              Soma: {formatPoints(plan.sum)} de {formatPoints(plan.total)} ✓ · múltipla escolha: {formatPoints(sumOf(false))} (o site
              calcula esta nota)
              {hasDiscursive && <> · discursivas: {formatPoints(sumOf(true))} (correção à mão)</>}.
              {plan.autoCount > 0 && plan.autoValue === 0 && (
                <span className="text-amber-700"> As questões automáticas ficaram valendo 0, porque as outras já somam o valor da prova.</span>
              )}
            </>
          )}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={pending || invalid}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {pending ? "Salvando…" : "Salvar valores"}
        </button>
        <button
          type="button"
          onClick={() => edit(() => setRaw(Object.fromEntries(questions.map((q) => [q.id, ""]))))}
          disabled={pending}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
        >
          Deixar todas automáticas
        </button>
        {message && (
          <span role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}
