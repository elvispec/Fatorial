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
