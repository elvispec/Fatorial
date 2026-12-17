import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamPageForm } from "@/components/exams/ExamPageForm";
import { isPagePlacement } from "@/lib/exams/constants";
import { getExam } from "@/lib/exams/data";
import { emptyDoc } from "@/lib/rich-text/types";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Nova página extra" };

export default async function NovaPaginaPage({ params, searchParams }: PageProps<"/provas/[id]/paginas/nova">) {
  const user = await requireUser();
  const { id } = await params;
  const { posicao } = await searchParams;
  const e = await getExam(user.id, id);
  if (!e) notFound();
  const placement = isPagePlacement(posicao) ? posicao : "inicio";

  return (
    <div>
      <Link href={`/provas/${e.id}#paginas`} className="text-sm text-slate-600 hover:underline">← {e.title}</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Nova página extra</h1>
      <ExamPageForm examId={e.id} pageId={null} initialPlacement={placement} initialContent={emptyDoc()} />
    </div>
  );
}
