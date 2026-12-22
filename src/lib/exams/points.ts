/**
 * Valores das questões na nota (decisões do professor, 22/12/2026). A prova vale `total` (padrão 10)
 * e cada questão pode ter um valor definido; as questões sem valor ("automáticas") dividem
 * igualmente o que sobra. Todas as questões recebem valor, inclusive as discursivas, mas o site só
 * soma as de múltipla escolha: a nota calculada aqui é a "nota das objetivas"; o valor das
 * discursivas fica para a correção à mão.
 */
export const DEFAULT_TOTAL_POINTS = 10;
export const MAX_POINTS = 1000;
/** Diferença tolerada nas somas (os valores guardados têm 2 casas decimais). */
const EPS = 0.005;

export type PointsStatus = "ok" | "excede" | "nao-fecha";

export type PointsPlan = {
  total: number;
  /** Valor de cada questão (id → valor). */
  values: Map<string, number>;
  /** Valor de cada questão automática; null se todas têm valor definido. */
  autoValue: number | null;
  autoCount: number;
  customSum: number;
  sum: number;
  /** "excede": os valores definidos passam do valor da prova; "nao-fecha": a soma não chega ao valor da prova. */
  status: PointsStatus;
};

const hasValue = (custom: Readonly<Record<string, number>>, id: string) => Object.hasOwn(custom, id) && Number.isFinite(custom[id]);

export function planPoints(questionIds: readonly string[], total: number, custom: Readonly<Record<string, number>>): PointsPlan {
  const ids = [...new Set(questionIds)];
  const autoIds = ids.filter((id) => !hasValue(custom, id));
  const customSum = ids.reduce((a, id) => a + (hasValue(custom, id) ? custom[id] : 0), 0);
  const autoValue = autoIds.length ? Math.max(0, total - customSum) / autoIds.length : null;
  const values = new Map(ids.map((id) => [id, hasValue(custom, id) ? custom[id] : (autoValue ?? 0)] as const));
  const sum = customSum + (autoValue ?? 0) * autoIds.length;
  const status: PointsStatus = customSum > total + EPS ? "excede" : Math.abs(sum - total) <= EPS ? "ok" : "nao-fecha";
  return { total, values, autoValue, autoCount: autoIds.length, customSum, sum, status };
}

/** Mensagem para o professor quando os valores não fecham com o valor da prova. */
export function pointsProblem(plan: PointsPlan): string | null {
  if (plan.status === "excede") {
    return `Os valores definidos somam ${formatPoints(plan.customSum)}, mais que o valor da prova (${formatPoints(plan.total)}).`;
  }
  if (plan.status === "nao-fecha") {
    return `Os valores somam ${formatPoints(plan.sum)}, mas a prova vale ${formatPoints(plan.total)}. Ajuste algum valor ou deixe uma questão em branco (automática).`;
  }
  return null;
}

/** Nota com uma casa decimal (é a nota que aparece em todo lugar e entra nas contas do relatório). */
export const roundGrade = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;

export const formatGrade = (n: number) => roundGrade(n).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Valor de questão: até 2 casas decimais (10 ÷ 3 = 3,33). */
export const formatPoints = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/**
 * Lê um valor digitado ("1,5", "1.5", "2"). Vazio = automático (null). Erro: texto com a mensagem.
 * `allowZero`: uma questão pode valer 0; o valor da prova, não.
 */
export function parsePoints(raw: string, allowZero = true): number | null | { error: string } {
  const s = raw.trim().replace(",", ".");
  if (s === "") return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(s)) return { error: "Use um número com até 2 casas decimais, como 1,5." };
  const n = Number(s);
  if (n > MAX_POINTS) return { error: `Use no máximo ${MAX_POINTS}.` };
  if (!allowZero && n === 0) return { error: "O valor precisa ser maior que zero." };
  return n;
}
