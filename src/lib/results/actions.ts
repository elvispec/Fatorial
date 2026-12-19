"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizePrintCode } from "@/lib/omr/payload";
import { requireUser } from "@/lib/session";
import * as data from "./data";
import { saveResultsSchema } from "./validation";

export type LookupResult = { ok: true; print: data.CorrectionPrint } | { ok: false; error: string };

/** Gabarito da impressão pelo código do QR Code (ou digitado). Só encontra provas do professor. */
export async function lookupPrintAction(code: string): Promise<LookupResult> {
  const user = await requireUser();
  const normalized = normalizePrintCode(typeof code === "string" ? code : "");
  if (!normalized) return { ok: false, error: "Código inválido: são 8 letras e números, como aparece abaixo do QR Code." };
  const print = await data.getPrintForCorrection(user.id, normalized);
  if (!print) return { ok: false, error: `O código ${normalized} não foi encontrado entre as suas provas.` };
  return { ok: true, print };
}

export type SaveResultsResponse = { ok: true; outcomes: data.SaveOutcome[] } | { ok: false; error: string };

export async function saveResultsAction(input: unknown): Promise<SaveResultsResponse> {
  const user = await requireUser();
  const parsed = saveResultsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const { outcomes, examIds } = await data.saveResults(user.id, parsed.data);
  for (const id of examIds) revalidatePath(`/provas/${id}`);
  return { ok: true, outcomes };
}

const uuid = z.uuid();

export async function deleteResultAction(examId: string, resultId: string): Promise<boolean> {
  const user = await requireUser();
  if (!uuid.safeParse(examId).success || !uuid.safeParse(resultId).success) return false;
  const deleted = await data.deleteResult(user.id, examId, resultId);
  revalidatePath(`/provas/${examId}`);
  return deleted;
}

const adjustInput = z.object({
  examId: z.uuid(),
  code: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{8}$/),
  versionLabel: z.string().regex(/^[A-T]$/),
  number: z.number().int().min(1).max(200),
  value: z.union([z.literal("anular"), z.literal("restaurar"), z.number().int().min(0).max(5)]),
});

/** Troca a resposta certa, anula ou devolve ao gabarito impresso uma questão (vale para todas as folhas). */
export async function adjustKeyAction(input: unknown): Promise<data.AdjustResult> {
  const user = await requireUser();
  const parsed = adjustInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Escolha a versão, a questão e a nova resposta." };
  const { examId, code, versionLabel, number, value } = parsed.data;
  const res = await data.adjustKey(user.id, examId, code, versionLabel, number, value);
  revalidatePath(`/provas/${examId}`);
  return res;
}

/** Desfaz o ajuste de uma questão (inclusive de uma que já saiu da prova). */
export async function undoAdjustmentAction(examId: string, questionId: string) {
  const user = await requireUser();
  if (!uuid.safeParse(examId).success || !uuid.safeParse(questionId).success) return;
  await data.setAdjustment(user.id, examId, questionId, null);
  revalidatePath(`/provas/${examId}`);
}
