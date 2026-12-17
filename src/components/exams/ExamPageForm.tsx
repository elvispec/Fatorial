"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { RichEditor } from "@/components/editor/RichEditor";
import { saveExamPageAction } from "@/lib/exams/actions";
import type { PagePlacement } from "@/lib/exams/constants";
import type { RichDoc } from "@/lib/rich-text/types";

const PLACEMENT_LABELS: Record<PagePlacement, string> = {
  inicio: "No início (antes das questões)",
  fim: "No fim (depois das questões)",
};

export function ExamPageForm({
  examId,
  pageId,
  initialPlacement,
  initialContent,
}: {
  examId: string;
  pageId: string | null;
  initialPlacement: PagePlacement;
  initialContent: RichDoc;
}) {
  const [placement, setPlacement] = useState<PagePlacement>(initialPlacement);
  const [content, setContent] = useState<RichDoc>(initialContent);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const res = await saveExamPageAction(examId, pageId, { placement, content });
      if (res && !res.ok) setErrors(res.errors);
    });

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <fieldset>
        <legend className="mb-1 text-sm text-slate-600">Onde a página entra</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PLACEMENT_LABELS) as PagePlacement[]).map((p) => (
            <label
              key={p}
              className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${placement === p ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-300 bg-white"}`}
            >
              <input type="radio" name="placement" className="sr-only" checked={placement === p} onChange={() => setPlacement(p)} />
              {PLACEMENT_LABELS[p]}
            </label>
          ))}
        </div>
        {errors.placement && <p className="mt-1 text-sm text-red-700">{errors.placement}</p>}
      </fieldset>

      <div>
        <span className="mb-1 block text-sm text-slate-600">Conteúdo</span>
        <RichEditor
          value={content}
          onChange={setContent}
          headings
          ariaLabel="Conteúdo da página"
          placeholder="Texto de apoio, imagens, glossário, tabela de fórmulas…"
          invalid={!!errors.content}
        />
        {errors.content && <p className="mt-1 text-sm text-red-700">{errors.content}</p>}
        <p className="mt-1 text-xs text-slate-500">
          A página sai em todas as versões, sempre em uma coluna. Se o conteúdo passar de uma folha, continua na folha seguinte.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3">
        {errors._ && <span className="text-sm text-red-700">{errors._}</span>}
        <Link href={`/provas/${examId}#paginas`} className="rounded-md px-4 py-2 text-sm text-slate-700 hover:bg-slate-100">
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar página"}
        </button>
      </div>
    </form>
  );
}
