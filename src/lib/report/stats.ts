/**
 * Contas do relatório da prova (puras, sem banco, para poderem ser testadas). As notas chegam já
 * arredondadas a 1 casa decimal: são as mesmas que aparecem nos Resultados e no CSV.
 */
import { roundGrade } from "@/lib/exams/points";
import { BLANK, DOUBLE, indexOfLetter, type AnswerValue, type QuestionOutcome } from "@/lib/results/key";

export type GradeStats = { n: number; min: number; max: number; range: number; mean: number; sd: number };

/** Mínima, máxima, amplitude, média e desvio padrão populacional (a turma inteira; divide por n). */
export function gradeStats(grades: readonly number[]): GradeStats | null {
  if (!grades.length) return null;
  const n = grades.length;
  const min = Math.min(...grades);
  const max = Math.max(...grades);
  const mean = grades.reduce((a, g) => a + g, 0) / n;
  const variance = grades.reduce((a, g) => a + (g - mean) ** 2, 0) / n;
  return { n, min, max, range: roundGrade(max - min), mean, sd: Math.sqrt(variance) };
}

export type HistogramBin = { from: number; to: number; count: number };

/**
 * Faixas de nota para o gráfico. Nota máxima inteira de 5 a 20: faixas de 1 ponto (0 a 1, 1 a 2…);
 * senão, 10 faixas iguais. Cada faixa inclui o início e não o fim, menos a última, que inclui a
 * nota máxima.
 */
export function gradeHistogram(grades: readonly number[], maxGrade: number): HistogramBin[] {
  if (!(maxGrade > 0)) return [];
  // Tolerância para somas com dízimas (5,999… conta como 6).
  const whole = Math.abs(maxGrade - Math.round(maxGrade)) < 1e-6;
  if (whole) maxGrade = Math.round(maxGrade);
  const width = whole && maxGrade >= 5 && maxGrade <= 20 ? 1 : maxGrade / 10;
  const count = Math.max(1, Math.round(maxGrade / width));
  const bins: HistogramBin[] = Array.from({ length: count }, (_, i) => ({
    from: i * width,
    to: i === count - 1 ? maxGrade : (i + 1) * width,
    count: 0,
  }));
  for (const g of grades) {
    const i = Math.min(count - 1, Math.max(0, Math.floor((g + 1e-9) / width)));
    bins[i].count++;
  }
  return bins;
}

/** Uma questão de múltipla escolha na folha de um aluno, como o relatório precisa. */
export type SheetItem = {
  questionId: string;
  answer: AnswerValue;
  outcome: QuestionOutcome;
  /** Resposta certa nesta versão (0 = A), já com os ajustes; null se anulada ou desconhecida. */
  correct: number | null;
  annulled: boolean;
  /** Para cada letra da versão, a alternativa na ordem original da questão (ausente em impressões antigas). */
  order?: number[];
};

export type QuestionTally = {
  questionId: string;
  /** Folhas que tinham esta questão. */
  answered: number;
  correct: number;
  annulled: boolean;
  /** Quantas folhas escolheram cada alternativa, na ordem original da questão (como no banco). */
  byAlternative: number[];
  blank: number;
  double: number;
  /** Respostas que não deu para levar à ordem original (impressão antiga cuja prova mudou). */
  unmapped: number;
  /** Alternativa certa na ordem original; null se anulada ou desconhecida. */
  correctAlternative: number | null;
};

/** Junta as respostas de todas as folhas por questão, com as letras na ordem original de cada questão. */
export function tallyQuestions(sheets: readonly (readonly SheetItem[])[], alternativesOf: (questionId: string) => number): Map<string, QuestionTally> {
  const tallies = new Map<string, QuestionTally>();
  const correctVotes = new Map<string, Map<number, number>>();
  for (const items of sheets) {
    for (const it of items) {
      let t = tallies.get(it.questionId);
      if (!t) {
        t = {
          questionId: it.questionId,
          answered: 0,
          correct: 0,
          annulled: false,
          byAlternative: Array.from({ length: alternativesOf(it.questionId) }, () => 0),
          blank: 0,
          double: 0,
          unmapped: 0,
          correctAlternative: null,
        };
        tallies.set(it.questionId, t);
      }
      t.answered++;
      if (it.annulled) t.annulled = true;
      if (it.outcome === "certa") t.correct++;
      if (!it.annulled && it.correct !== null && it.order?.[it.correct] !== undefined) {
        const votes = correctVotes.get(it.questionId) ?? new Map<number, number>();
        const orig = it.order[it.correct];
        votes.set(orig, (votes.get(orig) ?? 0) + 1);
        correctVotes.set(it.questionId, votes);
      }
      if (it.answer === BLANK) t.blank++;
      else if (it.answer === DOUBLE) t.double++;
      else if (it.answer !== null) {
        const orig = it.order?.[indexOfLetter(it.answer)];
        if (orig === undefined || orig < 0) t.unmapped++;
        else {
          while (t.byAlternative.length <= orig) t.byAlternative.push(0);
          t.byAlternative[orig]++;
        }
      }
    }
  }
  for (const [id, t] of tallies) {
    const votes = correctVotes.get(id);
    if (t.annulled || !votes) continue;
    t.correctAlternative = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  }
  return tallies;
}

/** Índice de acerto (0 a 1); null se ninguém respondeu. */
export const correctRate = (t: Pick<QuestionTally, "answered" | "correct">) => (t.answered ? t.correct / t.answered : null);

/**
 * As `count` questões com menor índice de acerto, sem as anuladas e sem as que todos acertaram.
 * Empate com a última: entram todas as empatadas. `order` desempata pela ordem da montagem.
 */
export function mostMissed<T extends QuestionTally>(tallies: readonly T[], count = 3, order: (t: T) => number = () => 0): T[] {
  const eligible = tallies
    .filter((t) => !t.annulled && t.answered > 0 && t.correct < t.answered)
    .sort((a, b) => correctRate(a)! - correctRate(b)! || order(a) - order(b));
  if (eligible.length <= count) return eligible;
  const cutoff = correctRate(eligible[count - 1])!;
  return eligible.filter((t) => correctRate(t)! <= cutoff + 1e-9);
}

export type ClassSummary = { className: string; n: number; meanGrade: number; meanPercent: number };

/** Média de cada turma ("" = sem turma, por último), para o relatório com todas as turmas. */
export function classSummaries(sheets: readonly { className: string; grade: number; correct: number; total: number }[]): ClassSummary[] {
  const groups = new Map<string, { n: number; grade: number; percent: number }>();
  for (const s of sheets) {
    const k = s.className.trim();
    const g = groups.get(k) ?? { n: 0, grade: 0, percent: 0 };
    g.n++;
    g.grade += s.grade;
    g.percent += s.total ? s.correct / s.total : 0;
    groups.set(k, g);
  }
  return [...groups.entries()]
    .map(([className, g]) => ({ className, n: g.n, meanGrade: g.grade / g.n, meanPercent: g.percent / g.n }))
    .sort((a, b) => (a.className === "" ? 1 : b.className === "" ? -1 : a.className.localeCompare(b.className, "pt-BR", { numeric: true })));
}
