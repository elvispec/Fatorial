export const MAX_VERSIONS = 20;

/** A, B, C, … T (até 20 versões). */
export const versionLabel = (i: number) => String.fromCharCode(65 + i);

export const newSeed = () => Math.floor(Math.random() * 2_147_483_647);

/**
 * Fontes do PDF. Arial e Times New Roman são da Microsoft e não existem no servidor,
 * então o PDF usa Arimo e Tinos, gratuitas e com as mesmas medidas (ver lib/pdf/fonts).
 */
export const FONT_FAMILIES = {
  arial: "Arial",
  times: "Times New Roman",
} as const;
export type FontFamily = keyof typeof FONT_FAMILIES;
export const DEFAULT_FONT_FAMILY: FontFamily = "arial";

/** Tamanhos de fonte do PDF, em pontos. */
export const FONT_SIZES = [9, 10, 11, 12, 13] as const;
export const DEFAULT_FONT_SIZE = 11;

export const HEADER_MODES = {
  completo: "Completo",
  titulo: "Só o título",
  nenhum: "Sem cabeçalho",
} as const;
export type HeaderMode = keyof typeof HEADER_MODES;
export const HEADER_MODE_HINTS: Record<HeaderMode, string> = {
  completo: "Título, dados da prova, campos de nome, número e turma, e a versão.",
  titulo: "Título, dados da prova e versão, sem campos para o aluno.",
  nenhum: "Nada no topo. A versão (A, B…) continua no rodapé.",
};

/** Limite de questões por prova (cabe numa folha de respostas). */
export const MAX_EXAM_QUESTIONS = 90;

export const ANSWER_SHEET_MODES = {
  inicio: "No início",
  fim: "No fim",
  nenhuma: "Sem folha",
} as const;
export type AnswerSheetMode = keyof typeof ANSWER_SHEET_MODES;
export const ANSWER_SHEET_HINTS: Record<AnswerSheetMode, string> = {
  inicio: "Primeira folha de cada versão, com o QR Code e as bolinhas para a correção automática.",
  fim: "Última folha de cada versão, para o aluno destacar e entregar.",
  nenhuma: "Sem folha de respostas (e sem QR Code). Útil para listas de exercícios.",
};

export const PAGE_PLACEMENTS = {
  inicio: "Início",
  fim: "Fim",
} as const;
export type PagePlacement = keyof typeof PAGE_PLACEMENTS;
export const MAX_EXTRA_PAGES = 30;

// Object.hasOwn, e não "in": com "in", valores como "constructor" passariam pelo teste.
export const isFontFamily = (v: unknown): v is FontFamily => typeof v === "string" && Object.hasOwn(FONT_FAMILIES, v);
export const isHeaderMode = (v: unknown): v is HeaderMode => typeof v === "string" && Object.hasOwn(HEADER_MODES, v);
export const isPagePlacement = (v: unknown): v is PagePlacement =>
  typeof v === "string" && Object.hasOwn(PAGE_PLACEMENTS, v);
export const isAnswerSheetMode = (v: unknown): v is AnswerSheetMode =>
  typeof v === "string" && Object.hasOwn(ANSWER_SHEET_MODES, v);
