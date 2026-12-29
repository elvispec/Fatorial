"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { RichEditor } from "@/components/editor/RichEditor";
import { saveQuestion } from "@/lib/questions/actions";
import {
  altLetter,
  DEFAULT_ANSWER_LINES,
  DIFFICULTIES,
  GRADE_LEVELS,
  MAX_ALTERNATIVES,
  MIN_ALTERNATIVES,
  QUESTION_TYPES,
  type Difficulty,
  type QuestionType,
} from "@/lib/questions/constants";
import type { FieldErrors } from "@/lib/questions/validation";
import { blankQuestion, type QuestionFormValues } from "@/lib/questions/form-values";
import { emptyDoc, type RichDoc } from "@/lib/rich-text/types";

type Facets = { subjects: string[]; topics: string[]; tags: string[]; bncc: string[] };

let keySeq = 0;
const newKey = () => `alt-${++keySeq}`;

const splitList = (s: string) =>
  s
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

export function QuestionForm({
  questionId,
  initial,
  facets,
  returnExamId = null,
}: {
  questionId: string | null;
  initial: QuestionFormValues;
  facets: Facets;
  /** Edição aberta da página de uma prova: depois de salvar, volta para ela. */
  returnExamId?: string | null;
}) {
  const [type, setType] = useState<QuestionType>(initial.type);
  const [statement, setStatement] = useState<RichDoc>(initial.statement);
  const [alts, setAlts] = useState(() =>
    (initial.alternatives.length ? initial.alternatives : blankQuestion().alternatives).map((a) => ({ ...a, key: newKey() })),
  );
  const [expectedAnswer, setExpectedAnswer] = useState<RichDoc>(initial.expectedAnswer ?? emptyDoc());
  const [answerLines, setAnswerLines] = useState(String(initial.answerLines ?? DEFAULT_ANSWER_LINES));
  const [subject, setSubject] = useState(initial.subject ?? "");
  const [topic, setTopic] = useState(initial.topic ?? "");
  const [difficulty, setDifficulty] = useState<string>(initial.difficulty ?? "");
  const [gradeLevel, setGradeLevel] = useState(initial.gradeLevel ?? "");
  const [source, setSource] = useState(initial.source ?? "");
  const [year, setYear] = useState(initial.year ? String(initial.year) : "");
  const [tags, setTags] = useState(initial.tags.join(", "));
  const [bncc, setBncc] = useState(initial.bnccSkills.join(", "));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  const setAlt = (i: number, patch: Partial<(typeof alts)[number]>) =>
    setAlts((prev) => prev.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const markCorrect = (i: number) => setAlts((prev) => prev.map((a, j) => ({ ...a, isCorrect: j === i })));
  const moveAlt = (i: number, dir: -1 | 1) =>
    setAlts((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const submit = () => {
    const yearNum = year.trim() ? Number(year) : null;
    const linesNum = answerLines.trim() ? Number(answerLines) : null;
    const payload = {
      type,
      statement,
      alternatives: type === "multipla_escolha" ? alts.map(({ content, isCorrect, fixedPosition }) => ({ content, isCorrect, fixedPosition })) : [],
      expectedAnswer: type === "discursiva" ? expectedAnswer : null,
      answerLines: type === "discursiva" ? linesNum : null,
      subject,
      topic,
      difficulty: difficulty || null,
      gradeLevel: gradeLevel || null,
      source,
      year: yearNum,
      tags: splitList(tags),
      bnccSkills: splitList(bncc.replace(/\s+/g, ",")),
    };
    startTransition(async () => {
      const res = await saveQuestion(questionId, payload, returnExamId);
      if (res && !res.ok) {
        setErrors(res.errors);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  };

  const err = (k: string) => (errors[k] ? <p className="mt-1 text-sm text-red-700">{errors[k]}</p> : null);
  const errorCount = Object.keys(errors).length;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-8"
    >
      {errorCount > 0 && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          Há {errorCount === 1 ? "1 problema" : `${errorCount} problemas`} para corrigir antes de salvar.
          {errors._ && <span> {errors._}</span>}
        </div>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-slate-700">Tipo de questão</legend>
        <div className="flex gap-2">
          {(Object.keys(QUESTION_TYPES) as QuestionType[]).map((t) => (
            <label
              key={t}
              className={`cursor-pointer rounded-md border px-4 py-2 text-sm ${type === t ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-300 bg-white"}`}
            >
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
              {QUESTION_TYPES[t]}
            </label>
          ))}
        </div>
      </fieldset>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Enunciado</h2>
        <RichEditor
          value={statement}
          onChange={setStatement}
          ariaLabel="Enunciado"
          placeholder="Digite o enunciado. Para uma fórmula, use o botão ƒ(x) ou digite $$x^2$$."
          invalid={!!errors.statement}
        />
        {err("statement")}
      </section>

      {type === "multipla_escolha" ? (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Alternativas</h2>
            <span className="text-xs text-slate-500">Marque a correta no círculo à esquerda.</span>
          </div>
          {err("alternatives")}
          {err("correct")}
          <ol className="space-y-3">
            {alts.map((a, i) => (
              <li key={a.key} className="flex items-start gap-2">
                <label className="mt-2 flex cursor-pointer flex-col items-center gap-1" title="Marcar como correta">
                  <input
                    type="radio"
                    name="correct"
                    checked={a.isCorrect}
                    onChange={() => markCorrect(i)}
                    className="h-5 w-5 accent-emerald-600"
                    aria-label={`Alternativa ${altLetter(i)} é a correta`}
                  />
                  <span className={`text-sm font-bold ${a.isCorrect ? "text-emerald-700" : "text-slate-600"}`}>{altLetter(i)}</span>
                </label>
                <div className="flex-1">
                  <RichEditor
                    compact
                    value={a.content}
                    onChange={(content) => setAlt(i, { content })}
                    ariaLabel={`Alternativa ${altLetter(i)}`}
                    invalid={!!errors[`alternatives.${i}`]}
                  />
                  {err(`alternatives.${i}`)}
                  <label className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={a.fixedPosition}
                      onChange={(e) => setAlt(i, { fixedPosition: e.target.checked })}
                    />
                    Fixar posição ao embaralhar (ex.: &quot;Todas as anteriores&quot;)
                  </label>
                </div>
                <div className="mt-1 flex flex-col">
                  <button type="button" className="rounded px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => moveAlt(i, -1)} aria-label={`Subir alternativa ${altLetter(i)}`}>
                    ↑
                  </button>
                  <button type="button" className="rounded px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === alts.length - 1} onClick={() => moveAlt(i, 1)} aria-label={`Descer alternativa ${altLetter(i)}`}>
                    ↓
                  </button>
                  <button
                    type="button"
                    className="rounded px-2 text-red-600 hover:bg-red-50 disabled:opacity-30"
                    disabled={alts.length <= MIN_ALTERNATIVES}
                    onClick={() => setAlts((prev) => prev.filter((_, j) => j !== i))}
                    aria-label={`Remover alternativa ${altLetter(i)}`}
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ol>
          {alts.length < MAX_ALTERNATIVES && (
            <button
              type="button"
              onClick={() => setAlts((prev) => [...prev, { content: emptyDoc(), isCorrect: false, fixedPosition: false, key: newKey() }])}
              className="mt-3 rounded-md border border-dashed border-slate-400 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              + Adicionar alternativa
            </button>
          )}
          <p className="mt-2 text-xs text-slate-500">
            A ordem aqui é a ordem original. O embaralhamento acontece na montagem da prova; alternativas com posição fixa ficam sempre no mesmo lugar.
          </p>
        </section>
      ) : (
        <section className="space-y-4">
          <div>
            <h2 className="mb-1 text-sm font-semibold text-slate-700">Resposta esperada (opcional)</h2>
            <p className="mb-2 text-xs text-slate-500">Fica visível só para você, como apoio na correção.</p>
            <RichEditor value={expectedAnswer} onChange={setExpectedAnswer} ariaLabel="Resposta esperada" />
          </div>
          <div className="max-w-xs">
            <label htmlFor="answerLines" className="mb-1 block text-sm font-semibold text-slate-700">
              Linhas para a resposta na prova
            </label>
            <input id="answerLines" type="number" min={0} max={60} value={answerLines} onChange={(e) => setAnswerLines(e.target.value)} className={inputCls} />
            {err("answerLines")}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Classificação</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="subject" className="mb-1 block text-sm text-slate-600">Disciplina</label>
            <input id="subject" list="subjects" value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} placeholder="Ex.: Matemática" />
            <datalist id="subjects">{facets.subjects.map((s) => <option key={s} value={s} />)}</datalist>
            {err("subject")}
          </div>
          <div>
            <label htmlFor="topic" className="mb-1 block text-sm text-slate-600">Assunto</label>
            <input id="topic" list="topics" value={topic} onChange={(e) => setTopic(e.target.value)} className={inputCls} placeholder="Ex.: Função quadrática" />
            <datalist id="topics">{facets.topics.map((s) => <option key={s} value={s} />)}</datalist>
            {err("topic")}
          </div>
          <div>
            <label htmlFor="gradeLevel" className="mb-1 block text-sm text-slate-600">Série</label>
            <select id="gradeLevel" value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} className={inputCls}>
              <option value="">Não informada</option>
              {GRADE_LEVELS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="difficulty" className="mb-1 block text-sm text-slate-600">Dificuldade</label>
            <select id="difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={inputCls}>
              <option value="">Não informada</option>
              {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTIES[d]}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="bncc" className="mb-1 block text-sm text-slate-600">Habilidades da BNCC</label>
            <input id="bncc" list="bncc-list" value={bncc} onChange={(e) => setBncc(e.target.value)} className={`${inputCls} font-mono uppercase`} placeholder="Ex.: EF09MA06, EM13MAT302" />
            <datalist id="bncc-list">{facets.bncc.map((s) => <option key={s} value={s} />)}</datalist>
            <p className="mt-1 text-xs text-slate-500">Separe os códigos por vírgula. O sistema confere só o formato do código.</p>
            {err("bnccSkills")}
          </div>
          <div>
            <label htmlFor="source" className="mb-1 block text-sm text-slate-600">Fonte</label>
            <input id="source" value={source} onChange={(e) => setSource(e.target.value)} className={inputCls} placeholder="Ex.: ENEM, FUVEST, autoral" />
            {err("source")}
          </div>
          <div>
            <label htmlFor="year" className="mb-1 block text-sm text-slate-600">Ano</label>
            <input id="year" type="number" min={1900} max={2100} value={year} onChange={(e) => setYear(e.target.value)} className={inputCls} placeholder="Ex.: 2024" />
            {err("year")}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tags" className="mb-1 block text-sm text-slate-600">Etiquetas</label>
            <input id="tags" list="tags-list" value={tags} onChange={(e) => setTags(e.target.value)} className={inputCls} placeholder="Ex.: revisão, 1º bimestre" />
            <datalist id="tags-list">{facets.tags.map((s) => <option key={s} value={s} />)}</datalist>
            <p className="mt-1 text-xs text-slate-500">Separe por vírgula.</p>
            {err("tags")}
          </div>
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <Link
          href={returnExamId && questionId ? `/provas/${returnExamId}#questao-${questionId}` : questionId ? `/questoes/${questionId}` : "/questoes"}
          className="rounded-md px-4 py-2 text-sm hover:bg-slate-100"
        >
          Cancelar
        </Link>
        <button type="submit" disabled={pending} className="rounded-md bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending ? "Salvando…" : "Salvar questão"}
        </button>
      </div>
    </form>
  );
}
