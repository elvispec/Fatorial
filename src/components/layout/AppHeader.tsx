import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import type { CurrentUser } from "@/lib/session";
import { AccountLink, MainNav } from "./NavLinks";

/**
 * Cabeçalho das páginas com login. Em telas largas: logo, abas e conta numa linha; em telas menores,
 * as abas descem para uma segunda linha (no celular, uma linha que desliza para o lado).
 */
export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 pt-3 pb-1 lg:flex-nowrap lg:pb-3">
        <Link href="/questoes" className="order-1 text-xl font-bold tracking-tight text-indigo-700">
          Fatorial
        </Link>
        <div className="order-2 flex items-center gap-1 text-sm text-slate-600 lg:order-3">
          <span className="hidden max-w-36 truncate pr-1 sm:inline" title={user.name}>
            {user.name}
          </span>
          <AccountLink />
          <SignOutButton />
        </div>
        <div className="order-3 w-full lg:order-2 lg:mr-auto lg:w-auto">
          <MainNav />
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
