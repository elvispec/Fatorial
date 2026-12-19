import type { Point } from "./image";

/**
 * Homografia (transformação de perspectiva) 3×3 em ordem de linhas, com h[8] = 1.
 * Leva pontos da folha (em mm) para a foto (em pixels), ou o contrário.
 */
export type Homography = number[];

export function applyHomography(h: Homography, p: Point): Point {
  const w = h[6] * p.x + h[7] * p.y + h[8];
  return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

/** Normalização de Hartley: centra os pontos e ajusta a escala, para o sistema ficar bem condicionado. */
function normalization(points: Point[]) {
  const cx = points.reduce((a, p) => a + p.x, 0) / points.length;
  const cy = points.reduce((a, p) => a + p.y, 0) / points.length;
  const mean = points.reduce((a, p) => a + Math.hypot(p.x - cx, p.y - cy), 0) / points.length || 1;
  const s = Math.SQRT2 / mean;
  // Matriz T: p' = s (p - c)
  return { t: [s, 0, -s * cx, 0, s, -s * cy, 0, 0, 1], inv: [1 / s, 0, cx, 0, 1 / s, cy, 0, 0, 1] };
}

function multiply(a: number[], b: number[]): number[] {
  const out = new Array<number>(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
  }
  return out;
}

/** Resolve A x = b (n × n) por eliminação de Gauss com pivoteamento parcial. Null se for singular. */
function solve(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    if (Math.abs(m[pivot][col]) < 1e-12) return null;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = col + 1; r < n; r++) {
      const f = m[r][col] / m[col][col];
      if (f === 0) continue;
      for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let acc = m[r][n];
    for (let c = r + 1; c < n; c++) acc -= m[r][c] * x[c];
    x[r] = acc / m[r][r];
  }
  return x;
}

/**
 * Homografia que leva cada ponto de `from` ao ponto correspondente de `to` (4 pares: exata;
 * mais pares: mínimos quadrados). Null se os pontos forem degenerados (ex.: três alinhados).
 */
export function solveHomography(from: Point[], to: Point[]): Homography | null {
  if (from.length !== to.length || from.length < 4) return null;
  const nf = normalization(from);
  const nt = normalization(to);
  const f = from.map((p) => applyHomography(nf.t, p));
  const t = to.map((p) => applyHomography(nt.t, p));
  // Equações normais (AᵀA) h = Aᵀb para as 8 incógnitas.
  const ata = Array.from({ length: 8 }, () => new Array<number>(8).fill(0));
  const atb = new Array<number>(8).fill(0);
  const add = (row: number[], rhs: number) => {
    for (let i = 0; i < 8; i++) {
      atb[i] += row[i] * rhs;
      for (let j = 0; j < 8; j++) ata[i][j] += row[i] * row[j];
    }
  };
  for (let i = 0; i < f.length; i++) {
    const { x, y } = f[i];
    const { x: u, y: v } = t[i];
    add([x, y, 1, 0, 0, 0, -x * u, -y * u], u);
    add([0, 0, 0, x, y, 1, -x * v, -y * v], v);
  }
  const h = solve(ata, atb);
  if (!h || h.some((v) => !Number.isFinite(v))) return null;
  const hn = [...h, 1];
  // Desfaz a normalização: H = T_to⁻¹ · Hn · T_from
  const out = multiply(multiply(nt.inv, hn), nf.t);
  const scale = out[8];
  if (Math.abs(scale) < 1e-12) return null;
  return out.map((v) => v / scale);
}

/** Inversa da homografia (leva da foto para a folha). */
export function invertHomography(h: Homography): Homography | null {
  const [a, b, c, d, e, f, g, i, j] = h;
  const A = e * j - f * i;
  const B = -(d * j - f * g);
  const C = d * i - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-15) return null;
  const inv = [A, -(b * j - c * i), b * f - c * e, B, a * j - c * g, -(a * f - c * d), C, -(a * i - b * g), a * e - b * d];
  return inv.map((v) => v / inv[8]);
}

/** Quantos pixels da foto correspondem a 1 mm da folha perto do ponto p (média das duas direções). */
export function localScale(h: Homography, p: Point): number {
  const o = applyHomography(h, p);
  const dx = applyHomography(h, { x: p.x + 1, y: p.y });
  const dy = applyHomography(h, { x: p.x, y: p.y + 1 });
  return Math.sqrt(Math.hypot(dx.x - o.x, dx.y - o.y) * Math.hypot(dy.x - o.x, dy.y - o.y));
}
