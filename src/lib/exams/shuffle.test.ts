import assert from "node:assert/strict";
import { test } from "node:test";
import { buildVersions } from "./shuffle";

const mk = (id: string, type: string, n: number, correct: number, fixed: number[] = []) => ({
  id,
  type,
  alternatives: Array.from({ length: n }, (_, i) => ({
    id: `${id}-${i}`,
    isCorrect: i === correct,
    fixedPosition: fixed.includes(i),
  })),
});

const questions = [
  mk("q1", "multipla_escolha", 5, 1, [4]),
  mk("q2", "multipla_escolha", 4, 0),
  mk("q3", "multipla_escolha", 5, 4),
  mk("d1", "discursiva", 0, -1),
  mk("d2", "discursiva", 0, -1),
];
const opts = { seed: 12345, versionCount: 20, shuffleQuestions: true, shuffleAlternatives: true };

test("o sorteio é determinístico", () => {
  assert.deepEqual(buildVersions(questions, opts), buildVersions(questions, opts));
});

test("cada versão é uma permutação válida e o gabarito confere", () => {
  for (const v of buildVersions(questions, opts)) {
    assert.equal(new Set(v.items.map((i) => i.question.id)).size, questions.length);
    for (const it of v.items) {
      assert.equal(new Set(it.alternatives.map((a) => a.id)).size, it.question.alternatives.length);
      if (it.question.type === "multipla_escolha") {
        const idx = it.correctLetter!.charCodeAt(0) - 65;
        assert.ok(it.alternatives[idx].isCorrect);
      } else {
        assert.equal(it.correctLetter, null);
      }
    }
  }
});

test("alternativa com posição fixa não sai do lugar", () => {
  for (const v of buildVersions(questions, opts)) {
    const q1 = v.items.find((i) => i.question.id === "q1")!;
    assert.equal(q1.alternatives[4].id, "q1-4");
  }
});

test("cada tipo de questão mantém suas posições", () => {
  for (const v of buildVersions(questions, opts)) {
    assert.deepEqual(
      v.items.map((i) => i.question.type),
      questions.map((q) => q.type),
    );
  }
});

test("sem embaralhar, a ordem original é mantida", () => {
  const versions = buildVersions(questions, { ...opts, versionCount: 2, shuffleQuestions: false, shuffleAlternatives: false });
  for (const v of versions) {
    assert.deepEqual(v.items.map((i) => i.question.id), ["q1", "q2", "q3", "d1", "d2"]);
    assert.equal(v.items[0].correctLetter, "B");
  }
});

test("versões diferentes saem diferentes", () => {
  const orders = new Set(buildVersions(questions, opts).map((v) => JSON.stringify(v.items.map((i) => i.alternatives.map((a) => a.id)))));
  assert.ok(orders.size > 10);
});
