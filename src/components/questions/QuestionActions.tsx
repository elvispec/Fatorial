"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteQuestionAction, duplicateQuestionAction } from "@/lib/questions/actions";

export function QuestionActions({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Link href={`/questoes/${id}/editar`} className="rounded-md bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700">
        Editar
      </Link>
      <Link
        href={`/questoes/nova?base=${id}`}
        className="rounded-md bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700"
        title="Cria uma questão nova com a mesma classificação desta"
      >
        + Adicionar nova questão
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => duplicateQuestionAction(id))}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50 disabled:opacity-60"
      >
        Duplicar
      </button>
      {confirming ? (
        <span className="flex items-center gap-2 rounded-md bg-red-50 px-2 py-1">
          <span className="text-red-800">Excluir de vez?</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => deleteQuestionAction(id))}
            className="rounded bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            Sim, excluir
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="rounded px-2 py-1 hover:bg-red-100">
            Não
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="rounded-md px-3 py-1.5 text-red-700 hover:bg-red-50">
          Excluir
        </button>
      )}
    </div>
  );
}
