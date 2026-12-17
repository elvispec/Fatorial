import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionActions } from "@/components/questions/QuestionActions";
import { QuestionBody } from "@/components/questions/QuestionBody";
import { QuestionMeta } from "@/components/questions/QuestionMeta";
import { getQuestion } from "@/lib/questions/data";
import { RichContent } from "@/lib/rich-text/render";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Questão" };

const fmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function QuestaoPage({ params }: PageProps<"/questoes/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const q = await getQuestion(user.id, id);
  if (!q) notFound();

  return (
    <div className="space-y-5">
      <Link href="/questoes" className="text-sm text-slate-600 hover:underline">← Banco de questões</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <QuestionMeta q={q} />
        <QuestionActions id={q.id} />
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Visualização com gabarito</h2>
        <QuestionBody q={q} />
      </section>

      {q.type === "discursiva" && q.expectedAnswer && (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-6">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-amber-800">Resposta esperada</h2>
          <RichContent doc={q.expectedAnswer} />
        </section>
      )}

      <p className="text-xs text-slate-500">
        Criada em {fmt.format(q.createdAt)} · Atualizada em {fmt.format(q.updatedAt)}
      </p>
    </div>
  );
}
