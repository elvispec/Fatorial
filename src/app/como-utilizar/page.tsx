import type { Metadata } from "next";
import { Guide } from "@/components/guide/Guide";
import { AppHeader, PublicHeader } from "@/components/layout/AppHeader";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Como utilizar" };

/** Aberta a todos: com login, aparece com o menu do site; sem login, com os botões de entrar e criar conta. */
export default async function ComoUtilizarPage() {
  const user = await getCurrentUser();
  return (
    <>
      {user ? <AppHeader user={user} /> : <PublicHeader />}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Guide loggedIn={user !== null} />
      </main>
    </>
  );
}
