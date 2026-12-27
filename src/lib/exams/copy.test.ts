import assert from "node:assert/strict";
import { test } from "node:test";
import { getTableColumns } from "drizzle-orm";
import { exam } from "@/db/schema";
import { COPIED_EXAM_FIELDS, copyTitle, MAX_EXAM_TITLE, pick, RESET_EXAM_FIELDS } from "./copy";

test("título da cópia ganha (cópia) e respeita o limite", () => {
  assert.equal(copyTitle("Prova 1"), "Prova 1 (cópia)");
  assert.equal(copyTitle("  Prova 1  "), "Prova 1 (cópia)");
  const long = "x".repeat(MAX_EXAM_TITLE);
  const t = copyTitle(long);
  assert.equal(t.length, MAX_EXAM_TITLE);
  assert.ok(t.endsWith(" (cópia)"));
  assert.equal(copyTitle("abc defgh", 12), "abc (cópia)");
});

test("toda coluna da prova é copiada ou tem motivo para não ser", () => {
  const columns = Object.keys(getTableColumns(exam)).sort();
  const decided = [...COPIED_EXAM_FIELDS, ...Object.keys(RESET_EXAM_FIELDS)].sort();
  assert.deepEqual(columns, decided);
});

test("pick copia só os campos pedidos", () => {
  assert.deepEqual(pick({ a: 1, b: 2, c: 3 }, ["a", "c"]), { a: 1, c: 3 });
});
