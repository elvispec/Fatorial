import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import type { CurrentUser } from "@/lib/session";

/** Abas do menu principal, na ordem do fluxo de uso. */
export const NAV_ITEMS = [
  { href: "/questoes", label: "Banco de questões" },
  { href: "/provas", label: "Provas" },
  { href: "/corrigir", label: "Corrigir provas" },
  { href: "/resultados", label: "Resultados" },
  { href: "/como-utilizar", label: "Como utilizar" },
] as const;

/** Cabeçalho das páginas com login: menu, link para "Minha conta" e "Sair". */
export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/questoes" className="text-xl font-bold tracking-tight text-indigo-700">
            Fatorial
          </Link>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {NAV_ITEMS.map((item) => (
              <Link key={item.href} href={item.href} className="font-medium text-slate-700 hover:text-indigo-700">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1 text-sm text-slate-600">
          <span className="hidden pr-2 sm:inline">{user.name}</span>
          <Link href="/conta" className="rounded-md px-3 py-1.5 hover:bg-slate-100">
            Minha conta
          </Link>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}

/** Cabeçalho para quem não entrou (página "Como utilizar" aberta a todos). */
export function PublicHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/entrar" className="text-xl font-bold tracking-tight text-indigo-700">
          Fatorial
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <Link href="/entrar" className="rounded-md px-3 py-1.5 text-slate-700 hover:bg-slate-100">
            Entrar
          </Link>
          <Link href="/cadastrar" className="rounded-md bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700">
            Criar conta
          </Link>
        </div>
      </div>
    </header>
  );
}
