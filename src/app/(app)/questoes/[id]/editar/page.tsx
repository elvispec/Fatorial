import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionForm } from "@/components/questions/QuestionForm";
import { getFacets, getQuestion } from "@/lib/questions/data";
import { toFormValues } from "@/lib/questions/form-values";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Editar questão" };

export default async function EditarQuestaoPage({ params }: PageProps<"/questoes/[id]/editar">) {
  const user = await requireUser();
  const { id } = await params;
  const [q, facets] = await Promise.all([getQuestion(user.id, id), getFacets(user.id)]);
  if (!q) notFound();
  return (
    <div>
      <Link href={`/questoes/${q.id}`} className="text-sm text-slate-600 hover:underline">← Voltar para a questão</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Editar questão</h1>
      <QuestionForm questionId={q.id} initial={toFormValues(q)} facets={facets} />
    </div>
  );
}
