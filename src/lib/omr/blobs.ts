import { integralImage, rectMean, type GrayImage } from "./image";

/** Mancha escura (componente conexo) com as medidas usadas para reconhecer os quadrados dos cantos. */
export type DarkBlob = {
  area: number;
  /** Centro de massa, em pixels da imagem. */
  cx: number;
  cy: number;
  /** Razão entre o eixo maior e o menor (1 = tão largo quanto alto, em qualquer ângulo). */
  elongation: number;
  /**
   * Área dividida pela área do retângulo com os mesmos momentos de inércia: perto de 1 para um
   * quadrado ou retângulo cheio (em qualquer rotação), bem menor para anéis, letras e traços.
   */
  fill: number;
  /** Encosta na borda da região analisada (pode estar cortada). */
  touchesBorder: boolean;
};

export type Region = { x0: number; y0: number; x1: number; y1: number };

/**
 * Manchas escuras de uma região. Um pixel é escuro quando fica abaixo de `ratio` vezes a média
 * da vizinhança (janela de `window` pixels), o que tolera sombra e iluminação desigual.
 */
export function darkBlobs(img: GrayImage, region: Region, window: number, ratio = 0.7, minArea = 12): DarkBlob[] {
  const x0 = Math.max(0, Math.floor(region.x0));
  const y0 = Math.max(0, Math.floor(region.y0));
  const x1 = Math.min(img.width, Math.ceil(region.x1));
  const y1 = Math.min(img.height, Math.ceil(region.y1));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < 3 || h < 3) return [];

  const sub = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) sub.set(img.data.subarray((y0 + y) * img.width + x0, (y0 + y) * img.width + x1), y * w);
  const subImg: GrayImage = { width: w, height: h, data: sub };
  const sum = integralImage(subImg);
  const half = Math.max(2, Math.floor(window / 2));

  const dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const mean = rectMean(sum, w, h, x - half, y - half, x + half + 1, y + half + 1);
      if (sub[y * w + x] < mean * ratio) dark[y * w + x] = 1;
    }
  }

  // Rotulação em duas passadas (vizinhança de 8) com união-busca.
  const labels = new Int32Array(w * h);
  const parent: number[] = [0];
  const find = (a: number) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!dark[i]) continue;
      const neighbors: number[] = [];
      if (x > 0 && labels[i - 1]) neighbors.push(labels[i - 1]);
      if (y > 0) {
        if (labels[i - w]) neighbors.push(labels[i - w]);
        if (x > 0 && labels[i - w - 1]) neighbors.push(labels[i - w - 1]);
        if (x < w - 1 && labels[i - w + 1]) neighbors.push(labels[i - w + 1]);
      }
      if (neighbors.length === 0) {
        const id = parent.length;
        parent.push(id);
        labels[i] = id;
      } else {
        let min = neighbors[0];
        for (const n of neighbors) if (n < min) min = n;
        labels[i] = min;
        for (const n of neighbors) union(min, n);
      }
    }
  }

  type Acc = { n: number; sx: number; sy: number; sxx: number; syy: number; sxy: number; border: boolean };
  const stats = new Map<number, Acc>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = labels[y * w + x];
      if (!l) continue;
      const root = find(l);
      let s = stats.get(root);
      if (!s) {
        s = { n: 0, sx: 0, sy: 0, sxx: 0, syy: 0, sxy: 0, border: false };
        stats.set(root, s);
      }
      // Coordenadas relativas ao canto da região, para não perder precisão nas somas.
      s.n++;
      s.sx += x;
      s.sy += y;
      s.sxx += x * x;
      s.syy += y * y;
      s.sxy += x * y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) s.border = true;
    }
  }

  const blobs: DarkBlob[] = [];
  for (const s of stats.values()) {
    if (s.n < minArea) continue;
    const mx = s.sx / s.n;
    const my = s.sy / s.n;
    // Covariância com a correção de 1/12 de cada pixel (um quadrado de lado 1, não um ponto).
    const vxx = s.sxx / s.n - mx * mx + 1 / 12;
    const vyy = s.syy / s.n - my * my + 1 / 12;
    const vxy = s.sxy / s.n - mx * my;
    const tr = vxx + vyy;
    const det = vxx * vyy - vxy * vxy;
    const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
    const l1 = tr / 2 + disc;
    const l2 = Math.max(1e-9, tr / 2 - disc);
    blobs.push({
      area: s.n,
      cx: x0 + mx + 0.5,
      cy: y0 + my + 0.5,
      elongation: Math.sqrt(l1 / l2),
      fill: s.n / (12 * Math.sqrt(l1 * l2)),
      touchesBorder: s.border,
    });
  }
  return blobs;
}

/** Mancha com cara de quadrado cheio (os marcadores dos cantos). Círculos cheios também passam. */
export const isSolidSquarish = (b: DarkBlob) => !b.touchesBorder && b.elongation < 1.8 && b.fill > 0.82 && b.fill < 1.2;
