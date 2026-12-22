import assert from "node:assert/strict";
import { test } from "node:test";
import { classFilterLabel, classFilterParam, matchesClass, parseClassFilter } from "./filter";

test("o filtro de turma vai e volta pelo endereço sem perder o nome", () => {
  for (const filter of [{ kind: "todas" } as const, { kind: "turma", name: "9º A" } as const, { kind: "turma", name: "" } as const]) {
    assert.deepEqual(parseClassFilter(classFilterParam(filter)), filter);
  }
  assert.equal(classFilterParam({ kind: "turma", name: "" }), "s");
  assert.equal(classFilterParam({ kind: "turma", name: "s" }), "t:s");
  assert.deepEqual(parseClassFilter("t:s"), { kind: "turma", name: "s" }, "turma chamada 's' não vira 'sem turma'");
});

test("valores estranhos no endereço mostram todas as turmas", () => {
  for (const v of [null, undefined, "", "x", "t:", "t:   ", "todas"]) assert.deepEqual(parseClassFilter(v), { kind: "todas" });
});

test("a turma é comparada sem os espaços das pontas", () => {
  const f = parseClassFilter("t:9º A");
  assert.ok(matchesClass(f, " 9º A "));
  assert.ok(!matchesClass(f, "9º B"));
  assert.ok(matchesClass(parseClassFilter("s"), ""));
  assert.ok(!matchesClass(parseClassFilter("s"), "9º A"));
  assert.ok(matchesClass({ kind: "todas" }, "qualquer"));
  assert.equal(classFilterLabel(parseClassFilter("s")), "sem turma");
  assert.equal(classFilterLabel(parseClassFilter("")), "todas as turmas");
});
