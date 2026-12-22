import assert from "node:assert/strict";
import { test } from "node:test";
import { authErrorMessage, newPasswordProblem } from "./messages";

test("erros do Better Auth viram mensagens em português", () => {
  assert.equal(authErrorMessage({ code: "INVALID_PASSWORD", status: 400 }), "A senha atual está incorreta.");
  assert.match(authErrorMessage({ code: "INVALID_TOKEN", status: 400 }), /expirou ou já foi usado/);
  assert.match(authErrorMessage({ status: 429, message: "Too many requests. Please try again later." }), /Espere um minuto/);
  assert.match(authErrorMessage({ code: "ALGO_NOVO", status: 500, message: "Internal error" }), /Não foi possível continuar/);
  assert.match(authErrorMessage(null), /Não foi possível continuar/);
});

test("nova senha: mínimo 8, máximo 128 e as duas iguais", () => {
  assert.match(newPasswordProblem("1234567", "1234567") ?? "", /pelo menos 8/);
  assert.match(newPasswordProblem("x".repeat(129), "x".repeat(129)) ?? "", /no máximo 128/);
  assert.match(newPasswordProblem("senha-nova-1", "senha-nova-2") ?? "", /não são iguais/);
  assert.equal(newPasswordProblem("senha-nova-1", "senha-nova-1"), null);
});
