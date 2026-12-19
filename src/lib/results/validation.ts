import { z } from "zod";
import { MAX_SHEET_QUESTIONS } from "@/lib/answer-sheet/layout";

export const MAX_CLASS_NAME = 40;
/** Folhas por envio (um PDF de copiadora com mais de uma turma cabe com folga). */
export const MAX_SHEETS_PER_SAVE = 200;

export const CONFLICT_CHOICES = ["perguntar", "substituir", "manter"] as const;
export type ConflictChoice = (typeof CONFLICT_CHOICES)[number];

export const sheetResultSchema = z.object({
  code: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{8}$/, "Código de impressão inválido."),
  version: z.string().regex(/^[A-T]$/, "Versão inválida."),
  className: z.string().trim().max(MAX_CLASS_NAME, `Use no máximo ${MAX_CLASS_NAME} caracteres na turma.`),
  callNumber: z.number().int().min(1, "Informe o nº da chamada (1 a 99).").max(99, "Informe o nº da chamada (1 a 99)."),
  answers: z.array(z.union([z.string().regex(/^([A-F]|\*|)$/), z.null()])).max(MAX_SHEET_QUESTIONS),
  adjusted: z.array(z.number().int().min(1).max(MAX_SHEET_QUESTIONS)).max(MAX_SHEET_QUESTIONS),
  callNumberAdjusted: z.boolean(),
  source: z.enum(["arquivo", "camera"]),
  /** O que fazer se o nº já foi corrigido nesta prova e turma. */
  onConflict: z.enum(CONFLICT_CHOICES),
});

export type SheetResultInput = z.infer<typeof sheetResultSchema>;

export const saveResultsSchema = z.array(sheetResultSchema).min(1).max(MAX_SHEETS_PER_SAVE);
