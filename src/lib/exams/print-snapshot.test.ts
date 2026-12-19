import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPrintSnapshot, snapshotHash } from "./print-snapshot";

const versions = [
  {
    label: "A",
    items: [
      {
        number: 1,
        question: { id: "q1", type: "multipla_escolha", alternatives: [{ id: "a" }, { id: "b" }, { id: "c" }] },
        // Versão embaralhada: C, A, B (a certa é a A original, agora na letra B).
        alternatives: [
          { id: "c", isCorrect: false },
          { id: "a", isCorrect: true },
          { id: "b", isCorrect: false },
        ],
      },
      { number: 2, question: { id: "d1", type: "discursiva", alternatives: [] }, alternatives: [] },
    ],
  },
];

test("guarda ordem, bolinhas e resposta certa de cada versão", () => {
  const s = buildPrintSnapshot(versions);
  assert.deepEqual(s.versions[0].items, [
    { number: 1, questionId: "q1", alternatives: 3, correct: 1, order: [2, 0, 1] },
    { number: 2, questionId: "d1", alternatives: null, correct: null },
  ]);
});

test("mesmo gabarito, mesmo hash; gabarito ou layout diferente, hash diferente", () => {
  const a = snapshotHash(buildPrintSnapshot(versions), 1);
  assert.equal(a, snapshotHash(buildPrintSnapshot(structuredClone(versions)), 1));
  const changed = structuredClone(versions);
  changed[0].items[0].alternatives = [
    { id: "a", isCorrect: true },
    { id: "b", isCorrect: false },
    { id: "c", isCorrect: false },
  ];
  assert.notEqual(a, snapshotHash(buildPrintSnapshot(changed), 1));
  assert.notEqual(a, snapshotHash(buildPrintSnapshot(versions), 2));
  // Mesma letra certa, mas outra ordem das alternativas: é outra impressão (a troca de gabarito depende da ordem).
  const reordered = structuredClone(versions);
  reordered[0].items[0].alternatives = [
    { id: "b", isCorrect: false },
    { id: "a", isCorrect: true },
    { id: "c", isCorrect: false },
  ];
  assert.notEqual(a, snapshotHash(buildPrintSnapshot(reordered), 1));
});
