import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { isResetTokenValid } from "@/lib/account/reset-link";

// O link carrega o código de troca na URL: não deixa o navegador repassá-lo a outros sites.
export const metadata: Metadata = { title: "Criar nova senha", referrer: "no-referrer" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function RedefinirSenhaPage({ searchParams }: PageProps<"/redefinir-senha">) {
  const sp = await searchParams;
  const token = one(sp.token);
  const valid = token !== "" && one(sp.error) === "" && (await isResetTokenValid(token));

  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Criar nova senha</h1>
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="space-y-3 text-sm text-slate-700" data-testid="link-invalido">
          <p>Este link não vale mais: ele expirou (vale por 1 hora), já foi usado ou foi copiado pela metade.</p>
          <Link href="/esqueci-senha" className="block w-full rounded-md bg-indigo-600 py-2 text-center font-medium text-white hover:bg-indigo-700">
            Pedir um novo link
          </Link>
        </div>
      )}
      <p className="mt-5 text-center text-sm">
        <Link href="/entrar" className="text-indigo-700 hover:underline">Voltar para Entrar</Link>
      </p>
    </>
  );
}
