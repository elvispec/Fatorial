/** Alfabeto dos códigos de impressão (base 32 de Crockford: sem I, L, O e U). */
export const PRINT_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export type SheetPayload = { layoutVersion: number; code: string; version: string };

const PAYLOAD_RE = /^F(\d{1,3})-([0-9A-HJKMNP-TV-Z]{8})-([A-T])$/;

/** Lê o texto do QR da folha (ex.: F1-K7Q2M9TB-B). Null se não for uma folha do Fatorial. */
export function parseSheetPayload(text: string): SheetPayload | null {
  const m = PAYLOAD_RE.exec(text.trim());
  if (!m) return null;
  return { layoutVersion: Number(m[1]), code: m[2], version: m[3] };
}

/**
 * Normaliza um código digitado pelo professor: maiúsculas, sem espaços e com as trocas comuns de
 * Crockford (O → 0, I e L → 1). Null se não ficar com 8 caracteres válidos.
 */
export function normalizePrintCode(input: string): string | null {
  const s = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (s.length !== 8) return null;
  for (const ch of s) if (!PRINT_CODE_ALPHABET.includes(ch)) return null;
  return s;
}
