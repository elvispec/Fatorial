import "server-only";
import { existsSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import puppeteer, { type Browser } from "puppeteer-core";

/** Caminhos comuns do Chrome para rodar fora do Vercel (desenvolvimento local). */
const LOCAL_CHROME_PATHS = [
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];

async function launch(): Promise<Browser> {
  if (process.env.VERCEL) {
    // No Vercel usamos o Chromium próprio para ambientes serverless.
    const chromium = (await import("@sparticuz/chromium")).default;
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
    });
  }
  const executablePath = process.env.CHROME_PATH || LOCAL_CHROME_PATHS.find((p) => existsSync(p));
  if (!executablePath) {
    throw new Error("Chrome não encontrado. Instale o Google Chrome ou defina CHROME_PATH no arquivo .env.");
  }
  return puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * Abre uma página do próprio app num Chrome embutido, com o cookie de login de quem pediu,
 * e imprime em PDF (A4). Cada ".pe-sheet" da página vira uma parte com numeração própria
 * no rodapé (ex.: "Versão B · Página 1 de 2"), e as partes são unidas num único arquivo.
 */
export async function renderPdf({
  url,
  cookie,
  footerLabels,
}: {
  url: string;
  cookie: string;
  /** Um rótulo de rodapé por parte (".pe-sheet"), na ordem da página. */
  footerLabels: string[];
}) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    if (cookie) await page.setExtraHTTPHeaders({ cookie });
    const res = await page.goto(url, { waitUntil: "networkidle0", timeout: 45_000 });
    if (!res || !res.ok()) throw new Error(`A página de impressão respondeu ${res?.status() ?? "sem resposta"}.`);
    await page.evaluate(() => document.fonts.ready);

    const sheetCount = await page.evaluate(() => document.querySelectorAll(".pe-sheet").length);
    const merged = await PDFDocument.create();
    for (let i = 0; i < sheetCount; i++) {
      await page.evaluate((only) => {
        document.querySelectorAll<HTMLElement>(".pe-sheet").forEach((el, k) => {
          el.style.display = k === only ? "" : "none";
        });
      }, i);
      const part = await page.pdf({
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: `<div style="width:100%;font-size:8px;color:#64748b;padding:0 13mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>${escapeHtml(footerLabels[i] ?? "")}</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
      });
      const doc = await PDFDocument.load(part);
      const pages = await merged.copyPages(doc, doc.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    }
    return await merged.save();
  } finally {
    await browser.close();
  }
}
