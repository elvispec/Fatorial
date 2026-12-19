/**
 * Leitura de ponta a ponta com folhas sintéticas: desenha a folha, preenche como um aluno (marcas
 * cheias de várias canetas, em branco, duas marcas, marca fraca e X) e "fotografa" de vários jeitos.
 * A regra que importa: nenhuma resposta lida errada sem aviso (o que não for seguro vira dúvida).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SheetQuestion } from "@/lib/answer-sheet/layout";
import { toGray } from "./image";
import { locateSheet } from "./locate";
import { MIN_SHEET_RING_SCORE, readMarks } from "./marks";
import { parseSheetPayload } from "./payload";
import { rectify } from "./rectify";
import { BLACK_INK, BLUE_INK, LIGHT_BLUE_INK, photograph, renderSheet, rng, type PhotoOptions, type SheetSpec } from "./testing/synthetic";
import { detectQrNode } from "./testing/zxing-node";

type Expect = number | "branco" | "dupla" | "duvida" | null;

function makeSheet(n: number, seed: number, hideQr = false) {
  const rand = rng(seed);
  const questions: SheetQuestion[] = Array.from({ length: n }, (_, i) => ({
    number: i + 1,
    alternatives: (i + 1) % 10 === 0 ? null : (i + 1) % 7 === 0 ? 4 : 5,
  }));
  const marks: SheetSpec["marks"] = {};
  const expect: Expect[] = [];
  const inks = [BLACK_INK, BLUE_INK, LIGHT_BLUE_INK];
  for (const q of questions) {
    if (q.alternatives === null) {
      expect.push(null);
      continue;
    }
    const r = rand();
    const k = Math.floor(rand() * q.alternatives);
    const ink = inks[Math.floor(rand() * 3)];
    if (r < 0.08) expect.push("branco");
    else if (r < 0.14) {
      const k2 = (k + 1 + Math.floor(rand() * (q.alternatives - 1))) % q.alternatives;
      marks[q.number] = { [k]: { kind: "cheia", ink }, [k2]: { kind: "cheia", ink } };
      expect.push("dupla");
    } else if (r < 0.2) {
      marks[q.number] = { [k]: { kind: "fraca" } };
      expect.push("duvida");
    } else if (r < 0.25) {
      marks[q.number] = { [k]: { kind: "x", ink } };
      expect.push("duvida");
    } else {
      marks[q.number] = { [k]: { kind: "cheia", ink, coverage: 0.75 + rand() * 0.25 } };
      expect.push(k);
    }
  }
  const spec: SheetSpec = { code: "K7Q2M9TB", version: "C", questions, marks, callNumber: [1, 4], hideQr };
  return { spec, expect };
}

const SCENARIOS: Record<string, PhotoOptions> = {
  torta: {
    width: 1800,
    height: 2400,
    corners: [{ x: 260, y: 140 }, { x: 1650, y: 260 }, { x: 1560, y: 2250 }, { x: 90, y: 2150 }],
    shadow: 0.45,
    blur: 2,
    noise: 10,
  },
  invertida: {
    width: 1800,
    height: 2400,
    corners: [{ x: 1650, y: 2280 }, { x: 140, y: 2300 }, { x: 120, y: 110 }, { x: 1660, y: 90 }],
    blur: 1,
    noise: 6,
  },
  curva: {
    width: 1800,
    height: 2400,
    corners: [{ x: 160, y: 120 }, { x: 1650, y: 150 }, { x: 1660, y: 2280 }, { x: 130, y: 2270 }],
    blur: 1,
    noise: 6,
    bend: (p) => ({ x: 1.5 * Math.sin((Math.PI * p.y) / 297), y: 2.0 * Math.sin((Math.PI * p.x) / 210) * Math.sin((Math.PI * p.y) / 297) }),
  },
  pequena: {
    width: 1000,
    height: 1300,
    corners: [{ x: 160, y: 120 }, { x: 860, y: 150 }, { x: 880, y: 1150 }, { x: 140, y: 1170 }],
    blur: 1,
    noise: 6,
  },
};

async function readScenario(name: string, opts: PhotoOptions, hideQr: boolean) {
  const { spec, expect } = makeSheet(40, 11, hideQr);
  const page = renderSheet(spec, 8, 5);
  const { image } = photograph(page, 8, opts);
  const qr = await detectQrNode(image);
  const loc = locateSheet(toGray(image), qr);
  assert.ok(loc, `${name}: folha encontrada`);
  const read = readMarks(rectify(toGray(image), loc.toImage), spec.questions);
  return { spec, expect, qr, read };
}

function checkRead(name: string, expect: Expect[], read: Awaited<ReturnType<typeof readScenario>>["read"]) {
  assert.ok(read.medianRingScore >= MIN_SHEET_RING_SCORE, `${name}: folha alinhada`);
  assert.equal(read.callNumber.value, 14, `${name}: nº da chamada`);
  assert.equal(read.callNumber.doubt, false, `${name}: nº sem dúvida`);
  read.answers.forEach((a, i) => {
    const exp = expect[i];
    const r = a.read;
    if (exp === null) return assert.equal(r, null);
    assert.ok(r);
    const got = r.state === "dupla" ? "dupla" : r.state === "branco" ? "branco" : r.marked;
    if (exp === "duvida") return assert.equal(r.doubt, true, `${name}: questão ${a.number} (fraca ou X) vai para a conferência`);
    // Sem leitura errada silenciosa nem dúvida desnecessária nas marcas normais.
    assert.equal(r.doubt, false, `${name}: questão ${a.number} sem dúvida`);
    assert.equal(got, exp, `${name}: questão ${a.number}`);
  });
}

for (const [name, opts] of Object.entries(SCENARIOS)) {
  test(`lê a folha fotografada: ${name}`, async () => {
    const { expect, qr, read } = await readScenario(name, opts, false);
    assert.deepEqual(parseSheetPayload(qr?.text ?? ""), { layoutVersion: 1, code: "K7Q2M9TB", version: "C" });
    checkRead(name, expect, read);
  });
}

test("sem QR Code (coberto): acha a folha e o lado de cima pelos anéis do nº da chamada", async () => {
  for (const name of ["torta", "invertida"]) {
    const { expect, qr, read } = await readScenario(name, SCENARIOS[name], true);
    assert.equal(qr, null);
    checkRead(`${name} sem QR`, expect, read);
  }
});

test("página sem folha de respostas: não acha nada", () => {
  const blank = { width: 1200, height: 1700, data: new Uint8ClampedArray(1200 * 1700 * 4).fill(255) };
  assert.equal(locateSheet(toGray(blank), null), null);
});
