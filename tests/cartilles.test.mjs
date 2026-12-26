import test from 'node:test';
import assert from 'node:assert/strict';
import { fesCartilles, signatura, TIPUS, GRUP } from '../js/cartilles.js';

const desena = n => Math.floor(n / 10);
for (const t of Object.keys(TIPUS)) test(`1000 cartilles: ${t}`, () => {
  const l = fesCartilles(t, 1000);
  assert.equal(new Set(l.map(signatura)).size, 1000);
  for (const c of l) {
    assert.equal(c.length, 6);
    for (const x of c) { assert.equal(x.length, 5); for (const col of x) assert.equal(col.length, 3); }
    assert.deepEqual(c.flat(2).sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
    const cols = c.flat();
    if (t === 'primera') assert.equal(cols.filter(q => new Set(q.map(desena)).size === 1).length, 27);
    if (t === 'primera') assert.equal(cols.filter(q => q.every(n => n % 10 === 0)).length, 3);
    if (GRUP[t]) for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) {     // cada columna baixa per tres caixes
      assert.equal(new Set([0, 2, 4].flatMap(q => c[q + i][k]).map(GRUP[t])).size, 1);
    }
    if (t === 'segona') assert.ok(cols.every(q => new Set(q.map(n => n % 10)).size === 1));
  }
});

test('els exemples de cada tipus compleixen la seva regla', () => {
  for (const [t, x] of Object.entries(TIPUS)) if (GRUP[t]) for (const c of x.exemple) assert.equal(new Set(c.map(GRUP[t])).size, 1);
});
