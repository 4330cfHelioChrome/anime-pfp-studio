import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE, measure } from '../site/measure.js';
import { hexToLch } from '../site/color.js';
import { CHOICES, LIMITS } from '../site/options.js';
import { face } from './face.js';

const run = (o, points = GUIDE) => measure(face(o), points);
const hue = (hex) => (hexToLch(hex)[2] * 180) / Math.PI;

test('a photo in the right format passes every check', () => {
  assert.deepEqual(run().checks, []);
});

test('reads the colors', () => {
  const c = run().character;
  assert.ok(Math.abs(hue(c.skin) - 48) < 15, c.skin);
  assert.ok(hexToLch(c.hair)[0] < 0.4, c.hair);
  assert.ok(hue(c.eyes) < -90 && hue(c.eyes) > -130, c.eyes);
  assert.ok(Math.abs(hue(c.clothes) - 20) < 12, c.clothes);
});

test('keeps dark skin dark, without a darkness warning', () => {
  const { character, checks } = run({ skin: [92, 58, 42], hair: [22, 18, 18] });
  assert.ok(hexToLch(character.skin)[0] < 0.5, character.skin);
  assert.deepEqual(checks, []);
});

test('reads blond hair next to light skin', () => {
  const { character } = run({ hair: [205, 165, 90] });
  assert.notEqual(character.fringe, 'none');
  assert.ok(hexToLch(character.hair)[0] > 0.65);
});

test('recognizes each fringe', () => {
  for (const fringe of ['full', 'up', 'left', 'right', 'parted']) assert.equal(run({ fringe }).character.fringe, fringe);
});

test('a bald head gets no hair', () => {
  assert.equal(run({ bald: true }).character.fringe, 'none');
});

test('longer hair gives a longer length', () => {
  const [short, bob, long] = [0.2, 0.9, 1.6].map((length) => run({ length }).character.hairLength);
  assert.ok(short < bob && bob < long, `${short} ${bob} ${long}`);
});

test('black hair over black clothes is not read as long hair', () => {
  assert.ok(run({ hair: [20, 20, 22], cloth: [20, 20, 22] }).character.hairLength < 0.8);
});

test('warns about a dark photo and a busy background', () => {
  assert.ok(run({ dim: 0.12 }).checks.some((c) => c.text.includes('dark')));
  assert.ok(run({ noise: 240 }).checks.some((c) => c.text.includes('background')));
});

test('warns about a tilted head', () => {
  const points = { ...GUIDE, eyeB: { x: 0.6, y: 0.52 } };
  assert.ok(run({}, points).checks.some((c) => c.text.includes('tilted')));
});

test('points on something that is not skin give a warning', () => {
  assert.ok(run({ skin: [60, 160, 80] }).checks.some((c) => c.text.includes('skin')));
});

test('empty corners of a moved photo do not disturb the result', () => {
  const img = face();
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (y < 14 || x < 12) img.data.fill(0, (y * 200 + x) * 4, (y * 200 + x) * 4 + 4);
  assert.deepEqual(measure(img, GUIDE).checks, []);
  assert.equal(measure(img, GUIDE).character.fringe, 'full');
});

test('a photo outside the frame gives an error', () => {
  const empty = { data: new Uint8ClampedArray(60 * 60 * 4), width: 60, height: 60 };
  assert.equal(measure(empty, GUIDE).checks[0].level, 'error');
});

test('misplaced points give an error, not values', () => {
  const r = run({}, { ...GUIDE, chin: { x: 0.5, y: 0.3 } });
  assert.equal(r.checks[0].level, 'error');
  assert.deepEqual(r.character, {});
});

test('swapped eye points give the same result', () => {
  assert.deepEqual(run({}, { ...GUIDE, eyeA: GUIDE.eyeB, eyeB: GUIDE.eyeA }), run());
});

test('values stay within the limits for unusual images and points at the edge', () => {
  const flat = { data: new Uint8ClampedArray(60 * 60 * 4).fill(255), width: 60, height: 60 };
  const corner = { eyeA: { x: 0, y: 0 }, eyeB: { x: 1, y: 0 }, mouth: { x: 0.5, y: 0.8 }, chin: { x: 0.5, y: 1 } };
  for (const c of [measure(flat, GUIDE).character, run({}, corner).character, run({ noise: 255 }).character]) {
    for (const [k, [lo, hi]] of Object.entries(LIMITS)) if (k in c) assert.ok(c[k] >= lo && c[k] <= hi, `${k} ${c[k]}`);
    for (const k of ['skin', 'hair', 'eyes', 'clothes', 'backdrop']) if (k in c) assert.match(c[k], /^#[0-9a-f]{6}$/);
    assert.ok(c.fringe in CHOICES.fringe);
  }
});
