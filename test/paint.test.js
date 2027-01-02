import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CUTS, SIZE, cutOf, isPainted, recolor } from '../site/paint.js';
import { CHOICES, DEFAULTS } from '../site/options.js';

// A flat silver picture with one mask everywhere; the alpha of the first pixel is 0.
function flat(color, mask) {
  const art = new Uint8ClampedArray(SIZE * SIZE * 4), m = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < art.length; i += 4) { art.set([...color, i ? 255 : 0], i); m.set([...mask, 255], i); }
  return [art, m];
}
const at = (data, x, y) => [...data.slice((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];
const near = (a, b, d) => a.every((v, i) => Math.abs(v - b[i]) <= d);

test('gives plain hair the chosen color', () => {
  const out = recolor(...flat([230, 230, 230], [255, 0, 0]), { ...DEFAULTS, hair: '#8a63c9' });
  assert.ok(near(at(out, 100, 100), [138, 99, 201, 255], 6), String(at(out, 100, 100)));
  assert.equal(out[3], 0);
});

test('gives plain skin the chosen color', () => {
  const out = recolor(...flat([251, 236, 228], [0, 0, 255]), { ...DEFAULTS, skin: '#9a6546' });
  assert.ok(near(at(out, 512, 480), [154, 101, 70, 255], 2));
});

test('uses the green mask for eyes above and clothes below', () => {
  const out = recolor(...flat([243, 243, 243], [0, 255, 0]), { ...DEFAULTS, clothes: '#c94f4f', eyes: '#0000ff' });
  assert.ok(near(at(out, 100, 900), [201, 79, 79, 255], 8), String(at(out, 100, 900)));
  assert.ok(!near(at(out, 100, 300), at(out, 100, 900), 20));
});

test('leaves pixels outside the masks alone', () => {
  assert.deepEqual(at(recolor(...flat([60, 40, 50], [0, 0, 0]), { ...DEFAULTS }), 700, 300), [60, 40, 50, 255]);
});

test('shades stay ordered for black, white and strong colors', () => {
  for (const hair of ['#000000', '#ffffff', '#ff0000', '#00ff00', '#26262e']) {
    const sum = (v) => at(recolor(...flat([v, v, v], [255, 0, 0]), { ...DEFAULTS, hair }), 9, 9).reduce((a, b) => a + b);
    assert.ok(sum(80) <= sum(180) && sum(180) <= sum(230) && sum(230) <= sum(253), hair);
  }
});

test('reshapes the eyes without holes for every shape and size', () => {
  const parts = flat([200, 200, 200], [0, 0, 0]);
  for (const type of ['female', 'male']) for (const eyeShape of Object.keys(CHOICES.eyeShape)) for (const eyeSize of [0.8, 1.2]) {
    assert.ok(near(at(recolor(...parts, { ...DEFAULTS, type, eyeShape, eyeSize }), 412, 403), [200, 200, 200, 255], 1));
  }
});

test('picks the cut from the measured length unless it is chosen', () => {
  assert.equal(cutOf({ hairLength: 2 }), 'long');
  assert.equal(cutOf({ hairLength: 0.4 }), 'bob');
  assert.equal(cutOf({ hairLength: 0.4, hairCut: 'long' }), 'long');
  assert.equal(cutOf({ type: 'male', hairLength: 0.4 }), 'short');
  assert.equal(cutOf({ type: 'male', hairLength: 1, hairCut: 'long' }), 'wolf'); // a female cut does not carry over
  assert.ok(isPainted({ type: 'male', style: 'painted' }) && !isPainted({ type: 'female', style: 'drawn' }));
  assert.deepEqual(Object.values(CUTS).flat().sort(), Object.keys(CHOICES.hairCut).sort());
  for (const cut of Object.keys(CHOICES.hairCut)) for (const end of ['', '-mask']) assert.ok(existsSync(new URL(`../site/parts/${cut}${end}.webp`, import.meta.url)));
});
