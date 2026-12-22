import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveKey, gradeSheet, percent, scoreAnswers, type PrintedItem } from "./key";

// Versão com 3 questões: q1 (certa B, ordem original [2,0,1]), discursiva, q3 (certa A, impressão antiga sem ordem).
const items: PrintedItem[] = [
  { number: 1, questionId: "q1", alternatives: 3, correct: 1, order: [2, 0, 1] },
  { number: 2, questionId: "d1", alternatives: null, correct: null },
  { number: 3, questionId: "q3", alternatives: 4, correct: 0 },
];

test("sem ajustes, vale o gabarito impresso; discursiva fica de fora", () => {
  const key = effectiveKey(items, {});
  assert.deepEqual(
    key.map((k) => [k.correct, k.annulled, k.changed, k.unmapped]),
    [
      [1, false, false, false],
      [null, false, false, false],
      [0, false, false, false],
    ],
  );
  const s = scoreAnswers(key, ["B", null, "A"]);
  assert.equal(s.correct, 2);
  assert.equal(s.total, 2);
  assert.deepEqual(s.outcomes, ["certa", null, "certa"]);
});

test("troca de resposta usa a alternativa original e cai na letra certa desta versão", () => {
  // Nova certa: 3ª alternativa original (índice 2), que nesta versão é a letra A (order[0] = 2).
  const key = effectiveKey(items, { q1: { correct: 2 } });
  assert.equal(key[0].correct, 0);
  assert.equal(key[0].changed, true);
  assert.equal(scoreAnswers(key, ["A", null, "A"]).correct, 2);
  assert.equal(scoreAnswers(key, ["B", null, "A"]).correct, 1);
});

test("troca numa impressão sem a ordem guardada não muda a resposta (fica marcada)", () => {
  const key = effectiveKey(items, { q3: { correct: 1 } });
  assert.equal(key[2].correct, 0);
  assert.equal(key[2].unmapped, true);
});

test("anulada vale acerto para todos, inclusive em branco e duas marcas; o total não muda", () => {
  const key = effectiveKey(items, { q1: { annulled: true } });
  for (const a of ["", "*", "C", "B"]) {
    const s = scoreAnswers(key, [a, null, "D"]);
    assert.equal(s.correct, 1, `resposta ${JSON.stringify(a)}`);
    assert.equal(s.total, 2);
    assert.equal(s.outcomes[0], "anulada");
  }
});

test("em branco e duas marcas contam como erro", () => {
  const key = effectiveKey(items, {});
  assert.deepEqual(scoreAnswers(key, ["", null, "*"]).outcomes, ["errada", null, "errada"]);
});

test("ajuste de outra questão (ou de nome estranho) não interfere", () => {
  const key = effectiveKey(items, { outra: { annulled: true }, toString: { annulled: true } } as never);
  assert.ok(key.every((k) => !k.annulled && !k.changed));
});

test("porcentagem arredondada", () => {
  assert.equal(percent(13, 18), 72);
  assert.equal(percent(0, 0), 0);
  assert.equal(percent(18, 18), 100);
});

test("nota das objetivas: soma os valores das certas e anuladas; discursivas ficam à parte", () => {
  const key = [
    { number: 1, questionId: "a", alternatives: 4, correct: 0, annulled: false, changed: false, unmapped: false },
    { number: 2, questionId: "b", alternatives: 4, correct: 1, annulled: true, changed: false, unmapped: false },
    { number: 3, questionId: "c", alternatives: null, correct: null, annulled: false, changed: false, unmapped: false },
    { number: 4, questionId: "d", alternatives: 4, correct: 2, annulled: false, changed: false, unmapped: false },
  ];
  const values = new Map([["a", 2.5], ["b", 2.5], ["c", 2.5], ["d", 2.5]]);
  const g = gradeSheet(key, ["certa", "anulada", null, "errada"], values);
  assert.deepEqual(g, { grade: 5, maxObjective: 7.5, discursive: 2.5 });
  const thirds = new Map([["a", 10 / 3], ["b", 10 / 3], ["d", 10 / 3]]);
  assert.equal(gradeSheet(key, ["certa", "anulada", null, "errada"], thirds).grade, 6.7);
  // 18 objetivas automáticas de 6 ÷ 18: a soma fecha em 6, não em 5,999…
  const many = Array.from({ length: 18 }, (_, i) => ({ number: i + 1, questionId: `q${i}`, alternatives: 4, correct: 0, annulled: false, changed: false, unmapped: false }));
  const sixth = new Map(many.map((k) => [k.questionId, 6 / 18]));
  const all = gradeSheet(many, many.map(() => "certa" as const), sixth);
  assert.equal(all.maxObjective, 6);
  assert.equal(all.grade, 6);
});
