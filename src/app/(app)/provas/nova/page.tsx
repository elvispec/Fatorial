import type { Metadata } from "next";
import Link from "next/link";
import { ExamSettingsForm } from "@/components/exams/ExamSettingsForm";
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE } from "@/lib/exams/constants";
import { getFacets } from "@/lib/questions/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Nova prova" };

export default async function NovaProvaPage() {
  const user = await requireUser();
  const { subjects } = await getFacets(user.id);
  return (
    <div>
      <Link href="/provas" className="text-sm text-slate-600 hover:underline">← Provas</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Nova prova</h1>
      <ExamSettingsForm
        examId={null}
        subjects={subjects}
        initial={{
          title: "",
          subject: null,
          className: null,
          examDate: null,
          durationMinutes: null,
          instructions: null,
          columns: 1,
          versionCount: 1,
          shuffleQuestions: true,
          shuffleAlternatives: true,
          fontFamily: DEFAULT_FONT_FAMILY,
          fontSize: DEFAULT_FONT_SIZE,
          headerMode: "completo",
          answerSheet: "inicio",
          duplex: true,
        }}
      />
    </div>
  );
}
