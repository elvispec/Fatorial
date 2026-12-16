import { z } from "zod";
import { docToPlainText, isDocEmpty, sanitizeDoc } from "@/lib/rich-text/sanitize";
import type { RichDoc } from "@/lib/rich-text/types";
import {
  BNCC_PATTERN,
  DEFAULT_ANSWER_LINES,
  GRADE_LEVELS,
  MAX_ALTERNATIVES,
  MIN_ALTERNATIVES,
} from "./constants";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const list = (maxItems: number, maxLen: number) =>
  z
    .array(z.string().trim().max(maxLen))
    .max(maxItems)
    .default([])
    .transform((arr) => [...new Set(arr.filter(Boolean))]);

export const questionInputSchema = z.object({
  type: z.enum(["multipla_escolha", "discursiva"], { error: "Escolha o tipo da questão." }),
  statement: z.unknown(),
  subject: optionalText(80),
  topic: optionalText(120),
  difficulty: z.enum(["facil", "media", "dificil"]).nullable().optional().transform((v) => v ?? null),
  gradeLevel: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v && (GRADE_LEVELS as readonly string[]).includes(v) ? v : null)),
  source: optionalText(120),
  year: z
    .number({ error: "Ano inválido." })
    .int("Ano inválido.")
    .min(1900, "Ano inválido.")
    .max(2100, "Ano inválido.")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  tags: list(20, 40),
  bnccSkills: list(20, 12).transform((arr) => [...new Set(arr.map((s) => s.toUpperCase().replace(/\s+/g, "")))]),
  alternatives: z
    .array(z.object({ content: z.unknown(), isCorrect: z.boolean(), fixedPosition: z.boolean().optional().default(false) }))
    .max(MAX_ALTERNATIVES)
    .default([]),
  expectedAnswer: z.unknown().optional(),
  answerLines: z.number().int().min(0).max(60).nullable().optional(),
});

export type QuestionInput = z.input<typeof questionInputSchema>;

export type CleanQuestion = {
  type: "multipla_escolha" | "discursiva";
  statement: RichDoc;
  statementText: string;
  subject: string | null;
  topic: string | null;
  difficulty: "facil" | "media" | "dificil" | null;
  gradeLevel: string | null;
  source: string | null;
  year: number | null;
  tags: string[];
  bnccSkills: string[];
  alternatives: { content: RichDoc; isCorrect: boolean; fixedPosition: boolean }[];
  expectedAnswer: RichDoc | null;
  answerLines: number | null;
};

export type FieldErrors = Record<string, string>;

export function validateQuestion(raw: unknown): { ok: true; data: CleanQuestion } | { ok: false; errors: FieldErrors } {
  const parsed = questionInputSchema.safeParse(raw);
  const errors: FieldErrors = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const v = parsed.data;

  const statement = sanitizeDoc(v.statement);
  if (isDocEmpty(statement)) errors.statement = "Escreva o enunciado.";

  const badBncc = v.bnccSkills.filter((s) => !BNCC_PATTERN.test(s));
  if (badBncc.length) errors.bnccSkills = `Código fora do formato da BNCC: ${badBncc.join(", ")} (ex.: EF09MA06, EM13MAT101).`;

  let alternatives: CleanQuestion["alternatives"] = [];
  let expectedAnswer: RichDoc | null = null;
  let answerLines: number | null = null;

  if (v.type === "multipla_escolha") {
    alternatives = v.alternatives.map((a) => ({
      content: sanitizeDoc(a.content),
      isCorrect: a.isCorrect,
      fixedPosition: a.fixedPosition,
    }));
    if (alternatives.length < MIN_ALTERNATIVES) errors.alternatives = `Use pelo menos ${MIN_ALTERNATIVES} alternativas.`;
    alternatives.forEach((a, i) => {
      if (isDocEmpty(a.content)) errors[`alternatives.${i}`] = "Preencha esta alternativa.";
    });
    const correct = alternatives.filter((a) => a.isCorrect).length;
    if (correct !== 1) errors.correct = "Marque exatamente uma alternativa correta.";
  } else {
    const ans = v.expectedAnswer == null ? null : sanitizeDoc(v.expectedAnswer);
    expectedAnswer = ans && !isDocEmpty(ans) ? ans : null;
    answerLines = v.answerLines ?? DEFAULT_ANSWER_LINES;
  }

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    data: {
      type: v.type,
      statement,
      statementText: docToPlainText(statement),
      subject: v.subject,
      topic: v.topic,
      difficulty: v.difficulty,
      gradeLevel: v.gradeLevel,
      source: v.source,
      year: v.year,
      tags: v.tags,
      bnccSkills: v.bnccSkills,
      alternatives,
      expectedAnswer,
      answerLines,
    },
  };
}
