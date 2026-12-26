import test from 'node:test';
import assert from 'node:assert/strict';
import { draw } from '../site/draw.js';
import { CHOICES, LIMITS } from '../site/options.js';

// A canvas stand-in that rejects NaN and invalid colors, which a real canvas ignores silently.
function recorder() {
  let calls = 0, depth = 0;
  const color = (v) => typeof v !== 'string' || /^(#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba\([\d.,]+\))$/.test(v);
  const ctx = new Proxy({}, {
    get: (_, name) => (...args) => {
      calls++;
      if (name === 'save') depth++;
      if (name === 'restore') depth--;
      for (const a of args) if (typeof a !== 'function') assert.ok(typeof a === 'string' ? color(a) : Number.isFinite(a), `${String(name)}(${args})`);
      if (String(name).startsWith('create')) return { addColorStop: (p, c) => assert.ok(Number.isFinite(p) && color(c), c) };
    },
    set: (_, name, v) => { if (/Style$/.test(name)) assert.ok(color(v), `${name} ${v}`); return true; },
  });
  return { ctx, done: () => { assert.equal(depth, 0); assert.ok(calls > 100); } };
}
const check = (o) => { const r = recorder(); draw(r.ctx, o); r.done(); };

test('draws the default characters', () => { check({}); check({ type: 'male' }); });

test('draws the male character with every hair length and fringe', () => {
  for (const fringe of Object.keys(CHOICES.fringe)) for (const hairLength of [0.15, 0.4, 0.74, 1, 2.3]) check({ type: 'male', fringe, hairLength });
});

test('draws every choice', () => {
  for (const [key, list] of Object.entries(CHOICES)) for (const value of Object.keys(list)) for (const type of ['female', 'male']) check({ type, [key]: value });
});

test('draws both ends of every slider', () => {
  for (const [key, ends] of Object.entries(LIMITS)) for (const value of ends) for (const type of ['female', 'male']) check({ type, [key]: value });
});

test('draws black, white and strong colors', () => {
  for (const c of ['#000000', '#ffffff', '#ff0000', '#00ff00']) for (const type of ['female', 'male']) check({ type, skin: c, hair: c, eyes: c, clothes: c, backdrop: c });
});
