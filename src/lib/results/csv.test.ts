import assert from "node:assert/strict";
import { test } from "node:test";
import { resultsCsv } from "./csv";
import type { ExamResultRow } from "./data";

const row = (over: Partial<ExamResultRow>): ExamResultRow => ({
  id: "r1",
  className: "9º A",
  callNumber: 7,
  versionLabel: "B",
  code: "K7Q2M9TB",
  correct: 33,
  total: 40,
  percent: 83,
  grade: 8.3,
  maxObjective: 10,
  discursive: 0,
  answers: ["A", "", "*", null],
  outcomes: [],
  key: [],
  adjusted: [],
  callNumberAdjusted: false,
  source: "arquivo",
  updatedAt: new Date("2026-12-19T13:05:00Z"),
  ...over,
});

test("uma linha por folha, separada por ponto e vírgula, com as respostas na numeração da folha", () => {
  const lines = resultsCsv([row({})]).split("\r\n");
  assert.equal(
    lines[0],
    "Turma;Nº da chamada;Versão;Código da impressão;Acertos;Total;Porcentagem;Nota das objetivas;Valor das objetivas;Ajustes à mão;Origem;Corrigida em;Q1;Q2;Q3;Q4",
  );
  assert.equal(lines[1], "9º A;7;B;K7Q2M9TB;33;40;82,5%;8,3;10,0;;arquivo;19/12/2026, 10:05;A;em branco;duas marcas;discursiva");
  assert.equal(lines[2], "");
});

test("ajustes à mão e turma com caracteres especiais", () => {
  const csv = resultsCsv([row({ className: '9º "A"; manhã', adjusted: [5, 12], callNumberAdjusted: true, source: "camera" })]);
  const line = csv.split("\r\n")[1];
  assert.ok(line.startsWith('"9º ""A""; manhã";7;'), line);
  assert.ok(line.includes(";nº da chamada e questões 5, 12;câmera;"), line);
});

test("texto que viraria fórmula na planilha ganha um apóstrofo", () => {
  const line = resultsCsv([row({ className: "=HYPERLINK(1)" })]).split("\r\n")[1];
  assert.ok(line.startsWith("'=HYPERLINK(1);"), line);
});

test("sem resultados: só o cabeçalho", () => {
  assert.equal(resultsCsv([]).split("\r\n")[0].endsWith("Corrigida em"), true);
});
