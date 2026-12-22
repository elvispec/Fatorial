import assert from "node:assert/strict";
import { test } from "node:test";
import { formatGrade, formatPoints, parsePoints, planPoints, pointsProblem, roundGrade } from "./points";

const ids = ["q1", "q2", "q3", "q4"];

test("sem valores definidos, a prova se divide igualmente entre todas as questões", () => {
  const plan = planPoints(ids, 10, {});
  assert.equal(plan.autoValue, 2.5);
  assert.deepEqual([...plan.values.values()], [2.5, 2.5, 2.5, 2.5]);
  assert.equal(plan.status, "ok");
  assert.equal(pointsProblem(plan), null);
});

test("as automáticas dividem o que sobra dos valores definidos", () => {
  const plan = planPoints(ids, 10, { q1: 4 });
  assert.equal(plan.values.get("q1"), 4);
  assert.equal(plan.autoValue, 2);
  assert.equal(plan.sum, 10);
  assert.equal(plan.status, "ok");
  const thirds = planPoints(["a", "b", "c"], 10, {});
  assert.ok(Math.abs(thirds.sum - 10) < 1e-9 && thirds.status === "ok", "10 ÷ 3 fecha em 10");
});

test("valores definidos que passam do total ou não fecham são avisados", () => {
  const over = planPoints(ids, 10, { q1: 6, q2: 6 });
  assert.equal(over.status, "excede");
  assert.equal(over.autoValue, 0);
  assert.match(pointsProblem(over) ?? "", /somam 12,0, mais que o valor da prova \(10,0\)/);
  const short = planPoints(["q1", "q2"], 10, { q1: 3, q2: 3 });
  assert.equal(short.status, "nao-fecha");
  assert.match(pointsProblem(short) ?? "", /somam 6,0, mas a prova vale 10,0/);
  assert.equal(planPoints(["q1", "q2"], 10, { q1: 4, q2: 6 }).status, "ok");
});

test("ids repetidos e valores de questões fora da lista não contam", () => {
  const plan = planPoints(["q1", "q1", "q2"], 10, { outra: 7 });
  assert.equal(plan.values.size, 2);
  assert.equal(plan.autoValue, 5);
});

test("leitura e formato dos valores", () => {
  assert.equal(parsePoints(""), null);
  assert.equal(parsePoints(" 1,5 "), 1.5);
  assert.equal(parsePoints("2.25"), 2.25);
  assert.equal(parsePoints("0"), 0);
  assert.deepEqual(parsePoints("0", false), { error: "O valor precisa ser maior que zero." });
  assert.ok(typeof parsePoints("1,234") === "object");
  assert.ok(typeof parsePoints("-1") === "object");
  assert.ok(typeof parsePoints("abc") === "object");
  assert.ok(typeof parsePoints("1001") === "object");
  assert.equal(formatPoints(10 / 3), "3,33");
  assert.equal(formatPoints(2), "2,0");
  assert.equal(formatGrade(6.66666), "6,7");
  assert.equal(formatGrade(10), "10,0");
  assert.equal(roundGrade(7.25), 7.3);
  assert.equal(roundGrade(0.15), 0.2);
});
