"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  addQuestionsAction,
  deleteExamPageAction,
  moveExamPageAction,
  moveQuestionAction,
  removeQuestionAction,
} from "@/lib/exams/actions";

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

export function AddButton({
  examId,
  questionIds,
  label,
  disabled = false,
}: {
  examId: string;
  questionIds: string[];
  label: string;
  /** A prova já está no limite de questões. */
  disabled?: boolean;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending || disabled || questionIds.length === 0}
        onClick={() =>
          start(async () => {
            setMessage(await addQuestionsAction(examId, questionIds));
          })
        }
        className="shrink-0 rounded-md border border-indigo-300 bg-white px-3 py-1 text-sm text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
      >
        {pending ? "Adicionando…" : label}
      </button>
      {message && (
        <span role="status" className="max-w-64 text-right text-xs text-amber-800">
          {message}
        </span>
      )}
    </span>
  );
}

/** Subir, descer e remover uma página extra (o remover pede confirmação). */
export function ExtraPageButtons({ examId, pageId, isFirst, isLast }: { examId: string; pageId: string; isFirst: boolean; isLast: boolean }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <span className="flex shrink-0 items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-sm">
        <span className="text-red-800">Remover a página?</span>
        <button type="button" disabled={pending} onClick={() => start(() => deleteExamPageAction(examId, pageId))} className="rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-700 disabled:opacity-60">
          Sim
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded px-2 py-0.5 hover:bg-red-100">Não</button>
      </span>
    );
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" aria-label="Subir" disabled={pending || isFirst} onClick={() => start(() => moveExamPageAction(examId, pageId, -1))} className={`${small} text-slate-600 hover:bg-slate-100`}>
        ↑
      </button>
      <button type="button" aria-label="Descer" disabled={pending || isLast} onClick={() => start(() => moveExamPageAction(examId, pageId, 1))} className={`${small} text-slate-600 hover:bg-slate-100`}>
        ↓
      </button>
      <Link href={`/provas/${examId}/paginas/${pageId}`} className={`${small} text-indigo-700 hover:bg-indigo-50`}>
        Editar
      </Link>
      <button type="button" disabled={pending} onClick={() => setConfirming(true)} className={`${small} text-red-700 hover:bg-red-50`}>
        Remover
      </button>
    </div>
  );
}
