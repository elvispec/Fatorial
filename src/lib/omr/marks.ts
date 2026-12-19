import { BUBBLE_D, callNumberBubbles, gridLayout, type Bubble, type SheetQuestion } from "@/lib/answer-sheet/layout";
import { darknessAt, type RectifiedSheet } from "./rectify";

/**
 * Leitura das bolinhas na folha endireitada. Para cada bolinha prevista no layout, mede quanto o
 * miolo está escuro e compara com as bolinhas vazias da mesma folha.
 */

/** A partir deste nível (acima das vazias) a bolinha conta como marcada. */
export const MARK_LEVEL = 0.33;
/** Entre este nível e MARK_LEVEL a marca é fraca: vai para a conferência do professor. */
export const WEAK_LEVEL = 0.08;

/** Raio do miolo medido (mm): longe do contorno impresso, que tem raio 2,1 mm. */
const CORE_R = 1.45;
const RING_R = BUBBLE_D / 2;

export type RowRead = {
  /** Índice da bolinha escolhida (0 = A ou 0 no nº da chamada); null se em branco ou dupla. */
  marked: number | null;
  state: "marcada" | "branco" | "dupla";
  /** A leitura não é segura: o professor precisa confirmar. */
  doubt: boolean;
  /** Escuridão de cada bolinha acima do nível das vazias (0 a 1). */
  levels: number[];
  /** Deslocamento (mm) entre o layout e onde a linha foi encontrada na folha endireitada. */
  dx?: number;
  dy?: number;
};

export type AnswerRead = { number: number; read: RowRead | null };

export type CallNumberRead = { value: number | null; doubt: boolean; tens: RowRead; units: RowRead };

export type MarksRead = {
  callNumber: CallNumberRead;
  /** Uma entrada por questão, na ordem da versão; read = null para discursiva. */
  answers: AnswerRead[];
  /** Nível das bolinhas vazias nesta folha (escuridão das letras impressas). */
  baseline: number;
  /** Deslocamento médio corrigido no alinhamento fino, em mm (diagnóstico). */
  meanShiftMm: number;
  /** Pior visibilidade dos contornos impressos entre as linhas (diagnóstico). */
  minRingScore: number;
  /** Visibilidade típica (mediana) dos contornos: baixa demais = folha mal alinhada. */
  medianRingScore: number;
};

/** Pontos de amostragem do miolo (grade de 0,25 mm dentro do raio). */
const CORE_POINTS = (() => {
  const pts: { x: number; y: number }[] = [];
  for (let y = -CORE_R; y <= CORE_R + 1e-9; y += 0.25) {
    for (let x = -CORE_R; x <= CORE_R + 1e-9; x += 0.25) {
      if (x * x + y * y <= CORE_R * CORE_R) pts.push({ x, y });
    }
  }
  return pts;
})();

const ring = (r: number, n: number, from = 0, to = 2 * Math.PI) =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * (i + 0.5)) / n;
    return { x: r * Math.cos(a), y: r * Math.sin(a) };
  });
const RING_POINTS = ring(RING_R, 24);
const INSIDE_POINTS = ring(1.6, 12);
/** Fora do contorno só em cima e embaixo: dos lados, a bolinha vizinha está a 1 mm. */
const OUTSIDE_POINTS = [...ring(2.75, 4, Math.PI / 3, (2 * Math.PI) / 3), ...ring(2.75, 4, (4 * Math.PI) / 3, (5 * Math.PI) / 3)];

function meanAt(r: RectifiedSheet, c: Bubble, dx: number, dy: number, pts: { x: number; y: number }[]) {
  let acc = 0;
  for (const p of pts) acc += darknessAt(r, { x: c.cx + dx + p.x, y: c.cy + dy + p.y });
  return acc / pts.length;
}

/** Quanto o contorno impresso aparece no lugar previsto (deslocado de dx, dy). */
function ringScore(r: RectifiedSheet, row: Bubble[], dx: number, dy: number) {
  let acc = 0;
  for (const b of row) {
    acc += meanAt(r, b, dx, dy, RING_POINTS) - 0.5 * (meanAt(r, b, dx, dy, INSIDE_POINTS) + meanAt(r, b, dx, dy, OUTSIDE_POINTS));
  }
  return acc / row.length;
}

type Shift = { dx: number; dy: number; score: number };

/** Melhor deslocamento numa grade de busca em volta de (cx, cy). */
function searchShift(r: RectifiedSheet, row: Bubble[], cx: number, cy: number, range: number, step: number, start?: Shift): Shift {
  let best = start ?? { dx: cx, dy: cy, score: ringScore(r, row, cx, cy) };
  for (let dy = cy - range; dy <= cy + range + 1e-9; dy += step) {
    for (let dx = cx - range; dx <= cx + range + 1e-9; dx += step) {
      const s = ringScore(r, row, dx, dy);
      if (s > best.score) best = { dx, dy, score: s };
    }
  }
  return best;
}

/** Busca larga (até 2,4 mm, menos que meia distância entre bolinhas) e depois fina. */
function rowShift(r: RectifiedSheet, row: Bubble[]): Shift {
  const coarse = searchShift(r, row, 0, 0, 2.4, 0.4);
  return searchShift(r, row, coarse.dx, coarse.dy, 0.3, 0.1, coarse);
}

/**
 * Modelo suave do deslocamento (papel curvo): polinômio de grau 2 em x e y ajustado aos
 * deslocamentos das linhas, com pesos que descartam linhas discrepantes (ex.: uma linha toda
 * preenchida, sem contorno visível). Com poucas linhas, usa um plano ou a mediana.
 */
function fitShiftField(points: { x: number; y: number; dx: number; dy: number; w: number }[]) {
  const terms = points.length >= 12 ? 6 : points.length >= 4 ? 3 : 1;
  const basis = (x: number, y: number) => {
    const u = (x - 92) / 92;
    const v = (y - 133) / 133;
    return [1, u, v, u * u, u * v, v * v].slice(0, terms);
  };
  const weights = points.map((p) => p.w);
  let cx = new Array<number>(terms).fill(0);
  let cy = new Array<number>(terms).fill(0);
  for (let iter = 0; iter < 4; iter++) {
    const ata = Array.from({ length: terms }, () => new Array<number>(terms).fill(0));
    const bx = new Array<number>(terms).fill(0);
    const by = new Array<number>(terms).fill(0);
    points.forEach((p, i) => {
      const b = basis(p.x, p.y);
      const w = weights[i];
      for (let a = 0; a < terms; a++) {
        bx[a] += w * b[a] * p.dx;
        by[a] += w * b[a] * p.dy;
        for (let c = 0; c < terms; c++) ata[a][c] += w * b[a] * b[c];
      }
    });
    for (let a = 0; a < terms; a++) ata[a][a] += 1e-6;
    const sx = solveSmall(ata, bx);
    const sy = solveSmall(ata, by);
    if (!sx || !sy) break;
    cx = sx;
    cy = sy;
    // Reponderação de Tukey: linhas a mais de 0,8 mm do modelo deixam de contar.
    points.forEach((p, i) => {
      const b = basis(p.x, p.y);
      const ex = b.reduce((acc, v, k) => acc + v * cx[k], 0) - p.dx;
      const ey = b.reduce((acc, v, k) => acc + v * cy[k], 0) - p.dy;
      const e = Math.hypot(ex, ey) / 0.8;
      weights[i] = e >= 1 ? 0 : p.w * (1 - e * e) ** 2;
    });
  }
  return (x: number, y: number) => {
    const b = basis(x, y);
    return { dx: b.reduce((acc, v, k) => acc + v * cx[k], 0), dy: b.reduce((acc, v, k) => acc + v * cy[k], 0) };
  };
}

function solveSmall(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[p][col])) p = r;
    if (Math.abs(m[p][col]) < 1e-12) return null;
    [m[col], m[p]] = [m[p], m[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r][col] / m[col][col];
      for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/** Abaixo deste valor o contorno impresso não aparece onde deveria: a linha vai para a conferência. */
export const MIN_RING_SCORE = 0.12;
/** Com a mediana das linhas abaixo disto, a folha toda está fora do lugar: melhor pedir outra imagem. */
export const MIN_SHEET_RING_SCORE = 0.1;

export function classifyRow(levels: number[]): RowRead {
  const order = levels.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
  const marked = order.filter((o) => o.v >= MARK_LEVEL);
  const weak = order.filter((o) => o.v >= WEAK_LEVEL && o.v < MARK_LEVEL);
  if (marked.length === 0) {
    if (weak.length === 0) return { marked: null, state: "branco", doubt: false, levels };
    // Só marcas fracas: sugere a mais forte se ela se destaca, senão em branco. O professor decide.
    const top = order[0];
    const second = order[1]?.v ?? 0;
    return top.v - second >= 0.08
      ? { marked: top.i, state: "marcada", doubt: true, levels }
      : { marked: null, state: "branco", doubt: true, levels };
  }
  if (marked.length === 1) return { marked: marked[0].i, state: "marcada", doubt: weak.length > 0, levels };
  // Duas ou mais marcadas. Se a segunda é bem mais fraca que a primeira, pode ser rasura: dúvida.
  if (marked[1].v >= 0.6 * marked[0].v) return { marked: null, state: "dupla", doubt: false, levels };
  return { marked: marked[0].i, state: "marcada", doubt: true, levels };
}

function readCallNumber(tens: RowRead, units: RowRead): CallNumberRead {
  if (tens.state === "marcada" && units.state === "marcada" && tens.marked !== null && units.marked !== null) {
    const value = tens.marked * 10 + units.marked;
    return { value: value > 0 ? value : null, doubt: tens.doubt || units.doubt || value === 0, tens, units };
  }
  // Dezena em branco e unidade marcada: provavelmente nº de um algarismo (o aluno pulou o 0).
  if (tens.state === "branco" && units.state === "marcada" && units.marked !== null && units.marked > 0) {
    return { value: units.marked, doubt: true, tens, units };
  }
  return { value: null, doubt: true, tens, units };
}

/** Lê o nº da chamada e as respostas de uma folha já endireitada. */
export function readMarks(r: RectifiedSheet, questions: SheetQuestion[], opts: { align?: boolean } = {}): MarksRead {
  const align = opts.align ?? true;
  const grid = gridLayout(questions);
  const callRows = callNumberBubbles();
  // Todas as linhas de bolinhas: primeiro as duas do nº da chamada, depois uma por questão objetiva.
  const rows: Bubble[][] = [...callRows, ...grid.items.filter((it) => it.bubbles.length > 0).map((it) => it.bubbles)];

  let shifts: Shift[] = rows.map((row) => ({ dx: 0, dy: 0, score: ringScore(r, row, 0, 0) }));
  if (align) {
    // 1) deslocamento de cada linha; 2) modelo suave para a folha toda; 3) ajuste fino perto do modelo.
    const raw = rows.map((row) => rowShift(r, row));
    const centerOf = (row: Bubble[]) => ({
      x: row.reduce((a, b) => a + b.cx, 0) / row.length,
      y: row.reduce((a, b) => a + b.cy, 0) / row.length,
    });
    const field = fitShiftField(
      rows.map((row, i) => ({ ...centerOf(row), dx: raw[i].dx, dy: raw[i].dy, w: Math.max(0.05, Math.min(1, raw[i].score)) })),
    );
    shifts = rows.map((row) => {
      const c = centerOf(row);
      const f = field(c.x, c.y);
      return searchShift(r, row, f.dx, f.dy, 0.4, 0.1);
    });
  }

  const rawLevels = rows.map((row, i) => row.map((b) => meanAt(r, b, shifts[i].dx, shifts[i].dy, CORE_POINTS)));
  // Nível das vazias, local: o quartil inferior das bolinhas da linha e das duas vizinhas de cada
  // lado na mesma coluna (acompanha sombra e ruído de cada região; vale em provas de 2 alternativas).
  const groups: number[][] = [[0, 1]];
  const byColumn = new Map<number, number[]>();
  let k = 2;
  for (const it of grid.items) {
    if (!it.bubbles.length) continue;
    const list = byColumn.get(it.x) ?? [];
    list.push(k++);
    byColumn.set(it.x, list);
  }
  groups.push(...byColumn.values());
  const q25 = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 4)] : 0;
  };
  const rowBaseline = new Array<number>(rows.length).fill(0);
  for (const g of groups) {
    g.forEach((idx, pos) => {
      rowBaseline[idx] = q25(g.slice(Math.max(0, pos - 2), pos + 3).flatMap((i) => rawLevels[i]));
    });
  }
  const baseline = q25(rawLevels.flat());
  const reads = rawLevels.map((lv, i) => {
    const read = { ...classifyRow(lv.map((v) => Math.max(0, v - rowBaseline[i]))), dx: shifts[i].dx, dy: shifts[i].dy };
    // Contorno impresso fora do lugar: a leitura desta linha não é confiável.
    return shifts[i].score < MIN_RING_SCORE ? { ...read, doubt: true } : read;
  });

  const callNumber = readCallNumber(reads[0], reads[1]);
  let next = 2;
  const answers: AnswerRead[] = grid.items.map((it) => ({ number: it.number, read: it.bubbles.length ? reads[next++] : null }));
  const meanShiftMm = shifts.reduce((a, s) => a + Math.hypot(s.dx, s.dy), 0) / shifts.length;
  const minRingScore = Math.min(...shifts.map((s) => s.score));
  const sortedScores = shifts.map((s) => s.score).sort((a, b) => a - b);
  const medianRingScore = sortedScores[Math.floor(sortedScores.length / 2)];
  return { callNumber, answers, baseline, meanShiftMm, minRingScore, medianRingScore };
}
