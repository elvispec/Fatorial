import type { RichDoc, RichMark, RichNode } from "./types";

/**
 * Lista branca do conteúdo aceito pelo servidor. Tudo o que vier do navegador
 * passa por aqui antes de ser salvo, então nós e atributos desconhecidos são descartados.
 */
const ALLOWED_MARKS = new Set(["bold", "italic", "underline", "strike", "subscript", "superscript"]);

export const IMAGE_SRC_PATTERN = /^\/api\/imagens\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_LATEX = 4000;
const MAX_TEXT = 20000;
const MAX_DEPTH = 12;

function num(v: unknown, min: number, max: number): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function str(v: unknown, max: number): string | undefined {
  return typeof v === "string" ? v.slice(0, max) : undefined;
}

function cleanMarks(marks: unknown): RichMark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: RichMark[] = [];
  for (const m of marks) {
    if (m && typeof m === "object" && ALLOWED_MARKS.has((m as RichMark).type)) {
      out.push({ type: (m as RichMark).type });
    }
  }
  return out.length ? out : undefined;
}

function cleanCellAttrs(attrs: Record<string, unknown> | undefined) {
  const colspan = num(attrs?.colspan, 1, 20) ?? 1;
  const rowspan = num(attrs?.rowspan, 1, 50) ?? 1;
  const colwidth = Array.isArray(attrs?.colwidth)
    ? (attrs!.colwidth as unknown[]).map((w) => num(w, 10, 2000) ?? null)
    : null;
  return { colspan, rowspan, colwidth };
}

function cleanChildren(content: unknown, depth: number): RichNode[] | undefined {
  if (!Array.isArray(content)) return undefined;
  const out: RichNode[] = [];
  for (const c of content) {
    const n = cleanNode(c, depth + 1);
    if (n) out.push(n);
  }
  return out;
}

function cleanNode(raw: unknown, depth: number): RichNode | null {
  if (!raw || typeof raw !== "object" || depth > MAX_DEPTH) return null;
  const node = raw as RichNode;
  const attrs = (node.attrs ?? {}) as Record<string, unknown>;

  switch (node.type) {
    case "text": {
      const text = str(node.text, MAX_TEXT);
      if (!text) return null;
      const marks = cleanMarks(node.marks);
      return marks ? { type: "text", text, marks } : { type: "text", text };
    }
    case "hardBreak":
      return { type: "hardBreak" };
    case "inlineMath":
    case "blockMath": {
      const latex = str(attrs.latex, MAX_LATEX)?.trim();
      if (!latex) return null;
      return { type: node.type, attrs: { latex } };
    }
    case "image": {
      const src = str(attrs.src, 200);
      if (!src || !IMAGE_SRC_PATTERN.test(src)) return null;
      return {
        type: "image",
        attrs: {
          src,
          alt: str(attrs.alt, 300) ?? null,
          width: num(attrs.width, 16, 2000) ?? null,
          height: num(attrs.height, 16, 4000) ?? null,
        },
      };
    }
    case "paragraph":
    case "bulletList":
    case "listItem":
    case "table":
    case "tableRow": {
      const content = cleanChildren(node.content, depth);
      return content?.length ? { type: node.type, content } : { type: node.type };
    }
    case "heading": {
      // Títulos só aparecem nas páginas extras da prova (níveis 2 e 3).
      const content = cleanChildren(node.content, depth);
      const level = num(attrs.level, 2, 3) ?? 2;
      return content?.length ? { type: "heading", attrs: { level }, content } : { type: "heading", attrs: { level } };
    }
    case "orderedList": {
      const content = cleanChildren(node.content, depth);
      return { type: "orderedList", attrs: { start: num(attrs.start, 0, 1000) ?? 1 }, content };
    }
    case "tableCell":
    case "tableHeader": {
      const content = cleanChildren(node.content, depth);
      return { type: node.type, attrs: cleanCellAttrs(attrs), content };
    }
    default:
      return null;
  }
}

export function sanitizeDoc(raw: unknown): RichDoc {
  const content =
    raw && typeof raw === "object" && (raw as RichNode).type === "doc"
      ? cleanChildren((raw as RichNode).content, 0)
      : undefined;
  return { type: "doc", content: content?.length ? content : [{ type: "paragraph" }] };
}

/** Texto puro (fórmulas viram o próprio LaTeX), usado na busca e para checar se está vazio. */
export function docToPlainText(doc: RichNode | null | undefined): string {
  if (!doc) return "";
  const parts: string[] = [];
  const walk = (n: RichNode) => {
    if (n.type === "text" && n.text) parts.push(n.text);
    else if ((n.type === "inlineMath" || n.type === "blockMath") && typeof n.attrs?.latex === "string")
      parts.push(` ${n.attrs.latex} `);
    else if (n.type === "image") parts.push(" [imagem] ");
    n.content?.forEach(walk);
    if (n.type === "paragraph" || n.type === "heading" || n.type === "blockMath" || n.type === "hardBreak") parts.push("\n");
  };
  walk(doc);
  return parts.join("").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}

/** Um documento conta como vazio se não tem texto, fórmula nem imagem. */
export function isDocEmpty(doc: RichNode | null | undefined): boolean {
  return docToPlainText(doc).length === 0;
}
