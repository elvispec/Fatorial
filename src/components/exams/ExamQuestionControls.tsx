"use client";

import { useTransition } from "react";
import { addQuestionsAction, moveQuestionAction, removeQuestionAction } from "@/lib/exams/actions";

const small = "rounded px-2 py-1 text-sm disabled:opacity-30";

export function MoveRemoveButtons({ examId, questionId, isFirst, isLast }: { examId: string; questionId: string; isFirst: boolean; isLast: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" aria-label="Subir" disabled={pending || isFirst} onClick={() => start(() => moveQuestionAction(examId, questionId, -1))} className={`${small} text-slate-600 hover:bg-slate-100`}>
        ↑
      </button>
      <button type="button" aria-label="Descer" disabled={pending || isLast} onClick={() => start(() => moveQuestionAction(examId, questionId, 1))} className={`${small} text-slate-600 hover:bg-slate-100`}>
        ↓
      </button>
      <button type="button" disabled={pending} onClick={() => start(() => removeQuestionAction(examId, questionId))} className={`${small} text-red-700 hover:bg-red-50`}>
        Remover
      </button>
    </div>
  );
}

export function AddButton({ examId, questionIds, label }: { examId: string; questionIds: string[]; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending || questionIds.length === 0}
      onClick={() => start(() => addQuestionsAction(examId, questionIds))}
      className="shrink-0 rounded-md border border-indigo-300 bg-white px-3 py-1 text-sm text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
    >
      {pending ? "Adicionando…" : label}
    </button>
  );
}
