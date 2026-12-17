import katex from "katex";
import type { ReactNode } from "react";
import { IMAGE_SRC_PATTERN } from "./sanitize";
import type { RichNode } from "./types";

/**
 * Renderiza o JSON do editor como HTML, sem depender do editor.
 * É o mesmo caminho que a prova em PDF vai usar, para a impressão sair igual à tela.
 */
function renderMath(latex: string, displayMode: boolean) {
  return katex.renderToString(latex, { displayMode, throwOnError: false, output: "html", trust: false });
}

function wrapMarks(node: RichNode, child: ReactNode, key: number): ReactNode {
  let out = child;
  for (const m of node.marks ?? []) {
    switch (m.type) {
      case "bold":
        out = <strong>{out}</strong>;
        break;
      case "italic":
        out = <em>{out}</em>;
        break;
      case "underline":
        out = <u>{out}</u>;
        break;
      case "strike":
        out = <s>{out}</s>;
        break;
      case "subscript":
        out = <sub>{out}</sub>;
        break;
      case "superscript":
        out = <sup>{out}</sup>;
        break;
    }
  }
  return <span key={key}>{out}</span>;
}

function renderChildren(node: RichNode): ReactNode[] {
  return (node.content ?? []).map((c, i) => renderNode(c, i));
}

function renderNode(node: RichNode, key: number): ReactNode {
  const a = node.attrs ?? {};
  switch (node.type) {
    case "text":
      return wrapMarks(node, node.text, key);
    case "hardBreak":
      return <br key={key} />;
    case "paragraph":
      return <p key={key}>{node.content?.length ? renderChildren(node) : <br />}</p>;
    case "heading":
      return a.level === 3 ? (
        <h3 key={key}>{renderChildren(node)}</h3>
      ) : (
        <h2 key={key}>{renderChildren(node)}</h2>
      );
    case "bulletList":
      return <ul key={key}>{renderChildren(node)}</ul>;
    case "orderedList":
      return (
        <ol key={key} start={typeof a.start === "number" ? a.start : undefined}>
          {renderChildren(node)}
        </ol>
      );
    case "listItem":
      return <li key={key}>{renderChildren(node)}</li>;
    case "table":
      return (
        <table key={key}>
          <tbody>{renderChildren(node)}</tbody>
        </table>
      );
    case "tableRow":
      return <tr key={key}>{renderChildren(node)}</tr>;
    case "tableCell":
    case "tableHeader": {
      const Tag = node.type === "tableHeader" ? "th" : "td";
      return (
        <Tag
          key={key}
          colSpan={typeof a.colspan === "number" && a.colspan > 1 ? a.colspan : undefined}
          rowSpan={typeof a.rowspan === "number" && a.rowspan > 1 ? a.rowspan : undefined}
        >
          {renderChildren(node)}
        </Tag>
      );
    }
    case "image": {
      const src = typeof a.src === "string" ? a.src : "";
      if (!IMAGE_SRC_PATTERN.test(src)) return null;
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={key}
          src={src}
          alt={typeof a.alt === "string" ? a.alt : ""}
          width={typeof a.width === "number" ? a.width : undefined}
          style={{ maxWidth: "100%", height: "auto" }}
        />
      );
    }
    case "inlineMath":
      return (
        <span
          key={key}
          className="rt-math"
          dangerouslySetInnerHTML={{ __html: renderMath(String(a.latex ?? ""), false) }}
        />
      );
    case "blockMath":
      return (
        <div
          key={key}
          className="rt-math-block"
          dangerouslySetInnerHTML={{ __html: renderMath(String(a.latex ?? ""), true) }}
        />
      );
    default:
      return null;
  }
}

export function RichContent({ doc, className }: { doc: RichNode | null | undefined; className?: string }) {
  if (!doc) return null;
  return <div className={`rich-content ${className ?? ""}`}>{renderChildren(doc)}</div>;
}
