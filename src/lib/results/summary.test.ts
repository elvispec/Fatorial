import assert from "node:assert/strict";
import { test } from "node:test";
import { averageScore, classNamesOf, lastCorrection } from "./summary";

test("média das porcentagens de cada folha", () => {
  assert.equal(averageScore([]), 0);
  assert.equal(averageScore([{ correct: 3, total: 4 }, { correct: 1, total: 2 }]), (0.75 + 0.5) / 2);
  assert.equal(averageScore([{ correct: 0, total: 0 }, { correct: 2, total: 2 }]), 0.5, "folha sem múltipla escolha conta 0");
});

test("turmas em ordem, com números em ordem natural e 'sem turma' por último", () => {
  const names = classNamesOf([{ className: "9º B" }, { className: "" }, { className: "10º A" }, { className: " 9º B" }, { className: "9º A" }]);
  assert.deepEqual(names, ["9º A", "9º B", "10º A", ""]);
});

test("última correção", () => {
  assert.equal(lastCorrection([]), null);
  const a = new Date("2026-12-19T10:00:00Z");
  const b = new Date("2026-12-20T10:00:00Z");
  assert.equal(lastCorrection([{ updatedAt: a }, { updatedAt: b }, { updatedAt: a }]), b);
});
