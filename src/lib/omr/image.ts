/**
 * Operações de imagem usadas pela leitura da folha. Código puro (sem DOM), para rodar no navegador
 * e nos testes em Node.
 */

export type Point = { x: number; y: number };

/** Imagem em tons de cinza, um byte por pixel: 0 = preto, 255 = branco. */
export type GrayImage = { width: number; height: number; data: Uint8Array };

/** Mesmo formato do ImageData do navegador (RGBA, 4 bytes por pixel). */
export type RgbaImage = { width: number; height: number; data: Uint8ClampedArray };

/**
 * Converte para cinza pelo menor dos três canais. Assim a caneta azul fica tão escura quanto a
 * preta (o canal vermelho da tinta azul é baixo), e o papel continua claro.
 */
export function toGray(img: RgbaImage): GrayImage {
  const { width, height, data } = img;
  const out = new Uint8Array(width * height);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    out[j] = r < g ? (r < b ? r : b) : g < b ? g : b;
  }
  return { width, height, data: out };
}

/** Valor interpolado no ponto (x, y), em coordenadas de pixel (centro do pixel 0 = 0,5). */
export function sampleBilinear(img: GrayImage, x: number, y: number): number {
  const { width, height, data } = img;
  const fx = x - 0.5;
  const fy = y - 0.5;
  let x0 = Math.floor(fx);
  let y0 = Math.floor(fy);
  let tx = fx - x0;
  let ty = fy - y0;
  if (x0 < 0) {
    x0 = 0;
    tx = 0;
  } else if (x0 >= width - 1) {
    x0 = width - 2;
    tx = 1;
  }
  if (y0 < 0) {
    y0 = 0;
    ty = 0;
  } else if (y0 >= height - 1) {
    y0 = height - 2;
    ty = 1;
  }
  const i = y0 * width + x0;
  const a = data[i] + (data[i + 1] - data[i]) * tx;
  const b = data[i + width] + (data[i + width + 1] - data[i + width]) * tx;
  return a + (b - a) * ty;
}

/** Máximo numa janela deslizante de 2r+1 pixels (horizontal e depois vertical), em O(n). */
export function maxFilter(img: GrayImage, r: number): GrayImage {
  const { width, height } = img;
  const tmp = new Uint8Array(width * height);
  const out = new Uint8Array(width * height);
  slidingMax(img.data, tmp, width, height, r, true);
  slidingMax(tmp, out, width, height, r, false);
  return { width, height, data: out };
}

function slidingMax(src: Uint8Array, dst: Uint8Array, width: number, height: number, r: number, horizontal: boolean) {
  const len = horizontal ? width : height;
  const lines = horizontal ? height : width;
  const step = horizontal ? 1 : width;
  const deque = new Int32Array(len);
  for (let line = 0; line < lines; line++) {
    const base = horizontal ? line * width : line;
    let head = 0;
    let tail = 0;
    // Janela [k - r, k + r]: entra o índice k + r e sai o que ficou antes de k - r.
    for (let k = 0; k < len + r; k++) {
      const add = k;
      if (add < len) {
        const v = src[base + add * step];
        while (tail > head && src[base + deque[tail - 1] * step] <= v) tail--;
        deque[tail++] = add;
      }
      const center = k - r;
      if (center >= 0) {
        while (deque[head] < center - r) head++;
        dst[base + center * step] = src[base + deque[head] * step];
      }
    }
  }
}

/** Média numa janela de 2r+1 pixels (caixa), usando somas acumuladas. */
export function boxBlur(img: GrayImage, r: number): GrayImage {
  const { width, height } = img;
  const tmp = new Float32Array(width * height);
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let acc = 0;
    let count = 0;
    for (let x = -r; x < width + r; x++) {
      if (x + r < width) {
        acc += img.data[row + x + r];
        count++;
      }
      if (x - r - 1 >= 0) {
        acc -= img.data[row + x - r - 1];
        count--;
      }
      if (x >= 0 && x < width) tmp[row + x] = acc / count;
    }
  }
  for (let x = 0; x < width; x++) {
    let acc = 0;
    let count = 0;
    for (let y = -r; y < height + r; y++) {
      if (y + r < height) {
        acc += tmp[(y + r) * width + x];
        count++;
      }
      if (y - r - 1 >= 0) {
        acc -= tmp[(y - r - 1) * width + x];
        count--;
      }
      if (y >= 0 && y < height) out[y * width + x] = Math.round(acc / count);
    }
  }
  return { width, height, data: out };
}

/** Soma acumulada 2D (com uma linha e uma coluna de zeros), para médias locais rápidas. */
export function integralImage(img: GrayImage): Float64Array {
  const { width, height, data } = img;
  const w1 = width + 1;
  const sum = new Float64Array(w1 * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowAcc = 0;
    for (let x = 0; x < width; x++) {
      rowAcc += data[y * width + x];
      sum[(y + 1) * w1 + x + 1] = sum[y * w1 + x + 1] + rowAcc;
    }
  }
  return sum;
}

/** Média do retângulo [x0, x1) × [y0, y1), já recortado aos limites da imagem. */
export function rectMean(sum: Float64Array, width: number, height: number, x0: number, y0: number, x1: number, y1: number) {
  const ax = Math.max(0, Math.min(width, x0));
  const bx = Math.max(0, Math.min(width, x1));
  const ay = Math.max(0, Math.min(height, y0));
  const by = Math.max(0, Math.min(height, y1));
  const area = (bx - ax) * (by - ay);
  if (area <= 0) return 255;
  const w1 = width + 1;
  return (sum[by * w1 + bx] - sum[ay * w1 + bx] - sum[by * w1 + ax] + sum[ay * w1 + ax]) / area;
}

/** Reduz a imagem por um fator inteiro, pela média de cada bloco. */
export function shrink(img: GrayImage, factor: number): GrayImage {
  if (factor <= 1) return img;
  const width = Math.floor(img.width / factor);
  const height = Math.floor(img.height / factor);
  const out = new Uint8Array(width * height);
  const area = factor * factor;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y * factor + dy) * img.width + x * factor;
        for (let dx = 0; dx < factor; dx++) acc += img.data[row + dx];
      }
      out[y * width + x] = Math.round(acc / area);
    }
  }
  return { width, height, data: out };
}
