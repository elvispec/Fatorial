import "server-only";
import { and, arrayContains, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { alternative, question } from "@/db/schema";
import type { CleanQuestion } from "./validation";

export const PAGE_SIZE = 20;

export type QuestionFilters = {
  q?: string;
  type?: string;
  subject?: string;
  topic?: string;
  difficulty?: string;
  gradeLevel?: string;
  tag?: string;
  bncc?: string;
  page?: number;
};

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Todas as consultas recebem o id do professor e filtram por ele:
 * cada banco de questões é privado.
 */
export async function listQuestions(ownerId: string, f: QuestionFilters) {
  const where: SQL[] = [eq(question.ownerId, ownerId)];
  if (f.q?.trim()) {
    const term = `%${escapeLike(f.q.trim())}%`;
    where.push(
      or(
        ilike(question.statementText, term),
        ilike(question.subject, term),
        ilike(question.topic, term),
        ilike(question.source, term),
      )!,
    );
  }
  if (f.type === "multipla_escolha" || f.type === "discursiva") where.push(eq(question.type, f.type));
  if (f.difficulty === "facil" || f.difficulty === "media" || f.difficulty === "dificil")
    where.push(eq(question.difficulty, f.difficulty));
  if (f.subject) where.push(eq(question.subject, f.subject));
  if (f.topic) where.push(eq(question.topic, f.topic));
  if (f.gradeLevel) where.push(eq(question.gradeLevel, f.gradeLevel));
  if (f.tag) where.push(arrayContains(question.tags, [f.tag]));
  if (f.bncc) where.push(arrayContains(question.bnccSkills, [f.bncc.toUpperCase()]));

  const page = Math.max(1, f.page ?? 1);
  const cond = and(...where);
  const [rows, [{ total }]] = await Promise.all([
    db.query.question.findMany({
      where: cond,
      orderBy: [desc(question.updatedAt)],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      with: { alternatives: { orderBy: [asc(alternative.position)] } },
    }),
    db.select({ total: count() }).from(question).where(cond),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getQuestion(ownerId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const row = await db.query.question.findFirst({
    where: and(eq(question.id, id), eq(question.ownerId, ownerId)),
    with: { alternatives: { orderBy: [asc(alternative.position)] } },
  });
  return row ?? null;
}

export type QuestionWithAlternatives = NonNullable<Awaited<ReturnType<typeof getQuestion>>>;

/** Valores já usados pelo professor, para sugerir nos campos e nos filtros. */
export async function getFacets(ownerId: string) {
  const distinctCol = async (col: typeof question.subject | typeof question.topic) =>
    (
      await db
        .selectDistinct({ v: col })
        .from(question)
        .where(and(eq(question.ownerId, ownerId), sql`${col} is not null`))
        .orderBy(asc(col))
    ).map((r) => r.v as string);
  const unnest = async (col: typeof question.tags | typeof question.bnccSkills) => {
    const res = await db.execute<{ v: string }>(
      sql`select distinct unnest(${col}) as v from ${question} where ${question.ownerId} = ${ownerId} order by 1`,
    );
    return res.rows.map((r) => r.v);
  };
  const [subjects, topics, tags, bncc] = await Promise.all([
    distinctCol(question.subject),
    distinctCol(question.topic),
    unnest(question.tags),
    unnest(question.bnccSkills),
  ]);
  return { subjects, topics, tags, bncc };
}

function columns(q: CleanQuestion) {
  const { alternatives: _alts, ...rest } = q;
  void _alts;
  return rest;
}

export async function createQuestion(ownerId: string, q: CleanQuestion) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(question)
      .values({ ...columns(q), ownerId })
      .returning({ id: question.id });
    if (q.alternatives.length) {
      await tx.insert(alternative).values(
        q.alternatives.map((a, i) => ({
          questionId: row.id,
          position: i,
          content: a.content,
          isCorrect: a.isCorrect,
          fixedPosition: a.fixedPosition,
        })),
      );
    }
    return row.id;
  });
}

export async function updateQuestion(ownerId: string, id: string, q: CleanQuestion) {
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(question)
      .set({ ...columns(q), updatedAt: new Date() })
      .where(and(eq(question.id, id), eq(question.ownerId, ownerId)))
      .returning({ id: question.id });
    if (!updated.length) return false;
    // As alternativas são regravadas por inteiro: a ordem e a correta podem ter mudado.
    await tx.delete(alternative).where(eq(alternative.questionId, id));
    if (q.alternatives.length) {
      await tx.insert(alternative).values(
        q.alternatives.map((a, i) => ({
          questionId: id,
          position: i,
          content: a.content,
          isCorrect: a.isCorrect,
          fixedPosition: a.fixedPosition,
        })),
      );
    }
    return true;
  });
}

export async function deleteQuestion(ownerId: string, id: string) {
  const res = await db
    .delete(question)
    .where(and(eq(question.id, id), eq(question.ownerId, ownerId)))
    .returning({ id: question.id });
  return res.length > 0;
}

export async function duplicateQuestion(ownerId: string, id: string) {
  const src = await getQuestion(ownerId, id);
  if (!src) return null;
  return createQuestion(ownerId, {
    type: src.type,
    statement: src.statement,
    statementText: src.statementText,
    subject: src.subject,
    topic: src.topic,
    difficulty: src.difficulty,
    gradeLevel: src.gradeLevel,
    source: src.source,
    year: src.year,
    tags: src.tags,
    bnccSkills: src.bnccSkills,
    alternatives: src.alternatives.map((a) => ({ content: a.content, isCorrect: a.isCorrect, fixedPosition: a.fixedPosition })),
    expectedAnswer: src.expectedAnswer,
    answerLines: src.answerLines,
  });
}
