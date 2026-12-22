import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { alternative, examResult, question } from "@/db/schema";
import { getExam } from "@/lib/exams/data";
import { planPoints } from "@/lib/exams/points";
import type { PrintSnapshot } from "@/lib/exams/print-snapshot";
import { loadPrints, sheetValues, withOrders } from "@/lib/results/data";
import { classFilterLabel, matchesClass, type ClassFilter } from "@/lib/results/filter";
import { effectiveKey, gradeSheet, scoreAnswers } from "@/lib/results/key";
import { docToPlainText } from "@/lib/rich-text/sanitize";
import type { RichDoc } from "@/lib/rich-text/types";
import {
  classSummaries,
  gradeHistogram,
  gradeStats,
  mostMissed,
  tallyQuestions,
  type ClassSummary,
  type GradeStats,
  type HistogramBin,
  type QuestionTally,
  type SheetItem,
} from "./stats";

export type ReportQuestion = {
  questionId: string;
  /** Número na ordem da montagem da prova (as que saíram da prova vêm depois). */
  number: number;
  /** Ainda está na prova (a folha pode ser de uma impressão anterior a uma mudança). */
  inExam: boolean;
  type: "multipla_escolha" | "discursiva";
  /** null: a questão foi apagada do banco. */
  statement: RichDoc | null;
  excerpt: string;
  /** Alternativas na ordem original (como no banco). */
  alternatives: RichDoc[];
  bnccSkills: string[];
  topic: string | null;
  /** Valor na nota (com os valores atuais da prova); null para questão que saiu da prova. */
  value: number | null;
  tally: QuestionTally | null;
};

export type ReportSheet = {
  className: string;
  callNumber: number;
  versionLabel: string;
  correct: number;
  total: number;
  grade: number;
};

export type VersionMap = {
  code: string;
  versions: string[];
  /** Para cada questão (na ordem da montagem), o número dela em cada versão. */
  rows: { number: number; questionId: string; byVersion: Record<string, number> }[];
};

export type ExamReport = {
  exam: { id: string; title: string; subject: string | null; examDate: string | null; totalPoints: number };
  filterLabel: string;
  filtered: boolean;
  sheets: ReportSheet[];
  stats: GradeStats;
  histogram: HistogramBin[];
  /** Nota máxima das objetivas (maior entre as folhas) e valor das discursivas (correção à mão). */
  maxObjective: number;
  discursiveValue: number;
  averagePercent: number;
  questions: ReportQuestion[];
  mostMissed: ReportQuestion[];
  classes: ClassSummary[] | null;
  versionMaps: VersionMap[];
  /** Há respostas de impressões antigas que não deu para levar às letras do banco. */
  hasUnmapped: boolean;
};

const excerptOf = (doc: RichDoc | null, max = 110) => {
  if (!doc) return "(questão apagada do banco)";
  const text = docToPlainText(doc).replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text || "(sem texto: imagem ou fórmula)";
};

/**
 * Tudo o que o relatório da prova mostra, para as folhas da turma escolhida (ou todas). Null se a
 * prova não é do professor; `sheets` vazio se não há folhas corrigidas com esse filtro.
 */
export async function buildExamReport(ownerId: string, examId: string, filter: ClassFilter): Promise<ExamReport | null> {
  const e = await getExam(ownerId, examId);
  if (!e) return null;

  const rows = (
    await db
      .select({
        className: examResult.className,
        callNumber: examResult.callNumber,
        versionLabel: examResult.versionLabel,
        answers: examResult.answers,
        printId: examResult.printId,
      })
      .from(examResult)
      .where(eq(examResult.examId, e.id))
      .orderBy(asc(examResult.className), asc(examResult.callNumber))
  ).filter((r) => matchesClass(filter, r.className));

  const prints = await loadPrints(rows.map((r) => r.printId));
  // Sempre com a ordem das alternativas: é ela que leva a letra da versão à letra do banco.
  const snapshots = new Map<string, PrintSnapshot>();
  for (const [id, p] of prints) snapshots.set(id, withOrders(p.snapshot, e));

  const sheets: ReportSheet[] = [];
  const sheetItems: SheetItem[][] = [];
  let maxObjective = 0;
  let discursiveValue = 0;
  const usedVersions = new Map<string, Set<string>>();
  for (const r of rows) {
    const items = snapshots.get(r.printId)?.versions.find((v) => v.label === r.versionLabel)?.items ?? [];
    const key = effectiveKey(items, e.keyAdjustments);
    const score = scoreAnswers(key, r.answers);
    const g = gradeSheet(key, score.outcomes, sheetValues(key, e.totalPoints, e.customPoints));
    maxObjective = Math.max(maxObjective, g.maxObjective);
    discursiveValue = Math.max(discursiveValue, g.discursive);
    sheets.push({ className: r.className, callNumber: r.callNumber, versionLabel: r.versionLabel, correct: score.correct, total: score.total, grade: g.grade });
    sheetItems.push(
      items.flatMap((it, i) =>
        it.alternatives === null
          ? []
          : [{ questionId: it.questionId, answer: r.answers[i] ?? null, outcome: score.outcomes[i], correct: key[i].correct, annulled: key[i].annulled, order: it.order }],
      ),
    );
    const set = usedVersions.get(r.printId) ?? new Set<string>();
    set.add(r.versionLabel);
    usedVersions.set(r.printId, set);
  }

  const stats = gradeStats(sheets.map((s) => s.grade));
  // Questões: as da prova, na ordem da montagem; depois as que só existem nas impressões.
  const printedIds = [...new Set([...snapshots.values()].flatMap((s) => s.versions.flatMap((v) => v.items.map((it) => it.questionId))))];
  const missingIds = printedIds.filter((id) => !e.questions.some((q) => q.id === id));
  const extra = missingIds.length
    ? await db.query.question.findMany({
        where: and(eq(question.ownerId, ownerId), inArray(question.id, missingIds)),
        with: { alternatives: { orderBy: [asc(alternative.position)] } },
      })
    : [];
  const plan = planPoints(
    e.questions.map((q) => q.id),
    e.totalPoints,
    e.customPoints,
  );
  const altCount = new Map<string, number>();
  for (const q of [...e.questions, ...extra]) altCount.set(q.id, q.alternatives.length);
  const tallies = tallyQuestions(sheetItems, (id) => altCount.get(id) ?? 0);

  const questions: ReportQuestion[] = e.questions.map((q, i) => ({
    questionId: q.id,
    number: i + 1,
    inExam: true,
    type: q.type,
    statement: q.statement,
    excerpt: excerptOf(q.statement),
    alternatives: q.alternatives.map((a) => a.content),
    bnccSkills: q.bnccSkills,
    topic: q.topic,
    value: plan.values.get(q.id) ?? null,
    tally: tallies.get(q.id) ?? null,
  }));
  for (const id of missingIds) {
    if (!tallies.has(id)) continue;
    const q = extra.find((x) => x.id === id);
    questions.push({
      questionId: id,
      number: questions.length + 1,
      inExam: false,
      type: q?.type ?? "multipla_escolha",
      statement: q?.statement ?? null,
      excerpt: excerptOf(q?.statement ?? null),
      alternatives: q?.alternatives.map((a) => a.content) ?? [],
      bnccSkills: q?.bnccSkills ?? [],
      topic: q?.topic ?? null,
      value: null,
      tally: tallies.get(id) ?? null,
    });
  }

  const byId = new Map(questions.map((q) => [q.questionId, q]));
  const missed = mostMissed(
    questions.flatMap((q) => (q.tally ? [q.tally] : [])),
    3,
    (t) => byId.get(t.questionId)?.number ?? 0,
  ).flatMap((t) => byId.get(t.questionId) ?? []);

  const versionMaps: VersionMap[] = [...usedVersions.entries()].map(([printId, labels]) => {
    const snapshot = snapshots.get(printId) ?? { versions: [] };
    const versions = [...labels].sort();
    return {
      code: prints.get(printId)?.code ?? "",
      versions,
      rows: questions
        .map((q) => {
          const byVersion: Record<string, number> = {};
          for (const label of versions) {
            const it = snapshot.versions.find((v) => v.label === label)?.items.find((x) => x.questionId === q.questionId);
            if (it) byVersion[label] = it.number;
          }
          return { number: q.number, questionId: q.questionId, byVersion };
        })
        .filter((row) => Object.keys(row.byVersion).length > 0),
    };
  });

  const classes = filter.kind === "todas" ? classSummaries(sheets) : null;
  return {
    exam: { id: e.id, title: e.title, subject: e.subject, examDate: e.examDate, totalPoints: e.totalPoints },
    filterLabel: classFilterLabel(filter),
    filtered: filter.kind !== "todas",
    sheets,
    stats: stats ?? { n: 0, min: 0, max: 0, range: 0, mean: 0, sd: 0 },
    histogram: gradeHistogram(
      sheets.map((s) => s.grade),
      maxObjective,
    ),
    maxObjective,
    discursiveValue,
    averagePercent: sheets.length ? sheets.reduce((a, s) => a + (s.total ? s.correct / s.total : 0), 0) / sheets.length : 0,
    questions,
    mostMissed: missed,
    classes: classes && classes.length > 1 ? classes : null,
    versionMaps,
    hasUnmapped: questions.some((q) => (q.tally?.unmapped ?? 0) > 0),
  };
}

/** Há folhas corrigidas desta prova com o filtro? (para não abrir o Chrome à toa) */
export async function hasReportSheets(examId: string, filter: ClassFilter): Promise<boolean> {
  const rows = await db.select({ className: examResult.className }).from(examResult).where(eq(examResult.examId, examId));
  return rows.some((r) => matchesClass(filter, r.className));
}
