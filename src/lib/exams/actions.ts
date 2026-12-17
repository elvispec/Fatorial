"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import * as data from "./data";
import { validateExamSettings } from "./validation";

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

export async function addQuestionsAction(examId: string, questionIds: string[]) {
  const user = await requireUser();
  await data.addQuestions(user.id, examId, questionIds);
  revalidatePath(`/provas/${examId}`);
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
