import type { Metadata } from "next";
import Link from "next/link";
import { QuestionForm } from "@/components/questions/QuestionForm";
import { blankQuestion } from "@/lib/questions/form-values";
import { getFacets } from "@/lib/questions/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Nova questão" };

export default async function NovaQuestaoPage() {
  const user = await requireUser();
  const facets = await getFacets(user.id);
  return (
    <div>
      <Link href="/questoes" className="text-sm text-slate-600 hover:underline">← Banco de questões</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Nova questão</h1>
      <QuestionForm questionId={null} initial={blankQuestion()} facets={facets} />
    </div>
  );
}
