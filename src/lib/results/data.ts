import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { exam, examPrint, examResult } from "@/db/schema";
import { examVersions, getExam, type ExamWithQuestions } from "@/lib/exams/data";
import { planPoints } from "@/lib/exams/points";
import type { PrintSnapshot } from "@/lib/exams/print-snapshot";
import { docToPlainText } from "@/lib/rich-text/sanitize";
import {
  effectiveKey,
  gradeSheet,
  indexOfLetter,
  percent,
  scoreAnswers,
  type AnswerValue,
  type EffectiveItem,
  type KeyAdjustments,
  type QuestionOutcome,
} from "./key";
import type { SheetResultInput } from "./validation";

/** Todas as funções recebem o id do professor e só mexem nas provas dele. */

export const hasMissingOrder = (s: PrintSnapshot) => s.versions.some((v) => v.items.some((it) => it.alternatives !== null && !it.order));

/**
 * Impressões feitas antes de 19/12/2026 não guardam a ordem das alternativas. Refaz o sorteio com
 * a prova atual e aproveita a ordem só onde a questão e o número de alternativas continuam iguais
 * (o embaralhamento depende só da semente, da questão e da quantidade de alternativas).
 */
export function withOrders(snapshot: PrintSnapshot, e: ExamWithQuestions | null): PrintSnapshot {
  if (!e || !e.questions.length || !hasMissingOrder(snapshot)) return snapshot;
  const recomputed = examVersions(e);
  return {
    versions: snapshot.versions.map((v) => {
      const rv = recomputed.find((x) => x.label === v.label);
      return {
        label: v.label,
        items: v.items.map((it, i) => {
          if (it.alternatives === null || it.order) return it;
          const r = rv?.items[i];
          if (!r || r.question.id !== it.questionId || r.alternatives.length !== it.alternatives) return it;
          const order = r.alternatives.map((a) => r.question.alternatives.findIndex((o) => o.id === a.id));
          return order.every((o) => o >= 0) ? { ...it, order } : it;
        }),
      };
    }),
  };
}

export type CorrectionPrint = {
  code: string;
  examId: string;
  examTitle: string;
  layoutVersion: number;
  versions: { label: string; items: EffectiveItem[] }[];
};

/** Gabarito de uma impressão (pelo código do QR), já com os ajustes da prova. Null se não for do professor. */
export async function getPrintForCorrection(ownerId: string, code: string): Promise<CorrectionPrint | null> {
  const [row] = await db
    .select({
      code: examPrint.code,
      layoutVersion: examPrint.layoutVersion,
      snapshot: examPrint.snapshot,
      examId: exam.id,
      title: exam.title,
      keyAdjustments: exam.keyAdjustments,
    })
    .from(examPrint)
    .innerJoin(exam, eq(exam.id, examPrint.examId))
    .where(and(eq(examPrint.code, code), eq(exam.ownerId, ownerId)));
  if (!row) return null;
  const needsOrder = Object.keys(row.keyAdjustments).length > 0 && hasMissingOrder(row.snapshot);
  const snapshot = needsOrder ? withOrders(row.snapshot, await getExam(ownerId, row.examId)) : row.snapshot;
  return {
    code: row.code,
    examId: row.examId,
    examTitle: row.title,
    layoutVersion: row.layoutVersion,
    versions: snapshot.versions.map((v) => ({ label: v.label, items: effectiveKey(v.items, row.keyAdjustments) })),
  };
}

export type SaveOutcome =
  | { status: "salva" | "substituida" | "mantida" }
  | { status: "conflito"; existing: { versionLabel: string; updatedAt: string } }
  | { status: "erro"; message: string };

/** Confere se as respostas cabem na versão: discursiva sem resposta, objetiva com letra existente. */
function answersProblem(items: PrintSnapshot["versions"][number]["items"], answers: AnswerValue[]): string | null {
  if (answers.length !== items.length) return "A folha não corresponde a esta versão da prova.";
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const a = answers[i];
    if (it.alternatives === null) {
      if (a !== null) return `A questão ${it.number} é discursiva.`;
      continue;
    }
    if (a === null) return `Falta a resposta da questão ${it.number}.`;
    if (a === "" || a === "*") continue;
    const k = indexOfLetter(a);
    if (k < 0 || k >= it.alternatives) return `Resposta inválida na questão ${it.number}.`;
  }
  return null;
}

/**
 * Salva as folhas conferidas. Folha com nº já corrigido na mesma prova e turma: conforme a escolha,
 * volta como "conflito" (para perguntar ao professor), substitui ou mantém a anterior.
 */
export async function saveResults(ownerId: string, sheets: SheetResultInput[]): Promise<{ outcomes: SaveOutcome[]; examIds: string[] }> {
  const outcomes: (SaveOutcome | null)[] = sheets.map(() => null);
  const codes = [...new Set(sheets.map((s) => s.code))];
  const prints = await db
    .select({ id: examPrint.id, code: examPrint.code, snapshot: examPrint.snapshot, examId: examPrint.examId })
    .from(examPrint)
    .innerJoin(exam, eq(exam.id, examPrint.examId))
    .where(and(inArray(examPrint.code, codes), eq(exam.ownerId, ownerId)));
  const byCode = new Map(prints.map((p) => [p.code, p]));

  type Valid = { index: number; sheet: SheetResultInput; print: (typeof prints)[number]; key: string };
  const valid: Valid[] = [];
  const keyCount = new Map<string, number>();
  sheets.forEach((sheet, index) => {
    const print = byCode.get(sheet.code);
    if (!print) {
      outcomes[index] = { status: "erro", message: "Código não encontrado entre as suas provas." };
      return;
    }
    const version = print.snapshot.versions.find((v) => v.label === sheet.version);
    if (!version) {
      outcomes[index] = { status: "erro", message: `A impressão ${sheet.code} não tem a versão ${sheet.version}.` };
      return;
    }
    const problem = answersProblem(version.items, sheet.answers);
    if (problem) {
      outcomes[index] = { status: "erro", message: problem };
      return;
    }
    const key = `${print.examId}|${sheet.className}|${sheet.callNumber}`;
    keyCount.set(key, (keyCount.get(key) ?? 0) + 1);
    valid.push({ index, sheet, print, key });
  });

  // O mesmo aluno duas vezes no mesmo envio: nenhuma das duas é salva, o professor escolhe.
  const toSave = valid.filter((v) => {
    if ((keyCount.get(v.key) ?? 0) < 2) return true;
    outcomes[v.index] = {
      status: "erro",
      message: `O nº ${v.sheet.callNumber}${v.sheet.className ? ` (${v.sheet.className})` : ""} aparece em mais de uma folha deste envio.`,
    };
    return false;
  });

  const examIds = [...new Set(toSave.map((v) => v.print.examId))];
  if (toSave.length) {
    const existing = await db
      .select({
        id: examResult.id,
        examId: examResult.examId,
        className: examResult.className,
        callNumber: examResult.callNumber,
        versionLabel: examResult.versionLabel,
        updatedAt: examResult.updatedAt,
      })
      .from(examResult)
      .where(inArray(examResult.examId, examIds));
    const existingByKey = new Map(existing.map((r) => [`${r.examId}|${r.className}|${r.callNumber}`, r]));

    await db.transaction(async (tx) => {
      for (const v of toSave) {
        const s = v.sheet;
        const itemsCount = s.answers.length;
        const values = {
          examId: v.print.examId,
          printId: v.print.id,
          versionLabel: s.version,
          className: s.className,
          callNumber: s.callNumber,
          answers: s.answers,
          adjusted: [...new Set(s.adjusted)].filter((n) => n <= itemsCount).sort((a, b) => a - b),
          callNumberAdjusted: s.callNumberAdjusted,
          source: s.source,
        };
        const ex = existingByKey.get(v.key);
        if (ex) {
          if (s.onConflict === "perguntar") {
            outcomes[v.index] = { status: "conflito", existing: { versionLabel: ex.versionLabel, updatedAt: ex.updatedAt.toISOString() } };
          } else if (s.onConflict === "manter") {
            outcomes[v.index] = { status: "mantida" };
          } else {
            await tx.update(examResult).set(values).where(eq(examResult.id, ex.id));
            outcomes[v.index] = { status: "substituida" };
          }
          continue;
        }
        const inserted = await tx.insert(examResult).values(values).onConflictDoNothing().returning({ id: examResult.id });
        // Outra aba pode ter salvo o mesmo aluno agora há pouco.
        outcomes[v.index] = inserted.length
          ? { status: "salva" }
          : { status: "conflito", existing: { versionLabel: "?", updatedAt: new Date().toISOString() } };
      }
    });
  }
  return { outcomes: outcomes.map((o) => o ?? { status: "erro", message: "Folha não processada." }), examIds };
}

export type ExamResultRow = {
  id: string;
  className: string;
  callNumber: number;
  versionLabel: string;
  code: string;
  correct: number;
  total: number;
  percent: number;
  /** Nota das objetivas (1 casa decimal), com os valores das questões. */
  grade: number;
  /** Nota máxima das objetivas e valor das discursivas (corrigidas à mão) nesta folha. */
  maxObjective: number;
  discursive: number;
  answers: AnswerValue[];
  outcomes: QuestionOutcome[];
  key: EffectiveItem[];
  adjusted: number[];
  callNumberAdjusted: boolean;
  source: string;
  updatedAt: Date;
};

/** Código e gabarito congelado de cada impressão, buscados uma vez só (o gabarito pode ser grande). */
export async function loadPrints(printIds: string[]): Promise<Map<string, { code: string; snapshot: PrintSnapshot }>> {
  const ids = [...new Set(printIds)];
  if (!ids.length) return new Map();
  const rows = await db
    .select({ id: examPrint.id, code: examPrint.code, snapshot: examPrint.snapshot })
    .from(examPrint)
    .where(inArray(examPrint.id, ids));
  return new Map(rows.map((r) => [r.id, { code: r.code, snapshot: r.snapshot }]));
}

/**
 * Gabarito efetivo (impresso + ajustes) por impressão e versão, com cache. `exam` só é usado para
 * recuperar a ordem das alternativas de impressões antigas quando há ajustes.
 */
export function keyResolver(
  prints: Map<string, { code: string; snapshot: PrintSnapshot }>,
  adjustments: KeyAdjustments,
  e: ExamWithQuestions | null,
) {
  const hasAdjustments = Object.keys(adjustments).length > 0;
  const snapshots = new Map<string, PrintSnapshot>();
  const keys = new Map<string, EffectiveItem[]>();
  return (printId: string, versionLabel: string): EffectiveItem[] => {
    const cacheKey = `${printId}|${versionLabel}`;
    const cached = keys.get(cacheKey);
    if (cached) return cached;
    let snapshot = snapshots.get(printId);
    if (!snapshot) {
      const original = prints.get(printId)?.snapshot ?? { versions: [] };
      snapshot = hasAdjustments ? withOrders(original, e) : original;
      snapshots.set(printId, snapshot);
    }
    const items = snapshot.versions.find((v) => v.label === versionLabel)?.items ?? [];
    const key = effectiveKey(items, adjustments);
    keys.set(cacheKey, key);
    return key;
  };
}

/** Valores das questões de uma folha: todas as questões da versão dividem o valor da prova. */
export const sheetValues = (key: EffectiveItem[], total: number, custom: Record<string, number>) =>
  planPoints(
    key.map((k) => k.questionId),
    total,
    custom,
  ).values;

/** Resultados de uma prova (já carregada e conferida), com os acertos e a nota calculados agora. */
export async function listExamResults(e: ExamWithQuestions): Promise<ExamResultRow[]> {
  const rows = await db
    .select({
      id: examResult.id,
      className: examResult.className,
      callNumber: examResult.callNumber,
      versionLabel: examResult.versionLabel,
      answers: examResult.answers,
      adjusted: examResult.adjusted,
      callNumberAdjusted: examResult.callNumberAdjusted,
      source: examResult.source,
      updatedAt: examResult.updatedAt,
      printId: examResult.printId,
    })
    .from(examResult)
    .where(eq(examResult.examId, e.id))
    .orderBy(asc(examResult.className), asc(examResult.callNumber));

  const prints = await loadPrints(rows.map((r) => r.printId));
  const keyOf = keyResolver(prints, e.keyAdjustments, e);
  return rows.map((r) => {
    const key = keyOf(r.printId, r.versionLabel);
    const score = scoreAnswers(key, r.answers);
    const grade = gradeSheet(key, score.outcomes, sheetValues(key, e.totalPoints, e.customPoints));
    return {
      id: r.id,
      className: r.className,
      callNumber: r.callNumber,
      versionLabel: r.versionLabel,
      code: prints.get(r.printId)?.code ?? "",
      correct: score.correct,
      total: score.total,
      percent: percent(score.correct, score.total),
      ...grade,
      answers: r.answers,
      outcomes: score.outcomes,
      key,
      adjusted: r.adjusted,
      callNumberAdjusted: r.callNumberAdjusted,
      source: r.source,
      updatedAt: r.updatedAt,
    };
  });
}

export async function deleteResult(ownerId: string, examId: string, resultId: string): Promise<boolean> {
  const [owned] = await db.select({ id: exam.id }).from(exam).where(and(eq(exam.id, examId), eq(exam.ownerId, ownerId)));
  if (!owned) return false;
  const deleted = await db
    .delete(examResult)
    .where(and(eq(examResult.id, resultId), eq(examResult.examId, examId)))
    .returning({ id: examResult.id });
  return deleted.length > 0;
}

/** Turmas já usadas nas correções do professor (para sugerir no campo "Turma"). */
export async function listClassNames(ownerId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ className: examResult.className })
    .from(examResult)
    .innerJoin(exam, eq(exam.id, examResult.examId))
    .where(eq(exam.ownerId, ownerId));
  const fromExams = await db.selectDistinct({ className: exam.className }).from(exam).where(eq(exam.ownerId, ownerId));
  const all = [...rows.map((r) => r.className), ...fromExams.map((r) => r.className ?? "")].map((s) => s.trim()).filter(Boolean);
  return [...new Set(all)].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Questão de múltipla escolha de uma impressão, como a tela de ajuste do gabarito precisa. */
export type AdjustQuestion = {
  number: number;
  questionId: string;
  alternatives: number;
  /** Resposta certa impressa (0 = A). */
  printedCorrect: number | null;
  /** Resposta certa valendo agora, já com a troca. */
  correct: number | null;
  annulled: boolean;
  /** A impressão guarda a ordem das alternativas desta questão (dá para trocar a resposta). */
  canChange: boolean;
};

export type AdjustPrint = {
  code: string;
  createdAt: string;
  results: number;
  versions: { label: string; questions: AdjustQuestion[] }[];
};

/**
 * Impressões que servem de referência para ajustar o gabarito: as que já têm folhas corrigidas
 * (a mais recente primeiro) e a última gerada. Cada pré-visualização de uma prova alterada gera
 * uma impressão nova, por isso o professor escolhe pelo código impresso na folha.
 */
export async function adjustablePrints(e: ExamWithQuestions): Promise<AdjustPrint[]> {
  const counts = await db
    .select({
      printId: examResult.printId,
      results: sql<number>`count(*)::int`,
      last: sql<string>`max(${examResult.updatedAt})::text`,
    })
    .from(examResult)
    .where(eq(examResult.examId, e.id))
    .groupBy(examResult.printId);
  const [latest] = await db
    .select({ id: examPrint.id })
    .from(examPrint)
    .where(eq(examPrint.examId, e.id))
    .orderBy(desc(examPrint.createdAt))
    .limit(1);
  const ids = [...counts].sort((a, b) => b.last.localeCompare(a.last)).map((c) => c.printId);
  if (latest && !ids.includes(latest.id)) ids.push(latest.id);
  if (!ids.length) return [];

  const rows = await db
    .select({ id: examPrint.id, code: examPrint.code, createdAt: examPrint.createdAt, snapshot: examPrint.snapshot })
    .from(examPrint)
    .where(and(eq(examPrint.examId, e.id), inArray(examPrint.id, ids)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    if (!r) return [];
    const snapshot = withOrders(r.snapshot, e);
    return [
      {
        code: r.code,
        createdAt: r.createdAt.toISOString(),
        results: counts.find((c) => c.printId === id)?.results ?? 0,
        versions: snapshot.versions.map((v) => {
          const key = effectiveKey(v.items, e.keyAdjustments);
          return {
            label: v.label,
            questions: v.items.flatMap((it, i) =>
              it.alternatives === null
                ? []
                : [
                    {
                      number: it.number,
                      questionId: it.questionId,
                      alternatives: it.alternatives,
                      printedCorrect: it.correct,
                      correct: key[i].correct,
                      annulled: key[i].annulled,
                      canChange: !!it.order,
                    },
                  ],
            ),
          };
        }),
      },
    ];
  });
}

export type AdjustResult = { ok: true } | { ok: false; error: string };

/**
 * Ajuste do gabarito pela tela, nos termos que o professor vê na folha: código da impressão,
 * versão, nº da questão nessa versão e a nova resposta certa (posição da letra nessa versão),
 * "anular" ou "restaurar" (volta ao gabarito impresso). Fica guardado por questão, com o índice da
 * alternativa na ordem original, e vale para todas as impressões da prova.
 */
export async function adjustKey(
  ownerId: string,
  examId: string,
  code: string,
  versionLabel: string,
  number: number,
  value: "anular" | "restaurar" | number,
): Promise<AdjustResult> {
  const e = await getExam(ownerId, examId);
  if (!e) return { ok: false, error: "Prova não encontrada." };
  const [row] = await db
    .select({ snapshot: examPrint.snapshot })
    .from(examPrint)
    .where(and(eq(examPrint.examId, examId), eq(examPrint.code, code)));
  if (!row) return { ok: false, error: "Impressão não encontrada nesta prova." };
  const snapshot = withOrders(row.snapshot, e);
  const item = snapshot.versions.find((v) => v.label === versionLabel)?.items.find((it) => it.number === number);
  if (!item) return { ok: false, error: `A versão ${versionLabel} não tem a questão ${number}.` };
  if (item.alternatives === null) return { ok: false, error: `A questão ${number} é discursiva e não entra na correção automática.` };

  let adjustment: KeyAdjustments[string] | null;
  if (value === "anular") {
    adjustment = { annulled: true };
  } else if (value === "restaurar") {
    adjustment = null;
  } else {
    if (value >= item.alternatives) return { ok: false, error: `A questão ${number} só tem ${item.alternatives} alternativas.` };
    const original = item.order?.[value];
    if (original === undefined) {
      return {
        ok: false,
        error: "Não dá para trocar a resposta desta questão: a impressão é anterior a 19/12/2026 e a prova mudou depois. Você ainda pode anular a questão.",
      };
    }
    // Escolher a resposta impressa desfaz o ajuste.
    adjustment = value === item.correct ? null : { correct: original };
  }
  await setAdjustment(ownerId, examId, item.questionId, adjustment);
  return { ok: true };
}

/** Grava (ou remove, com null) o ajuste de uma questão, travando a linha da prova. */
export async function setAdjustment(ownerId: string, examId: string, questionId: string, adjustment: KeyAdjustments[string] | null) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ adjustments: exam.keyAdjustments })
      .from(exam)
      .where(and(eq(exam.id, examId), eq(exam.ownerId, ownerId)))
      .for("update");
    if (!row) return;
    const next: KeyAdjustments = { ...row.adjustments };
    if (adjustment) next[questionId] = adjustment;
    else delete next[questionId];
    await tx.update(exam).set({ keyAdjustments: next }).where(eq(exam.id, examId));
  });
}

export type AdjustmentView = {
  questionId: string;
  /** Começo do enunciado, para reconhecer a questão em qualquer versão. */
  excerpt: string;
  annulled: boolean;
};

/** Ajustes atuais da prova, com o começo do enunciado de cada questão. */
export function describeAdjustments(e: ExamWithQuestions): AdjustmentView[] {
  return Object.entries(e.keyAdjustments).map(([questionId, adj]) => {
    const q = e.questions.find((x) => x.id === questionId);
    const text = q ? docToPlainText(q.statement).replace(/\s+/g, " ") : "";
    return {
      questionId,
      excerpt: q ? (text.length > 90 ? `${text.slice(0, 90)}…` : text || "(sem texto)") : "Questão que saiu da prova",
      annulled: "annulled" in adj,
    };
  });
}
