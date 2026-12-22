import Link from "next/link";
import { formatGrade, formatPoints } from "@/lib/exams/points";
import type { ExamResultRow } from "@/lib/results/data";
import { classFilterParam } from "@/lib/results/filter";
import { BLANK, DOUBLE, letterOf, percent } from "@/lib/results/key";
import { DeleteResultButton } from "./ResultsControls";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const two = (n: number) => String(n).padStart(2, "0");

function answerText(a: string | null) {
  if (a === null) return "–";
  if (a === BLANK) return "em branco";
  if (a === DOUBLE) return "duas marcas";
  return a;
}

/** Seção "Resultados" da página da prova: uma linha por folha salva, com as respostas lidas. */
export function ExamResults({ examId, rows }: { examId: string; rows: ExamResultRow[] }) {
  const average = rows.length ? rows.reduce((a, r) => a + (r.total ? r.correct / r.total : 0), 0) / rows.length : 0;
  const averageGrade = rows.length ? rows.reduce((a, r) => a + r.grade, 0) / rows.length : 0;
  const maxObjective = Math.max(0, ...rows.map((r) => r.maxObjective));
  const discursive = Math.max(0, ...rows.map((r) => r.discursive));
  const classes = [...new Set(rows.map((r) => r.className))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "pt-BR")));
  const report = (className?: string) => {
    const param = className === undefined ? "" : classFilterParam({ kind: "turma", name: className });
    return `/api/provas/${examId}/relatorio${param ? `?turma=${encodeURIComponent(param)}` : ""}`;
  };

  return (
    <section id="resultados" className="scroll-mt-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            Resultados{" "}
            <span className="text-sm font-normal text-slate-500">
              ({rows.length === 1 ? "1 folha corrigida" : `${rows.length} folhas corrigidas`})
            </span>
          </h2>
          {rows.length > 0 && (
            <p className="text-sm text-slate-500">
              Média: {Math.round(average * 100)}% de acertos nas questões de múltipla escolha · nota média das objetivas{" "}
              {formatGrade(averageGrade)} de {formatPoints(maxObjective)}
              {classes.length > 1 ? ` · ${classes.length} turmas` : ""}.
              {discursive > 0.004 && <> As discursivas valem {formatPoints(discursive)} e são corrigidas à mão.</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/corrigir" className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-sm text-indigo-800 hover:bg-indigo-50">
            Corrigir folhas
          </Link>
          {rows.length > 0 && (
            <>
              <a href={report()} className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-sm text-indigo-800 hover:bg-indigo-50">
                Relatório (PDF)
              </a>
              <a href={`/api/provas/${examId}/resultados`} className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
                Baixar CSV
              </a>
            </>
          )}
        </div>
      </div>
      {rows.length > 0 && (
        <p className="mb-3 text-xs text-slate-500">
          O relatório traz notas, acerto por questão, alternativas escolhidas e as habilidades da BNCC das questões mais erradas; é
          montado na hora e pode levar alguns segundos.
          {classes.length > 1 && (
            <>
              {" "}Relatório de uma turma só:{" "}
              {classes.map((c, i) => (
                <span key={c || "sem-turma"}>
                  {i > 0 && " · "}
                  <a href={report(c)} className="text-indigo-700 hover:underline">
                    {c || "sem turma"}
                  </a>
                </span>
              ))}
              .
            </>
          )}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          Nenhuma folha corrigida ainda. Imprima a prova com a folha de respostas e envie as folhas preenchidas em “Corrigir provas”.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {rows.map((r) => {
            const label = `nº ${two(r.callNumber)}${r.className ? ` (${r.className})` : ""}`;
            const hand = [r.callNumberAdjusted ? "nº da chamada" : null, r.adjusted.length ? `questões ${r.adjusted.join(", ")}` : null].filter(Boolean);
            return (
              <li key={r.id} data-testid="resultado">
                <details className="group">
                  <summary className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm hover:bg-slate-50 sm:grid-cols-[8rem_4rem_4rem_1fr_auto]">
                    <span className="font-medium">
                      {r.className || <span className="text-slate-400">sem turma</span>}
                    </span>
                    <span className="font-mono sm:order-none">nº {two(r.callNumber)}</span>
                    <span className="text-slate-600">versão {r.versionLabel}</span>
                    <span>
                      <strong>{r.correct}</strong> de {r.total} ({percent(r.correct, r.total)}%) · nota <strong>{formatGrade(r.grade)}</strong>
                      {hand.length > 0 && <span className="ml-2 text-xs text-amber-700">ajustada à mão</span>}
                    </span>
                    <span className="text-xs text-slate-500">{dateTime.format(r.updatedAt)}</span>
                  </summary>
                  <div className="space-y-3 border-t border-slate-100 bg-slate-50 px-4 py-3">
                    <ol className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4 lg:grid-cols-6">
                      {r.key.map((it, i) => {
                        if (it.alternatives === null) return null;
                        const outcome = r.outcomes[i];
                        const a = r.answers[i];
                        return (
                          <li key={it.number} className="flex items-baseline gap-1.5">
                            <span className="w-6 text-right font-mono text-slate-500">{it.number}</span>
                            <span className={outcome === "certa" ? "text-emerald-700" : outcome === "anulada" ? "text-slate-500" : "text-red-700"}>
                              {answerText(a)}
                              {outcome === "errada" && it.correct !== null && <span className="text-xs text-slate-500"> (certa: {letterOf(it.correct)})</span>}
                              {outcome === "anulada" && <span className="text-xs"> (anulada)</span>}
                              {r.adjusted.includes(it.number) && <span className="text-xs text-amber-700"> ✎</span>}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        Impressão {r.code} · {r.source === "camera" ? "câmera" : "arquivo"}
                        {hand.length > 0 ? ` · ajustado à mão: ${hand.join(" e ")} (✎)` : ""}
                      </span>
                      <DeleteResultButton examId={examId} resultId={r.id} label={label} />
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
