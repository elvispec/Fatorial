/**
 * Folhas de respostas sintéticas para os testes da leitura: desenha a folha a partir do layout
 * (quadrados, QR, bolinhas com letras cinza, textos simulados), preenche as marcas do "aluno" e
 * simula uma foto (perspectiva, fundo, sombra, desfoque e ruído). Só para testes.
 */
import { create } from "qrcode";
import { BUBBLE_D, CALL_NUMBER, GRID_TOP, MARKER, QR, SHEET_H, SHEET_W, callNumberBubbles, gridLayout, markers, qrPayload, type SheetQuestion } from "@/lib/answer-sheet/layout";
import { QR_QUIET_ZONE } from "@/lib/answer-sheet/qr";
import { applyHomography, invertHomography, solveHomography } from "../homography";
import type { Point, RgbaImage } from "../image";

/** Margens da área útil na página A4 (as mesmas do @page da impressão). */
export const PAGE_W = 210;
export const PAGE_H = 297;
export const CONTENT_LEFT = 13;
export const CONTENT_TOP = 14;

type Rgb = [number, number, number];
export const BLACK_INK: Rgb = [22, 22, 28];
export const BLUE_INK: Rgb = [28, 52, 150];
export const LIGHT_BLUE_INK: Rgb = [70, 110, 205];
export const PENCIL: Rgb = [120, 120, 125];

/** Marca do aluno numa bolinha. */
export type Mark =
  | { kind: "cheia"; ink?: Rgb; coverage?: number; radius?: number }
  | { kind: "fraca" }
  | { kind: "x"; ink?: Rgb };

export type SheetSpec = {
  code: string;
  version: string;
  questions: SheetQuestion[];
  /** Marcas por questão: índice da alternativa → marca. */
  marks: Record<number, Record<number, Mark>>;
  /** Dígitos do nº da chamada [dezena, unidade]; null = em branco. */
  callNumber: [number | null, number | null];
  /** Folha sem o QR Code (apagado ou coberto). */
  hideQr?: boolean;
};

/** Gerador pseudoaleatório (mulberry32), para os testes serem repetíveis. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Page {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  constructor(
    public res: number,
    private rand: () => number,
  ) {
    this.width = Math.round(PAGE_W * res);
    this.height = Math.round(PAGE_H * res);
    this.data = new Uint8ClampedArray(this.width * this.height * 4).fill(255);
  }

  /** Pinta um pixel misturando a cor com o que já está lá (alpha de 0 a 1). */
  blend(x: number, y: number, c: Rgb, alpha: number) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height || alpha <= 0) return;
    const i = (y * this.width + x) * 4;
    const a = Math.min(1, alpha);
    // Tinta escurece (multiplica), como caneta sobre papel.
    for (let k = 0; k < 3; k++) this.data[i + k] = this.data[i + k] * (1 - a + (a * c[k]) / 255);
  }

  /** Coordenadas em mm da área útil (origem no canto da área útil). */
  rect(x: number, y: number, w: number, h: number, c: Rgb, alpha = 1) {
    const x0 = Math.round((CONTENT_LEFT + x) * this.res);
    const y0 = Math.round((CONTENT_TOP + y) * this.res);
    const x1 = Math.round((CONTENT_LEFT + x + w) * this.res);
    const y1 = Math.round((CONTENT_TOP + y + h) * this.res);
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) this.blend(px, py, c, alpha);
  }

  /** Disco (ou anel, com `inner`) com borda suavizada; `holes` deixa falhas como num preenchimento à mão. */
  disc(cx: number, cy: number, r: number, c: Rgb, opts: { inner?: number; alpha?: number; holes?: number } = {}) {
    const res = this.res;
    const pcx = (CONTENT_LEFT + cx) * res;
    const pcy = (CONTENT_TOP + cy) * res;
    const pr = r * res;
    const pin = (opts.inner ?? -1) * res;
    const alpha = opts.alpha ?? 1;
    for (let py = Math.floor(pcy - pr - 2); py <= pcy + pr + 2; py++) {
      for (let px = Math.floor(pcx - pr - 2); px <= pcx + pr + 2; px++) {
        const d = Math.hypot(px + 0.5 - pcx, py + 0.5 - pcy);
        let cov = Math.min(1, Math.max(0, pr - d + 0.5));
        if (pin > 0) cov = Math.min(cov, Math.min(1, Math.max(0, d - pin + 0.5)));
        if (opts.holes && this.rand() < opts.holes) cov *= 0.15;
        this.blend(px, py, c, cov * alpha);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, width: number, c: Rgb) {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * this.res * 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, width / 2, c, { alpha: 0.35 });
    }
  }

  /** Imita uma letra cinza pequena (o desenho exato não importa para a leitura). */
  glyph(cx: number, cy: number, c: Rgb) {
    this.line(cx - 0.55, cy + 0.75, cx, cy - 0.75, 0.25, c);
    this.line(cx, cy - 0.75, cx + 0.55, cy + 0.75, 0.25, c);
    this.line(cx - 0.3, cy + 0.2, cx + 0.3, cy + 0.2, 0.25, c);
  }

  /** Linha de "texto" (blocos cinza com espaços), para a foto ter o ruído de uma folha real. */
  text(x: number, y: number, w: number, h: number, c: Rgb) {
    let cx = x;
    while (cx < x + w) {
      const word = 1.5 + this.rand() * 4;
      this.rect(cx, y, Math.min(word, x + w - cx), h, c, 0.75);
      cx += word + 0.9;
    }
  }
}

const GRAY_LETTER: Rgb = [119, 119, 119];

/** Desenha a folha de respostas preenchida numa página A4 em `res` pixels por mm. */
export function renderSheet(spec: SheetSpec, res = 8, seed = 1): RgbaImage {
  const rand = rng(seed);
  const page = new Page(res, rand);
  const black: Rgb = [0, 0, 0];
  for (const m of markers()) page.rect(m.x, m.y, MARKER, MARKER, black);

  const qr = create(qrPayload(spec.code, spec.version), { errorCorrectionLevel: "Q" }).modules;
  const mod = QR.size / (qr.size + 2 * QR_QUIET_ZONE);
  for (let r = 0; r < qr.size; r++)
    for (let c = 0; c < qr.size; c++)
      if (!spec.hideQr && qr.get(r, c)) page.rect(QR.x + (c + QR_QUIET_ZONE) * mod, QR.y + (r + QR_QUIET_ZONE) * mod, mod, mod, black);

  // Cabeçalho, campos e quadro "Como marcar" (só texto simulado).
  page.text(10, 2, 100, 3, [40, 40, 40]);
  page.text(10, 8, 110, 6, black);
  page.text(10, 18, 90, 2.5, [60, 60, 60]);
  page.rect(8, 44, 120, 0.25, black);
  page.rect(130, 44, 46, 0.25, black);
  page.text(90, 52, 80, 2.2, [50, 50, 50]);
  page.text(90, 58, 80, 2.2, [50, 50, 50]);
  page.disc(150, 66, BUBBLE_D / 2, black);
  page.text(95, 70, 60, 2.2, [50, 50, 50]);
  page.text(10, SHEET_H - 16, 90, 2.2, [60, 60, 60]);

  // Quadro do nº da chamada.
  page.rect(CALL_NUMBER.x, CALL_NUMBER.y, CALL_NUMBER.width, 0.3, black);
  page.rect(CALL_NUMBER.x, CALL_NUMBER.y + CALL_NUMBER.height, CALL_NUMBER.width, 0.3, black);
  page.text(CALL_NUMBER.labelX, CALL_NUMBER.y + 1.5, 22, 2.5, black);
  const drawBubble = (cx: number, cy: number) => {
    page.disc(cx, cy, BUBBLE_D / 2 + 0.15, black, { inner: BUBBLE_D / 2 - 0.15 });
    page.glyph(cx, cy, GRAY_LETTER);
  };
  const drawMark = (cx: number, cy: number, m: Mark) => {
    if (m.kind === "cheia") {
      page.disc(cx + (rand() - 0.5) * 0.4, cy + (rand() - 0.5) * 0.4, m.radius ?? 1.95, m.ink ?? BLUE_INK, {
        holes: 1 - (m.coverage ?? 0.95),
        alpha: 0.95,
      });
    } else if (m.kind === "fraca") {
      page.disc(cx, cy, 1.7, PENCIL, { alpha: 0.35, holes: 0.3 });
    } else {
      const ink = m.ink ?? BLUE_INK;
      page.line(cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, 0.45, ink);
      page.line(cx - 1.5, cy + 1.5, cx + 1.5, cy - 1.5, 0.45, ink);
    }
  };
  callNumberBubbles().forEach((row, r) => {
    row.forEach((b) => drawBubble(b.cx, b.cy));
    const digit = spec.callNumber[r];
    if (digit !== null) drawMark(row[digit].cx, row[digit].cy, { kind: "cheia", ink: BLACK_INK });
  });

  const grid = gridLayout(spec.questions);
  page.text(grid.left - 3, GRID_TOP - 5, 20, 2.6, black);
  page.rect(grid.left - 3, GRID_TOP - 1.5, grid.width + 6, 0.3, black);
  for (const it of grid.items) {
    page.text(it.x + 2, it.y + 1.8, 4, 2.4, black);
    it.bubbles.forEach((b) => drawBubble(b.cx, b.cy));
    const marks = spec.marks[it.number] ?? {};
    for (const [k, m] of Object.entries(marks)) {
      const b = it.bubbles[Number(k)];
      if (b) drawMark(b.cx, b.cy, m);
    }
  }
  return { width: page.width, height: page.height, data: page.data };
}

export type PhotoOptions = {
  width: number;
  height: number;
  /** Cantos da página (mm 0,0 / 210,0 / 210,297 / 0,297) na foto, em pixels. */
  corners: [Point, Point, Point, Point];
  background?: Rgb;
  /** Sombra: escurece até este fator num dos lados (0 = sem sombra). */
  shadow?: number;
  /** Passadas de desfoque (caixa de 3 × 3). */
  blur?: number;
  noise?: number;
  seed?: number;
  /** Papel curvo: deslocamento (mm) de cada ponto da página, além da perspectiva. */
  bend?: (p: Point) => Point;
};

/** Simula a foto da página: perspectiva, fundo, sombra, desfoque e ruído. */
export function photograph(page: RgbaImage, res: number, opts: PhotoOptions): { image: RgbaImage; pageToImage: number[] } {
  const rand = rng(opts.seed ?? 7);
  const pageCorners = [
    { x: 0, y: 0 },
    { x: PAGE_W, y: 0 },
    { x: PAGE_W, y: PAGE_H },
    { x: 0, y: PAGE_H },
  ];
  const pageToImage = solveHomography(pageCorners, opts.corners)!;
  const imageToPage = invertHomography(pageToImage)!;
  const { width, height } = opts;
  const out = new Uint8ClampedArray(width * height * 4);
  const bg = opts.background ?? [90, 70, 55];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let p = applyHomography(imageToPage, { x: x + 0.5, y: y + 0.5 });
      if (opts.bend) {
        // Aproximação de primeira ordem: o ponto q da página aparece onde estaria q + bend(q).
        const d = opts.bend(p);
        p = { x: p.x - d.x, y: p.y - d.y };
      }
      const px = p.x * res - 0.5;
      const py = p.y * res - 0.5;
      const o = (y * width + x) * 4;
      if (px < 0 || py < 0 || px >= page.width - 1 || py >= page.height - 1) {
        out[o] = bg[0];
        out[o + 1] = bg[1];
        out[o + 2] = bg[2];
      } else {
        const x0 = Math.floor(px);
        const y0 = Math.floor(py);
        const tx = px - x0;
        const ty = py - y0;
        for (let k = 0; k < 3; k++) {
          const i = (y0 * page.width + x0) * 4 + k;
          const a = page.data[i] + (page.data[i + 4] - page.data[i]) * tx;
          const b = page.data[i + page.width * 4] + (page.data[i + page.width * 4 + 4] - page.data[i + page.width * 4]) * tx;
          out[o + k] = a + (b - a) * ty;
        }
      }
      out[o + 3] = 255;
    }
  }
  if (opts.shadow) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = Math.min(1, Math.max(0, (x / width + y / height - 0.6) / 0.8));
        const f = 1 - opts.shadow * t;
        const o = (y * width + x) * 4;
        for (let k = 0; k < 3; k++) out[o + k] *= f;
      }
    }
  }
  for (let pass = 0; pass < (opts.blur ?? 0); pass++) boxBlur3(out, width, height);
  if (opts.noise) {
    for (let i = 0; i < out.length; i += 4) {
      const n = (rand() - 0.5) * 2 * opts.noise;
      for (let k = 0; k < 3; k++) out[i + k] += n;
    }
  }
  return { image: { width, height, data: out }, pageToImage };
}

function boxBlur3(data: Uint8ClampedArray, width: number, height: number) {
  const src = Uint8ClampedArray.from(data);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      for (let k = 0; k < 3; k++) {
        let acc = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) acc += src[((y + dy) * width + x + dx) * 4 + k];
        data[(y * width + x) * 4 + k] = acc / 9;
      }
    }
  }
}

/** Mapeia mm da área útil para mm da página (para conferir posições nos testes). */
export const contentToPage = (p: Point): Point => ({ x: p.x + CONTENT_LEFT, y: p.y + CONTENT_TOP });

export const SHEET_SIZE = { width: SHEET_W, height: SHEET_H };
