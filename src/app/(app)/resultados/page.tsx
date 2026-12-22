import type { Metadata } from "next";
import Link from "next/link";
import { formatGrade, formatPoints } from "@/lib/exams/points";
import { classFilterLabel, classFilterParam, parseClassFilter } from "@/lib/results/filter";
import { percent } from "@/lib/results/key";
import { resultsOverview } from "@/lib/results/overview";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Resultados" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const two = (n: number) => String(n).padStart(2, "0");
const sheetsText = (n: number) => (n === 1 ? "1 folha corrigida" : `${n} folhas corrigidas`);

export default async function ResultadosPage({ searchParams }: PageProps<"/resultados">) {
  const user = await requireUser();
  const sp = await searchParams;
  const filter = parseClassFilter(one(sp.turma));
  const { exams, allClassNames } = await resultsOverview(user.id, filter);
  const param = classFilterParam(filter);
  const totalSheets = exams.reduce((a, e) => a + e.sheets.length, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Resultados</h1>
        <p className="text-sm text-slate-500">
          Todas as provas com folhas corrigidas; os acertos e a nota contam só as questões de múltipla escolha (as discursivas
          são corrigidas à mão). Na página de cada prova ficam as respostas de cada aluno, a planilha (CSV), o relatório em PDF e
          o ajuste do gabarito.
        </p>
      </div>

      {allClassNames.length > 1 && (
        <form className="flex flex-wrap items-end gap-2" method="get">
          <label className="block">
            <span className="mb-1 block text-sm text-slate-600">Turma</span>
            <select name="turma" defaultValue={param} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm">
              <option value="">Todas as turmas</option>
              {allClassNames.map((name) => (
                <option key={name || "sem-turma"} value={classFilterParam({ kind: "turma", name })}>
                  {name || "Sem turma"}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-900">
            Filtrar
          </button>
          {filter.kind !== "todas" && (
            <Link href="/resultados" className="px-2 py-1.5 text-sm text-slate-600 hover:underline">
              Limpar
            </Link>
          )}
        </form>
      )}

      {exams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          {filter.kind === "todas" ? (
            <>
              Nenhuma folha corrigida ainda. Envie as folhas preenchidas em{" "}
              <Link href="/corrigir" className="text-indigo-700 hover:underline">Corrigir provas</Link>; veja o passo a passo em{" "}
              <Link href="/como-utilizar" className="text-indigo-700 hover:underline">Como utilizar</Link>.
            </>
          ) : (
            <>Nenhuma folha corrigida de {classFilterLabel(filter)}.</>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            {exams.length === 1 ? "1 prova" : `${exams.length} provas`} · {sheetsText(totalSheets)}
            {filter.kind !== "todas" && <> · {classFilterLabel(filter)}</>}
          </p>
          <ul className="space-y-3">
            {exams.map((e) => {
              const query = param ? `?turma=${encodeURIComponent(param)}` : "";
              const csv = `/api/provas/${e.examId}/resultados${query}`;
              const report = `/api/provas/${e.examId}/relatorio${query}`;
              return (
                <li key={e.examId} className="rounded-lg border border-slate-200 bg-white" data-testid="prova-resultados">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <Link href={`/provas/${e.examId}#resultados`} className="font-semibold text-slate-900 hover:text-indigo-700">
                        {e.title}
                      </Link>
                      <p className="text-sm text-slate-600">
                        {sheetsText(e.sheets.length)} · média de {Math.round(e.average * 100)}% de acertos · nota média das
                        objetivas {formatGrade(e.averageGrade)} de {formatPoints(e.maxObjective)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Turmas: {e.classNames.map((c) => c || "sem turma").join(", ")} · última correção em{" "}
                        {dateTime.format(e.lastCorrection)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/provas/${e.examId}#resultados`}
                        className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-sm text-indigo-800 hover:bg-indigo-50"
                      >
                        Abrir prova
                      </Link>
                      <a
                        href={report}
                        title="PDF com notas, acerto por questão, alternativas escolhidas e as questões mais erradas (leva alguns segundos)"
                        className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-sm text-indigo-800 hover:bg-indigo-50"
                      >
                        Relatório (PDF)
                      </a>
                      <a href={csv} className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
                        Baixar CSV
                      </a>
                    </div>
                  </div>
                  <details className="border-t border-slate-100">
                    <summary className="cursor-pointer px-4 py-2 text-sm text-indigo-700 hover:bg-slate-50">
                      Ver alunos ({e.sheets.length})
                    </summary>
                    <div className="overflow-x-auto px-4 pb-3">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs text-slate-500">
                            <th className="py-1 pr-4 font-medium">Turma</th>
                            <th className="py-1 pr-4 font-medium">Nº</th>
                            <th className="py-1 pr-4 font-medium">Versão</th>
                            <th className="py-1 pr-4 font-medium">Acertos</th>
                            <th className="py-1 pr-4 font-medium">Nota</th>
                            <th className="hidden py-1 pr-4 font-medium sm:table-cell">Corrigida em</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {e.sheets.map((s) => (
                            <tr key={s.id} data-testid="aluno-resultado">
                              <td className="py-1.5 pr-4">{s.className || <span className="text-slate-400">sem turma</span>}</td>
                              <td className="py-1.5 pr-4 font-mono">{two(s.callNumber)}</td>
                              <td className="py-1.5 pr-4">{s.versionLabel}</td>
                              <td className="py-1.5 pr-4">
                                <strong>{s.correct}</strong> de {s.total} ({percent(s.correct, s.total)}%)
                              </td>
                              <td className="py-1.5 pr-4">
                                <strong>{formatGrade(s.grade)}</strong>
                                <span className="text-xs text-slate-500"> de {formatPoints(s.maxObjective)}</span>
                              </td>
                              <td className="hidden py-1.5 pr-4 text-xs text-slate-500 sm:table-cell">{dateTime.format(s.updatedAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
