"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { MAX_EXAM_QUESTIONS } from "./constants";
import * as data from "./data";
import { planPoints, pointsProblem } from "./points";
import { pointsInputSchema, validateExamPage, validateExamSettings } from "./validation";

export type ExamSaveResult = { ok: false; errors: Record<string, string> } | { ok: true } | undefined;

/** Cria (id = null) ou atualiza os dados e a configuração de uma prova. */
export async function saveExam(id: string | null, input: unknown): Promise<ExamSaveResult> {
  const user = await requireUser();
  const res = validateExamSettings(input);
  if (!res.ok) return { ok: false, errors: res.errors };
  if (id) {
    const found = await data.updateExam(user.id, id, res.data);
    if (!found) return { ok: false, errors: { _: "Prova não encontrada." } };
    revalidatePath(`/provas/${id}`);
    revalidatePath("/provas");
    return { ok: true };
  }
  const newId = await data.createExam(user.id, res.data);
  revalidatePath("/provas");
  redirect(`/provas/${newId}`);
}

/** Devolve uma mensagem quando parte das questões não coube (limite de questões por prova). */
export async function addQuestionsAction(examId: string, questionIds: string[]): Promise<string | null> {
  const user = await requireUser();
  const res = await data.addQuestions(user.id, examId, questionIds);
  revalidatePath(`/provas/${examId}`);
  if (!res || res.skipped === 0) return null;
  const limit = `A prova chegou ao limite de ${MAX_EXAM_QUESTIONS} questões`;
  return res.added === 0
    ? `${limit}. Remova alguma para adicionar outra.`
    : `${limit}: ${res.added === 1 ? "entrou 1 questão" : `entraram ${res.added} questões`} e ${res.skipped === 1 ? "1 ficou" : `${res.skipped} ficaram`} de fora.`;
}

export async function removeQuestionAction(examId: string, questionId: string) {
  const user = await requireUser();
  await data.removeQuestion(user.id, examId, questionId);
  revalidatePath(`/provas/${examId}`);
}

export async function moveQuestionAction(examId: string, questionId: string, dir: -1 | 1) {
  const user = await requireUser();
  await data.moveQuestion(user.id, examId, questionId, dir === -1 ? -1 : 1);
  revalidatePath(`/provas/${examId}`);
}

export async function reshuffleAction(examId: string) {
  const user = await requireUser();
  await data.reshuffleExam(user.id, examId);
  revalidatePath(`/provas/${examId}`);
}

export async function deleteExamAction(examId: string) {
  const user = await requireUser();
  await data.deleteExam(user.id, examId);
  revalidatePath("/provas");
  redirect("/provas");
}

/** Cria (pageId = null) ou atualiza uma página extra e volta para a prova. */
export async function saveExamPageAction(examId: string, pageId: string | null, input: unknown): Promise<ExamSaveResult> {
  const user = await requireUser();
  const res = validateExamPage(input);
  if (!res.ok) return { ok: false, errors: res.errors };
  if (pageId) {
    const found = await data.updateExamPage(user.id, examId, pageId, res.data.placement, res.data.content);
    if (!found) return { ok: false, errors: { _: "Página não encontrada." } };
  } else {
    const created = await data.createExamPage(user.id, examId, res.data.placement, res.data.content);
    if (!created.ok) return { ok: false, errors: { _: created.error } };
  }
  revalidatePath(`/provas/${examId}`);
  redirect(`/provas/${examId}#paginas`);
}

export async function deleteExamPageAction(examId: string, pageId: string) {
  const user = await requireUser();
  await data.deleteExamPage(user.id, examId, pageId);
  revalidatePath(`/provas/${examId}`);
}

export async function moveExamPageAction(examId: string, pageId: string, dir: -1 | 1) {
  const user = await requireUser();
  await data.moveExamPage(user.id, examId, pageId, dir === -1 ? -1 : 1);
  revalidatePath(`/provas/${examId}`);
}

export type SavePointsResult = { ok: true } | { ok: false; error: string };

/** Valor da prova e valores das questões. A soma precisa fechar com o valor da prova. */
export async function savePointsAction(examId: string, input: unknown): Promise<SavePointsResult> {
  const user = await requireUser();
  const parsed = pointsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Valores inválidos." };
  const e = await data.getExam(user.id, examId);
  if (!e) return { ok: false, error: "Prova não encontrada." };
  const custom: Record<string, number> = {};
  for (const [id, v] of Object.entries(parsed.data.values)) if (v !== null) custom[id] = v;
  const problem = pointsProblem(planPoints(e.questions.map((q) => q.id), parsed.data.total, custom));
  if (problem) return { ok: false, error: problem };
  await data.savePoints(user.id, examId, parsed.data.total, parsed.data.values);
  revalidatePath(`/provas/${examId}`);
  revalidatePath("/resultados");
  return { ok: true };
}

/** Duplica a prova e abre a cópia (com o aviso para conferir título, turma e data). */
export async function duplicateExamAction(examId: string) {
  const user = await requireUser();
  const copyId = await data.duplicateExam(user.id, examId);
  if (!copyId) redirect("/provas");
  revalidatePath("/provas");
  redirect(`/provas/${copyId}?copia=1`);
}

/** "Editar só nesta prova": cria a cópia da questão, põe na prova e abre a edição dela. */
export async function forkExamQuestionAction(examId: string, questionId: string) {
  const user = await requireUser();
  if (!data.isUuid(examId)) redirect("/provas");
  const copyId = await data.forkExamQuestion(user.id, examId, questionId);
  if (!copyId) redirect(`/provas/${examId}`);
  revalidatePath(`/provas/${examId}`);
  revalidatePath("/questoes");
  redirect(`/questoes/${copyId}/editar?prova=${examId}`);
}
