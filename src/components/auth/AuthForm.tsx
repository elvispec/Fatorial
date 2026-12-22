"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/questoes";
}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  USER_ALREADY_EXISTS: "Já existe uma conta com este e-mail.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com este e-mail.",
  PASSWORD_TOO_SHORT: "A senha precisa ter pelo menos 8 caracteres.",
  INVALID_EMAIL: "E-mail inválido.",
};

export function AuthForm({ mode }: { mode: "entrar" | "cadastrar" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setError(null);
    setPending(true);
    const res =
      mode === "entrar"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name });
    setPending(false);
    if (res.error) {
      setError((res.error.code && MESSAGES[res.error.code]) || res.error.message || "Não foi possível continuar.");
      return;
    }
    router.replace(safeNext(params.get("voltar")));
    router.refresh();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {mode === "cadastrar" && (
        <div>
          <label htmlFor="name" className="mb-1 block text-sm text-slate-600">Nome</label>
          <input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
      )}
      <div>
        <label htmlFor="email" className="mb-1 block text-sm text-slate-600">E-mail</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm text-slate-600">Senha</label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === "entrar" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
        />
        {mode === "cadastrar" && <p className="mt-1 text-xs text-slate-500">Mínimo de 8 caracteres.</p>}
        {mode === "entrar" && (
          <p className="mt-1 text-right text-xs">
            <Link href="/esqueci-senha" className="text-indigo-700 hover:underline">
              Esqueci minha senha
            </Link>
          </p>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-md bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta"}
      </button>
      <p className="text-center text-sm text-slate-600">
        {mode === "entrar" ? (
          <>Ainda não tem conta? <Link href="/cadastrar" className="text-indigo-700 hover:underline">Cadastre-se</Link></>
        ) : (
          <>Já tem conta? <Link href="/entrar" className="text-indigo-700 hover:underline">Entrar</Link></>
        )}
      </p>
    </form>
  );
}
