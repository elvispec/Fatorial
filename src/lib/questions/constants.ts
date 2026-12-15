export const QUESTION_TYPES = {
  multipla_escolha: "Múltipla escolha",
  discursiva: "Discursiva",
} as const;
export type QuestionType = keyof typeof QUESTION_TYPES;

export const DIFFICULTIES = {
  facil: "Fácil",
  media: "Média",
  dificil: "Difícil",
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;

export const GRADE_LEVELS = [
  "1º ano (EF)",
  "2º ano (EF)",
  "3º ano (EF)",
  "4º ano (EF)",
  "5º ano (EF)",
  "6º ano (EF)",
  "7º ano (EF)",
  "8º ano (EF)",
  "9º ano (EF)",
  "1ª série (EM)",
  "2ª série (EM)",
  "3ª série (EM)",
  "Pré-vestibular",
  "Ensino superior",
] as const;

export const MIN_ALTERNATIVES = 2;
export const MAX_ALTERNATIVES = 6;
export const DEFAULT_ALTERNATIVES = 5;
export const DEFAULT_ANSWER_LINES = 10;

export const altLetter = (i: number) => String.fromCharCode(65 + i);

/**
 * Formato dos códigos de habilidade da BNCC, ex.: EF09MA06, EM13MAT101, EI03EO01.
 * A checagem é só de formato: não confere se o código existe de fato na BNCC.
 */
export const BNCC_PATTERN = /^E[IFM]\d{2}[A-Z]{2,3}\d{2,3}$/;
