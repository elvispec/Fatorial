"use client";

import Link from "next/link";
import { useState } from "react";
import { authErrorMessage, newPasswordProblem } from "@/lib/account/messages";
import { authClient } from "@/lib/auth-client";

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

/** Cria a nova senha a partir do link (e-mail ou administrador). */
export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setError(null);
    const problem = newPasswordProblem(password, confirmation);
    if (problem) {
      setError(problem);
      return;
    }
    setPending(true);
    const res = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (res.error) {
      setError(authErrorMessage(res.error));
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <div role="status" className="space-y-3 text-sm text-slate-700">
        <p>Pronto: a nova senha foi criada. Por segurança, a conta saiu de todos os aparelhos.</p>
        <Link href="/entrar" className="block w-full rounded-md bg-indigo-600 py-2 text-center font-medium text-white hover:bg-indigo-700">
          Entrar com a nova senha
        </Link>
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
        <label htmlFor="password" className="mb-1 block text-sm text-slate-600">Nova senha</label>
        <input id="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
        <p className="mt-1 text-xs text-slate-500">Mínimo de 8 caracteres.</p>
      </div>
      <div>
        <label htmlFor="password-confirmation" className="mb-1 block text-sm text-slate-600">Repita a nova senha</label>
        <input id="password-confirmation" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className={inputCls} />
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-md bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? "Aguarde…" : "Criar nova senha"}
      </button>
    </form>
  );
}
