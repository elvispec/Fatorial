import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdminEmail, parseAdminEmails } from "./constants";

test("lista de administradores aceita vírgula, ponto e vírgula e espaços, sem diferenciar maiúsculas", () => {
  assert.deepEqual(parseAdminEmails(" Ana@Escola.com, bia@x.org ;carla@y.net  dani@z.br "), ["ana@escola.com", "bia@x.org", "carla@y.net", "dani@z.br"]);
  assert.deepEqual(parseAdminEmails(undefined), []);
  assert.deepEqual(parseAdminEmails(""), []);
  assert.deepEqual(parseAdminEmails("sem-arroba, ,"), []);
});

test("só quem está na lista é administrador", () => {
  assert.ok(isAdminEmail("ANA@escola.com ", "ana@escola.com"));
  assert.ok(!isAdminEmail("ana@escola.com", "bia@x.org"));
  assert.ok(!isAdminEmail("ana@escola.com", undefined), "sem ADMIN_EMAILS não há administrador");
  assert.ok(!isAdminEmail("", ","));
});
