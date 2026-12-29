import "server-only";
import { and, asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { alternative, exam, examPage, examQuestion, question } from "@/db/schema";
import { deleteQuestion, duplicateQuestion } from "@/lib/questions/data";
import type { RichDoc } from "@/lib/rich-text/types";
import { MAX_EXAM_QUESTIONS, MAX_EXTRA_PAGES, newSeed, type PagePlacement } from "./constants";
import { COPIED_EXAM_FIELDS, copyTitle, pick } from "./copy";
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

export const isUuid = (id: string) => /^[0-9a-f-]{36}$/.test(id);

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
      pages: { orderBy: [asc(examPage.position)] },
    },
  });
  if (!row) return null;
  const { items, pages, ...rest } = row;
  // Só questões do próprio professor (defesa extra; a inclusão já confere isso).
  const mine = items.filter((i) => i.question.ownerId === ownerId);
  const questions = mine.map((i) => i.question);
  /** Valores definidos pelo professor (as demais questões são automáticas; ver lib/exams/points). */
  const customPoints: Record<string, number> = {};
  for (const i of mine) if (i.points !== null) customPoints[i.questionId] = i.points;
  return {
    ...rest,
    questions,
    customPoints,
    startPages: pages.filter((p) => p.placement === "inicio"),
    endPages: pages.filter((p) => p.placement === "fim"),
  };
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

/**
 * Duplica a prova (ver lib/exams/copy.ts): questões na mesma ordem e com os mesmos valores, páginas
 * extras e configuração; data em branco e sorteio novo. Impressões, folhas corrigidas e ajustes do
 * gabarito ficam só na original. Devolve o id da cópia (null se a prova não é do professor).
 */
export async function duplicateExam(ownerId: string, examId: string): Promise<string | null> {
  if (!isUuid(examId)) return null;
  return db.transaction(async (tx) => {
    const [src] = await tx
      .select()
      .from(exam)
      .where(and(eq(exam.id, examId), eq(exam.ownerId, ownerId)));
    if (!src) return null;
    const [copy] = await tx
      .insert(exam)
      .values({ ...pick(src, COPIED_EXAM_FIELDS), title: copyTitle(src.title), examDate: null, seed: newSeed() })
      .returning({ id: exam.id });
    const items = await tx
      .select({ questionId: examQuestion.questionId, position: examQuestion.position, points: examQuestion.points })
      .from(examQuestion)
      .innerJoin(question, eq(question.id, examQuestion.questionId))
      .where(and(eq(examQuestion.examId, src.id), eq(question.ownerId, ownerId)));
    if (items.length) await tx.insert(examQuestion).values(items.map((i) => ({ ...i, examId: copy.id })));
    const pages = await tx
      .select({ placement: examPage.placement, position: examPage.position, content: examPage.content })
      .from(examPage)
      .where(eq(examPage.examId, src.id));
    if (pages.length) await tx.insert(examPage).values(pages.map((p) => ({ ...p, examId: copy.id })));
    return copy.id;
  });
}

/**
 * "Editar só nesta prova": cria uma cópia da questão no banco e põe a cópia no lugar dela nesta
 * prova (mesma posição e valor). As outras provas continuam com a original. Devolve o id da cópia.
 */
export async function forkExamQuestion(ownerId: string, examId: string, questionId: string): Promise<string | null> {
  if (!isUuid(questionId) || !(await ownsExam(ownerId, examId)) || !(await examHasQuestion(ownerId, examId, questionId))) return null;
  const copyId = await duplicateQuestion(ownerId, questionId);
  if (!copyId) return null;
  const moved = await db
    .update(examQuestion)
    .set({ questionId: copyId })
    .where(and(eq(examQuestion.examId, examId), eq(examQuestion.questionId, questionId)))
    .returning({ questionId: examQuestion.questionId });
  if (!moved.length) {
    // A questão saiu da prova enquanto isso: não deixa a cópia sobrando no banco.
    await deleteQuestion(ownerId, copyId);
    return null;
  }
  await touch(examId);
  return copyId;
}

/** A questão está nesta prova do professor? */
export async function examHasQuestion(ownerId: string, examId: string, questionId: string) {
  if (!isUuid(examId) || !isUuid(questionId)) return false;
  const [row] = await db
    .select({ id: exam.id })
    .from(examQuestion)
    .innerJoin(exam, eq(exam.id, examQuestion.examId))
    .where(and(eq(examQuestion.examId, examId), eq(examQuestion.questionId, questionId), eq(exam.ownerId, ownerId)));
  return !!row;
}

/** Provas do professor que usam a questão, mais recentes primeiro (aviso no editor de questões). */
export async function examsUsingQuestion(ownerId: string, questionId: string) {
  if (!isUuid(questionId)) return [];
  return db
    .select({ id: exam.id, title: exam.title })
    .from(examQuestion)
    .innerJoin(exam, eq(exam.id, examQuestion.examId))
    .where(and(eq(examQuestion.questionId, questionId), eq(exam.ownerId, ownerId)))
    .orderBy(desc(exam.updatedAt));
}

/** Em quantas provas do professor cada questão aparece. */
export async function questionUsage(ownerId: string, questionIds: string[]): Promise<Map<string, number>> {
  if (!questionIds.length) return new Map();
  const rows = await db
    .select({ questionId: examQuestion.questionId, n: count() })
    .from(examQuestion)
    .innerJoin(exam, eq(exam.id, examQuestion.examId))
    .where(and(inArray(examQuestion.questionId, questionIds), eq(exam.ownerId, ownerId)))
    .groupBy(examQuestion.questionId);
  return new Map(rows.map((r) => [r.questionId, r.n]));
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

export type AddQuestionsResult = { added: number; skipped: number } | null;

/**
 * Adiciona questões no fim da prova, até o limite de MAX_EXAM_QUESTIONS. As que não cabem ficam
 * de fora (na ordem recebida) e são contadas em "skipped". Devolve null se a prova não é do professor.
 */
export async function addQuestions(ownerId: string, examId: string, questionIds: string[]): Promise<AddQuestionsResult> {
  if (!(await ownsExam(ownerId, examId))) return null;
  const ids = [...new Set(questionIds.filter(isUuid))];
  if (!ids.length) return { added: 0, skipped: 0 };
  const owned = await db
    .select({ id: question.id })
    .from(question)
    .where(and(eq(question.ownerId, ownerId), inArray(question.id, ids)));
  const ownedSet = new Set(owned.map((q) => q.id));
  const result = await db.transaction(async (tx) => {
    // Trava a prova para que dois cliques ao mesmo tempo não passem do limite.
    await tx.select({ id: exam.id }).from(exam).where(eq(exam.id, examId)).for("update");
    const current = await tx
      .select({ questionId: examQuestion.questionId, position: examQuestion.position })
      .from(examQuestion)
      .where(eq(examQuestion.examId, examId));
    const inExam = new Set(current.map((c) => c.questionId));
    const candidates = ids.filter((id) => ownedSet.has(id) && !inExam.has(id));
    const room = Math.max(0, MAX_EXAM_QUESTIONS - current.length);
    const accepted = candidates.slice(0, room);
    let pos = Math.max(-1, ...current.map((c) => c.position)) + 1;
    const rows = accepted.map((questionId) => ({ examId, questionId, position: pos++ }));
    if (rows.length) await tx.insert(examQuestion).values(rows).onConflictDoNothing();
    return { added: rows.length, skipped: candidates.length - rows.length };
  });
  if (result.added) await touch(examId);
  return result;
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

/**
 * Grava o valor da prova e os valores definidos das questões (null = automática). Só aceita
 * questões que estão na prova. Devolve false se a prova não é do professor.
 */
export async function savePoints(ownerId: string, examId: string, total: number, values: Record<string, number | null>) {
  if (!(await ownsExam(ownerId, examId))) return false;
  await db.transaction(async (tx) => {
    await tx.update(exam).set({ totalPoints: total, updatedAt: new Date() }).where(eq(exam.id, examId));
    const inExam = await tx.select({ questionId: examQuestion.questionId }).from(examQuestion).where(eq(examQuestion.examId, examId));
    for (const { questionId } of inExam) {
      const v = Object.hasOwn(values, questionId) ? values[questionId] : null;
      await tx
        .update(examQuestion)
        .set({ points: v })
        .where(and(eq(examQuestion.examId, examId), eq(examQuestion.questionId, questionId)));
    }
  });
  return true;
}

export async function examQuestionCount(examId: string) {
  const [{ n }] = await db.select({ n: count() }).from(examQuestion).where(eq(examQuestion.examId, examId));
  return n;
}

/* Páginas extras ---------------------------------------------------------------------- */

export type ExtraPage = ExamWithQuestions["startPages"][number];

export async function getExamPage(ownerId: string, examId: string, pageId: string) {
  if (!isUuid(examId) || !isUuid(pageId)) return null;
  const [row] = await db
    .select({ id: examPage.id, placement: examPage.placement, content: examPage.content })
    .from(examPage)
    .innerJoin(exam, eq(exam.id, examPage.examId))
    .where(and(eq(examPage.id, pageId), eq(examPage.examId, examId), eq(exam.ownerId, ownerId)));
  return row ?? null;
}

async function nextPagePosition(examId: string, placement: PagePlacement) {
  const [{ last }] = await db
    .select({ last: max(examPage.position) })
    .from(examPage)
    .where(and(eq(examPage.examId, examId), eq(examPage.placement, placement)));
  return (last ?? -1) + 1;
}

/** Cria uma página no fim do grupo escolhido. Recusa se a prova não é do professor ou se já chegou ao limite. */
export async function createExamPage(ownerId: string, examId: string, placement: PagePlacement, content: RichDoc) {
  if (!(await ownsExam(ownerId, examId))) return { ok: false as const, error: "Prova não encontrada." };
  const [{ n }] = await db.select({ n: count() }).from(examPage).where(eq(examPage.examId, examId));
  if (n >= MAX_EXTRA_PAGES) return { ok: false as const, error: `A prova já tem ${MAX_EXTRA_PAGES} páginas extras, o máximo.` };
  await db.insert(examPage).values({ examId, placement, content, position: await nextPagePosition(examId, placement) });
  await touch(examId);
  return { ok: true as const };
}

/** Atualiza o conteúdo. Se a página mudou de grupo (início ↔ fim), vai para o fim do novo grupo. */
export async function updateExamPage(
  ownerId: string,
  examId: string,
  pageId: string,
  placement: PagePlacement,
  content: RichDoc,
) {
  const current = await getExamPage(ownerId, examId, pageId);
  if (!current) return false;
  const position = current.placement === placement ? undefined : await nextPagePosition(examId, placement);
  await db
    .update(examPage)
    .set({ content, placement, ...(position === undefined ? {} : { position }), updatedAt: new Date() })
    .where(eq(examPage.id, pageId));
  await touch(examId);
  return true;
}

export async function deleteExamPage(ownerId: string, examId: string, pageId: string) {
  if (!(await getExamPage(ownerId, examId, pageId))) return false;
  await db.delete(examPage).where(eq(examPage.id, pageId));
  await touch(examId);
  return true;
}

/** Move a página uma posição para cima (-1) ou para baixo (+1), dentro do mesmo grupo. */
export async function moveExamPage(ownerId: string, examId: string, pageId: string, dir: -1 | 1) {
  const current = await getExamPage(ownerId, examId, pageId);
  if (!current) return false;
  await db.transaction(async (tx) => {
    const items = await tx
      .select({ id: examPage.id })
      .from(examPage)
      .where(and(eq(examPage.examId, examId), eq(examPage.placement, current.placement)))
      .orderBy(asc(examPage.position));
    const i = items.findIndex((it) => it.id === pageId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    for (let k = 0; k < items.length; k++) {
      await tx.update(examPage).set({ position: k }).where(eq(examPage.id, items[k].id));
    }
  });
  await touch(examId);
  return true;
}
