"use client";

import { useState } from "react";
import { RESET_PATH } from "@/lib/account/constants";
import { authErrorMessage } from "@/lib/account/messages";
import { authClient } from "@/lib/auth-client";

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

/** Pede o link por e-mail. A resposta é a mesma exista ou não a conta, para não revelar quem tem cadastro. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setError(null);
    setPending(true);
    const res = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: RESET_PATH });
    setPending(false);
    if (res.error) {
      setError(authErrorMessage(res.error));
      return;
    }
    setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <div role="status" className="space-y-2 text-sm text-slate-700">
        <p>
          Se houver uma conta com <strong className="break-all">{sentTo}</strong>, enviamos um link para criar uma nova senha. Ele vale por
          1 hora e só funciona uma vez.
        </p>
        <p className="text-slate-500">Não chegou em alguns minutos? Confira a caixa de spam e se o e-mail está certo.</p>
        <button type="button" onClick={() => setSentTo(null)} className="text-indigo-700 hover:underline">
          Usar outro e-mail
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div>
        <label htmlFor="email" className="mb-1 block text-sm text-slate-600">E-mail da conta</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-md bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? "Aguarde…" : "Enviar link"}
      </button>
    </form>
  );
}
