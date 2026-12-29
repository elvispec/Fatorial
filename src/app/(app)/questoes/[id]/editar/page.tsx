import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionForm } from "@/components/questions/QuestionForm";
import { examsUsingQuestion } from "@/lib/exams/data";
import { getFacets, getQuestion } from "@/lib/questions/data";
import { toFormValues } from "@/lib/questions/form-values";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Editar questão" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function EditarQuestaoPage({ params, searchParams }: PageProps<"/questoes/[id]/editar">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const [q, facets, exams] = await Promise.all([getQuestion(user.id, id), getFacets(user.id), examsUsingQuestion(user.id, id)]);
  if (!q) notFound();
  // Veio da página de uma prova (?prova=): volta para ela depois de salvar.
  const fromExam = exams.find((x) => x.id === one(sp.prova)) ?? null;
  const examLink = (x: { id: string; title: string }) => (
    <Link key={x.id} href={`/provas/${x.id}`} className="font-medium underline">
      {x.title}
    </Link>
  );

  return (
    <div>
      {fromExam ? (
        <Link href={`/provas/${fromExam.id}#questao-${q.id}`} className="text-sm text-slate-600 hover:underline">
          ← Voltar para a prova
        </Link>
      ) : (
        <Link href={`/questoes/${q.id}`} className="text-sm text-slate-600 hover:underline">
          ← Voltar para a questão
        </Link>
      )}
      <h1 className="mb-4 mt-2 text-2xl font-semibold">Editar questão</h1>
      {exams.length > 1 && (
        <p role="note" className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="aviso-uso">
          Esta questão está em {exams.length} provas:{" "}
          {exams.map((x, i) => (
            <span key={x.id}>
              {i > 0 && (i === exams.length - 1 ? " e " : ", ")}
              {examLink(x)}
            </span>
          ))}
          . A mudança vale para todas. Para mudar só em uma delas, use “Editar só nesta prova” na página da prova.
        </p>
      )}
      {exams.length === 1 && (
        <p role="note" className="mb-6 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" data-testid="aviso-uso">
          Esta questão está só na prova {examLink(exams[0])}: a mudança vale só para ela.
        </p>
      )}
      <QuestionForm questionId={q.id} initial={toFormValues(q)} facets={facets} returnExamId={fromExam?.id ?? null} />
    </div>
  );
}
