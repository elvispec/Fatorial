import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/questoes" className="text-xl font-bold tracking-tight text-indigo-700">
              Fatorial
            </Link>
            <nav className="flex gap-4 text-sm">
              <Link href="/questoes" className="font-medium text-slate-700 hover:text-indigo-700">
                Banco de questões
              </Link>
              <Link href="/provas" className="font-medium text-slate-700 hover:text-indigo-700">
                Provas
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="hidden sm:inline">{user.name}</span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
