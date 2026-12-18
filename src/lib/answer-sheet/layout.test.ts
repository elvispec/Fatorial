import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BUBBLE_D,
  CALL_NUMBER,
  GRID_TOP,
  MARKER,
  MAX_SHEET_QUESTIONS,
  QR,
  SHEET_H,
  SHEET_W,
  callNumberBubbles,
  gridLayout,
  qrPayload,
  type SheetQuestion,
} from "./layout";
import { MAX_EXAM_QUESTIONS } from "@/lib/exams/constants";
import { MAX_ALTERNATIVES } from "@/lib/questions/constants";

const mc = (n: number, alternatives = 5): SheetQuestion[] =>
  Array.from({ length: n }, (_, i) => ({ number: i + 1, alternatives }));

test("90 questões com o máximo de alternativas cabem na folha, sem invadir os cantos", () => {
  const g = gridLayout(mc(MAX_EXAM_QUESTIONS, MAX_ALTERNATIVES));
  assert.equal(g.columns, 4);
  assert.equal(g.rows, 23);
  for (const it of g.items) {
    for (const b of it.bubbles) {
      assert.ok(b.cx - BUBBLE_D / 2 >= 0 && b.cx + BUBBLE_D / 2 <= SHEET_W, `x ${b.cx}`);
      assert.ok(b.cy - BUBBLE_D / 2 >= GRID_TOP && b.cy + BUBBLE_D / 2 <= SHEET_H - MARKER - 5, `y ${b.cy}`);
    }
  }
});

test("bolinhas não se sobrepõem", () => {
  const g = gridLayout(mc(MAX_EXAM_QUESTIONS, MAX_ALTERNATIVES));
  const all = g.items.flatMap((it) => it.bubbles);
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const d = Math.hypot(all[i].cx - all[j].cx, all[i].cy - all[j].cy);
      assert.ok(d >= BUBBLE_D + 0.5, `bolinhas ${i} e ${j} a ${d.toFixed(2)} mm`);
    }
});

test("colunas equilibradas e discursivas sem bolinhas", () => {
  const cols = (n: number) => {
    const g = gridLayout(mc(n));
    return [g.columns, g.rows];
  };
  assert.deepEqual(cols(5), [1, 5]);
  assert.deepEqual(cols(10), [1, 10]);
  assert.deepEqual(cols(14), [2, 10]);
  assert.deepEqual(cols(30), [3, 10]);
  assert.deepEqual(cols(40), [4, 10]);
  assert.deepEqual(cols(41), [4, 11]);
  assert.deepEqual(cols(90), [4, 23]);
  // Numeração desce pela coluna: a 11ª questão abre a segunda coluna.
  const g14 = gridLayout(mc(14));
  assert.equal(g14.items[10].y, g14.items[0].y);
  assert.ok(g14.items[10].x > g14.items[9].x);
  const g = gridLayout([...mc(3), { number: 4, alternatives: null }]);
  assert.equal(g.items[3].bubbles.length, 0);
  assert.equal(g.items[0].bubbles.length, 5);
});

test("recusa folha vazia ou acima do limite", () => {
  assert.throws(() => gridLayout([]));
  assert.throws(() => gridLayout(mc(MAX_SHEET_QUESTIONS + 1)));
});

test("número da chamada e QR ficam acima da grade e dentro da folha", () => {
  const rows = callNumberBubbles();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, 10);
  for (const b of rows.flat()) {
    assert.ok(b.cy + BUBBLE_D / 2 < GRID_TOP, `cy ${b.cy}`);
    // Dentro do quadro do número da chamada.
    assert.ok(b.cx - BUBBLE_D / 2 > CALL_NUMBER.boxX + 5.5 && b.cx + BUBBLE_D / 2 < CALL_NUMBER.x + CALL_NUMBER.width, `cx ${b.cx}`);
    assert.ok(b.cy - BUBBLE_D / 2 > CALL_NUMBER.y && b.cy + BUBBLE_D / 2 < CALL_NUMBER.y + CALL_NUMBER.height, `cy ${b.cy}`);
  }
  assert.ok(QR.x + QR.size <= SHEET_W - MARKER);
  assert.equal(qrPayload("K7Q2M9TB", "B"), "F1-K7Q2M9TB-B");
});
