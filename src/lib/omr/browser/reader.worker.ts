/**
 * Worker da correção: tudo o que é pesado (QR Code, cantos, endireitar e bolinhas) roda aqui, para a
 * página continuar respondendo enquanto um PDF com muitas folhas é lido.
 */
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { toGray } from "../image";
import { locateSheet, type QrDetection } from "../locate";
import { readMarks } from "../marks";
import { rectify, type RectifiedSheet } from "../rectify";
import type { LocateReply, WorkerRequest, WorkerResponse } from "./protocol";

prepareZXingModule({
  overrides: {
    // O leitor fica no próprio site (copiado por scripts/copy-vendor.mjs), não numa CDN.
    locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? `${self.location.origin}/vendor/zxing-wasm/${path}` : prefix + path),
  },
});

/** Folhas endireitadas esperando a leitura das bolinhas (ou o código digitado pelo professor). */
const sheets = new Map<string, RectifiedSheet>();

async function detectQr(image: ImageData): Promise<QrDetection | null> {
  const results = await readBarcodes(image, { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 4 });
  // Prefere o QR da folha (começa com "F"); um QR qualquer só ajuda a achar a posição se for o único.
  const r = results.find((x) => x.isValid && /^F\d+-/.test(x.text)) ?? null;
  if (!r) return null;
  const { topLeft, topRight, bottomRight, bottomLeft } = r.position;
  return { text: r.text, topLeft, topRight, bottomRight, bottomLeft };
}

async function locate(sheetId: string, width: number, height: number, buffer: ArrayBuffer): Promise<LocateReply> {
  const rgba = new Uint8ClampedArray(buffer);
  const qr = await detectQr(new ImageData(rgba, width, height));
  const gray = toGray({ width, height, data: rgba });
  const loc = locateSheet(gray, qr);
  if (!loc) return { ok: false, reason: qr ? "sem-cantos" : "sem-folha", qrText: qr?.text ?? null };
  const rect = rectify(gray, loc.toImage);
  sheets.set(sheetId, rect);
  const preview = rect.gray.data.slice();
  return {
    ok: true,
    qrText: qr?.text ?? null,
    pxPerMm: loc.pxPerMm,
    preview: { width: rect.gray.width, height: rect.gray.height, data: preview.buffer, margin: rect.margin, pxPerMm: rect.pxPerMm },
  };
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  if (msg.type === "release") {
    sheets.delete(msg.sheetId);
    return;
  }
  // Com { transfer } a mesma chamada vale para os tipos do DOM e do worker.
  const post = (res: WorkerResponse, transfer: Transferable[] = []) => self.postMessage(res, { transfer });
  try {
    if (msg.type === "locate") {
      const reply = await locate(msg.sheetId, msg.width, msg.height, msg.data);
      post({ type: "located", requestId: msg.requestId, reply }, reply.ok ? [reply.preview.data] : []);
    } else if (msg.type === "marks") {
      const rect = sheets.get(msg.sheetId);
      if (!rect) throw new Error("A imagem desta folha não está mais na memória. Envie o arquivo de novo.");
      post({ type: "marks", requestId: msg.requestId, marks: readMarks(rect, msg.questions) });
    }
  } catch (err) {
    post({ type: "error", requestId: msg.requestId, message: err instanceof Error ? err.message : String(err) });
  }
};
