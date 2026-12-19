import { SHEET_H, SHEET_W } from "@/lib/answer-sheet/layout";
import type { Homography } from "./homography";
import { boxBlur, maxFilter, sampleBilinear, type GrayImage, type Point } from "./image";

/**
 * Folha endireitada: a área útil da folha (mais uma margem) amostrada em `pxPerMm` pixels por
 * milímetro, já sem perspectiva. É a imagem que o professor vê na conferência.
 */
export type RectifiedSheet = {
  gray: GrayImage;
  /** Escuridão de cada pixel relativa ao papel em volta: 0 = papel, 1 = preto. */
  darkness: Float32Array;
  pxPerMm: number;
  /** Margem em mm além da área útil, em cada lado. */
  margin: number;
};

export const RECT_PX_PER_MM = 5;
export const RECT_MARGIN_MM = 4;

export function rectify(src: GrayImage, toImage: Homography, pxPerMm = RECT_PX_PER_MM, margin = RECT_MARGIN_MM): RectifiedSheet {
  const width = Math.round((SHEET_W + 2 * margin) * pxPerMm);
  const height = Math.round((SHEET_H + 2 * margin) * pxPerMm);
  const data = new Uint8Array(width * height);
  const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = toImage;
  for (let v = 0; v < height; v++) {
    const y = (v + 0.5) / pxPerMm - margin;
    for (let u = 0; u < width; u++) {
      const x = (u + 0.5) / pxPerMm - margin;
      const w = h6 * x + h7 * y + h8;
      const px = (h0 * x + h1 * y + h2) / w;
      const py = (h3 * x + h4 * y + h5) / w;
      data[v * width + u] =
        px < 0 || py < 0 || px >= src.width || py >= src.height ? 255 : Math.round(sampleBilinear(src, px, py));
    }
  }
  const gray: GrayImage = { width, height, data };

  // Nível do papel em cada ponto: o mais claro numa janela de 7 mm (maior que uma bolinha cheia),
  // suavizado. Dividir por ele tira sombra e iluminação desigual.
  const paper = boxBlur(maxFilter(gray, Math.round(3.5 * pxPerMm)), Math.round(3 * pxPerMm));
  const darkness = new Float32Array(width * height);
  for (let i = 0; i < darkness.length; i++) {
    const p = Math.max(paper.data[i], 24);
    const d = 1 - data[i] / p;
    darkness[i] = d < 0 ? 0 : d > 1 ? 1 : d;
  }
  return { gray, darkness, pxPerMm, margin };
}

/** Escuridão no ponto (mm da folha), por interpolação. */
export function darknessAt(r: RectifiedSheet, p: Point): number {
  const x = (p.x + r.margin) * r.pxPerMm;
  const y = (p.y + r.margin) * r.pxPerMm;
  const { width, height } = r.gray;
  const fx = Math.min(width - 1.001, Math.max(0, x - 0.5));
  const fy = Math.min(height - 1.001, Math.max(0, y - 0.5));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const i = y0 * width + x0;
  const d = r.darkness;
  const a = d[i] + (d[i + 1] - d[i]) * tx;
  const b = d[i + width] + (d[i + width + 1] - d[i + width]) * tx;
  return a + (b - a) * ty;
}
