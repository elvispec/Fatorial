import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { isEmailConfigured } from "@/lib/email/config";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default async function EsqueciSenhaPage() {
  await connection(); // a configuração do e-mail é lida a cada visita, não no build
  const emailOn = isEmailConfigured();
  return (
    <>
      <h1 className="mb-2 text-lg font-semibold">Esqueci minha senha</h1>
      {emailOn ? (
        <>
          <p className="mb-4 text-sm text-slate-600">Digite o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.</p>
          <ForgotPasswordForm />
        </>
      ) : (
        <div className="space-y-2 text-sm text-slate-700" data-testid="sem-email">
          <p>Por enquanto, o Fatorial ainda não envia e-mails.</p>
          <p>
            Peça a quem administra o Fatorial um link para criar uma nova senha. O link vale por 1 hora e só funciona uma vez.
          </p>
        </div>
      )}
      <p className="mt-5 text-center text-sm">
        <Link href="/entrar" className="text-indigo-700 hover:underline">Voltar para Entrar</Link>
      </p>
    </>
  );
}
