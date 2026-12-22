import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { ResetLinkGenerator } from "@/components/account/ResetLinkGenerator";
import { isAdminEmail } from "@/lib/account/constants";
import { isEmailConfigured } from "@/lib/email/config";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Minha conta" };

export default async function ContaPage() {
  const user = await requireUser();
  const admin = isAdminEmail(user.email);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Minha conta</h1>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-slate-500">Nome</dt>
          <dd className="font-medium">{user.name}</dd>
          <dt className="text-slate-500">E-mail</dt>
          <dd className="font-medium break-all">{user.email}</dd>
        </dl>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-1 text-lg font-semibold">Alterar senha</h2>
        <p className="mb-3 text-sm text-slate-500">Ao trocar a senha, a conta é encerrada nos outros aparelhos e continua aberta neste.</p>
        <ChangePasswordForm email={user.email} />
      </section>

      {admin && (
        <section className="rounded-lg border border-slate-200 bg-white p-4" data-testid="secao-administrador">
          <h2 className="mb-1 text-lg font-semibold">Gerar link de nova senha</h2>
          <p className="mb-3 text-sm text-slate-500">
            Só o administrador vê esta parte.{" "}
            {isEmailConfigured()
              ? "O site já envia o link por e-mail em “Esqueci minha senha”; use isto só se o e-mail não chegar."
              : "Enquanto o site não envia e-mails, quem esqueceu a senha pede a você: gere o link aqui e mande para a pessoa."}{" "}
            O link vale por 1 hora e só funciona uma vez.
          </p>
          <ResetLinkGenerator />
        </section>
      )}
    </div>
  );
}
