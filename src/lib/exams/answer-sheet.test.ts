import assert from "node:assert/strict";
import { test } from "node:test";
import { answerSheetPlacement } from "./answer-sheet";
import { MAX_EXAM_QUESTIONS } from "./constants";

const mc = { type: "multipla_escolha" };
const disc = { type: "discursiva" };

test("folha de respostas: no início, no fim ou o motivo de não sair", () => {
  assert.deepEqual(answerSheetPlacement({ answerSheet: "inicio", questions: [mc, disc] }), { at: "inicio" });
  assert.deepEqual(answerSheetPlacement({ answerSheet: "fim", questions: [mc] }), { at: "fim" });
  assert.deepEqual(answerSheetPlacement({ answerSheet: "nenhuma", questions: [mc] }), { at: null, reason: "opcao" });
  assert.deepEqual(answerSheetPlacement({ answerSheet: "inicio", questions: [disc] }), { at: null, reason: "sem-multipla-escolha" });
  assert.deepEqual(answerSheetPlacement({ answerSheet: "inicio", questions: [] }), { at: null, reason: "sem-multipla-escolha" });
  const many = Array.from({ length: MAX_EXAM_QUESTIONS + 1 }, () => mc);
  assert.deepEqual(answerSheetPlacement({ answerSheet: "fim", questions: many }), { at: null, reason: "limite" });
  assert.deepEqual(answerSheetPlacement({ answerSheet: "fim", questions: many.slice(1) }), { at: "fim" });
});
