/** Planilha (CSV) com os resultados de uma prova: abre no Excel e no Google Planilhas. */
import { formatGrade, formatPoints } from "@/lib/exams/points";
import type { ExamResultRow } from "./data";
import { BLANK, DOUBLE, type AnswerValue } from "./key";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** Ponto e vírgula separa as colunas (padrão do Excel em português). */
function cell(value: string | number): string {
  let s = String(value);
  // Texto digitado começando com =, +, - ou @ viraria fórmula na planilha.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const answerText = (a: AnswerValue) => (a === null ? "discursiva" : a === BLANK ? "em branco" : a === DOUBLE ? "duas marcas" : a);

function adjustmentsText(r: ExamResultRow) {
  const parts: string[] = [];
  if (r.callNumberAdjusted) parts.push("nº da chamada");
  if (r.adjusted.length) parts.push(`${r.adjusted.length === 1 ? "questão" : "questões"} ${r.adjusted.join(", ")}`);
  return parts.join(" e ");
}

const percentText = (correct: number, total: number) => (total ? `${((correct / total) * 100).toFixed(1).replace(".", ",")}%` : "");

/**
 * Uma linha por folha. As colunas Q1, Q2… seguem a numeração da folha de cada aluno: em provas com
 * mais de uma versão, a mesma coluna pode ser uma questão diferente em cada versão.
 */
export function resultsCsv(rows: ExamResultRow[]): string {
  const questions = Math.max(0, ...rows.map((r) => r.answers.length));
  const header = [
    "Turma",
    "Nº da chamada",
    "Versão",
    "Código da impressão",
    "Acertos",
    "Total",
    "Porcentagem",
    "Nota das objetivas",
    "Valor das objetivas",
    "Ajustes à mão",
    "Origem",
    "Corrigida em",
    ...Array.from({ length: questions }, (_, i) => `Q${i + 1}`),
  ];
  const lines = rows.map((r) => [
    r.className,
    r.callNumber,
    r.versionLabel,
    r.code,
    r.correct,
    r.total,
    percentText(r.correct, r.total),
    formatGrade(r.grade),
    formatPoints(r.maxObjective),
    adjustmentsText(r),
    r.source === "camera" ? "câmera" : "arquivo",
    dateTime.format(r.updatedAt),
    ...r.answers.map(answerText),
  ]);
  return [header, ...lines].map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}
