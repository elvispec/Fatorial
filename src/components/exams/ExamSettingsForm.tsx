"use client";

import { useState, useTransition } from "react";
import { saveExam } from "@/lib/exams/actions";
import { MAX_VERSIONS } from "@/lib/exams/constants";

export type ExamSettingsValues = {
  title: string;
  subject: string | null;
  className: string | null;
  examDate: string | null;
  durationMinutes: number | null;
  instructions: string | null;
  columns: number;
  versionCount: number;
  shuffleQuestions: boolean;
  shuffleAlternatives: boolean;
};

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

export function ExamSettingsForm({
  examId,
  initial,
  subjects,
}: {
  examId: string | null;
  initial: ExamSettingsValues;
  subjects: string[];
}) {
  const [v, setV] = useState({
    title: initial.title,
    subject: initial.subject ?? "",
    className: initial.className ?? "",
    examDate: initial.examDate ?? "",
    durationMinutes: initial.durationMinutes ? String(initial.durationMinutes) : "",
    instructions: initial.instructions ?? "",
    columns: initial.columns === 2 ? 2 : 1,
    versionCount: String(initial.versionCount),
    shuffleQuestions: initial.shuffleQuestions,
    shuffleAlternatives: initial.shuffleAlternatives,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => {
    setSaved(false);
    setV((p) => ({ ...p, [k]: val }));
  };

  const submit = () =>
    start(async () => {
      const res = await saveExam(examId, {
        title: v.title,
        subject: v.subject,
        className: v.className,
        examDate: v.examDate || null,
        durationMinutes: v.durationMinutes.trim() ? Number(v.durationMinutes) : null,
        instructions: v.instructions,
        columns: v.columns,
        versionCount: Number(v.versionCount),
        shuffleQuestions: v.shuffleQuestions,
        shuffleAlternatives: v.shuffleAlternatives,
      });
      if (res && !res.ok) {
        setErrors(res.errors);
        setSaved(false);
      } else {
        setErrors({});
        setSaved(true);
      }
    });

  const err = (k: string) => (errors[k] ? <p className="mt-1 text-sm text-red-700">{errors[k]}</p> : null);

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="title" className="mb-1 block text-sm text-slate-600">Título da prova</label>
          <input id="title" required value={v.title} onChange={(e) => set("title", e.target.value)} className={inputCls} placeholder="Ex.: Avaliação bimestral de Matemática" />
          {err("title")}
        </div>
        <div>
          <label htmlFor="subject" className="mb-1 block text-sm text-slate-600">Disciplina</label>
          <input id="subject" list="exam-subjects" value={v.subject} onChange={(e) => set("subject", e.target.value)} className={inputCls} />
          <datalist id="exam-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
          {err("subject")}
        </div>
        <div>
          <label htmlFor="className" className="mb-1 block text-sm text-slate-600">Turma</label>
          <input id="className" value={v.className} onChange={(e) => set("className", e.target.value)} className={inputCls} placeholder="Ex.: 9º A" />
          {err("className")}
        </div>
        <div>
          <label htmlFor="examDate" className="mb-1 block text-sm text-slate-600">Data</label>
          <input id="examDate" type="date" value={v.examDate} onChange={(e) => set("examDate", e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="duration" className="mb-1 block text-sm text-slate-600">Duração (minutos)</label>
          <input id="duration" type="number" min={1} max={600} value={v.durationMinutes} onChange={(e) => set("durationMinutes", e.target.value)} className={inputCls} />
          {err("durationMinutes")}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="instructions" className="mb-1 block text-sm text-slate-600">Instruções (aparecem no topo da prova)</label>
          <textarea id="instructions" rows={3} value={v.instructions} onChange={(e) => set("instructions", e.target.value)} className={inputCls} placeholder="Ex.: Use caneta azul ou preta. Não é permitido o uso de calculadora." />
          {err("instructions")}
        </div>
      </div>

      <fieldset className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-semibold text-slate-700">Versões e impressão</legend>
        <div>
          <label htmlFor="versionCount" className="mb-1 block text-sm text-slate-600">Número de versões (A, B, C…)</label>
          <input id="versionCount" type="number" min={1} max={MAX_VERSIONS} value={v.versionCount} onChange={(e) => set("versionCount", e.target.value)} className={inputCls} />
          <p className="mt-1 text-xs text-slate-500">De 1 a {MAX_VERSIONS}.</p>
          {err("versionCount")}
        </div>
        <div>
          <span className="mb-1 block text-sm text-slate-600">Colunas no PDF</span>
          <div className="flex gap-2">
            {[1, 2].map((c) => (
              <label key={c} className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${v.columns === c ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-300 bg-white"}`}>
                <input type="radio" name="columns" className="sr-only" checked={v.columns === c} onChange={() => set("columns", c)} />
                {c === 1 ? "Uma coluna" : "Duas colunas"}
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5" checked={v.shuffleQuestions} onChange={(e) => set("shuffleQuestions", e.target.checked)} />
          <span>
            Embaralhar a ordem das questões
            <span className="block text-xs text-slate-500">Cada tipo mantém seus lugares: se as discursivas estão no fim, continuam no fim.</span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5" checked={v.shuffleAlternatives} onChange={(e) => set("shuffleAlternatives", e.target.checked)} />
          <span>
            Embaralhar as alternativas
            <span className="block text-xs text-slate-500">Alternativas marcadas com posição fixa não mudam de lugar.</span>
          </span>
        </label>
      </fieldset>

      <div className="flex items-center justify-end gap-3">
        {errors._ && <span className="text-sm text-red-700">{errors._}</span>}
        {saved && <span className="text-sm text-emerald-700">Salvo.</span>}
        <button type="submit" disabled={pending} className="rounded-md bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending ? "Salvando…" : examId ? "Salvar alterações" : "Criar prova e escolher questões"}
        </button>
      </div>
    </form>
  );
}
