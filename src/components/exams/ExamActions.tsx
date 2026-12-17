"use client";

import { useState, useTransition } from "react";
import { deleteExamAction, reshuffleAction } from "@/lib/exams/actions";

export function ReshuffleButton({ examId }: { examId: string }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <span className="flex items-center gap-2 rounded-md bg-amber-50 px-2 py-1 text-sm">
        <span className="text-amber-900">Isso muda todas as versões e o gabarito. Continuar?</span>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => { await reshuffleAction(examId); setConfirming(false); })}
          className="rounded bg-amber-600 px-2 py-1 font-medium text-white hover:bg-amber-700 disabled:opacity-60"
        >
          Sortear
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded px-2 py-1 hover:bg-amber-100">Não</button>
      </span>
    );
  return (
    <button type="button" onClick={() => setConfirming(true)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">
      Sortear de novo
    </button>
  );
}

export function DeleteExamButton({ examId }: { examId: string }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <span className="flex items-center gap-2 rounded-md bg-red-50 px-2 py-1 text-sm">
        <span className="text-red-800">Excluir a prova? As questões continuam no banco.</span>
        <button type="button" disabled={pending} onClick={() => start(() => deleteExamAction(examId))} className="rounded bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-60">
          Sim, excluir
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded px-2 py-1 hover:bg-red-100">Não</button>
      </span>
    );
  return (
    <button type="button" onClick={() => setConfirming(true)} className="rounded-md px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
      Excluir prova
    </button>
  );
}
