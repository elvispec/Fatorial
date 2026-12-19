/** Leitor de QR (zxing-wasm) configurado para Node, usado só nos testes. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import type { RgbaImage } from "../image";
import type { QrDetection } from "../locate";

let prepared = false;

export async function detectQrNode(img: RgbaImage): Promise<QrDetection | null> {
  if (!prepared) {
    const require = createRequire(import.meta.url);
    const wasmPath = require.resolve("zxing-wasm/reader/zxing_reader.wasm");
    const bytes = readFileSync(wasmPath);
    prepareZXingModule({ overrides: { wasmBinary: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer } });
    prepared = true;
  }
  const results = await readBarcodes(img as unknown as ImageData, { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 4 });
  const r = results.find((x) => x.isValid && x.text.startsWith("F"));
  if (!r) return null;
  const { topLeft, topRight, bottomRight, bottomLeft } = r.position;
  return { text: r.text, topLeft, topRight, bottomRight, bottomLeft };
}
