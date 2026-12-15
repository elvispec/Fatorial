"use client";

import katex from "katex";
import { useEffect, useRef, useState } from "react";
import type { MathfieldElement } from "mathlive";

export type FormulaDialogState = {
  latex: string;
  display: boolean;
  /** Se veio de um clique numa fórmula existente, a posição dela no documento. */
  pos?: number;
  editingDisplay?: boolean;
};

type Props = {
  initial: FormulaDialogState;
  onCancel: () => void;
  onConfirm: (latex: string, display: boolean) => void;
  onDelete?: () => void;
};

/**
 * Janela de fórmula com dois jeitos de editar, sempre sincronizados:
 * o campo visual (MathLive, com teclado matemático) e o código LaTeX.
 */
export function FormulaDialog({ initial, onCancel, onConfirm, onDelete }: Props) {
  const [latex, setLatex] = useState(initial.latex);
  const [display, setDisplay] = useState(initial.display);
  const holder = useRef<HTMLDivElement>(null);
  const mf = useRef<MathfieldElement | null>(null);
  const fromField = useRef(false);

  // Cria o campo do MathLive só no navegador.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { MathfieldElement } = await import("mathlive");
      if (cancelled || !holder.current) return;
      MathfieldElement.fontsDirectory = "/mathlive/fonts";
      MathfieldElement.soundsDirectory = null;
      const el = new MathfieldElement();
      el.value = initial.latex;
      el.mathVirtualKeyboardPolicy = "manual";
      el.style.width = "100%";
      el.style.fontSize = "1.4rem";
      el.addEventListener("input", () => {
        fromField.current = true;
        setLatex(el.value);
      });
      holder.current.replaceChildren(el);
      mf.current = el;
      requestAnimationFrame(() => el.focus());
    })();
    return () => {
      cancelled = true;
      window.mathVirtualKeyboard?.hide();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Quando o código LaTeX é editado à mão, atualiza o campo visual.
  useEffect(() => {
    if (fromField.current) {
      fromField.current = false;
      return;
    }
    if (mf.current && mf.current.value !== latex) mf.current.value = latex;
  }, [latex]);

  let preview = "";
  let error = "";
  try {
    preview = latex.trim() ? katex.renderToString(latex, { displayMode: display, throwOnError: true }) : "";
  } catch (e) {
    error = e instanceof Error ? e.message.replace(/^KaTeX parse error: /, "") : "Fórmula inválida.";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar fórmula"
        className="w-full max-w-2xl rounded-xl bg-white p-5 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
        }}
      >
        <h2 className="mb-3 text-lg font-semibold">{initial.pos == null ? "Inserir fórmula" : "Editar fórmula"}</h2>

        <label className="mb-1 block text-sm font-medium text-slate-600">Editor visual</label>
        <div className="mb-1 rounded-md border border-slate-300 px-2 py-1 focus-within:border-indigo-500">
          <div ref={holder} />
        </div>
        <button
          type="button"
          className="mb-4 text-xs text-indigo-700 hover:underline"
          onClick={() => {
            mf.current?.focus();
            window.mathVirtualKeyboard?.show();
          }}
        >
          Abrir teclado matemático
        </button>

        <label htmlFor="latex-code" className="mb-1 block text-sm font-medium text-slate-600">
          Código LaTeX
        </label>
        <textarea
          id="latex-code"
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          rows={3}
          spellCheck={false}
          className="mb-3 w-full rounded-md border border-slate-300 p-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
          placeholder="\frac{a}{b}"
        />

        <div className="mb-3 min-h-14 rounded-md bg-slate-50 p-3">
          {error ? (
            <p className="text-sm text-red-700">Erro na fórmula: {error}</p>
          ) : preview ? (
            <div dangerouslySetInnerHTML={{ __html: preview }} />
          ) : (
            <p className="text-sm text-slate-400">A pré-visualização aparece aqui.</p>
          )}
        </div>

        <label className="mb-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={display} onChange={(e) => setDisplay(e.target.checked)} />
          Fórmula em destaque (linha própria, centralizada)
        </label>

        <div className="flex items-center justify-between gap-2">
          <div>
            {onDelete && (
              <button type="button" onClick={onDelete} className="rounded-md px-3 py-2 text-sm text-red-700 hover:bg-red-50">
                Remover fórmula
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onCancel} className="rounded-md px-3 py-2 text-sm hover:bg-slate-100">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!latex.trim() || !!error}
              onClick={() => onConfirm(latex.trim(), display)}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {initial.pos == null ? "Inserir" : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
