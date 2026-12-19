import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePrintCode, parseSheetPayload } from "./payload";

test("lê o texto do QR da folha", () => {
  assert.deepEqual(parseSheetPayload("F1-K7Q2M9TB-B"), { layoutVersion: 1, code: "K7Q2M9TB", version: "B" });
  assert.deepEqual(parseSheetPayload("F12-00000000-T"), { layoutVersion: 12, code: "00000000", version: "T" });
});

test("recusa QR de outro tipo ou com letras fora do alfabeto", () => {
  for (const t of ["", "https://exemplo.com", "F1-K7Q2M9T-B", "F1-K7Q2M9TBX-B", "F1-K7Q2M9TB-U", "F1-K7Q2M9TU-A", "F1-K7Q2M9TI-A", "f1-K7Q2M9TB-B"]) {
    assert.equal(parseSheetPayload(t), null, t);
  }
});

test("código digitado: aceita minúsculas, espaços, hífens e troca O por 0 e I/L por 1", () => {
  assert.equal(normalizePrintCode("k7q2-m9tb"), "K7Q2M9TB");
  assert.equal(normalizePrintCode(" K7Q2 M9TB "), "K7Q2M9TB");
  assert.equal(normalizePrintCode("O1IL0000"), "01110000");
});

test("código digitado inválido", () => {
  for (const t of ["", "K7Q2M9T", "K7Q2M9TBA", "K7Q2M9TU", "K7Q2M9T!"]) assert.equal(normalizePrintCode(t), null, t);
});
