import { z } from "zod";
import { isDocEmpty, sanitizeDoc } from "@/lib/rich-text/sanitize";
import { MAX_POINTS } from "./points";
import {
  ANSWER_SHEET_MODES,
  FONT_FAMILIES,
  FONT_SIZES,
  HEADER_MODES,
  MAX_VERSIONS,
  isPagePlacement,
  type AnswerSheetMode,
  type FontFamily,
  type HeaderMode,
} from "./constants";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null));

export const examSettingsSchema = z.object({
  title: z.string().trim().min(1, "Dê um título à prova.").max(150, "Use no máximo 150 caracteres."),
  subject: optionalText(80),
  className: optionalText(80),
  examDate: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
  durationMinutes: z
    .number({ error: "Duração inválida." })
    .int("Duração inválida.")
    .min(1, "Duração inválida.")
    .max(600, "Duração inválida.")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  instructions: optionalText(3000),
  columns: z.union([z.literal(1), z.literal(2)], { error: "Escolha 1 ou 2 colunas." }),
  versionCount: z
    .number({ error: "Número de versões inválido." })
    .int()
    .min(1, "Use pelo menos 1 versão.")
    .max(MAX_VERSIONS, `Use no máximo ${MAX_VERSIONS} versões.`),
  shuffleQuestions: z.boolean(),
  shuffleAlternatives: z.boolean(),
  fontFamily: z.enum(Object.keys(FONT_FAMILIES) as [FontFamily, ...FontFamily[]], { error: "Escolha uma fonte." }),
  fontSize: z
    .number({ error: "Tamanho de fonte inválido." })
    .int("Tamanho de fonte inválido.")
    .refine((n) => (FONT_SIZES as readonly number[]).includes(n), `Use um tamanho de ${FONT_SIZES[0]} a ${FONT_SIZES.at(-1)}.`),
  headerMode: z.enum(Object.keys(HEADER_MODES) as [HeaderMode, ...HeaderMode[]], { error: "Escolha o tipo de cabeçalho." }),
  answerSheet: z.enum(Object.keys(ANSWER_SHEET_MODES) as [AnswerSheetMode, ...AnswerSheetMode[]], {
    error: "Escolha onde fica a folha de respostas.",
  }),
  duplex: z.boolean(),
});

export type ExamSettings = z.output<typeof examSettingsSchema>;
export type ExamSettingsInput = z.input<typeof examSettingsSchema>;

export function validateExamSettings(raw: unknown) {
  const parsed = examSettingsSchema.safeParse(raw);
  if (parsed.success) return { ok: true as const, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) errors[issue.path.join(".") || "_"] ??= issue.message;
  return { ok: false as const, errors };
}

/** Página extra: onde fica (início ou fim) e o conteúdo, já limpo pela lista branca. */
export function validateExamPage(raw: unknown) {
  const input = (raw && typeof raw === "object" ? raw : {}) as { placement?: unknown; content?: unknown };
  const errors: Record<string, string> = {};
  const placement = input.placement;
  if (!isPagePlacement(placement)) errors.placement = "Escolha se a página vai no início ou no fim da prova.";
  const content = sanitizeDoc(input.content);
  if (isDocEmpty(content)) errors.content = "A página está vazia. Escreva um texto ou insira uma imagem.";
  if (!isPagePlacement(placement) || Object.keys(errors).length) return { ok: false as const, errors };
  return { ok: true as const, data: { placement, content } };
}

const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

/** Valor da prova e valores definidos das questões (null = automática), como a tela envia. */
export const pointsInputSchema = z.object({
  total: z
    .number({ error: "Valor da prova inválido." })
    .gt(0, "O valor da prova precisa ser maior que zero.")
    .max(MAX_POINTS, `O valor da prova pode ser no máximo ${MAX_POINTS}.`)
    .refine(twoDecimals, "Use no máximo 2 casas decimais."),
  values: z.record(
    z.uuid(),
    z
      .number({ error: "Valor inválido." })
      .min(0, "O valor não pode ser negativo.")
      .max(MAX_POINTS, `Cada questão pode valer no máximo ${MAX_POINTS}.`)
      .refine(twoDecimals, "Use no máximo 2 casas decimais.")
      .nullable(),
  ),
});
