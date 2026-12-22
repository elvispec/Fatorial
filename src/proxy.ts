import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Checagem otimista: só confere se existe o cookie de sessão.
 * A validação de verdade acontece no servidor (requireUser) em cada página e ação.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = new URL("/entrar", request.url);
    url.searchParams.set("voltar", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/questoes/:path*", "/provas/:path*", "/imprimir/:path*", "/corrigir/:path*", "/resultados/:path*", "/conta/:path*"],
};
