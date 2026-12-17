import {
  DEFAULT_ALTERNATIVES,
  DEFAULT_ANSWER_LINES,
  type Difficulty,
  type QuestionType,
} from "./constants";
import type { QuestionWithAlternatives } from "./data";
import { emptyDoc, type RichDoc } from "@/lib/rich-text/types";

export type QuestionFormValues = {
  type: QuestionType;
  statement: RichDoc;
  alternatives: { content: RichDoc; isCorrect: boolean; fixedPosition: boolean }[];
  expectedAnswer: RichDoc | null;
  answerLines: number | null;
  subject: string | null;
  topic: string | null;
  difficulty: Difficulty | null;
  gradeLevel: string | null;
  source: string | null;
  year: number | null;
  tags: string[];
  bnccSkills: string[];
};

export const blankQuestion = (): QuestionFormValues => ({
  type: "multipla_escolha",
  statement: emptyDoc(),
  alternatives: Array.from({ length: DEFAULT_ALTERNATIVES }, () => ({ content: emptyDoc(), isCorrect: false, fixedPosition: false })),
  expectedAnswer: null,
  answerLines: DEFAULT_ANSWER_LINES,
  subject: null,
  topic: null,
  difficulty: null,
  gradeLevel: null,
  source: null,
  year: null,
  tags: [],
  bnccSkills: [],
});

export function toFormValues(q: QuestionWithAlternatives): QuestionFormValues {
  return {
    type: q.type,
    statement: q.statement,
    alternatives: q.alternatives.map((a) => ({ content: a.content, isCorrect: a.isCorrect, fixedPosition: a.fixedPosition })),
    expectedAnswer: q.expectedAnswer,
    answerLines: q.answerLines,
    subject: q.subject,
    topic: q.topic,
    difficulty: q.difficulty,
    gradeLevel: q.gradeLevel,
    source: q.source,
    year: q.year,
    tags: q.tags,
    bnccSkills: q.bnccSkills,
  };
}

/**
 * Questão em branco que herda a classificação de outra (para cadastrar várias em sequência):
 * tipo, número de alternativas, linhas de resposta, disciplina, assunto, série, fonte, ano e etiquetas.
 * Dificuldade e habilidades da BNCC ficam em branco, porque costumam mudar de uma questão para outra.
 */
export function blankQuestionFrom(q: QuestionWithAlternatives): QuestionFormValues {
  const blank = blankQuestion();
  return {
    ...blank,
    type: q.type,
    alternatives:
      q.type === "multipla_escolha" && q.alternatives.length >= 2
        ? q.alternatives.map(() => ({ content: emptyDoc(), isCorrect: false, fixedPosition: false }))
        : blank.alternatives,
    answerLines: q.answerLines ?? blank.answerLines,
    subject: q.subject,
    topic: q.topic,
    gradeLevel: q.gradeLevel,
    source: q.source,
    year: q.year,
    tags: q.tags,
  };
}
