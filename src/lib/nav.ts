/** Abas do menu principal, na ordem do fluxo de uso (pedido do Elvis, 27/12/2026). */
export const NAV_ITEMS = [
  { href: "/como-utilizar", label: "Como utilizar" },
  { href: "/questoes", label: "Banco de questões" },
  { href: "/provas", label: "Provas" },
  { href: "/corrigir", label: "Corrigir provas" },
  { href: "/resultados", label: "Resultados" },
] as const;

/** A aba vale para a própria página e para as de dentro dela (/provas/123 sublinha "Provas"). */
export const isActivePath = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
