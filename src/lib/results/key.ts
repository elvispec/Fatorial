/**
 * Gabarito efetivo e contagem de acertos. Usado no navegador (conferência) e no servidor
 * (resultados e CSV), para os dois mostrarem sempre a mesma conta.
 */

/** Ajuste do gabarito feito depois da impressão, por questão (id da questão no banco). */
export type KeyAdjustment =
  | { annulled: true }
  /** Nova resposta certa: índice da alternativa na ordem original da questão (0 = primeira). */
  | { correct: number };

export type KeyAdjustments = Record<string, KeyAdjustment>;

/** Questão de uma versão impressa, como guardada no gabarito congelado da impressão. */
export type PrintedItem = {
  number: number;
  questionId: string;
  alternatives: number | null;
  correct: number | null;
  order?: number[];
};

export type EffectiveItem = {
  number: number;
  questionId: string;
  /** Número de alternativas; null para discursiva (fica fora da contagem). */
  alternatives: number | null;
  /** Posição da resposta certa nesta versão (0 = A), já com a troca, se houver. */
  correct: number | null;
  annulled: boolean;
  /** A resposta certa foi trocada depois da impressão. */
  changed: boolean;
  /** Houve troca, mas esta impressão não guarda a ordem das alternativas: ficou a resposta original. */
  unmapped: boolean;
};

/** Resposta lida numa questão: "A"–"F", "" em branco, "*" duas marcas, null para discursiva. */
export type AnswerValue = string | null;

export const BLANK = "";
export const DOUBLE = "*";

export const letterOf = (i: number) => String.fromCharCode(65 + i);
export const indexOfLetter = (v: string) => (/^[A-F]$/.test(v) ? v.charCodeAt(0) - 65 : -1);

export function effectiveKey(items: PrintedItem[], adjustments: KeyAdjustments): EffectiveItem[] {
  return items.map((it) => {
    const base: EffectiveItem = {
      number: it.number,
      questionId: it.questionId,
      alternatives: it.alternatives,
      correct: it.correct,
      annulled: false,
      changed: false,
      unmapped: false,
    };
    if (it.alternatives === null) return { ...base, correct: null };
    const adj = Object.hasOwn(adjustments, it.questionId) ? adjustments[it.questionId] : undefined;
    if (!adj) return base;
    if ("annulled" in adj) return { ...base, annulled: true };
    const pos = it.order ? it.order.indexOf(adj.correct) : -1;
    if (pos < 0) return { ...base, unmapped: true };
    return { ...base, correct: pos, changed: pos !== it.correct };
  });
}

export type QuestionOutcome = "certa" | "errada" | "anulada" | null;

/**
 * Acertos de uma folha. Questão anulada conta como acerto para todos e o total continua o
 * impresso (decisão do professor, 19/12/2026). Em branco e duas marcas contam como erro.
 */
export function scoreAnswers(key: EffectiveItem[], answers: AnswerValue[]) {
  let correct = 0;
  let total = 0;
  const outcomes: QuestionOutcome[] = key.map((it, i) => {
    if (it.alternatives === null) return null;
    total++;
    if (it.annulled) {
      correct++;
      return "anulada";
    }
    const a = answers[i];
    if (it.correct !== null && a === letterOf(it.correct)) {
      correct++;
      return "certa";
    }
    return "errada";
  });
  return { correct, total, outcomes };
}

/** Porcentagem arredondada para exibir (0 a 100). */
export const percent = (correct: number, total: number) => (total ? Math.round((correct / total) * 100) : 0);

export type SheetGrade = {
  /** Nota das objetivas: soma dos valores das questões de múltipla escolha certas ou anuladas (1 casa decimal). */
  grade: number;
  /** Quanto valem as questões de múltipla escolha desta folha (nota máxima das objetivas). */
  maxObjective: number;
  /** Quanto valem as discursivas desta folha (corrigidas à mão, fora da nota calculada). */
  discursive: number;
};

/** Nota da folha com os valores das questões (ver lib/exams/points). Anulada vale para todos. */
export function gradeSheet(key: EffectiveItem[], outcomes: QuestionOutcome[], values: ReadonlyMap<string, number>): SheetGrade {
  let grade = 0;
  let maxObjective = 0;
  let discursive = 0;
  key.forEach((it, i) => {
    const v = values.get(it.questionId) ?? 0;
    if (it.alternatives === null) {
      discursive += v;
      return;
    }
    maxObjective += v;
    if (outcomes[i] === "certa" || outcomes[i] === "anulada") grade += v;
  });
  // Valores automáticos são dízimas (10 ÷ 3): sem arredondar, 18 × 1/3 dá 5,999…; os valores têm até 2 casas.
  const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  return { grade: Math.round((grade + Number.EPSILON) * 10) / 10, maxObjective: cents(maxObjective), discursive: cents(discursive) };
}
