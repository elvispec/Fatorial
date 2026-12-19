import assert from "node:assert/strict";
import { test } from "node:test";
import { applyHomography, invertHomography, localScale, solveHomography } from "./homography";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("acha a homografia de 4 pontos e volta com a inversa", () => {
  const from = [
    { x: 3, y: 3 },
    { x: 181, y: 3 },
    { x: 3, y: 263 },
    { x: 181, y: 263 },
  ];
  const to = [
    { x: 260, y: 140 },
    { x: 1650, y: 260 },
    { x: 90, y: 2150 },
    { x: 1560, y: 2250 },
  ];
  const h = solveHomography(from, to);
  assert.ok(h);
  from.forEach((p, i) => {
    const q = applyHomography(h, p);
    close(q.x, to[i].x, 1e-6);
    close(q.y, to[i].y, 1e-6);
  });
  const inv = invertHomography(h);
  assert.ok(inv);
  const back = applyHomography(inv, applyHomography(h, { x: 92, y: 133 }));
  close(back.x, 92, 1e-6);
  close(back.y, 133, 1e-6);
  assert.ok(localScale(h, { x: 92, y: 133 }) > 5 && localScale(h, { x: 92, y: 133 }) < 10);
});

test("pontos alinhados não dão homografia", () => {
  const line = [0, 1, 2, 3].map((i) => ({ x: i, y: 2 * i }));
  assert.equal(solveHomography(line, line), null);
});
