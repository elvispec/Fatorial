import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamPageForm } from "@/components/exams/ExamPageForm";
import { isPagePlacement } from "@/lib/exams/constants";
import { getExam, getExamPage } from "@/lib/exams/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Editar página extra" };

export default async function EditarPaginaPage({ params }: PageProps<"/provas/[id]/paginas/[paginaId]">) {
  const user = await requireUser();
  const { id, paginaId } = await params;
  const [e, page] = await Promise.all([getExam(user.id, id), getExamPage(user.id, id, paginaId)]);
  if (!e || !page) notFound();

  return (
    <div>
      <Link href={`/provas/${e.id}#paginas`} className="text-sm text-slate-600 hover:underline">← {e.title}</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Editar página extra</h1>
      <ExamPageForm
        examId={e.id}
        pageId={page.id}
        initialPlacement={isPagePlacement(page.placement) ? page.placement : "inicio"}
        initialContent={page.content}
      />
    </div>
  );
}
