/**
 * Cópia de prova (decisões do Elvis, 27/12/2026): leva as questões (mesma ordem e valores), as
 * páginas extras e a configuração, inclusive a turma; a data fica em branco e o sorteio é novo.
 * Não leva impressões, folhas corrigidas nem ajustes do gabarito (essas tabelas não são copiadas).
 */

/** Colunas da prova que a cópia leva como estão. */
export const COPIED_EXAM_FIELDS = [
  "ownerId",
  "subject",
  "className",
  "durationMinutes",
  "instructions",
  "columns",
  "versionCount",
  "shuffleQuestions",
  "shuffleAlternatives",
  "fontFamily",
  "fontSize",
  "headerMode",
  "answerSheet",
  "duplex",
  "totalPoints",
] as const;

/**
 * Colunas que a cópia não leva como estão, e por quê. Toda coluna nova da prova precisa entrar numa
 * das duas listas (um teste confere).
 */
export const RESET_EXAM_FIELDS = {
  id: "a cópia é outra prova",
  title: "ganha “(cópia)” no fim",
  examDate: "fica em branco: quase sempre muda",
  seed: "sorteio novo, versões diferentes das da original",
  keyAdjustments: "as trocas e anulações valem para as impressões da original",
  createdAt: "data da cópia",
  updatedAt: "data da cópia",
} as const;

export const MAX_EXAM_TITLE = 150;
const SUFFIX = " (cópia)";

/** Título da cópia: "Prova 1 (cópia)", cortando o original se passar do limite. */
export function copyTitle(title: string, max = MAX_EXAM_TITLE) {
  const base = title.trim();
  return base.length + SUFFIX.length <= max ? base + SUFFIX : base.slice(0, max - SUFFIX.length).trimEnd() + SUFFIX;
}

export function pick<T, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) out[k] = obj[k];
  return out;
}
