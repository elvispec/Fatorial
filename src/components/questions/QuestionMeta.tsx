import { DIFFICULTIES, QUESTION_TYPES } from "@/lib/questions/constants";
import type { QuestionWithAlternatives } from "@/lib/questions/data";

const chip = "inline-flex items-center rounded-full px-2 py-0.5 text-xs";

export function QuestionMeta({ q }: { q: QuestionWithAlternatives }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <span className={`${chip} ${q.type === "multipla_escolha" ? "bg-indigo-100 text-indigo-800" : "bg-amber-100 text-amber-800"}`}>
        {QUESTION_TYPES[q.type]}
      </span>
      {q.subject && <span className={`${chip} bg-slate-100 text-slate-700`}>{q.subject}</span>}
      {q.topic && <span className={`${chip} bg-slate-100 text-slate-700`}>{q.topic}</span>}
      {q.gradeLevel && <span className={`${chip} bg-slate-100 text-slate-700`}>{q.gradeLevel}</span>}
      {q.difficulty && <span className={`${chip} bg-slate-100 text-slate-700`}>{DIFFICULTIES[q.difficulty]}</span>}
      {(q.source || q.year) && (
        <span className={`${chip} bg-slate-100 text-slate-700`}>{[q.source, q.year].filter(Boolean).join(" ")}</span>
      )}
      {q.bnccSkills.map((s) => (
        <span key={s} className={`${chip} bg-emerald-50 font-mono text-emerald-800`}>{s}</span>
      ))}
      {q.tags.map((t) => (
        <span key={t} className={`${chip} border border-slate-200 text-slate-600`}>#{t}</span>
      ))}
    </div>
  );
}
