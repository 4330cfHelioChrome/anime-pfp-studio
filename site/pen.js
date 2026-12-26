// Drawing helpers shared by the characters.
import { clamp } from './color.js';

export const EYE = 338; // height of the eye line, the same for every character

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = channels(a), q = channels(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };
export const multiply = (a, b) => { const p = channels(a), q = channels(b); return toHex(p.map((v, i) => (v * q[i]) / 255)); };
export const alpha = (hex, a) => hex + Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
export const lerp = (a, b, t) => a + (b - a) * t;
export const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // same picture every time

export function path(ctx, build, { fill, stroke, width = 1.7 } = {}) {
  ctx.beginPath();
  build(ctx);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
export function clipped(ctx, build, paint) {
  ctx.save();
  ctx.beginPath();
  build(ctx);
  ctx.clip();
  paint();
  ctx.restore();
}
export function linear(ctx, x0, y0, x1, y1, ...stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(...c) : g.addColorStop(i / (stops.length - 1), c)));
  return g;
}
export function glow(ctx, x, y, r, color, a, squash = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(0.5, alpha(color, a * 0.45));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
}
export const ellipse = (x, y, rx, ry, turn = 0) => (c) => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
// Closed or open path from numbers, mirrored for d = -1: 2 numbers = line, 4 = quadratic, 6 = cubic curve.
export const shape = (d, start, ...parts) => (c) => {
  c.moveTo(d * start[0], start[1]);
  for (const p of parts) {
    const q = p.map((v, i) => (i % 2 ? v : d * v));
    if (q.length === 2) c.lineTo(...q); else if (q.length === 4) c.quadraticCurveTo(...q); else c.bezierCurveTo(...q);
  }
};
// Pen line along a cubic curve: full in the middle, thin at the ends.
export function pen(ctx, d, [x0, y0, x1, y1, x2, y2, x3, y3], width, color, taper = [0, 0]) {
  const n = 16, left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    const x = s ** 3 * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t ** 3 * x3, y = s ** 3 * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t ** 3 * y3;
    const vx = 3 * s * s * (x1 - x0) + 6 * s * t * (x2 - x1) + 3 * t * t * (x3 - x2), vy = 3 * s * s * (y1 - y0) + 6 * s * t * (y2 - y1) + 3 * t * t * (y3 - y2);
    const m = Math.hypot(vx, vy) || 1, w = (width / 2) * Math.max(Math.sin(Math.PI * t), t < 0.5 ? taper[0] : taper[1]);
    left.push([d * (x - (vy / m) * w), y + (vx / m) * w]);
    right.push([d * (x + (vy / m) * w), y - (vx / m) * w]);
  }
  path(ctx, (c) => { c.moveTo(...left[0]); for (const p of [...left.slice(1), ...right.reverse()]) c.lineTo(...p); c.closePath(); }, { fill: color });
}
