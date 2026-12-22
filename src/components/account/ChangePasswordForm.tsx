"use client";

import { useState } from "react";
import { authErrorMessage, newPasswordProblem } from "@/lib/account/messages";
import { authClient } from "@/lib/auth-client";

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

/** Troca de senha de quem está logado; as sessões nos outros aparelhos são encerradas. */
export function ChangePasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setError(null);
    setDone(false);
    const problem = newPasswordProblem(password, confirmation) ?? (password === current ? "A nova senha precisa ser diferente da atual." : null);
    if (problem) {
      setError(problem);
      return;
    }
    setPending(true);
    const res = await authClient.changePassword({ currentPassword: current, newPassword: password, revokeOtherSessions: true });
    setPending(false);
    if (res.error) {
      setError(authErrorMessage(res.error));
      return;
    }
    setCurrent("");
    setPassword("");
    setConfirmation("");
    setDone(true);
  };

  return (
    <form
      className="max-w-sm space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {/* Ajuda o gerenciador de senhas do navegador a saber de qual conta é a senha. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div>
        <label htmlFor="senha-atual" className="mb-1 block text-sm text-slate-600">Senha atual</label>
        <input id="senha-atual" type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputCls} />
      </div>
      <div>
        <label htmlFor="senha-nova" className="mb-1 block text-sm text-slate-600">Nova senha</label>
        <input id="senha-nova" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
        <p className="mt-1 text-xs text-slate-500">Mínimo de 8 caracteres.</p>
      </div>
      <div>
        <label htmlFor="senha-confirmacao" className="mb-1 block text-sm text-slate-600">Repita a nova senha</label>
        <input id="senha-confirmacao" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className={inputCls} />
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {done && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Senha alterada. A conta continua aberta neste aparelho e foi encerrada nos outros.
        </p>
      )}
      <button type="submit" disabled={pending} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? "Aguarde…" : "Alterar senha"}
      </button>
    </form>
  );
}
