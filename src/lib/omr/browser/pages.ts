/**
 * Transforma os arquivos enviados em imagens para o leitor: cada página de PDF (pelo PDF.js) ou
 * cada foto. Roda no navegador. As imagens ficam com no máximo MAX_SIDE pixels no lado maior.
 */

/** Lado maior das imagens lidas: cerca de 200 dpi numa folha A4, mais do que o leitor precisa. */
const MAX_SIDE = 2400;

export type PageImage = { width: number; height: number; data: Uint8ClampedArray };

/** page: número da página do PDF (null para foto); total: páginas do arquivo. */
export type PageResult = { page: number | null; total: number; image?: PageImage; error?: string };

export const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

function canvasPixels(canvas: HTMLCanvasElement): PageImage {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("O navegador não liberou o desenho da imagem.");
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data };
}

async function imagePage(file: File): Promise<PageImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("O navegador não conseguiu abrir esta imagem. Envie em JPG ou PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("O navegador não liberou o desenho da imagem.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvasPixels(canvas);
}

/** Páginas de um arquivo, uma de cada vez (para não ocupar a memória com o PDF inteiro). */
export async function* filePages(file: File): AsyncGenerator<PageResult> {
  if (!isPdf(file)) {
    try {
      yield { page: null, total: 1, image: await imagePage(file) };
    } catch (err) {
      yield { page: null, total: 1, error: err instanceof Error ? err.message : String(err) };
    }
    return;
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Worker e decodificadores servidos pelo próprio site (scripts/copy-vendor.mjs).
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.js";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: "/vendor/pdfjs/wasm/", verbosity: 0 });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch {
    await task.destroy();
    yield { page: null, total: 1, error: "Não consegui abrir este PDF. Ele pode estar protegido por senha ou danificado." };
    return;
  }
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      try {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        // 72 pontos por polegada: até 300 dpi, limitado pelo MAX_SIDE.
        const scale = Math.min(300 / 72, MAX_SIDE / Math.max(base.width, base.height));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        await page.render({ canvas, viewport, background: "#ffffff" }).promise;
        const image = canvasPixels(canvas);
        page.cleanup();
        canvas.width = canvas.height = 0;
        yield { page: n, total: doc.numPages, image };
      } catch {
        yield { page: n, total: doc.numPages, error: "Não consegui desenhar esta página do PDF." };
      }
    }
  } finally {
    await task.destroy();
  }
}

/** Imagem em tons de cinza (folha endireitada) para JPEG, para mostrar na conferência. */
export async function grayToObjectUrl(width: number, height: number, gray: Uint8Array): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("O navegador não liberou o desenho da imagem.");
  const img = ctx.createImageData(width, height);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    img.data[j] = img.data[j + 1] = img.data[j + 2] = gray[i];
    img.data[j + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("Não consegui gerar a imagem da folha.");
  return URL.createObjectURL(blob);
}
