import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyRow } from "./marks";

const pick = (levels: number[]) => {
  const r = classifyRow(levels);
  return [r.state, r.marked, r.doubt];
};

test("uma marca forte: marcada, sem dúvida", () => {
  assert.deepEqual(pick([0.02, 0.7, 0.01, 0, 0.03]), ["marcada", 1, false]);
});

test("nada marcado: em branco, sem dúvida", () => {
  assert.deepEqual(pick([0.02, 0.01, 0.04, 0, 0.03]), ["branco", null, false]);
});

test("marca fraca: sugere a mais forte, mas vai para a conferência", () => {
  assert.deepEqual(pick([0.02, 0.2, 0.01, 0, 0.03]), ["marcada", 1, true]);
  // Duas fracas parecidas: em branco, com dúvida.
  assert.deepEqual(pick([0.02, 0.15, 0.13, 0, 0.03]), ["branco", null, true]);
});

test("duas marcas fortes parecidas: duas marcas (errada), sem dúvida", () => {
  assert.deepEqual(pick([0.65, 0.7, 0.01, 0, 0.03]), ["dupla", null, false]);
});

test("uma forte e outra bem mais fraca (rasura): fica a forte, com dúvida", () => {
  assert.deepEqual(pick([0.36, 0.8, 0.01, 0, 0.03]), ["marcada", 1, true]);
  assert.deepEqual(pick([0.15, 0.8, 0.01, 0, 0.03]), ["marcada", 1, true]);
});
