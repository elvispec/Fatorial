/** Nome de arquivo seguro a partir do título (sem acentos, espaços ou símbolos). */
export function fileSlug(s: string, fallback = "prova") {
  return (
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 60) || fallback
  );
}
