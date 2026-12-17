import type { Metadata } from "next";
import Link from "next/link";
import { QuestionForm } from "@/components/questions/QuestionForm";
import { getFacets, getQuestion } from "@/lib/questions/data";
import { blankQuestion, blankQuestionFrom } from "@/lib/questions/form-values";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Nova questão" };

export default async function NovaQuestaoPage({ searchParams }: PageProps<"/questoes/nova">) {
  const user = await requireUser();
  const { base } = await searchParams;
  const baseId = typeof base === "string" ? base : null;
  const [facets, baseQuestion] = await Promise.all([
    getFacets(user.id),
    baseId ? getQuestion(user.id, baseId) : Promise.resolve(null),
  ]);
  return (
    <div>
      <Link href="/questoes" className="text-sm text-slate-600 hover:underline">← Banco de questões</Link>
      <h1 className="mb-2 mt-2 text-2xl font-semibold">Nova questão</h1>
      {baseQuestion ? (
        <p className="mb-6 text-sm text-slate-600">
          Tipo e classificação copiados da{" "}
          <Link href={`/questoes/${baseQuestion.id}`} className="text-indigo-700 hover:underline">questão anterior</Link>. Confira antes de salvar.{" "}
          <Link href="/questoes/nova" className="text-slate-500 underline hover:text-slate-700">Começar em branco</Link>
        </p>
      ) : (
        <div className="mb-6" />
      )}
      <QuestionForm
        // A chave força um formulário novo ao trocar de questão-base.
        key={baseQuestion?.id ?? "nova"}
        questionId={null}
        initial={baseQuestion ? blankQuestionFrom(baseQuestion) : blankQuestion()}
        facets={facets}
      />
    </div>
  );
}
