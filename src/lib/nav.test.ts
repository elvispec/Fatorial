import assert from "node:assert/strict";
import { test } from "node:test";
import { isActivePath, NAV_ITEMS } from "./nav";

test("ordem do menu: Como utilizar, Banco de questões, Provas, Corrigir provas, Resultados", () => {
  assert.deepEqual(
    NAV_ITEMS.map((i) => i.label),
    ["Como utilizar", "Banco de questões", "Provas", "Corrigir provas", "Resultados"],
  );
});

test("aba atual inclui as páginas de dentro, sem confundir prefixos", () => {
  assert.ok(isActivePath("/provas", "/provas"));
  assert.ok(isActivePath("/provas/123/paginas/nova", "/provas"));
  assert.ok(isActivePath("/questoes/abc/editar", "/questoes"));
  assert.ok(!isActivePath("/provasx", "/provas"));
  assert.ok(!isActivePath("/conta", "/provas"));
  assert.ok(!isActivePath("/", "/questoes"));
});
