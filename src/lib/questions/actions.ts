"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { examHasQuestion } from "@/lib/exams/data";
import { requireUser } from "@/lib/session";
import * as data from "./data";
import { validateQuestion, type FieldErrors } from "./validation";

export type SaveResult = { ok: false; errors: FieldErrors } | undefined;

/**
 * Cria (id = null) ou atualiza uma questão. Em caso de sucesso, redireciona para a questão, ou de
 * volta para a prova quando a edição foi aberta da página dela (`returnExamId`).
 */
export async function saveQuestion(id: string | null, input: unknown, returnExamId: string | null = null): Promise<SaveResult> {
  const user = await requireUser();
  const result = validateQuestion(input);
  if (!result.ok) return { ok: false, errors: result.errors };

  let targetId = id;
  if (id) {
    const found = await data.updateQuestion(user.id, id, result.data);
    if (!found) return { ok: false, errors: { _: "Questão não encontrada." } };
  } else {
    targetId = await data.createQuestion(user.id, result.data);
  }
  revalidatePath("/questoes");
  if (id && returnExamId && (await examHasQuestion(user.id, returnExamId, id))) {
    revalidatePath(`/provas/${returnExamId}`);
    redirect(`/provas/${returnExamId}#questao-${id}`);
  }
  redirect(`/questoes/${targetId}`);
}

export async function deleteQuestionAction(id: string) {
  const user = await requireUser();
  await data.deleteQuestion(user.id, id);
  revalidatePath("/questoes");
  redirect("/questoes");
}

export async function duplicateQuestionAction(id: string) {
  const user = await requireUser();
  const newId = await data.duplicateQuestion(user.id, id);
  if (!newId) redirect("/questoes");
  revalidatePath("/questoes");
  redirect(`/questoes/${newId}/editar`);
}
