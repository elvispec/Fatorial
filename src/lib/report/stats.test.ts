import assert from "node:assert/strict";
import { test } from "node:test";
import { classSummaries, correctRate, gradeHistogram, gradeStats, mostMissed, tallyQuestions, type SheetItem } from "./stats";

test("mínima, máxima, amplitude, média e desvio padrão populacional", () => {
  assert.equal(gradeStats([]), null);
  const s = gradeStats([2, 4, 4, 4, 5, 5, 7, 9])!;
  assert.equal(s.n, 8);
  assert.equal(s.min, 2);
  assert.equal(s.max, 9);
  assert.equal(s.range, 7);
  assert.equal(s.mean, 5);
  assert.equal(s.sd, 2, "exemplo clássico: desvio padrão populacional = 2");
  assert.equal(gradeStats([7.5])!.sd, 0);
  assert.equal(gradeStats([6.7, 3.3])!.range, 3.4);
});

test("faixas de 1 ponto para provas de 5 a 20 pontos, 10 faixas nos outros casos", () => {
  const bins = gradeHistogram([0, 0.9, 1, 9.5, 10, 10], 10);
  assert.equal(bins.length, 10);
  assert.deepEqual(
    bins.map((b) => b.count),
    [2, 1, 0, 0, 0, 0, 0, 0, 0, 3],
  );
  assert.equal(bins[9].to, 10);
  const odd = gradeHistogram([3.3, 6.7], 6.67);
  assert.equal(odd.length, 10);
  assert.equal(odd.reduce((a, b) => a + b.count, 0), 2);
  assert.equal(gradeHistogram([1], 0).length, 0);
  // Soma com dízima (5,999…) conta como prova de 6 pontos: 6 faixas de 1.
  const six = gradeHistogram([6, 5.9, 0], 5.999999999999998);
  assert.equal(six.length, 6);
  assert.deepEqual(
    six.map((b) => b.count),
    [1, 0, 0, 0, 0, 2],
  );
  assert.equal(gradeHistogram([], 3).length, 10);
});

// Questão q1 com 4 alternativas; na versão A a ordem é a original, na B é [2, 0, 1, 3].
const a = (answer: string, outcome: "certa" | "errada"): SheetItem => ({ questionId: "q1", answer, outcome, correct: 0, annulled: false, order: [0, 1, 2, 3] });
const b = (answer: string, outcome: "certa" | "errada"): SheetItem => ({ questionId: "q1", answer, outcome, correct: 1, annulled: false, order: [2, 0, 1, 3] });

test("as escolhas voltam para as letras do banco, com em branco e duas marcas à parte", () => {
  const t = tallyQuestions([[a("A", "certa")], [a("C", "errada")], [b("B", "certa")], [b("A", "errada")], [b("", "errada")], [b("*", "errada")]], () => 4).get("q1")!;
  assert.equal(t.answered, 6);
  assert.equal(t.correct, 2);
  assert.deepEqual(t.byAlternative, [2, 0, 2, 0], "A da versão A e B da versão B são a alternativa A do banco; C e A (da B) são a C");
  assert.equal(t.blank, 1);
  assert.equal(t.double, 1);
  assert.equal(t.correctAlternative, 0);
  assert.equal(correctRate(t), 2 / 6);
});

test("impressão antiga sem a ordem: a resposta conta, mas fica como não mapeada", () => {
  const old: SheetItem = { questionId: "q1", answer: "B", outcome: "errada", correct: 0, annulled: false };
  const t = tallyQuestions([[old]], () => 4).get("q1")!;
  assert.equal(t.unmapped, 1);
  assert.deepEqual(t.byAlternative, [0, 0, 0, 0]);
  assert.equal(t.correctAlternative, null);
});

test("anulada fica marcada e sem resposta certa", () => {
  const t = tallyQuestions([[{ questionId: "q9", answer: "A", outcome: "anulada", correct: null, annulled: true, order: [1, 0] }]], () => 2).get("q9")!;
  assert.equal(t.annulled, true);
  assert.equal(t.correctAlternative, null);
  assert.deepEqual(t.byAlternative, [0, 1]);
});

const tally = (id: string, correct: number, answered = 10, annulled = false) => ({
  questionId: id,
  answered,
  correct,
  annulled,
  byAlternative: [],
  blank: 0,
  double: 0,
  unmapped: 0,
  correctAlternative: 0,
});

test("mais erradas: as 3 de menor acerto, com empates, sem anuladas e sem as que todos acertaram", () => {
  const pos = new Map(["q1", "q2", "q3", "q4", "q5", "q6"].map((id, i) => [id, i]));
  const order = (t: { questionId: string }) => pos.get(t.questionId)!;
  const list = [tally("q1", 9), tally("q2", 2), tally("q3", 5), tally("q4", 5), tally("q5", 1, 10, true), tally("q6", 10)];
  assert.deepEqual(mostMissed(list, 3, order).map((t) => t.questionId), ["q2", "q3", "q4"]);
  const tie = [tally("q1", 3), tally("q2", 2), tally("q3", 5), tally("q4", 5), tally("q6", 5)];
  assert.deepEqual(mostMissed(tie, 3, order).map((t) => t.questionId), ["q2", "q1", "q3", "q4", "q6"], "empate na 3ª: entram todas");
  assert.deepEqual(mostMissed([tally("q1", 10), tally("q2", 10)]).length, 0, "todos acertaram tudo");
});

test("média por turma, com 'sem turma' por último", () => {
  const out = classSummaries([
    { className: "9º B", grade: 6, correct: 6, total: 10 },
    { className: "", grade: 4, correct: 4, total: 10 },
    { className: "9º A", grade: 8, correct: 8, total: 10 },
    { className: "9º A ", grade: 9, correct: 9, total: 10 },
  ]);
  assert.deepEqual(
    out.map((c) => [c.className, c.n, c.meanGrade]),
    [
      ["9º A", 2, 8.5],
      ["9º B", 1, 6],
      ["", 1, 4],
    ],
  );
  assert.ok(Math.abs(out[0].meanPercent - 0.85) < 1e-12);
});
