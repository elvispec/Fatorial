// Copia para public/vendor os arquivos que o navegador baixa à parte na aba "Corrigir provas":
// o leitor de QR Code (zxing-wasm) e o worker e os decodificadores de imagem do PDF.js.
// Roda antes do dev e do build, sempre a partir dos pacotes instalados (as versões ficam iguais
// às do código que o site carrega). A pasta public/vendor não vai para o git.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "vendor");

rmSync(out, { recursive: true, force: true });

const zxingDir = join(out, "zxing-wasm");
mkdirSync(zxingDir, { recursive: true });
cpSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"), join(zxingDir, "zxing_reader.wasm"));

const pdfjsRoot = dirname(require.resolve("pdfjs-dist/package.json"));
const pdfjsDir = join(out, "pdfjs");
mkdirSync(join(pdfjsDir, "wasm"), { recursive: true });
// Extensão .js: o worker é um módulo e precisa ser servido como JavaScript.
cpSync(join(pdfjsRoot, "legacy", "build", "pdf.worker.min.mjs"), join(pdfjsDir, "pdf.worker.min.js"));
for (const name of readdirSync(join(pdfjsRoot, "wasm"))) {
  cpSync(join(pdfjsRoot, "wasm", name), join(pdfjsDir, "wasm", name));
}

console.log("public/vendor: zxing-wasm e PDF.js copiados.");
