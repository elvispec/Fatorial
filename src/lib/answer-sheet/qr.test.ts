import assert from "node:assert/strict";
import { test } from "node:test";
import { qrPayload } from "./layout";
import { QR_QUIET_ZONE, qrPath } from "./qr";

test("QR Code da folha: versão 1 (21 módulos) com margem branca", () => {
  const { path, size } = qrPath(qrPayload("K7Q2M9TB", "T"));
  assert.equal(size, 21 + 2 * QR_QUIET_ZONE);
  assert.match(path, /^M\d+ \d+h\d+v1h-\d+z/);
  // Nada desenhado dentro da margem branca.
  for (const m of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
    const [x, y, w] = [Number(m[1]), Number(m[2]), Number(m[3])];
    assert.ok(x >= QR_QUIET_ZONE && y >= QR_QUIET_ZONE && x + w <= size - QR_QUIET_ZONE && y < size - QR_QUIET_ZONE);
  }
});
