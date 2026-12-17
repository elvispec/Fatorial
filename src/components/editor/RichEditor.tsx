"use client";

import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Mathematics } from "@tiptap/extension-mathematics";
import { TableKit } from "@tiptap/extension-table";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { Placeholder } from "@tiptap/extensions";
import { NodeSelection } from "@tiptap/pm/state";
import { useRef, useState, type ReactNode } from "react";
import type { RichDoc } from "@/lib/rich-text/types";
import { FormulaDialog, type FormulaDialogState } from "./FormulaDialog";

type Props = {
  value: RichDoc;
  onChange: (doc: RichDoc) => void;
  placeholder?: string;
  /** Versão menor, para alternativas. */
  compact?: boolean;
  ariaLabel: string;
  invalid?: boolean;
  /** Liga os botões de título e subtítulo (usado nas páginas extras da prova). */
  headings?: boolean;
};

async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/imagens", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { src?: string; error?: string };
  if (!res.ok || !json.src) throw new Error(json.error ?? "Não foi possível enviar a imagem.");
  return json.src;
}

/**
 * Depois de inserir um bloco (imagem, fórmula em destaque) o ProseMirror deixa o próprio bloco
 * selecionado, e a próxima digitação o substituiria. Move o cursor para o parágrafo seguinte.
 */
function moveCursorPastSelectedNode(editor: Editor) {
  const { selection, doc } = editor.state;
  if (!(selection instanceof NodeSelection) || selection.node.isInline) return;
  const next = doc.resolve(selection.to).nodeAfter;
  if (next?.isTextblock) editor.commands.setTextSelection(selection.to + 1);
  else editor.commands.createParagraphNear();
}

export function RichEditor({ value, onChange, placeholder, compact, ariaLabel, invalid, headings }: Props) {
  const [formula, setFormula] = useState<FormulaDialogState | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);

  const insertFiles = async (files: File[], pos?: number) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return false;
    setUploadError(null);
    setUploading(true);
    try {
      for (const file of images) {
        const src = await uploadImage(file);
        const ed = editorRef.current;
        if (!ed) break;
        const chain = ed.chain().focus();
        if (pos != null) chain.insertContentAt(pos, { type: "image", attrs: { src, alt: file.name } }).run();
        // insertContent (em vez de setImage) deixa o cursor depois da imagem.
        else chain.insertContent({ type: "image", attrs: { src, alt: file.name } }).run();
        moveCursorPastSelectedNode(ed);
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Falha ao enviar a imagem.");
    } finally {
      setUploading(false);
    }
    return true;
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: headings ? { levels: [2, 3] } : false,
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        link: false,
      }),
      Subscript,
      Superscript,
      Image.configure({ inline: false, allowBase64: false, resize: { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 40, minHeight: 20 } }),
      TableKit.configure({ table: { resizable: false } }),
      Mathematics.configure({ katexOptions: { throwOnError: false } }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: `rich-content tiptap-editor focus:outline-none ${compact ? "min-h-10" : "min-h-40"}`,
        "aria-label": ariaLabel,
      },
      // Clique numa fórmula abre a janela de edição. Usamos o handleClickOn do ProseMirror
      // (posição do mousedown), que funciona mesmo se a página rolar durante o clique.
      handleClickOn: (_view, _pos, node, nodePos) => {
        if (node.type.name === "inlineMath" || node.type.name === "blockMath") {
          const display = node.type.name === "blockMath";
          setFormula({ latex: String(node.attrs.latex ?? ""), display, editingDisplay: display, pos: nodePos });
          return true;
        }
        return false;
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (!files.some((f) => f.type.startsWith("image/"))) return false;
        void insertFiles(files);
        return true;
      },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (!files.some((f) => f.type.startsWith("image/"))) return false;
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        void insertFiles(files, coords?.pos);
        return true;
      },
    },
    onCreate: ({ editor }) => {
      editorRef.current = editor;
    },
    // Cópia via JSON: o ProseMirror usa objetos sem protótipo nos atributos, e as
    // Server Actions só aceitam objetos simples.
    onUpdate: ({ editor }) => onChange(JSON.parse(JSON.stringify(editor.getJSON())) as RichDoc),
  });

  const tracked = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            sub: e.isActive("subscript"),
            sup: e.isActive("superscript"),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            inTable: e.isActive("table"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
          }
        : null,
  });
  // Antes da primeira transação o seletor pode não ter rodado: mostra a barra mesmo assim.
  const state = tracked ?? {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    sub: false,
    sup: false,
    bullet: false,
    ordered: false,
    inTable: false,
    h2: false,
    h3: false,
  };

  const confirmFormula = (latex: string, display: boolean) => {
    if (!editor || !formula) return;
    const chain = editor.chain().focus();
    if (formula.pos != null) {
      if (display === formula.editingDisplay) {
        if (display) chain.updateBlockMath({ latex, pos: formula.pos }).run();
        else chain.updateInlineMath({ latex, pos: formula.pos }).run();
      } else {
        // Mudou de "na linha" para "em destaque" (ou o contrário): troca o nó.
        if (formula.editingDisplay) chain.deleteBlockMath({ pos: formula.pos }).run();
        else chain.deleteInlineMath({ pos: formula.pos }).run();
        editor
          .chain()
          .focus()
          .insertContentAt(formula.pos, { type: display ? "blockMath" : "inlineMath", attrs: { latex } })
          .run();
      }
    } else {
      // insertContent deixa o cursor depois da fórmula, para continuar digitando
      // (e para que a próxima inserção não substitua a fórmula selecionada).
      chain.insertContent({ type: display ? "blockMath" : "inlineMath", attrs: { latex } }).run();
      moveCursorPastSelectedNode(editor);
    }
    setFormula(null);
  };

  const deleteFormula = () => {
    if (!editor || formula?.pos == null) return;
    if (formula.editingDisplay) editor.chain().focus().deleteBlockMath({ pos: formula.pos }).run();
    else editor.chain().focus().deleteInlineMath({ pos: formula.pos }).run();
    setFormula(null);
  };

  const btn = (label: ReactNode, title: string, onClick: () => void, active = false) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`min-w-8 rounded px-2 py-1 text-sm ${active ? "bg-indigo-100 text-indigo-800" : "text-slate-700 hover:bg-slate-100"}`}
    >
      {label}
    </button>
  );

  const sep = <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />;

  return (
    <div className={`rounded-lg border bg-white ${invalid ? "border-red-400" : "border-slate-300"} focus-within:border-indigo-500`}>
      <div className="flex min-h-10 flex-wrap items-center gap-0.5 border-b border-slate-200 px-1.5 py-1" role="toolbar" aria-label="Formatação">
        {editor && (
          <>
            {headings && (
              <>
                {btn("Título", "Título", () => editor.chain().focus().toggleHeading({ level: 2 }).run(), state.h2)}
                {btn("Subtítulo", "Subtítulo", () => editor.chain().focus().toggleHeading({ level: 3 }).run(), state.h3)}
                {sep}
              </>
            )}
            {btn(<b>N</b>, "Negrito (Ctrl+B)", () => editor.chain().focus().toggleBold().run(), state.bold)}
            {btn(<i>I</i>, "Itálico (Ctrl+I)", () => editor.chain().focus().toggleItalic().run(), state.italic)}
            {btn(<u>S</u>, "Sublinhado (Ctrl+U)", () => editor.chain().focus().toggleUnderline().run(), state.underline)}
            {btn(<s>T</s>, "Tachado", () => editor.chain().focus().toggleStrike().run(), state.strike)}
            {btn(<span>x<sub>2</sub></span>, "Subscrito", () => editor.chain().focus().toggleSubscript().run(), state.sub)}
            {btn(<span>x<sup>2</sup></span>, "Sobrescrito", () => editor.chain().focus().toggleSuperscript().run(), state.sup)}
            {sep}
            {btn("• Lista", "Lista com marcadores", () => editor.chain().focus().toggleBulletList().run(), state.bullet)}
            {btn("1. Lista", "Lista numerada", () => editor.chain().focus().toggleOrderedList().run(), state.ordered)}
            {sep}
            {btn(
              <span className="font-serif italic">ƒ(x)</span>,
              "Inserir fórmula",
              () => setFormula({ latex: "", display: false }),
            )}
            <label
              title="Inserir imagem (também dá para colar ou arrastar)"
              className="min-w-8 cursor-pointer rounded px-2 py-1 text-sm text-slate-700 hover:bg-slate-100"
            >
              Imagem
              <input
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  void insertFiles(files);
                }}
              />
            </label>
            {!compact &&
              btn("Tabela", "Inserir tabela 3×3", () =>
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run(),
              )}
            {state.inTable && (
              <>
                {sep}
                {btn("+ Linha", "Adicionar linha abaixo", () => editor.chain().focus().addRowAfter().run())}
                {btn("+ Coluna", "Adicionar coluna à direita", () => editor.chain().focus().addColumnAfter().run())}
                {btn("− Linha", "Remover linha", () => editor.chain().focus().deleteRow().run())}
                {btn("− Coluna", "Remover coluna", () => editor.chain().focus().deleteColumn().run())}
                {btn("Apagar tabela", "Apagar tabela", () => editor.chain().focus().deleteTable().run())}
              </>
            )}
            {uploading && <span className="ml-2 text-xs text-slate-500">Enviando imagem…</span>}
          </>
        )}
      </div>
      <div className="px-3 py-2">
        <EditorContent editor={editor} />
      </div>
      {uploadError && <p className="px-3 pb-2 text-sm text-red-700">{uploadError}</p>}
      {formula && (
        <FormulaDialog
          initial={formula}
          onCancel={() => setFormula(null)}
          onConfirm={confirmFormula}
          onDelete={formula.pos != null ? deleteFormula : undefined}
        />
      )}
    </div>
  );
}
