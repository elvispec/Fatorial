/** Formato JSON do editor (compatível com o JSONContent do Tiptap). */
export type RichMark = {
  type: string;
  attrs?: Record<string, unknown>;
};

export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
};

export type RichDoc = RichNode & { type: "doc" };

export const emptyDoc = (): RichDoc => ({ type: "doc", content: [{ type: "paragraph" }] });
