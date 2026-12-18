import { create } from "qrcode";

/** Módulos de margem branca em volta do QR Code (a norma pede pelo menos 4). */
export const QR_QUIET_ZONE = 4;

/**
 * Desenho do QR Code como um caminho SVG, em unidades de módulo e já com a margem branca.
 * Nível de correção Q: o código continua legível com parte dele riscada ou manchada.
 */
export function qrPath(text: string): { path: string; size: number } {
  const { modules } = create(text, { errorCorrectionLevel: "Q" });
  const n = modules.size;
  let path = "";
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!modules.get(r, c)) {
        c++;
        continue;
      }
      const start = c;
      while (c < n && modules.get(r, c)) c++;
      // Uma faixa por sequência de módulos escuros na linha.
      path += `M${start + QR_QUIET_ZONE} ${r + QR_QUIET_ZONE}h${c - start}v1h${start - c}z`;
    }
  }
  return { path, size: n + 2 * QR_QUIET_ZONE };
}
