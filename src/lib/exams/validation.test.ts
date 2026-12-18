import assert from "node:assert/strict";
import { test } from "node:test";
import { validateExamPage, validateExamSettings } from "./validation";

const base = {
  title: "Prova",
  columns: 1,
  versionCount: 2,
  shuffleQuestions: true,
  shuffleAlternatives: true,
  fontFamily: "times",
  fontSize: 12,
  headerMode: "titulo",
  answerSheet: "fim",
  duplex: false,
};

test("aceita fonte, tamanho e cabeçalho válidos", () => {
  const r = validateExamSettings(base);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.data.fontFamily, "times");
    assert.equal(r.data.fontSize, 12);
    assert.equal(r.data.headerMode, "titulo");
  }
});

test("recusa fonte, tamanho ou cabeçalho fora da lista", () => {
  const r = validateExamSettings({ ...base, fontFamily: "comic", fontSize: 14, headerMode: "outro" });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.errors.fontFamily);
    assert.ok(r.errors.fontSize);
    assert.ok(r.errors.headerMode);
  }
  const half = validateExamSettings({ ...base, fontSize: 10.5 });
  assert.equal(half.ok, false);
});

test("folha de respostas: aceita início, fim ou sem folha; recusa o resto", () => {
  const r = validateExamSettings(base);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.data.answerSheet, "fim");
    assert.equal(r.data.duplex, false);
  }
  for (const answerSheet of ["meio", "constructor", "", null]) {
    const bad = validateExamSettings({ ...base, answerSheet });
    assert.equal(bad.ok, false, String(answerSheet));
    if (!bad.ok) assert.ok(bad.errors.answerSheet);
  }
  const noDuplex = validateExamSettings({ ...base, duplex: "sim" });
  assert.equal(noDuplex.ok, false);
});

test("página extra: exige lugar válido e conteúdo não vazio", () => {
  const empty = validateExamPage({ placement: "inicio", content: { type: "doc", content: [{ type: "paragraph" }] } });
  assert.equal(empty.ok, false);
  for (const placement of ["meio", "constructor", "toString"]) {
    const r = validateExamPage({ placement, content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Oi" }] }] } });
    assert.equal(r.ok, false, placement);
  }
  const wrong = validateExamPage({ placement: "meio", content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Oi" }] }] } });
  assert.equal(wrong.ok, false);
  const ok = validateExamPage({
    placement: "fim",
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Glossário" }] },
        { type: "paragraph", content: [{ type: "text", text: "Texto", marks: [{ type: "bold" }, { type: "link" }] }] },
        { type: "script", content: [{ type: "text", text: "x" }] },
      ],
    },
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.placement, "fim");
    // Título nível 1 vira nível 2; marcas e nós desconhecidos são descartados.
    assert.deepEqual(ok.data.content.content, [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Glossário" }] },
      { type: "paragraph", content: [{ type: "text", text: "Texto", marks: [{ type: "bold" }] }] },
    ]);
  }
});
