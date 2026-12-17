import { altLetter } from "@/lib/questions/constants";
import type { QuestionWithAlternatives } from "@/lib/questions/data";
import { RichContent } from "@/lib/rich-text/render";

/** Enunciado + alternativas (ou espaço de resposta), com o gabarito destacado. */
export function QuestionBody({ q, showAnswer = true }: { q: QuestionWithAlternatives; showAnswer?: boolean }) {
  return (
    <div className="space-y-3">
      <RichContent doc={q.statement} />
      {q.type === "multipla_escolha" ? (
        <ol className="space-y-1">
          {q.alternatives.map((a, i) => (
            <li
              key={a.id}
              className={`flex gap-2 rounded-md px-2 py-1 ${showAnswer && a.isCorrect ? "bg-emerald-50 ring-1 ring-emerald-300" : ""}`}
            >
              <span className={`font-semibold ${showAnswer && a.isCorrect ? "text-emerald-700" : ""}`}>{altLetter(i)})</span>
              <RichContent doc={a.content} className="flex-1" />
              {a.fixedPosition && <span className="self-center text-xs text-slate-500">posição fixa</span>}
              {showAnswer && a.isCorrect && <span className="self-center text-xs font-medium text-emerald-700">correta</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-slate-500">Espaço para resposta: {q.answerLines ?? 0} linhas.</p>
      )}
    </div>
  );
}
