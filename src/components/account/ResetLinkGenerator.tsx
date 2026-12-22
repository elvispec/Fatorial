"use client";

import { useRef, useState, useTransition } from "react";
import { createResetLinkAction, type ResetLinkResult } from "@/lib/account/actions";

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

const hourMinute = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Só aparece para o administrador: gera o link de nova senha de um colega. */
export function ResetLinkGenerator() {
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<ResetLinkResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const linkRef = useRef<HTMLInputElement>(null);

  const generate = () =>
    startTransition(async () => {
      setCopied(false);
      try {
        setResult(await createResetLinkAction(email));
      } catch {
        setResult({ ok: false, error: "Não foi possível gerar o link agora. Tente de novo em instantes." });
      }
    });

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Sem acesso à área de transferência: deixa o link selecionado para copiar à mão.
      linkRef.current?.select();
    }
  };

  return (
    <div className="space-y-3">
      <form
        className="flex max-w-xl flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          generate();
        }}
      >
        <label className="block min-w-60 flex-1">
          <span className="mb-1 block text-sm text-slate-600">E-mail da conta do colega</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </label>
        <button type="submit" disabled={pending} className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 disabled:opacity-60">
          {pending ? "Gerando…" : "Gerar link"}
        </button>
      </form>
      {result && !result.ok && <p role="alert" className="text-sm text-red-700">{result.error}</p>}
      {result?.ok && (
        <div className="max-w-xl space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-slate-800" data-testid="link-nova-senha">
          <p>
            Link de <strong>{result.name}</strong> ({result.email}), válido até as {hourMinute(result.expiresAt)} e só para uma troca de senha.
          </p>
          <div className="flex gap-2">
            <input ref={linkRef} readOnly value={result.url} aria-label="Link de nova senha" onFocus={(e) => e.target.select()} className={`${inputCls} font-mono text-xs`} />
            <button type="button" onClick={() => void copy(result.url)} className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">
              {copied ? "Copiado!" : "Copiar"}
            </button>
          </div>
          <p className="text-xs text-slate-600">
            Envie só para a própria pessoa (WhatsApp, e-mail…): quem abrir o link pode criar a senha da conta. Ao criar a senha, a conta
            sai de todos os aparelhos.
          </p>
        </div>
      )}
    </div>
  );
}
