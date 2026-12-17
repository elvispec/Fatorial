import "server-only";
import { and, asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { alternative, exam, examQuestion, question } from "@/db/schema";
import { newSeed } from "./constants";
import { buildVersions } from "./shuffle";
import type { ExamSettings } from "./validation";

/** Todas as funções recebem o id do professor e só mexem nas provas dele. */

export async function listExams(ownerId: string) {
  return db
    .select({
      id: exam.id,
      title: exam.title,
      subject: exam.subject,
      className: exam.className,
      examDate: exam.examDate,
      versionCount: exam.versionCount,
      updatedAt: exam.updatedAt,
      questionCount: sql<number>`(select count(*)::int from ${examQuestion} where ${examQuestion.examId} = ${exam.id})`,
    })
    .from(exam)
    .where(eq(exam.ownerId, ownerId))
    .orderBy(desc(exam.updatedAt));
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** Prova com as questões na ordem escolhida (e as alternativas na ordem original). */
export async function getExam(ownerId: string, id: string) {
  if (!isUuid(id)) return null;
  const row = await db.query.exam.findFirst({
    where: and(eq(exam.id, id), eq(exam.ownerId, ownerId)),
    with: {
      items: {
        orderBy: [asc(examQuestion.position)],
        with: { question: { with: { alternatives: { orderBy: [asc(alternative.position)] } } } },
      },
    },
  });
  if (!row) return null;
  const { items, ...rest } = row;
  // Só questões do próprio professor (defesa extra; a inclusão já confere isso).
  const questions = items.map((i) => i.question).filter((q) => q.ownerId === ownerId);
  return { ...rest, questions };
}

export type ExamWithQuestions = NonNullable<Awaited<ReturnType<typeof getExam>>>;
export type ExamQuestion = ExamWithQuestions["questions"][number];

export function examVersions(e: ExamWithQuestions) {
  return buildVersions(e.questions, {
    seed: e.seed,
    versionCount: e.versionCount,
    shuffleQuestions: e.shuffleQuestions,
    shuffleAlternatives: e.shuffleAlternatives,
  });
}

export async function createExam(ownerId: string, s: ExamSettings) {
  const [row] = await db
    .insert(exam)
    .values({ ...s, ownerId, seed: newSeed() })
    .returning({ id: exam.id });
  return row.id;
}

export async function updateExam(ownerId: string, id: string, s: ExamSettings) {
  const res = await db
    .update(exam)
    .set({ ...s, updatedAt: new Date() })
    .where(and(eq(exam.id, id), eq(exam.ownerId, ownerId)))
    .returning({ id: exam.id });
  return res.length > 0;
}

export async function reshuffleExam(ownerId: string, id: string) {
  const res = await db
    .update(exam)
    .set({ seed: newSeed(), updatedAt: new Date() })
    .where(and(eq(exam.id, id), eq(exam.ownerId, ownerId)))
    .returning({ id: exam.id });
  return res.length > 0;
}

export async function deleteExam(ownerId: string, id: string) {
  await db.delete(exam).where(and(eq(exam.id, id), eq(exam.ownerId, ownerId)));
}

async function ownsExam(ownerId: string, examId: string) {
  if (!isUuid(examId)) return false;
  const [row] = await db
    .select({ id: exam.id })
    .from(exam)
    .where(and(eq(exam.id, examId), eq(exam.ownerId, ownerId)));
  return !!row;
}

async function touch(examId: string) {
  await db.update(exam).set({ updatedAt: new Date() }).where(eq(exam.id, examId));
}

export async function addQuestions(ownerId: string, examId: string, questionIds: string[]) {
  if (!(await ownsExam(ownerId, examId))) return false;
  const ids = questionIds.filter(isUuid);
  if (!ids.length) return true;
  const owned = await db
    .select({ id: question.id })
    .from(question)
    .where(and(eq(question.ownerId, ownerId), inArray(question.id, ids)));
  const ownedSet = new Set(owned.map((q) => q.id));
  const [{ last }] = await db
    .select({ last: max(examQuestion.position) })
    .from(examQuestion)
    .where(eq(examQuestion.examId, examId));
  let pos = (last ?? -1) + 1;
  const rows = ids.filter((id) => ownedSet.has(id)).map((questionId) => ({ examId, questionId, position: pos++ }));
  if (rows.length) await db.insert(examQuestion).values(rows).onConflictDoNothing();
  await touch(examId);
  return true;
}

export async function removeQuestion(ownerId: string, examId: string, questionId: string) {
  if (!(await ownsExam(ownerId, examId))) return false;
  await db.delete(examQuestion).where(and(eq(examQuestion.examId, examId), eq(examQuestion.questionId, questionId)));
  await touch(examId);
  return true;
}

/** Move uma questão uma posição para cima (-1) ou para baixo (+1). */
export async function moveQuestion(ownerId: string, examId: string, questionId: string, dir: -1 | 1) {
  if (!(await ownsExam(ownerId, examId))) return false;
  await db.transaction(async (tx) => {
    const items = await tx
      .select({ questionId: examQuestion.questionId })
      .from(examQuestion)
      .where(eq(examQuestion.examId, examId))
      .orderBy(asc(examQuestion.position));
    const i = items.findIndex((it) => it.questionId === questionId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    // Regrava as posições de 0 a n-1 (a lista é pequena).
    for (let k = 0; k < items.length; k++) {
      await tx
        .update(examQuestion)
        .set({ position: k })
        .where(and(eq(examQuestion.examId, examId), eq(examQuestion.questionId, items[k].questionId)));
    }
  });
  await touch(examId);
  return true;
}

export async function examQuestionCount(examId: string) {
  const [{ n }] = await db.select({ n: count() }).from(examQuestion).where(eq(examQuestion.examId, examId));
  return n;
}
