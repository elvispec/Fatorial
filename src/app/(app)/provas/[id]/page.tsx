import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteExamButton, DuplicateExamButton, ReshuffleButton } from "@/components/exams/ExamActions";
import { AddButton, EditQuestionLinks, ExtraPageButtons, MoveRemoveButtons } from "@/components/exams/ExamQuestionControls";
import { ExamPointsPanel } from "@/components/exams/ExamPointsPanel";
import { ExamSettingsForm } from "@/components/exams/ExamSettingsForm";
import { QuestionMeta } from "@/components/questions/QuestionMeta";
import { ExamResults } from "@/components/results/ExamResults";
import { KeyAdjustPanel } from "@/components/results/ResultsControls";
import { answerSheetPlacement } from "@/lib/exams/answer-sheet";
import { MAX_EXAM_QUESTIONS, MAX_EXTRA_PAGES } from "@/lib/exams/constants";
import { examVersions, getExam, questionUsage, type ExtraPage } from "@/lib/exams/data";
import { formatPoints, planPoints, pointsProblem } from "@/lib/exams/points";
import { QUESTION_TYPES } from "@/lib/questions/constants";
import { getFacets, listQuestions } from "@/lib/questions/data";
import { adjustablePrints, describeAdjustments, listExamResults } from "@/lib/results/data";
import { RichContent } from "@/lib/rich-text/render";
import { docToPlainText } from "@/lib/rich-text/sanitize";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Prova" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const hasPrintedMc = (prints: Awaited<ReturnType<typeof adjustablePrints>>) => prints.some((p) => p.versions.some((v) => v.questions.length > 0));
const selectCls = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

export default async function ProvaPage({ params, searchParams }: PageProps<"/provas/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const e = await getExam(user.id, id);
  if (!e) notFound();

  const filters = {
    q: one(sp.q),
    type: one(sp.tipo),
    subject: one(sp.disciplina),
    topic: one(sp.assunto),
    page: Number(one(sp.pagina)) || 1,
  };
  const [bank, facets, results, prints, usage] = await Promise.all([
    listQuestions(user.id, filters),
    getFacets(user.id),
    listExamResults(e),
    adjustablePrints(e),
    questionUsage(
      user.id,
      e.questions.map((q) => q.id),
    ),
  ]);
  const justCopied = one(sp.copia) === "1";
  const adjustments = describeAdjustments(e);
  const inExam = new Set(e.questions.map((q) => q.id));
  const available = bank.rows.filter((q) => !inExam.has(q.id));
  const versions = e.questions.length ? examVersions(e) : [];
  const hasMc = e.questions.some((q) => q.type === "multipla_escolha");
  const isFull = e.questions.length >= MAX_EXAM_QUESTIONS;
  const pointsPlan = planPoints(
    e.questions.map((q) => q.id),
    e.totalPoints,
    e.customPoints,
  );
  const pointsIssue = pointsProblem(pointsPlan);
  const customCount = Object.keys(e.customPoints).length;
  const excerpt = (q: (typeof e.questions)[number]) => {
    const text = docToPlainText(q.statement).replace(/\s+/g, " ").trim();
    return (text.length > 90 ? `${text.slice(0, 90)}…` : text) || "(sem texto: imagem ou fórmula)";
  };
  const sheet = answerSheetPlacement(e);
  const sheetNote = sheet.at
    ? `Folha de respostas ${sheet.at === "inicio" ? "no início" : "no fim"} de cada versão, com QR Code e bolinhas para a correção automática${e.duplex ? "; verso em branco para impressão frente e verso" : ""}.`
    : {
        opcao: "Sem folha de respostas (opção escolhida em Dados e configuração).",
        limite: `Sem folha de respostas: a prova passou de ${MAX_EXAM_QUESTIONS} questões.`,
        "sem-multipla-escolha": "Sem folha de respostas: a prova não tem questões de múltipla escolha.",
      }[sheet.reason];

  const pageHref = (p: number) => {
    const ps = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (one(v) && k !== "pagina") ps.set(k, one(v));
    if (p > 1) ps.set("pagina", String(p));
    const s = ps.toString();
    return `/provas/${e.id}${s ? `?${s}` : ""}#adicionar`;
  };

  return (
    <div className="space-y-8">
      <div>
        <Link href="/provas" className="text-sm text-slate-600 hover:underline">← Provas</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl font-semibold">{e.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <DuplicateExamButton examId={e.id} />
            <DeleteExamButton examId={e.id} />
          </div>
        </div>
      </div>

      {justCopied && (
        <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950" data-testid="aviso-copia">
          <p className="font-semibold">Cópia criada.</p>
          <p className="mt-1">
            Confira o título, a turma e a data (que ficou em branco) em{" "}
            <a href="#configuracao" className="font-medium underline">
              Dados e configuração
            </a>
            . A cópia tem as mesmas questões, valores e páginas extras, com um sorteio novo das versões. Impressões, folhas
            corrigidas e ajustes de gabarito ficaram só na prova original.
          </p>
        </div>
      )}

      <section className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
        <span className="mr-2 text-sm font-semibold text-indigo-900">Gerar arquivos</span>
        {e.questions.length === 0 ? (
          <span className="text-sm text-indigo-900">Adicione questões para gerar a prova.</span>
        ) : (
          <>
            <a href={`/api/provas/${e.id}/pdf`} className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
              Baixar PDF da prova ({e.versionCount === 1 ? "1 versão" : `${e.versionCount} versões`})
            </a>
            <a href={`/api/provas/${e.id}/pdf?tipo=gabarito`} className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-sm text-indigo-800 hover:bg-indigo-100">
              Baixar gabarito
            </a>
            <Link href={`/imprimir/provas/${e.id}`} target="_blank" className="rounded-md px-3 py-1.5 text-sm text-indigo-800 hover:bg-indigo-100">
              Pré-visualizar
            </Link>
            {(e.shuffleQuestions || e.shuffleAlternatives) && <ReshuffleButton examId={e.id} />}
            <span className="basis-full text-xs text-indigo-900/70">
              {sheetNote} O PDF é montado na hora e pode levar alguns segundos (mais com muitas versões).
            </span>
          </>
        )}
      </section>

      {results.length > 0 && <ExamResults examId={e.id} rows={results} />}

      <section id="questoes" className="scroll-mt-4">
        <h2 className="mb-3 text-lg font-semibold">
          Questões da prova{" "}
          <span className="text-sm font-normal text-slate-500">
            ({e.questions.length} de até {MAX_EXAM_QUESTIONS})
          </span>
        </h2>
        {e.questions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Nenhuma questão ainda. Adicione abaixo, a partir do seu banco.
          </p>
        ) : (
          <ol className="space-y-2">
            {e.questions.map((q, i) => (
              <li key={q.id} id={`questao-${q.id}`} className="flex scroll-mt-4 items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
                <span className="mt-0.5 w-6 shrink-0 text-right font-semibold text-slate-500">{i + 1}.</span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <QuestionMeta q={q} />
                    <span className="text-xs text-slate-500" data-testid="valor-na-lista">
                      vale {formatPoints(pointsPlan.values.get(q.id) ?? 0)}
                      {q.type === "discursiva" ? " (correção à mão)" : ""}
                    </span>
                  </div>
                  <div className="max-h-24 overflow-hidden text-sm">
                    <RichContent doc={q.statement} />
                  </div>
                  <div className="mt-1 -ml-1.5">
                    <EditQuestionLinks examId={e.id} questionId={q.id} usage={usage.get(q.id) ?? 1} hasResults={results.length > 0} />
                  </div>
                </div>
                <MoveRemoveButtons examId={e.id} questionId={q.id} isFirst={i === 0} isLast={i === e.questions.length - 1} />
              </li>
            ))}
          </ol>
        )}
      </section>

      {e.questions.length > 0 && (
        <section id="valores" className="scroll-mt-4">
          <details className="rounded-lg border border-slate-200 bg-white" open={pointsIssue !== null}>
            <summary className="cursor-pointer px-4 py-3 text-lg font-semibold">
              Valores e nota{" "}
              <span className="text-sm font-normal text-slate-500">
                (a prova vale {formatPoints(e.totalPoints)} ·{" "}
                {customCount === 0
                  ? "valores automáticos"
                  : customCount === 1
                    ? "1 questão com valor definido"
                    : `${customCount} questões com valor definido`}
                )
              </span>
              {pointsIssue && <span className="text-sm font-normal text-red-700"> · os valores não fecham com o valor da prova</span>}
            </summary>
            <div className="space-y-3 border-t border-slate-100 p-4">
              <p className="text-sm text-slate-600">
                A nota que o site calcula é a soma dos valores das questões de múltipla escolha que o aluno acertou (questão anulada
                conta para todos). As discursivas também recebem valor, mas são corrigidas à mão: os Resultados e o relatório mostram
                quanto elas valem. Mudar os valores recalcula as notas das folhas já corrigidas.
              </p>
              <ExamPointsPanel
                examId={e.id}
                total={e.totalPoints}
                custom={e.customPoints}
                questions={e.questions.map((q, i) => ({ id: q.id, number: i + 1, discursive: q.type === "discursiva", excerpt: excerpt(q) }))}
              />
            </div>
          </details>
        </section>
      )}

      <section id="paginas">
        <h2 className="mb-1 text-lg font-semibold">
          Páginas extras <span className="text-sm font-normal text-slate-500">(opcional)</span>
        </h2>
        <p className="mb-3 text-sm text-slate-500">
          Texto de apoio, imagens, glossário… Entram em todas as versões, em uma coluna. As do início ficam logo abaixo do
          cabeçalho e as questões começam na folha seguinte; as do fim começam em folha nova, depois das questões.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {([
            ["inicio", "No início", e.startPages],
            ["fim", "No fim", e.endPages],
          ] as const).map(([placement, label, pages]) => (
            <div key={placement} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-700">{label}</h3>
                {e.startPages.length + e.endPages.length < MAX_EXTRA_PAGES && (
                  <Link
                    href={`/provas/${e.id}/paginas/nova?posicao=${placement}`}
                    className="rounded-md border border-indigo-300 bg-white px-3 py-1 text-sm text-indigo-700 hover:bg-indigo-50"
                  >
                    + Página {placement === "inicio" ? "no início" : "no fim"}
                  </Link>
                )}
              </div>
              {pages.length === 0 ? (
                <p className="text-sm text-slate-400">Nenhuma página.</p>
              ) : (
                <ol className="space-y-2">
                  {pages.map((pg: ExtraPage, i: number) => (
                    <li key={pg.id} className="flex items-start gap-2 rounded-md border border-slate-100 p-2">
                      <span className="mt-0.5 shrink-0 text-xs font-semibold text-slate-500">Pág. {i + 1}</span>
                      <div className="max-h-20 min-w-0 flex-1 overflow-hidden text-sm [&_h2]:mt-0 [&_h2]:text-base [&_h3]:mt-0 [&_h3]:text-sm">
                        <RichContent doc={pg.content} />
                      </div>
                      <ExtraPageButtons examId={e.id} pageId={pg.id} isFirst={i === 0} isLast={i === pages.length - 1} />
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </section>

      {versions.length > 0 && hasMc && (
        <section>
          <h2 className="mb-1 text-lg font-semibold">Gabarito por versão</h2>
          <p className="mb-3 text-sm text-slate-500">
            Só as questões de múltipla escolha. As discursivas aparecem com um traço.
            {adjustments.length > 0 && " Os ajustes feitos depois da impressão (abaixo) valem na correção, mas não mudam esta tabela nem o gabarito em PDF."}
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Versão</th>
                  {versions[0].items.map((it) => (
                    <th key={it.number} className="px-2 py-2 text-center font-medium text-slate-600">{it.number}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.label} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-semibold">{v.label}</td>
                    {v.items.map((it) => (
                      <td key={it.number} className="px-2 py-1.5 text-center font-mono">{it.correctLetter ?? "–"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {prints.length > 0 && hasPrintedMc(prints) && (
        <section id="ajustar-gabarito" className="scroll-mt-4">
          <details className="rounded-lg border border-slate-200 bg-white" open={adjustments.length > 0}>
            <summary className="cursor-pointer px-4 py-3 text-lg font-semibold">
              Ajustar gabarito depois de imprimir{" "}
              {adjustments.length > 0 && (
                <span className="text-sm font-normal text-amber-700">
                  ({adjustments.length === 1 ? "1 ajuste valendo" : `${adjustments.length} ajustes valendo`})
                </span>
              )}
            </summary>
            <div className="space-y-3 border-t border-slate-100 p-4">
              <p className="text-sm text-slate-600">
                A correção usa o gabarito guardado na impressão. Se encontrar um erro depois de imprimir, troque a resposta certa ou
                anule a questão aqui: o ajuste vale para todas as versões e os acertos das folhas já corrigidas são recalculados, sem
                ler as folhas de novo. Questão anulada vale acerto para todos. Corrigir a questão no banco não muda a correção das
                provas já impressas.
              </p>
              <KeyAdjustPanel examId={e.id} prints={prints} adjustments={adjustments} />
            </div>
          </details>
        </section>
      )}

      <section id="adicionar">
        <h2 className="mb-3 text-lg font-semibold">Adicionar questões do banco</h2>
        {isFull && (
          <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            A prova chegou ao limite de {MAX_EXAM_QUESTIONS} questões (o que cabe numa folha de respostas). Remova alguma
            para adicionar outra.
          </p>
        )}
        <form method="get" action={`/provas/${e.id}#adicionar`} className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <input name="q" defaultValue={filters.q} placeholder="Buscar…" className="min-w-48 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          <select name="tipo" defaultValue={filters.type} className={selectCls} aria-label="Tipo">
            <option value="">Todos os tipos</option>
            {Object.entries(QUESTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select name="disciplina" defaultValue={filters.subject} className={selectCls} aria-label="Disciplina">
            <option value="">Todas as disciplinas</option>
            {facets.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="assunto" defaultValue={filters.topic} className={selectCls} aria-label="Assunto">
            <option value="">Todos os assuntos</option>
            {facets.topics.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="submit" className="rounded-md bg-slate-800 px-3 py-1.5 text-sm text-white hover:bg-slate-700">Filtrar</button>
        </form>
        {available.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            {bank.total === 0 ? "Nenhuma questão encontrada no banco com esses filtros." : "Todas as questões desta página já estão na prova."}
          </p>
        ) : (
          <>
            <div className="mb-2 flex justify-end">
              <AddButton examId={e.id} questionIds={available.map((q) => q.id)} label={`Adicionar as ${available.length} desta página`} disabled={isFull} />
            </div>
            <ul className="space-y-2">
              {available.map((q) => (
                <li key={q.id} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1"><QuestionMeta q={q} /></div>
                    <div className="max-h-24 overflow-hidden text-sm"><RichContent doc={q.statement} /></div>
                  </div>
                  <AddButton examId={e.id} questionIds={[q.id]} label="Adicionar" disabled={isFull} />
                </li>
              ))}
            </ul>
          </>
        )}
        {bank.pages > 1 && (
          <nav className="mt-3 flex items-center justify-center gap-3 text-sm" aria-label="Paginação">
            {bank.page > 1 ? <Link href={pageHref(bank.page - 1)} className="text-indigo-700 hover:underline">← Anterior</Link> : <span className="text-slate-300">← Anterior</span>}
            <span className="text-slate-600">Página {bank.page} de {bank.pages}</span>
            {bank.page < bank.pages ? <Link href={pageHref(bank.page + 1)} className="text-indigo-700 hover:underline">Próxima →</Link> : <span className="text-slate-300">Próxima →</span>}
          </nav>
        )}
      </section>

      <section id="configuracao" className="scroll-mt-4 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">Dados e configuração</h2>
        <ExamSettingsForm
          examId={e.id}
          subjects={facets.subjects}
          initial={{
            title: e.title,
            subject: e.subject,
            className: e.className,
            examDate: e.examDate,
            durationMinutes: e.durationMinutes,
            instructions: e.instructions,
            columns: e.columns,
            versionCount: e.versionCount,
            shuffleQuestions: e.shuffleQuestions,
            shuffleAlternatives: e.shuffleAlternatives,
            fontFamily: e.fontFamily,
            fontSize: e.fontSize,
            headerMode: e.headerMode,
            answerSheet: e.answerSheet,
            duplex: e.duplex,
          }}
        />
      </section>
    </div>
  );
}
