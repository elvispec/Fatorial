import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { exam, examResult } from "@/db/schema";
import { getExam } from "@/lib/exams/data";
import { hasMissingOrder, keyResolver, loadPrints } from "./data";
import { matchesClass, type ClassFilter } from "./filter";
import { scoreAnswers } from "./key";
import { averageScore, classNamesOf, lastCorrection } from "./summary";

export type OverviewSheet = {
  id: string;
  className: string;
  callNumber: number;
  versionLabel: string;
  correct: number;
  total: number;
  updatedAt: Date;
};

export type OverviewExam = {
  examId: string;
  title: string;
  sheets: OverviewSheet[];
  /** Turmas das folhas mostradas ("" = sem turma). */
  classNames: string[];
  /** Média das porcentagens de acerto (0 a 1). */
  average: number;
  lastCorrection: Date;
};

export type ResultsOverview = {
  exams: OverviewExam[];
  /** Todas as turmas com folhas corrigidas, para o filtro (sem aplicar o filtro). */
  allClassNames: string[];
};

/**
 * Aba "Resultados": todas as provas do professor com folhas corrigidas, mais recentes primeiro,
 * com os acertos calculados agora (gabarito congelado + ajustes), como na página de cada prova.
 */
export async function resultsOverview(ownerId: string, filter: ClassFilter): Promise<ResultsOverview> {
  const rows = await db
    .select({
      id: examResult.id,
      examId: exam.id,
      title: exam.title,
      keyAdjustments: exam.keyAdjustments,
      className: examResult.className,
      callNumber: examResult.callNumber,
      versionLabel: examResult.versionLabel,
      answers: examResult.answers,
      updatedAt: examResult.updatedAt,
      printId: examResult.printId,
    })
    .from(examResult)
    .innerJoin(exam, eq(exam.id, examResult.examId))
    .where(eq(exam.ownerId, ownerId))
    .orderBy(asc(examResult.className), asc(examResult.callNumber));

  const allClassNames = classNamesOf(rows);
  const shown = rows.filter((r) => matchesClass(filter, r.className));
  const prints = await loadPrints(shown.map((r) => r.printId));

  const byExam = new Map<string, typeof shown>();
  for (const r of shown) {
    const list = byExam.get(r.examId) ?? [];
    list.push(r);
    byExam.set(r.examId, list);
  }

  const exams: OverviewExam[] = [];
  for (const [examId, list] of byExam) {
    const adjustments = list[0].keyAdjustments;
    // Impressões antigas sem a ordem das alternativas: só com ajustes é preciso carregar a prova.
    const needsExam =
      Object.keys(adjustments).length > 0 && list.some((r) => {
        const p = prints.get(r.printId);
        return p ? hasMissingOrder(p.snapshot) : false;
      });
    const keyOf = keyResolver(prints, adjustments, needsExam ? await getExam(ownerId, examId) : null);
    const sheets = list.map((r) => {
      const score = scoreAnswers(keyOf(r.printId, r.versionLabel), r.answers);
      return {
        id: r.id,
        className: r.className,
        callNumber: r.callNumber,
        versionLabel: r.versionLabel,
        correct: score.correct,
        total: score.total,
        updatedAt: r.updatedAt,
      };
    });
    exams.push({
      examId,
      title: list[0].title,
      sheets,
      classNames: classNamesOf(sheets),
      average: averageScore(sheets),
      lastCorrection: lastCorrection(sheets) ?? new Date(0),
    });
  }
  exams.sort((a, b) => b.lastCorrection.getTime() - a.lastCorrection.getTime());
  return { exams, allClassNames };
}
