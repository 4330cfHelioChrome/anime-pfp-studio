import test from 'node:test';
import assert from 'node:assert/strict';
import { hexToLch, lchToHex, shift } from '../site/color.js';

test('hex survives a round trip', () => {
  for (const hex of ['#000000', '#ffffff', '#f4cfb8', '#123456', '#ff0000', '#00ff88']) assert.equal(lchToHex(hexToLch(hex)), hex);
});

test('colors outside sRGB keep a valid hex and their hue', () => {
  const hex = lchToHex([0.6, 0.6, 1]);
  assert.match(hex, /^#[0-9a-f]{6}$/);
  assert.ok(Math.abs(hexToLch(hex)[2] - 1) < 0.05);
});

test('shift changes the lightness', () => {
  assert.ok(hexToLch(shift('#808080', -0.2))[0] < hexToLch('#808080')[0]);
  assert.equal(shift('#ffffff', 0.5), '#ffffff');
});
