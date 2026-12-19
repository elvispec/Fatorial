import assert from "node:assert/strict";
import { test } from "node:test";
import type { MarksRead, RowRead } from "@/lib/omr/marks";
import type { CorrectionPrint } from "@/lib/results/data";
import type { EffectiveItem } from "@/lib/results/key";
import { answersFromMarks, duplicateIds, newEntry, sheetStatus, toSaveInput, type SheetEntry } from "./sheets";

const item = (number: number, alternatives: number | null, correct: number | null): EffectiveItem => ({
  number,
  questionId: `q${number}`,
  alternatives,
  correct,
  annulled: false,
  changed: false,
  unmapped: false,
});
const items = [item(1, 4, 0), item(2, 4, 1), item(3, null, null), item(4, 4, 2), item(5, 4, 3)];
const row = (state: RowRead["state"], marked: number | null, doubt = false): RowRead => ({ state, marked, doubt, levels: [] });
const marks: MarksRead = {
  callNumber: { value: 7, doubt: false, tens: row("marcada", 0), units: row("marcada", 7) },
  answers: [
    { number: 1, read: row("marcada", 0) },
    { number: 2, read: row("branco", null) },
    { number: 3, read: null },
    { number: 4, read: row("dupla", null) },
    { number: 5, read: row("marcada", 3, true) },
  ],
  baseline: 0.05,
  meanShiftMm: 0,
  minRingScore: 0.4,
  medianRingScore: 0.5,
};

test("respostas lidas e dúvidas na ordem da versão", () => {
  assert.deepEqual(answersFromMarks(items, marks), { answers: ["A", "", null, "*", "D"], doubts: [4] });
});

const print: CorrectionPrint = { code: "K7Q2M9TB", examId: "e1", examTitle: "Prova", layoutVersion: 1, versions: [{ label: "A", items }] };
const ready = (id: string, over: Partial<SheetEntry> = {}): SheetEntry => ({
  ...newEntry(id, "lote.pdf", 1, "9º A"),
  phase: "lida",
  code: "K7Q2M9TB",
  version: "A",
  answers: ["A", "", null, "*", "D"],
  callNumber: 7,
  ...over,
});

test("situação: dúvida pendente, sem nº, repetida e pronta", () => {
  const none = new Set<string>();
  assert.equal(sheetStatus(ready("a", { doubts: [4] }), none).label, "Confira: 1 dúvida");
  assert.equal(sheetStatus(ready("a", { callNumber: null }), none).label, "Confira: sem nº da chamada");
  assert.equal(sheetStatus(ready("a", { callNumberDoubt: true }), none).label, "Confira: confirme o nº da chamada");
  assert.equal(sheetStatus(ready("a"), new Set(["a"])).kind, "repetida");
  const ok = sheetStatus(ready("a"), none);
  assert.equal(ok.kind, "pronta");
  assert.equal(ok.ready, true);
  assert.equal(sheetStatus(ready("a", { save: { state: "salva", examId: "e1" } }), none).ready, false);
});

test("mesmo aluno duas vezes no envio: as duas ficam marcadas; outra turma não conta", () => {
  const prints = new Map([[print.code, print]]);
  const list = [ready("a"), ready("b"), ready("c", { className: "9º B" }), ready("d", { callNumber: 8 })];
  assert.deepEqual([...duplicateIds(list, prints)].sort(), ["a", "b"]);
  // Já salva não entra na conta (o servidor avisa se for o caso).
  list[1] = ready("b", { save: { state: "salva", examId: "e1" } });
  assert.equal(duplicateIds(list, prints).size, 0);
});

test("dados enviados ao salvar", () => {
  const input = toSaveInput(ready("a", { adjusted: [5, 2], className: " 9º A " }), "perguntar");
  assert.deepEqual(input, {
    code: "K7Q2M9TB",
    version: "A",
    className: "9º A",
    callNumber: 7,
    answers: ["A", "", null, "*", "D"],
    adjusted: [2, 5],
    callNumberAdjusted: false,
    source: "arquivo",
    onConflict: "perguntar",
  });
  assert.equal(toSaveInput(ready("a", { callNumber: null }), "perguntar"), null);
});
