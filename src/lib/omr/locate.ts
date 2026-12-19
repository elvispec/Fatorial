import { callNumberBubbles, MARKER, QR, SHEET_H, SHEET_W } from "@/lib/answer-sheet/layout";
import { darkBlobs, isSolidSquarish, type DarkBlob } from "./blobs";
import { applyHomography, invertHomography, localScale, solveHomography, type Homography } from "./homography";
import { sampleBilinear, shrink, type GrayImage, type Point } from "./image";

/** QR Code encontrado na foto: texto e os quatro cantos do símbolo (sem a margem branca), em pixels. */
export type QrDetection = {
  text: string;
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
};

/** Centros dos quadrados dos cantos na folha (mm), na ordem: sup. esq., sup. dir., inf. esq., inf. dir. */
export const MARKER_CENTERS: Point[] = [
  { x: MARKER / 2, y: MARKER / 2 },
  { x: SHEET_W - MARKER / 2, y: MARKER / 2 },
  { x: MARKER / 2, y: SHEET_H - MARKER / 2 },
  { x: SHEET_W - MARKER / 2, y: SHEET_H - MARKER / 2 },
];

/** Módulos do QR da folha: versão 1 (21 módulos) mais 4 de margem branca de cada lado. */
const QR_MODULES = 21;
const QR_QUIET = 4;

/** Cantos do símbolo do QR na folha (mm): sup. esq., sup. dir., inf. dir., inf. esq. */
export function qrSymbolCorners(): Point[] {
  const mod = QR.size / (QR_MODULES + 2 * QR_QUIET);
  const a = QR.x + QR_QUIET * mod;
  const b = QR.y + QR_QUIET * mod;
  const c = a + QR_MODULES * mod;
  const d = b + QR_MODULES * mod;
  return [
    { x: a, y: b },
    { x: c, y: b },
    { x: c, y: d },
    { x: a, y: d },
  ];
}

export type SheetLocation = {
  /** Leva milímetros da folha para pixels da foto. */
  toImage: Homography;
  /** Centros dos quatro quadrados na foto, na ordem de MARKER_CENTERS. */
  markers: Point[];
  /** Diferença entre o QR lido e o QR previsto pelos quadrados, em mm (null sem QR). */
  qrErrorMm: number | null;
  /** Pixels da foto por milímetro da folha, em média. */
  pxPerMm: number;
};

/** Diferença máxima aceita entre o QR lido e a posição prevista pelos quatro quadrados. */
const MAX_QR_ERROR_MM = 3;

const qrPoints = (qr: QrDetection) => [qr.topLeft, qr.topRight, qr.bottomRight, qr.bottomLeft];

/** Transformação afim (6 parâmetros) por mínimos quadrados, como homografia. Null se degenerada. */
function solveAffine(from: Point[], to: Point[]): Homography | null {
  // Soma dos quadrados: [x y 1] · [a b c] = u (e o mesmo para v).
  const m = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const ru = [0, 0, 0];
  const rv = [0, 0, 0];
  from.forEach((p, i) => {
    const row = [p.x, p.y, 1];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) m[r][c] += row[r] * row[c];
      ru[r] += row[r] * to[i].x;
      rv[r] += row[r] * to[i].y;
    }
  });
  const det =
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  if (Math.abs(det) < 1e-9) return null;
  const solve3 = (rhs: number[]) => {
    const rep = (col: number) => m.map((row, r) => row.map((v, c) => (c === col ? rhs[r] : v)));
    const d3 = (a: number[][]) =>
      a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) -
      a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) +
      a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
    return [d3(rep(0)) / det, d3(rep(1)) / det, d3(rep(2)) / det];
  };
  const [a, b, c] = solve3(ru);
  const [d, e, f] = solve3(rv);
  return [a, b, c, d, e, f, 0, 0, 1];
}

/** Candidatos a quadrado dos cantos numa versão reduzida da foto (até ~1000 px no lado maior). */
function squareCandidates(gray: GrayImage) {
  const factor = Math.max(1, Math.floor(Math.max(gray.width, gray.height) / 1000));
  const small = shrink(gray, factor);
  const window = Math.max(31, Math.round(Math.min(small.width, small.height) / 12)) | 1;
  const blobs = darkBlobs(small, { x0: 0, y0: 0, x1: small.width, y1: small.height }, window, 0.7, 8)
    .filter(isSolidSquarish)
    .map((b) => ({ ...b, cx: b.cx * factor, cy: b.cy * factor, area: b.area * factor * factor }));
  return blobs;
}

/**
 * Procura de novo o quadrado perto da posição prevista, na foto em resolução cheia, para achar o
 * centro com precisão de fração de pixel.
 */
function refineMarker(gray: GrayImage, guess: Point, sidePx: number): Point | null {
  const r = sidePx * 1.6;
  const window = Math.max(15, Math.round(sidePx * 4)) | 1;
  const blobs = darkBlobs(gray, { x0: guess.x - r - window, y0: guess.y - r - window, x1: guess.x + r + window, y1: guess.y + r + window }, window, 0.7, 4)
    .filter((b) => isSolidSquarish(b) && b.area > 0.4 * sidePx * sidePx && b.area < 2.2 * sidePx * sidePx)
    .filter((b) => Math.hypot(b.cx - guess.x, b.cy - guess.y) < r);
  if (!blobs.length) return null;
  blobs.sort((a, b) => Math.hypot(a.cx - guess.x, a.cy - guess.y) - Math.hypot(b.cx - guess.x, b.cy - guess.y));
  return { x: blobs[0].cx, y: blobs[0].cy };
}

/**
 * Com o QR: prevê onde está cada quadrado (começando pelo mais perto do QR) e escolhe o candidato
 * com a área esperada mais perto da previsão. A cada quadrado achado, a previsão melhora.
 */
function markersFromQr(candidates: DarkBlob[], qr: QrDetection): Point[] | null {
  const from: Point[] = qrSymbolCorners();
  const to: Point[] = qrPoints(qr);
  const qrCenter = { x: QR.x + QR.size / 2, y: QR.y + QR.size / 2 };
  const order = [0, 1, 2, 3].sort(
    (a, b) =>
      Math.hypot(MARKER_CENTERS[a].x - qrCenter.x, MARKER_CENTERS[a].y - qrCenter.y) -
      Math.hypot(MARKER_CENTERS[b].x - qrCenter.x, MARKER_CENTERS[b].y - qrCenter.y),
  );
  const found: (Point | null)[] = [null, null, null, null];
  const used = new Set<DarkBlob>();
  for (const idx of order) {
    const target = MARKER_CENTERS[idx];
    // Afim enquanto há poucos pontos (perspectiva estimada num QR pequeno extrapola mal).
    const t = from.length >= 6 ? (solveHomography(from, to) ?? solveAffine(from, to)) : solveAffine(from, to);
    if (!t) return null;
    const guess = applyHomography(t, target);
    const scale = localScale(t, target);
    const expectedArea = (MARKER * scale) ** 2;
    const dist = Math.hypot(target.x - qrCenter.x, target.y - qrCenter.y);
    const radius = Math.max(12, 0.3 * dist) * scale;
    let best: DarkBlob | null = null;
    let bestScore = Infinity;
    for (const b of candidates) {
      if (used.has(b)) continue;
      const ratio = b.area / expectedArea;
      if (ratio < 0.55 || ratio > 1.9) continue;
      const d = Math.hypot(b.cx - guess.x, b.cy - guess.y);
      if (d > radius) continue;
      const score = d / radius + Math.abs(Math.log(ratio));
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    if (!best) return null;
    used.add(best);
    found[idx] = { x: best.cx, y: best.cy };
    from.push(target);
    to.push(found[idx]!);
  }
  return found as Point[];
}

/** Pontos de amostragem dos anéis do nº da chamada (mm): para cada ângulo, três raios no contorno e um no miolo. */
const CALL_RING_SAMPLES = (() => {
  const out: { ring: Point[]; inner: Point }[] = [];
  for (const row of callNumberBubbles()) {
    for (const b of row) {
      for (let k = 0; k < 16; k++) {
        const a = (2 * Math.PI * (k + 0.5)) / 16;
        const c = Math.cos(a);
        const s = Math.sin(a);
        out.push({
          ring: [1.85, 2.1, 2.35].map((r) => ({ x: b.cx + r * c, y: b.cy + r * s })),
          inner: { x: b.cx + 1.35 * c, y: b.cy + 1.35 * s },
        });
      }
    }
  }
  return out;
})();
const CALL_CENTER: Point = (() => {
  const all = callNumberBubbles().flat();
  return { x: all.reduce((a, b) => a + b.cx, 0) / all.length, y: all.reduce((a, b) => a + b.cy, 0) / all.length };
})();

/**
 * Contornos impressos das 20 bolinhas do nº da chamada vistos por uma transformação: quanto o anel
 * (o ponto mais escuro numa faixa de ±0,25 mm) é mais escuro que o miolo, em níveis de cinza. O bloco
 * pode estar até 2,5 mm fora do lugar previsto pelos cantos (papel curvo). Só a orientação certa
 * encontra os 20 anéis: serve para saber o lado de cima sem o QR Code.
 */
function layoutEvidence(gray: GrayImage, t: Homography): number {
  const p0 = applyHomography(t, CALL_CENTER);
  const px = applyHomography(t, { x: CALL_CENTER.x + 1, y: CALL_CENTER.y });
  const py = applyHomography(t, { x: CALL_CENTER.x, y: CALL_CENTER.y + 1 });
  const j = [px.x - p0.x, py.x - p0.x, px.y - p0.y, py.y - p0.y];
  const base = CALL_RING_SAMPLES.map((smp) => ({ ring: smp.ring.map((q) => applyHomography(t, q)), inner: applyHomography(t, smp.inner) }));
  const w = gray.width - 1;
  const h = gray.height - 1;
  let best = 0;
  for (let sy = -2.5; sy <= 2.5 + 1e-9; sy += 0.5) {
    for (let sx = -2.5; sx <= 2.5 + 1e-9; sx += 0.5) {
      const ox = j[0] * sx + j[1] * sy;
      const oy = j[2] * sx + j[3] * sy;
      let diff = 0;
      let valid = true;
      for (const smp of base) {
        let ring = 255;
        for (const q of smp.ring) {
          const x = q.x + ox;
          const y = q.y + oy;
          if (x < 0 || y < 0 || x >= w || y >= h) {
            valid = false;
            break;
          }
          ring = Math.min(ring, sampleBilinear(gray, x, y));
        }
        const x = smp.inner.x + ox;
        const y = smp.inner.y + oy;
        if (!valid || x < 0 || y < 0 || x >= w || y >= h) {
          valid = false;
          break;
        }
        diff += sampleBilinear(gray, x, y) - ring;
      }
      if (valid) best = Math.max(best, diff / base.length);
    }
  }
  return best;
}

/** Abaixo disto (níveis de cinza) os anéis do nº da chamada não aparecem: não é a folha. */
const MIN_LAYOUT_EVIDENCE = 15;
/** A orientação escolhida precisa mostrar os anéis bem mais que a folha de cabeça para baixo. */
const MIN_EVIDENCE_RATIO = 1.6;
/** Quadriláteros (os maiores) que passam pelo teste dos anéis. */
const BLIND_QUADS = 8;

/**
 * Sem o QR: entre os candidatos maiores, escolhe os quatro que formam o maior quadrilátero com o
 * formato da folha e decide qual é a folha, e qual canto é qual, pelos anéis impressos do nº da
 * chamada (eles existem mesmo com o QR ilegível ou apagado).
 */
function markersBlind(gray: GrayImage, candidates: DarkBlob[]): Point[] | null {
  const pool = [...candidates].sort((a, b) => b.area - a.area).slice(0, 24);
  const quads: { quad: DarkBlob[]; area: number }[] = [];
  const n = pool.length;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const four = [pool[a], pool[b], pool[c], pool[d]];
          const areas = four.map((q) => q.area);
          // Com a foto em perspectiva, os quadrados de longe saem bem menores que os de perto.
          if (Math.max(...areas) > 5 * Math.min(...areas)) continue;
          const mx = four.reduce((s, q) => s + q.cx, 0) / 4;
          const my = four.reduce((s, q) => s + q.cy, 0) / 4;
          const quad = [...four].sort((p, q) => Math.atan2(p.cy - my, p.cx - mx) - Math.atan2(q.cy - my, q.cx - mx));
          let area2 = 0;
          let convex = true;
          let sign = 0;
          for (let k = 0; k < 4; k++) {
            const p = quad[k];
            const q = quad[(k + 1) % 4];
            const r = quad[(k + 2) % 4];
            area2 += p.cx * q.cy - q.cx * p.cy;
            const cross = (q.cx - p.cx) * (r.cy - q.cy) - (q.cy - p.cy) * (r.cx - q.cx);
            const s = Math.sign(cross);
            if (sign === 0) sign = s;
            else if (s !== sign) convex = false;
          }
          if (!convex) continue;
          const area = Math.abs(area2) / 2;
          const side = (k: number) => Math.hypot(quad[(k + 1) % 4].cx - quad[k].cx, quad[(k + 1) % 4].cy - quad[k].cy);
          const s02 = (side(0) + side(2)) / 2;
          const s13 = (side(1) + side(3)) / 2;
          const aspect = Math.max(s02, s13) / Math.min(s02, s13);
          const expected = (SHEET_H - MARKER) / (SHEET_W - MARKER);
          if (aspect < expected * 0.75 || aspect > expected * 1.3) continue;
          // Tamanho dos quadrados coerente com o tamanho do quadrilátero.
          const mmPerPx = Math.sqrt(((SHEET_W - MARKER) * (SHEET_H - MARKER)) / area);
          const sideMm = (Math.sqrt(areas.reduce((s, v) => s + v, 0) / 4) * mmPerPx) / MARKER;
          if (sideMm < 0.6 || sideMm > 1.6) continue;
          quads.push({ quad, area });
        }
  if (!quads.length) return null;

  // Tenta as correspondências (4 rotações, nos dois sentidos) que não espelham a folha e têm o lado
  // comprido da folha no lado comprido do quadrilátero (sobram a folha em pé e de cabeça para baixo).
  const sheetCorners = [MARKER_CENTERS[0], MARKER_CENTERS[1], MARKER_CENTERS[3], MARKER_CENTERS[2]];
  const tried: { points: Point[]; evidence: number }[] = [];
  for (const { quad } of quads.sort((a, b) => b.area - a.area).slice(0, BLIND_QUADS)) {
    for (const dir of [1, -1]) {
      for (let rot = 0; rot < 4; rot++) {
        const pts = [0, 1, 2, 3].map((k) => {
          const q = quad[(((rot + dir * k) % 4) + 4) % 4];
          return { x: q.cx, y: q.cy };
        });
        // Sup. esq. → sup. dir. → inf. dir. gira no sentido horário na folha; na foto também.
        const cross = (pts[1].x - pts[0].x) * (pts[2].y - pts[1].y) - (pts[1].y - pts[0].y) * (pts[2].x - pts[1].x);
        if (cross <= 0) continue;
        const top = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const left = Math.hypot(pts[3].x - pts[0].x, pts[3].y - pts[0].y);
        if (left < top) continue;
        const t = solveHomography(sheetCorners, pts);
        if (!t) continue;
        const evidence = layoutEvidence(gray, t);
        tried.push({ points: pts, evidence });
      }
    }
  }
  if (!tried.length) return null;
  const choice = tried.reduce((a, b) => (b.evidence > a.evidence ? b : a));
  // A melhor alternativa com o canto sup. esq. em outro lugar (folha girada ou outro quadrilátero).
  const diagonal = Math.hypot(choice.points[2].x - choice.points[0].x, choice.points[2].y - choice.points[0].y);
  const rival = Math.max(
    0,
    ...tried
      .filter((c) => Math.hypot(c.points[0].x - choice.points[0].x, c.points[0].y - choice.points[0].y) > diagonal / 4)
      .map((c) => c.evidence),
  );
  if (choice.evidence < MIN_LAYOUT_EVIDENCE || choice.evidence < MIN_EVIDENCE_RATIO * rival) return null;
  const [tl, tr, br, bl] = choice.points;
  return [tl, tr, bl, br];
}

/**
 * Acha a folha na foto: os quatro quadrados dos cantos e a homografia milímetro → pixel.
 * Com QR, a posição dele confirma a escolha dos quadrados.
 */
export function locateSheet(gray: GrayImage, qr: QrDetection | null): SheetLocation | null {
  const candidates = squareCandidates(gray);
  const attempts: (Point[] | null)[] = [];
  if (qr) attempts.push(markersFromQr(candidates, qr));
  attempts.push(markersBlind(gray, candidates));

  for (const rough of attempts) {
    if (!rough) continue;
    const roughT = solveHomography(MARKER_CENTERS, rough);
    if (!roughT) continue;
    const refined: Point[] = [];
    for (let i = 0; i < 4; i++) {
      const side = MARKER * localScale(roughT, MARKER_CENTERS[i]);
      refined.push(refineMarker(gray, rough[i], side) ?? rough[i]);
    }
    const toImage = solveHomography(MARKER_CENTERS, refined);
    if (!toImage) continue;
    let qrErrorMm: number | null = null;
    if (qr) {
      const toSheet = invertHomography(toImage);
      if (!toSheet) continue;
      const expected = qrSymbolCorners();
      qrErrorMm = Math.max(
        ...qrPoints(qr).map((p, i) => {
          const q = applyHomography(toSheet, p);
          return Math.hypot(q.x - expected[i].x, q.y - expected[i].y);
        }),
      );
      if (qrErrorMm > MAX_QR_ERROR_MM) continue;
    }
    const pxPerMm = localScale(toImage, { x: SHEET_W / 2, y: SHEET_H / 2 });
    return { toImage, markers: refined, qrErrorMm, pxPerMm };
  }
  return null;
}
