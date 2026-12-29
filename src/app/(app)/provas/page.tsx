import type { Metadata } from "next";
import Link from "next/link";
import { DuplicateExamButton } from "@/components/exams/ExamActions";
import { listExams } from "@/lib/exams/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Provas" };

const fmtDate = (d: string | null) => (d ? d.split("-").reverse().join("/") : null);

export default async function ProvasPage() {
  const user = await requireUser();
  const exams = await listExams(user.id);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Provas</h1>
          <p className="text-sm text-slate-500">{exams.length === 1 ? "1 prova" : `${exams.length} provas`}</p>
        </div>
        <Link href="/provas/nova" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          + Nova prova
        </Link>
      </div>
      {exams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          Nenhuma prova ainda. Crie uma e escolha as questões do seu banco.
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {exams.map((e) => (
            <li key={e.id} className="flex items-center gap-2 pr-2 hover:bg-slate-50" data-testid="prova-lista">
              <Link href={`/provas/${e.id}`} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <div>
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-slate-500">
                    {[e.subject, e.className, fmtDate(e.examDate)].filter(Boolean).join(" · ") || "Sem detalhes"}
                  </p>
                </div>
                <p className="shrink-0 text-sm text-slate-500">
                  {e.questionCount === 1 ? "1 questão" : `${e.questionCount} questões`} ·{" "}
                  {e.versionCount === 1 ? "1 versão" : `${e.versionCount} versões`}
                </p>
              </Link>
              <DuplicateExamButton examId={e.id} compact />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
