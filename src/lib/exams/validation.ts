import { z } from "zod";
import { MAX_VERSIONS } from "./constants";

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
