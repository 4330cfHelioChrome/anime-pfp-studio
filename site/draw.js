// Draws the character in the look of a Japanese anime key visual.
// Construction (units: the head is about 460 high, x = 0 is the middle, the chin is near y = 496):
// - eyes far down, at two thirds of the head, wide apart and about a quarter of the face high
// - each side of the face is one flowing line: fullest just under the eye, turning just below the mouth,
//   then a slightly curved run to a small chin with a tiny round tip
// - the nose is a dot, the mouth a short line
// - hair is a few large smooth panels with thin tapered lines, one flat shadow and one band of light
import { clamp, hexToLch, lchToHex, shift } from './color.js';
import { DEFAULTS } from './options.js';

const EYE = 338, SPAN = 142; // SPAN: unit for hair lengths
const VIEW = { size: 630, top: -8 }; // the visible square

/* ---------- helpers ---------- */
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const p = channels(a), q = channels(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };
const multiply = (a, b) => { const p = channels(a), q = channels(b); return toHex(p.map((v, i) => (v * q[i]) / 255)); };
const alpha = (hex, a) => hex + Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
const lerp = (a, b, t) => a + (b - a) * t;
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // same picture every time

function path(ctx, build, { fill, stroke, width = 1.7 } = {}) {
  ctx.beginPath();
  build(ctx);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function clipped(ctx, build, paint) {
  ctx.save();
  ctx.beginPath();
  build(ctx);
  ctx.clip();
  paint();
  ctx.restore();
}
function linear(ctx, x0, y0, x1, y1, ...stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(...c) : g.addColorStop(i / (stops.length - 1), c)));
  return g;
}
function glow(ctx, x, y, r, color, a, squash = 1) {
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
const ellipse = (x, y, rx, ry, turn = 0) => (c) => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
// Closed or open path from numbers, mirrored for d = -1: 2 numbers = line, 4 = quadratic, 6 = cubic curve.
const shape = (d, start, ...parts) => (c) => {
  c.moveTo(d * start[0], start[1]);
  for (const p of parts) {
    const q = p.map((v, i) => (i % 2 ? v : d * v));
    if (q.length === 2) c.lineTo(...q); else if (q.length === 4) c.quadraticCurveTo(...q); else c.bezierCurveTo(...q);
  }
};
// Pen line along a cubic curve: full in the middle, thin at the ends.
function pen(ctx, d, [x0, y0, x1, y1, x2, y2, x3, y3], width, color, taper = [0, 0]) {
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

/* ---------- colors ---------- */
function palette(o) {
  const [L, C] = hexToLch(o.hair), light = L > 0.68, gray = C < 0.04;
  const [sL] = hexToLch(o.skin), dim = sL < 0.6;
  return {
    skin: o.skin,
    skinShade: multiply(o.skin, dim ? '#cfb0b4' : '#f3d0d0'),
    skinDeep: multiply(o.skin, dim ? '#a98890' : '#e9bfc1'),
    ink: mix(multiply(o.skin, '#5a3040'), '#2a1420', 0.45), // outline of the skin
    hair: o.hair,
    hairShade: multiply(o.hair, light ? (gray ? '#c9c6e2' : '#dfbccb') : '#a598bd'),
    hairDeep: multiply(o.hair, light ? (gray ? '#8f8ab4' : '#a97a94') : '#6f6590'),
    hairLight: light ? mix(o.hair, '#ffffff', 0.7) : mix(shift(o.hair, 0.2, 1.5), '#ffffff', 0.12),
    hairInk: mix(multiply(o.hair, '#6b4258'), '#24121f', light ? 0.3 : 0.6),
    lash: '#2b151f',
    lashEnd: '#6e3540',
  };
}

/* ---------- face ---------- */
// Points of the outline. jaw 0: round cheeks and a small chin, 1: flat cheeks and a wide chin (older or male characters).
function faceShape(o) {
  const w = (123 - 5 * o.jaw) * o.faceWidth, down = 158 * o.faceLength, chin = EYE + down;
  return { w, chin, cheek: EYE + down * 0.2, turnX: w * (0.71 + 0.02 * o.jaw), turnY: EYE + down * (0.67 + 0.03 * o.jaw), tip: 5 + 15 * o.jaw, nose: EYE + down * 0.31, mouth: EYE + down * 0.585 };
}
// The tangents on both sides of every joint are in line, so the outline has no corners.
const cheeks = (o) => (c) => {
  const { w, chin, cheek, turnX: x, turnY: y, tip } = faceShape(o);
  const run = [x - tip, chin - 2 - y], n = Math.hypot(...run), dx = run[0] / n, dy = run[1] / n; // direction of the long line
  const turn = Math.atan2(dy, dx) + 0.2 - 0.08 * o.jaw, tx = Math.cos(turn), ty = Math.sin(turn); // steeper than the run, so it bulges slightly
  const up = (y - cheek) * 0.5, on = n * 0.36;
  const side = (d, back) => {
    const pts = [[w, cheek], [w * 1.004, cheek + (y - cheek) * 0.5], [x + tx * up, y - ty * up], [x, y], [x - tx * on, y + ty * on], [tip + dx * 22, chin - 2 - dy * 20], [tip, chin - 2]].map(([a, b]) => [d * a, b]);
    if (back) pts.reverse();
    c.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]);
    c.bezierCurveTo(...pts[4], ...pts[5], ...pts[6]);
  };
  c.moveTo(-w * 0.985, 250);
  c.bezierCurveTo(-w * 0.985, 300, -w * 0.996, cheek - 26, -w, cheek);
  side(-1, false);
  const kx = Math.min(dx * 5, tip * 0.7), ky = (kx * dy) / dx;
  c.bezierCurveTo(-tip + kx, chin - 2 + ky, tip - kx, chin - 2 + ky, tip, chin - 2);
  side(1, true);
  c.bezierCurveTo(w * 0.996, cheek - 26, w * 0.985, 300, w * 0.985, 250);
};
const facePath = (o) => (c) => { cheeks(o)(c); c.bezierCurveTo(120 * o.faceWidth, 40, -120 * o.faceWidth, 40, -121 * o.faceWidth, 250); c.closePath(); };

function ears(ctx, o, col) {
  for (const d of [-1, 1]) {
    const x = 119 * o.faceWidth;
    path(ctx, shape(d, [x - 6, 330], [x + 20, 312, x + 24, 340, x + 16, 372], [x + 12, 398, x + 2, 408, x - 10, 402]), { fill: col.skin, stroke: col.ink });
    path(ctx, shape(d, [x + 1, 344], [x + 16, 334, x + 14, 356, x + 5, 380], [x + 6, 362, x + 1, 344]), { fill: col.skinDeep });
  }
}

function skinDetails(ctx, o, col) {
  const n = faceShape(o).nose - 387;
  if (o.blush) {
    const [L, C] = hexToLch(o.skin), tint = lchToHex(L > 0.65 ? [L - 0.1, C + 0.085, 0.3] : [L + 0.03, C + 0.05, 0.42]);
    for (const d of [-1, 1]) {
      glow(ctx, d * 76 * o.faceWidth, 385, 44, tint, 0.62, 0.5);
      for (let i = 0; i < 6; i++) { const x = 56 + i * 7.5; pen(ctx, d, [x, 378 + (i % 2) * 2, x, 382, x - 1, 386, x - 1.5, 391 - (i % 3)], 0.8, alpha(multiply(tint, '#d99a9c'), 0.75), [0.4, 0]); }
    }
  }
  // nose: a spot of light and a dot
  path(ctx, ellipse(2, 377 + n, 3.4, 2.4), { fill: alpha('#ffffff', hexToLch(o.skin)[0] > 0.6 ? 0.9 : 0.3) });
  pen(ctx, 1, [-1.6, 385 + n, -2.4, 387 + n, -2.2, 388.5 + n, -0.6, 389.6 + n], 1.5, col.ink, [0.4, 0]);
}

const EXPRESSIONS = { // open: eye opening, brow: height, tilt: inner end down (+) or up (-)
  smile: { open: 1, brow: 0, tilt: -2 },
  neutral: { open: 0.96, brow: 2, tilt: 0 },
  happy: { open: 0, brow: -5, tilt: -3 },
  serious: { open: 0.88, brow: 10, tilt: 8 },
  surprised: { open: 1.07, brow: -9, tilt: -4 },
  wink: { open: 1, brow: -3, tilt: -2 },
};

function mouth(ctx, o, col) {
  const y = faceShape(o).mouth, ink = mix(col.ink, '#7a2f3c', 0.25);
  const open = (w, h) => {
    const build = shape(1, [-w, y - 4], [-w * 0.4, y - 1, w * 0.4, y - 1, w, y - 4], [w * 0.8, y + h * 0.7, w * 0.3, y + h, 0, y + h], [-w * 0.3, y + h, -w * 0.8, y + h * 0.7, -w, y - 4]);
    path(ctx, build, { fill: '#b8485a' });
    clipped(ctx, build, () => path(ctx, ellipse(0, y + h, w * 0.7, h * 0.48), { fill: '#f08c94' }));
    path(ctx, build, { stroke: ink, width: 1.5 });
  };
  if (o.expression === 'happy') open(17, 17);
  else if (o.expression === 'wink') open(12, 12);
  else if (o.expression === 'surprised') path(ctx, ellipse(0, y + 1, 4.5, 5.5), { fill: '#b8485a', stroke: ink, width: 1.5 });
  else if (o.expression === 'smile') pen(ctx, 1, [-13, y - 3.4, -6, y + 2.8, 6, y + 2.8, 13, y - 3.4], 1.7, ink, [0.8, 0.8]);
  else pen(ctx, 1, o.expression === 'serious' ? [-8, y + 1, -3, y - 2, 3, y - 2, 8, y + 1] : [-7, y, -3, y + 0.8, 3, y + 0.8, 7, y], 1.9, ink, [0.3, 0.3]);
}

/* ---------- eyes: x grows toward the outer corner, 0 / 0 is the middle of the iris ---------- */
const EYES = { // h: opening, lift: outer corner, iris: size, lid: how far the lid covers the iris
  round: { h: 1, lift: 0, iris: 1 },
  sharp: { h: 0.8, lift: 7, iris: 0.92 },
  droopy: { h: 0.93, lift: -6, iris: 1 },
  narrow: { h: 0.66, lift: 2, iris: 0.88 },
};
function eye(ctx, o, col, d, closed, overlay) {
  const e = EYES[o.eyeShape], h = e.h * (EXPRESSIONS[o.expression].open || 1), k = o.eyeSize;
  ctx.save();
  ctx.translate(d * 71 * o.faceWidth, EYE + 30 * k);
  ctx.scale(k, k);
  ctx.translate(0, -30); // the lower lid stays in place when the size changes
  const lash = linear(ctx, d * -32, 0, d * 56, 0, [0, col.lashEnd], [0.22, col.lash], [0.75, col.lash], [1, mix(col.lash, col.lashEnd, 0.6)]);
  if (closed) {
    path(ctx, shape(d, [-31, 16], [-18, -6, 22, -12, 52, 14], [26, -3, -12, 0, -31, 16]), { fill: lash, stroke: col.lash, width: 1.2 });
    for (const [x, y, a, b] of [[38, 2, 52, 1], [46, 8, 60, 9]]) pen(ctx, d, [x, y, x + 5, y + 1, a - 4, b + 1, a, b], 2.6, col.lash, [1, 0]);
    pen(ctx, d, [-20, -14, 0, -23, 20, -22, 38, -12], 1.2, col.skinDeep);
    ctx.restore();
    return;
  }
  const top = -34 * h, low = 30, L = -e.lift; // the outer corner moves with the shape
  const white = shape(d, [-29, -8 * h], [-20, top + 6, 14, top - 2, 40, -8 * h + L], [46, 6, 42, 22, 22, low], [4, low + 2, -8, low + 2, -16, low - 3], [-26, 20, -31, 4, -29, -8 * h]);
  if (!overlay) {
    path(ctx, white, { fill: '#ffffff' });
    clipped(ctx, white, () => {
      path(ctx, shape(d, [-40, -50], [60, -50], [60, -4], [20, top + 14, -10, top + 14, -40, 2]), { fill: '#d5d6ea' });
      iris(ctx, o, e.iris, d);
    });
    // lower lid: only a hint
    pen(ctx, d, [-13, low - 0.5, -4, low + 2, 8, low + 2.4, 19, low + 0.4], 1.5, alpha(col.lash, 0.85));
    pen(ctx, d, [24, low - 1.5, 30, low - 4, 35, low - 8, 38, low - 13], 1, alpha(col.lashEnd, 0.8));
  }
  // upper lashes: one heavy shape, swelling toward the outer corner, with a tail that runs down
  path(ctx, shape(d, [-33, -3 * h], [-25, top - 4, -6, top - 11, 6, top - 10], [28, top - 8, 44, -21 * h + L, 55, -4 + L], [50, 0 + L, 47, 7 + L * 0.6, 43, 17], [43, 6, 41, -3 + L, 36, -9 * h + L * 0.8], [24, top + 6, 10, top + 3, 2, top + 3], [-12, top + 3, -24, top + 10, -33, -3 * h]), { fill: lash });
  for (const [x, y, dx, dy, w] of [[33, top + 5, 6, -9, 3.4], [43, -20 * h + L * 0.7, 9, -7, 3.8], [51, -8 + L, 11, -4, 3.8]]) pen(ctx, d, [x - 5, y + 3, x + dx * 0.3, y + dy * 0.1, x + dx * 0.7, y + dy * 0.4, x + dx, y + dy], w, col.lash, [1, 0]);
  path(ctx, ellipse(d * 1 - 6, top - 5.5, 2.3, 1.4, -0.2), { fill: alpha('#ffffff', 0.85) });
  path(ctx, ellipse(d * 1 + 2, top - 6, 1, 0.8), { fill: alpha('#ffffff', 0.85) });
  pen(ctx, d, [-22, top - 9, -4, top - 20, 20, top - 19, 38, top - 5 + L * 0.5], 1.7, alpha(multiply(col.skinDeep, '#d8a0a8'), 0.95));
  ctx.restore();
}

function iris(ctx, o, size, d) {
  const [L, C, H] = hexToLch(o.eyes), rx = 27.5 * size, ry = 34 * size, y = 30 - ry + 1.5;
  const color = (l, c = 1, turn = 0) => lchToHex([clamp(l, 0.08, 0.97), C * c, H + turn]);
  // colors turn cooler toward the top and warmer toward the bottom
  const toWarm = Math.sin(1.9 - H) >= 0 ? 0.35 : -0.35, dark = color(Math.min(L - 0.25, 0.34), 0.7, -toWarm);
  const disc = ellipse(0, y, rx, ry);
  path(ctx, disc, { fill: linear(ctx, 0, y - ry, 0, y + ry, [0, dark], [0.36, mix(dark, o.eyes, 0.25)], [0.52, color(L, 1.1)], [0.78, color(L + 0.14, 1.05, toWarm * 0.4)], [1, color(L + 0.22, 1, toWarm)]) });
  clipped(ctx, disc, () => {
    path(ctx, ellipse(0, y + 2, rx * 0.72, ry * 0.68), { stroke: alpha(color(L + 0.22, 0.8), 0.5), width: 3 });
    path(ctx, ellipse(0, y + 2, rx * 0.5, ry * 0.46), { stroke: alpha(color(L - 0.08, 1), 0.5), width: 2.4 });
    path(ctx, ellipse(0, y + ry * 0.84, rx * 0.62, ry * 0.42), { fill: alpha(color(Math.max(L + 0.3, 0.86), 1.05, toWarm), 0.92) });
    // reflection of the sky: a dark cap with a wavy lower edge
    path(ctx, shape(1, [-rx * 1.1, y - ry * 1.1], [rx * 1.1, y - ry * 1.1], [rx * 1.1, y - ry * 0.02], [rx * 0.7, y - ry * 0.42, rx * 0.3, y - ry * 0.3, 0, y - ry * 0.36], [-rx * 0.3, y - ry * 0.3, -rx * 0.7, y - ry * 0.42, -rx * 1.1, y - ry * 0.02]), { fill: alpha(dark, 0.72) });
    path(ctx, ellipse(0, y - 1, rx * 0.28, ry * 0.3), { fill: color(Math.min(L - 0.3, 0.24), 0.8) });
    path(ctx, ellipse(0, y + 2, rx * 0.13, ry * 0.17), { fill: alpha(color(L, 1), 0.65) });
  });
  path(ctx, ellipse(0, y, rx - 1, ry - 1), { stroke: mix(dark, '#181428', 0.35), width: 2.2 });
  // lights: a star, two ovals, small sparks. Same side in both eyes.
  const sy = y - ry * 0.5, r = 6 * size;
  path(ctx, (c) => { c.moveTo(-1, sy - r * 1.15); c.quadraticCurveTo(0.4, sy - 1, r - 1, sy); c.quadraticCurveTo(0.4, sy + 1, -1, sy + r * 1.15); c.quadraticCurveTo(-2.4, sy + 1, -r - 1, sy); c.quadraticCurveTo(-2.4, sy - 1, -1, sy - r * 1.15); c.closePath(); }, { fill: '#ffffff' });
  path(ctx, ellipse(-13 * size, y - ry * 0.36, 4 * size, 2.7 * size, -0.6), { fill: alpha('#ffffff', 0.95) });
  path(ctx, ellipse(13 * size, y - ry * 0.4, 2.6 * size, 3.4 * size, -0.5), { fill: alpha('#ffffff', 0.9) });
  path(ctx, ellipse(-rx * 0.74, y + ry * 0.34, 3.2 * size, 3.6 * size), { fill: '#ffffff' });
  path(ctx, ellipse(rx * 0.76, y + ry * 0.1, 1.6 * size, 2 * size), { fill: '#ffffff' });
}

function brow(ctx, o, col, d) {
  const m = EXPRESSIONS[o.expression], y = 256 + m.brow, w = o.eyeShape === 'sharp' || o.eyeShape === 'narrow' ? 5.2 : 3.4, x = 71 * o.faceWidth;
  pen(ctx, d, [x - 28, y + 4 + m.tilt, x - 8, y - 4, x + 18, y - 4 - m.tilt * 0.4, x + 42, y + 13 - m.tilt * 0.5], w, o.fringe === 'none' ? '#5b4038' : col.hairInk, [0.6, 0]);
}

function glasses(ctx, o) {
  if (o.glasses === 'none') return;
  const frame = '#33222c', x = 71 * o.faceWidth + 3, y = EYE + 3;
  for (const d of [-1, 1]) {
    const lens = o.glasses === 'round' ? ellipse(d * x, y, 53, 49) : (c) => c.roundRect(d * x - 54, y - 36, 108, 76, 17);
    path(ctx, lens, { fill: 'rgba(235,242,255,.1)', stroke: frame, width: 3 });
    clipped(ctx, lens, () => path(ctx, shape(1, [d * x - 36, y + 60], [d * x + 2, y - 60], [d * x + 16, y - 60], [d * x - 22, y + 60]), { fill: 'rgba(255,255,255,.2)' }));
  }
  pen(ctx, 1, [-x + 52, y - 6, -10, y - 14, 10, y - 14, x - 52, y - 6], 3.4, frame, [1, 1]);
}

/* ---------- hair ---------- */
function hairShape(o) {
  const kind = o.hairLength < 0.75 ? 'short' : o.hairLength < 1.35 ? 'bob' : 'long';
  const side = (v) => (kind === 'short' ? 178 : 198) * (1 + (v - 1.22) * 0.32);
  const top = EYE - 322 * (0.75 + (0.25 * o.hairTop) / 1.15);
  return { top, left: side(o.hairLeft), right: side(o.hairRight), end: EYE + SPAN * o.hairLength, kind };
}

// Hair behind the neck.
function backHair(ctx, o, s, col) {
  if (o.fringe === 'none') return;
  const { left: l, right: r } = s;
  let build;
  if (s.kind === 'short') {
    build = (c) => {
      c.moveTo(-l * 0.9, 250);
      c.bezierCurveTo(-l * 0.96, 340, -l * 0.8, 400, -l * 0.5, 446);
      c.quadraticCurveTo(-l * 0.44, 436, -l * 0.42, 424); c.quadraticCurveTo(-l * 0.36, 452, -l * 0.24, 470);
      c.lineTo(r * 0.24, 470);
      c.quadraticCurveTo(r * 0.36, 452, r * 0.42, 424); c.quadraticCurveTo(r * 0.44, 436, r * 0.5, 446);
      c.bezierCurveTo(r * 0.8, 400, r * 0.96, 340, r * 0.9, 250);
      c.closePath();
    };
  } else {
    const y = s.kind === 'bob' ? s.end : 700, f = s.kind === 'bob' ? 0.86 : 1.12;
    build = (c) => { c.moveTo(-l * 0.9, 250); c.bezierCurveTo(-l, 400, -l * f, y - 60, -l * f * 0.95, y); c.lineTo(r * f * 0.95, y); c.bezierCurveTo(r * f, y - 60, r, 400, r * 0.9, 250); c.closePath(); };
  }
  path(ctx, build, { fill: linear(ctx, 0, 380, 0, 620, col.hairDeep, mix(col.hairDeep, col.hairShade, 0.35)), stroke: col.hairInk });
  if (s.kind !== 'short') clipped(ctx, build, () => {
    for (const d of [-1, 1]) for (const [x, w] of [[62, 10], [84, 5], [104, 14]]) pen(ctx, d, [x + 12, 380, x + 4, 450, x + 6, 520, x + 16, 640], w, alpha(col.hairShade, 0.65), [0.5, 0.5]);
    for (const d of [-1, 1]) for (const x of [52, 74, 95, 118]) pen(ctx, d, [x + 14, 390, x + 2, 450, x + 6, 530, x + 14, 640], 1.6, col.hairInk, [0.2, 0.6]);
  });
}

// The large outer shape: dome and side panels, with an opening for the face.
function domePath(o, s) {
  const sides = (c, d, e, back) => {
    // From the widest point down to the lower end and up again along the face. Listed for the way down.
    const w = 116 * o.faceWidth;
    const list = {
      short: [[e, 235], [e + 3, 268, e + 4, 300, e + 9, 338], [e, 328, e - 5, 318], [e - 4, 350, e * 0.9, 384], [e * 0.89, 368, e * 0.86, 356], [e * 0.86, 392, e * 0.74, 420], [e * 0.75, 400, e * 0.73, 386], [e * 0.7, 408, w + 6, 424], [w + 12, 380, w + 8, 330, w, 300]],
      bob: [[e, 235], [e + 10, 330, e + 8, s.end - 60, e * 0.93, s.end - 8], [e * 0.86, s.end + 8, e * 0.7, s.end + 10], [e * 0.76, s.end - 4, e * 0.76, s.end - 14], [e * 0.68, s.end + 4, w - 26, s.end + 2], [w + 14, s.end - 40, w + 18, 370, w, 300]],
      long: [[e, 235], [e + 8, 340, e + 12, 470, e + 44, 700], [w + 22, 700], [w + 2, 600, w + 6, 520, w + 14, 460], [w + 20, 400, w + 10, 340, w, 300]],
    }[s.kind];
    if (!back) { for (const p of list.slice(1)) shapeStep(c, d, p); return; }
    const flat = list.flat(), pts = [];
    for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
    pts.reverse();
    let i = 1;
    for (const p of list.slice(1).reverse()) { const n = p.length / 2; shapeStep(c, d, pts.slice(i, i + n).flat()); i += n; }
  };
  return (c) => {
    const up = o.fringe === 'up', line = up ? 172 : 104, arch = up ? 0.8 : 0.42, w = 116 * o.faceWidth;
    c.moveTo(0, s.top + 3);
    c.bezierCurveTo(s.right * 0.55, s.top - 8, s.right * 0.98, s.top + 88, s.right, 235);
    sides(c, 1, s.right, false);
    c.bezierCurveTo(w * 0.98, up ? 230 : 220, w * arch, line, 0, line);
    c.bezierCurveTo(-w * arch, line, -w * 0.98, up ? 230 : 220, -w, 300);
    sides(c, -1, s.left, true);
    c.bezierCurveTo(-s.left * 0.98, s.top + 88, -s.left * 0.55, s.top - 8, 0, s.top + 3);
    c.closePath();
  };
}
const shapeStep = (c, d, p) => { const q = p.map((v, i) => (i % 2 ? v : d * v)); if (q.length === 2) c.lineTo(...q); else if (q.length === 4) c.quadraticCurveTo(...q); else c.bezierCurveTo(...q); };

function dome(ctx, o, s, col) {
  const build = domePath(o, s), y = s.top;
  path(ctx, build, { fill: col.hair });
  clipped(ctx, build, () => {
    // flat shadow along the left, a narrow one on the right and one next to the face
    path(ctx, shape(-1, [s.left * 0.3, y - 10], [s.left * 0.62, y + 60, s.left * 0.76, 170, s.left * 0.78, 260], [s.left * 0.8, 380, s.left * 0.86, 520, s.left * 0.98, 720], [s.left * 1.6, 720], [s.left * 1.3, y - 10]), { fill: col.hairShade });
    path(ctx, shape(1, [s.right * 1.03, 150], [s.right * 0.86, 330, s.right * 0.94, 480, s.right * 1.08, 720], [s.right * 1.6, 720], [s.right * 1.3, 150]), { fill: col.hairShade });
    for (const d of [-1, 1]) path(ctx, shape(d, [100, 240], [150, 300, 146, 380, 150, 440], [150, 540, 146, 620, 150, 720], [90, 720], [90, 240]), { fill: d < 0 ? mix(col.hairShade, col.hairDeep, 0.45) : col.hairShade });
    path(ctx, shape(1, [-120, 215], [-70, 118, 70, 118, 120, 215], [130, 260], [-130, 260]), { fill: col.hairDeep });
  });
  shine(ctx, o, s, col, build, 0.3);
  // long smooth lines from the crown to the ends
  for (const [d, e] of [[-1, s.left], [1, s.right]]) {
    const down = s.kind === 'long' ? 640 : s.kind === 'bob' ? s.end - 6 : 392;
    pen(ctx, d, [6, y + 24, e * 0.5, y + 6, e * 0.83, y + 100, e * 0.85, 262], 1.5, col.hairInk, [0.2, 0.7]);
    pen(ctx, d, [e * 0.85, 262, e * 0.87, 340, e * 0.82, lerp(340, down, 0.5), e * (s.kind === 'long' ? 0.95 : 0.8), down], 1.7, col.hairInk, [0.7, 0]);
    pen(ctx, d, [e * 0.72, 190, e * 0.8, 260, e * 0.74, lerp(340, down, 0.5), e * (s.kind === 'long' ? 0.84 : 0.72), down], 1.4, col.hairInk);
    pen(ctx, d, [e * 0.95, 230, e * 0.98, 300, e * 0.92, lerp(340, down, 0.4), e * (s.kind === 'long' ? 1.04 : 0.88), down - 20], 1, alpha(col.hairInk, 0.7));
    if (s.kind === 'long') pen(ctx, d, [e * 0.7, 400, e * 0.72, 480, e * 0.7, 560, e * 0.76, 660], 1.3, col.hairInk);
  }
  pen(ctx, 1, [-26, y + 8, -8, y + 8, -3, y + 16, 0, y + 30], 1.6, col.hairInk);
  path(ctx, build, { stroke: col.hairInk, width: 1.8 });
}

// Band of light round the head: flat, white, with a ragged edge.
function shine(ctx, o, s, col, build, a = 1) {
  const rand = random(41), y0 = lerp(s.top, EYE, 0.47);
  clipped(ctx, build, () => {
    for (const [from, to] of [[-0.66, -0.52], [-0.42, -0.16], [-0.13, 0.12], [0.15, 0.44], [0.5, 0.72]]) {
      const n = 10, up = [], down = [];
      for (let i = 0; i <= n; i++) {
        const f = lerp(from, to, i / n), x = f * (f < 0 ? s.left : s.right), y = y0 - f * f * 82, thick = 15 * Math.sin(Math.PI * clamp(i / n, 0.06, 0.94)) ** 0.7;
        up.push([x, y - thick * 0.5]);
        down.push([x, y + thick * (0.45 + rand() * 0.4)]);
      }
      path(ctx, (c) => { c.moveTo(...up[0]); for (const p of [...up.slice(1), ...down.reverse()]) c.lineTo(...p); c.closePath(); }, { fill: alpha(col.hairLight, a * 0.92) });
    }
  });
}

// Front hair. Each lock: outline, then shadows and lines inside it. d mirrors the lock.
function locks(o, s) {
  const t = s.top + 40, list = [];
  const add = (d, build, shades = [], lines = []) => list.push({ d, build: shape(d, ...build), shades, lines });
  const parted = o.fringe === 'parted', up = o.fringe === 'up', w = o.faceWidth;
  // Locks that frame the face and cut into the cheeks
  for (const d of [-1, 1]) {
    const tip = d < 0 ? [82 * w, 398] : [88 * w, 392];
    if (up) {
      add(d, [[96, 176], [128, 186, 142, 236, 136, 300], [132, 350, 122, 372, 108 * w, 388], [122, 352, 120, 316, 113, 280], [110, 240, 102, 200, 96, 176]], [[[118, 190], [140, 230, 136, 300, 112, 384], [150, 360], [150, 190]]], [[108, 190, 126, 230, 128, 300, 116, 366]]);
      continue;
    }
    add(d, [[2, t + 14], [34, t - 12, 104, t + 22, 126, 172], [146, 250, 140, 344, ...tip], [116 * w, 362, 121 * w, 322, 112 * w, 284], parted ? [100, 220, 60, 160, 2, t + 40] : [104, 232, 82, 196, 60, 150], [40, 104, 20, t + 26, 2, t + 14]],
      [[[30, t + 4], [96, t + 24, 118, 160, 126, 220], [136, 300, 126, 350, tip[0], tip[1]], [160, 380], [160, 100]]],
      [[14, t + 12, 74, t + 14, 108, 170, 119, 260], [119, 230, 131, 290, 124, 346, 102, 382], [72, 128, 104, 190, 116, 240, 122, 310]]);
    // second, thinner tip
    add(d, [[116, 262], [130, 310, 126, 352, 110 * w, 386], [122, 350, 116, 312, 106, 272]]);
  }
  if (up || o.fringe === 'none') return list;

  if (parted) {
    for (const d of [-1, 1]) {
      add(d, [[2, t + 16], [40, t + 26, 84, 160, 96, 226], [104, 268, 100, 300, 82, 330], [88, 296, 82, 262, 70, 226], [54, 176, 26, 130, 2, t + 40]], [[[60, 130], [92, 190, 104, 250, 82, 330], [130, 320], [110, 120]]], [[14, t + 28, 54, 130, 82, 190, 91, 270], [40, 120, 66, 170, 80, 220, 86, 290]]);
    }
    add(-1, [[4, t + 26], [22, 140, 30, 220, 6, 322], [14, 240, 12, 160, -4, t + 30]], [], [[6, 120, 18, 180, 18, 250, 9, 304]]);
    add(1, [[2, t + 30], [16, 150, 26, 210, 20, 268], [16, 210, 8, 160, -4, t + 30]]);
    return list;
  }
  if (o.fringe === 'full') {
    for (const d of [-1, 1]) {
      add(d, [[50, 130], [82, 176, 102, 236, 98 - d * 3, 304], [90, 268, 84, 240, 72, 210]]);
      add(d, [[44, 120], [70, 176, 88, 240, 82 + d * 2, 318], [72, 284, 70, 250, 56, 196]], [[[70, 180], [92, 240, 84, 318], [110, 300], [90, 170]]]);
    }
    add(1, [[0, t + 12], [-34, t + 26, -64, 150, -65, 208], [-66, 254, -50, 294, -24, 317], [-33, 297, -36, 286, -37, 274], [-28, 300, -14, 318, 8, 328], [-2, 314, -4, 306, -4, 298], [8, 312, 20, 318, 38, 318], [30, 308, 28, 302, 28, 294], [34, 302, 42, 306, 52, 308], [64, 276, 70, 238, 64, 196], [60, 146, 32, t + 26, 0, t + 12]],
      [[[-37, 274], [-42, 230, -36, 190, -29, 168], [-30, 220, -20, 262, -4, 298], [-4, 310, 0, 320, 10, 332], [-20, 330, -36, 300, -37, 274]], [[28, 294], [33, 250, 30, 210, 23, 178], [20, 230, 14, 262, 6, 304], [16, 316, 28, 318, 42, 322], [30, 310, 28, 302, 28, 294]], [[64, 196], [58, 250, 50, 280, 40, 300], [60, 330], [80, 220]]],
      [[-6, t + 24, -34, 120, -46, 190, -38, 272], [-3, t + 26, -20, 130, -26, 220, -5, 296], [4, t + 24, 20, 120, 28, 200, 16, 290], [6, t + 22, 36, 120, 46, 200, 29, 292], [-54, 170, -60, 220, -52, 262, -40, 292], [54, 170, 60, 210, 56, 250, 48, 290]]);
    add(1, [[-20, 176], [-6, 250, -18, 300, -40, 327], [-28, 296, -24, 250, -20, 176]]);
    return list;
  }
  // swept to one side: written for hair falling to the right
  const f = o.fringe === 'right' ? 1 : -1;
  add(-f, [[34, t + 26], [70, 130, 100, 190, 100, 252], [100, 280, 96, 298, 86, 314], [86, 270, 76, 220, 54, 176], [44, 140, 38, 116, 34, t + 26]], [[[70, 130], [104, 200, 100, 262, 86, 314], [120, 300], [110, 120]]], [[48, 120, 76, 166, 90, 220, 90, 290]]);
  add(f, [[-36, t + 14], [30, t + 14, 92, 160, 102, 222], [108, 262, 106, 290, 96, 322], [92, 292, 86, 276, 78, 262], [84, 288, 80, 308, 66, 330], [64, 296, 54, 268, 38, 246], [44, 274, 40, 296, 24, 322], [22, 280, 6, 230, -12, 192], [-30, 156, -36, 120, -36, t + 14]],
    [[[78, 262], [66, 210, 30, 150, 0, 118], [40, 180, 58, 230, 66, 330], [84, 310, 84, 288, 78, 262]], [[38, 246], [22, 204, -10, 160, -26, 130], [-4, 190, 16, 240, 24, 322], [42, 300, 44, 274, 38, 246]], [[102, 222], [90, 250, 96, 290, 96, 322], [130, 300], [120, 200]]],
    [[-32, t + 20, 20, 120, 66, 190, 78, 262], [-34, t + 24, 0, 130, 30, 190, 38, 246], [-24, t + 18, 40, 118, 84, 180, 95, 262], [-34, t + 30, -10, 150, 14, 200, 23, 280], [10, 128, 46, 180, 62, 230, 66, 300]]);
  add(f, [[-34, 112], [-8, 190, 6, 250, -8, 312], [-10, 262, -18, 210, -34, 112]], [], [[-24, 160, -8, 220, -4, 256, -6, 292]]);
  return list;
}

function frontHair(ctx, o, s, col) {
  if (o.fringe === 'none') return;
  const list = locks(o, s);
  if (o.fringe === 'up') {
    const build = shape(1, [-108, 214], [-84, 160, -40, 150, -12, 160], [4, 148, 60, 146, 108, 214], [128, 120, 70, s.top + 34, 20, s.top + 30], [-50, s.top + 26, -126, 110, -108, 214]);
    path(ctx, build, { fill: col.hair });
    clipped(ctx, build, () => { for (const [a, b] of [[-88, -46], [-30, -6], [22, 50], [72, 100]]) path(ctx, shape(1, [a, 220], [a * 0.8, 130, a * 0.4 + 6, s.top + 40], [b * 0.5 + 6, s.top + 60, b * 0.8, 150, b, 220]), { fill: alpha(col.hairShade, 0.8) }); });
    shine(ctx, o, s, col, build);
    for (const x of [-96, -74, -52, -28, -10, 18, 40, 64, 86]) pen(ctx, 1, [x, 158 + (x / 108) ** 2 * 40, x * 0.95, 120, x * 0.6 + 6, s.top + 50, x * 0.3 + 8, s.top + 32], 1.5, col.hairInk, [0.7, 0]);
    pen(ctx, 1, [-106, 210, -84, 160, -40, 150, -12, 160], 1.8, col.hairInk, [0.6, 0.8]);
    pen(ctx, 1, [-12, 160, 4, 148, 60, 146, 106, 210], 1.8, col.hairInk, [0.8, 0.6]);
    pen(ctx, 1, [-12, 160, -4, 176, 8, 200, 2, 232], 3.4, col.hairInk, [0.5, 0]); // one loose strand
  }
  for (const { d, build, shades, lines } of list) {
    path(ctx, build, { fill: col.hair });
    clipped(ctx, build, () => { for (const p of shades) path(ctx, shape(d, ...p), { fill: col.hairShade }); });
    shine(ctx, o, s, col, build);
    clipped(ctx, build, () => { for (const l of lines) pen(ctx, d, l, 1.25, alpha(col.hairInk, 0.8), [0, 0.2]); });
    // the outline fades out toward the crown, where all locks meet
    path(ctx, build, { stroke: linear(ctx, 0, s.top + 36, 0, 190, alpha(col.hairInk, 0), [0.12, alpha(col.hairInk, 0)], [0.4, alpha(col.hairInk, 0.8)], [1, col.hairInk]), width: 1.45 });
  }
  if (o.fringe !== 'up') for (const d of [-1, 1]) path(ctx, shape(d, [4, s.top + 50], [30, s.top + 30, 52, s.top + 40, 74, s.top + 74], [48, s.top + 50, 30, s.top + 46, 4, s.top + 50]), { fill: col.hairDeep }); // depth under the crown
}

function hairShadow(ctx, o, s, col) {
  if (o.fringe === 'none') return;
  clipped(ctx, facePath(o), () => {
    ctx.translate(3, 10);
    path(ctx, domePath(o, s), { fill: col.skinShade });
    for (const { build } of locks(o, s)) path(ctx, build, { fill: col.skinShade });
  });
}

// Long hair: a loose lock in front of each shoulder, and stray hairs.
function looseHair(ctx, o, s, col) {
  if (o.fringe === 'none') return;
  if (s.kind === 'long') {
    const e = Math.min(s.end, 590);
    for (const d of [-1, 1]) {
      const x = d < 0 ? 0 : 6;
      const build = shape(d, [124, 316], [150, 400, 128 + x, e - 90, 98 + x, e - 44], [86 + x, e - 22, 78 + x, e - 14, 58 + x, e - 12], [72 + x, e - 28, 76 + x, e - 40, 82 + x, e - 60], [98 + x, e - 110, 122, 410, 114, 316]);
      path(ctx, build, { fill: col.hair });
      clipped(ctx, build, () => path(ctx, shape(d, [132, 300], [142, 420, 118 + x, e - 90, 92 + x, e - 44], [70 + x, e - 14, 58 + x, e - 12], [170, e], [170, 300]), { fill: col.hairShade }));
      path(ctx, build, { stroke: col.hairInk, width: 1.7 });
      pen(ctx, d, [120, 360, 134, 430, 112 + x, e - 100, 84 + x, e - 34], 1.4, col.hairInk);
      pen(ctx, d, [102 + x, e - 70, 100 + x, e - 40, 92 + x, e - 22, 76 + x, e - 2], 1.8, col.hairInk);
    }
  }
  for (const [d, e] of [[-1, s.left], [1, s.right]]) {
    pen(ctx, d, [e * 0.6, s.top + 34, e * 1.02, s.top + 80, e * 1.06, 190, e * 1.03, 290], 1.1, mix(col.hairInk, col.hair, 0.35));
    if (s.kind !== 'short') pen(ctx, d, [e, 290, e + 22, 370, e + 30, Math.min(s.end, 600) - 120, e + 12, Math.min(s.end, 600) - 10], 1.8, col.hairInk);
  }
  pen(ctx, 1, [2, s.top + 5, 10, s.top - 16, 30, s.top - 16, 44, s.top - 4], 1.7, col.hairInk, [0.8, 0]);
}

/* ---------- body ---------- */
function body(ctx, o, col) {
  const L = hexToLch(o.clothes)[0], light = L > 0.7, base = o.clothes;
  const shade = multiply(base, light ? '#d3d3ea' : '#a9a2c6'), deep = multiply(base, light ? '#aeb0d4' : '#7c7599'), ink = mix(multiply(base, '#5c5570'), '#221a2c', light ? 0.45 : 0.6);
  if (o.outfit === 'hoodie') path(ctx, shape(1, [-112, 560], [-124, 492, -70, 474, 0, 474], [70, 474, 124, 492, 112, 560]), { fill: deep, stroke: ink });
  const neckW = 35 + 7 * o.jaw;
  const neck = shape(1, [-neckW, 420], [-neckW, 490, -neckW, 508, -neckW - 14, 520], [-74, 532, -96, 536, -120, 544], [-60, 640], [60, 640], [120, 544], [96, 536, 74, 532, neckW + 14, 520], [neckW, 508, neckW, 490, neckW, 420]);
  path(ctx, neck, { fill: col.skin, stroke: col.ink });
  clipped(ctx, neck, () => path(ctx, shape(1, [-60, 430], [60, 430], [44, 490], [30, 506, 12, 512, 0, 526], [-14, 508, -30, 502, -44, 492]), { fill: col.skinDeep }));
  for (const d of [-1, 1]) pen(ctx, d, [12, 552, 28, 546, 46, 546, 66, 540], 1.6, col.skinDeep, [0.6, 0]);
  const neckline = { sweater: 582, tee: 574, hoodie: 590, shirt: 604, jacket: 604 }[o.outfit];
  const torso = shape(1, [-74, 531], [-120, 540, -166, 544, -188, 572], [-204, 594, -212, 620, -218, 660], [218, 660], [212, 620, 204, 594, 188, 572], [166, 544, 120, 540, 74, 531], o.outfit === 'shirt' || o.outfit === 'jacket' ? [40, 566, 14, 592, 0, neckline] : [58, neckline, 20, neckline + 6, 0, neckline + 6], o.outfit === 'shirt' || o.outfit === 'jacket' ? [-14, 592, -40, 566, -74, 531] : [-20, neckline + 6, -58, neckline, -74, 531]);
  if (o.outfit === 'jacket') path(ctx, torso, { fill: '#fbfaff', stroke: ink });
  else {
    path(ctx, torso, { fill: base, stroke: ink, width: 2 });
    clipped(ctx, torso, () => {
      for (const p of [[-1, [170, 540], [150, 580, 148, 610, 156, 660], [230, 660], [230, 540]], [1, [186, 550], [164, 590, 166, 620, 176, 660], [240, 660], [230, 540]], [1, [128, 541], [110, 580, 84, 604, 60, 640], [96, 612, 120, 590, 136, 545]], [-1, [112, 541], [100, 570, 82, 596, 66, 614], [96, 600, 112, 576, 122, 543]]]) path(ctx, shape(...p), { fill: shade });
      for (const d of [-1, 1]) pen(ctx, d, [158, 560, 146, 590, 144, 610, 150, 650], 1.6, ink, [0, 0.6]);
    });
  }
  if (o.outfit === 'sweater' || o.outfit === 'tee') {
    const h = o.outfit === 'sweater' ? 17 : 8;
    const collar = shape(1, [-74, 530], [-56, neckline, -20, neckline + 5, 0, neckline + 5], [20, neckline + 5, 56, neckline, 74, 530], [88 + h * 0.2, 533 + h * 0.2], [68 + h * 0.3, neckline + h, 24, neckline + 6 + h, 0, neckline + 6 + h], [-24, neckline + 6 + h, -68 - h * 0.3, neckline + h, -88 - h * 0.2, 533 + h * 0.2]);
    path(ctx, (c) => { collar(c); c.closePath(); }, { fill: o.outfit === 'sweater' ? base : shade, stroke: ink });
    if (o.outfit === 'sweater') clipped(ctx, collar, () => { for (let i = -13; i <= 13; i++) { const a = i / 13, x = Math.sin(a * 1.45) * 80, y = 530 + Math.cos(a * 1.45) * (neckline - 522); path(ctx, shape(1, [x * 0.94, y - 2], [x * 1.12, y + 24]), { stroke: shade, width: 2.2 }); } });
  } else if (o.outfit === 'hoodie') {
    for (const d of [-1, 1]) {
      const flap = shape(d, [50, 516], [96, 510, 130, 536, 118, 566], [98, 592, 40, 598, 0, 622], [12, 588, 60, 560, 50, 516]);
      path(ctx, flap, { fill: base, stroke: ink });
      clipped(ctx, flap, () => path(ctx, shape(d, [50, 510], [78, 550, 64, 584, 4, 616], [-10, 630], [30, 540]), { fill: shade }));
      path(ctx, shape(d, [32, 596], [38, 616, 34, 650]), { stroke: ink, width: 5.5 });
      path(ctx, shape(d, [32, 596], [38, 616, 34, 650]), { stroke: light ? shade : '#e9e6f4', width: 3 });
    }
  } else {
    const coat = o.outfit === 'jacket', cloth = coat ? '#fbfaff' : base, fold = coat ? '#d4d3ea' : shade;
    if (coat) for (const d of [-1, 1]) {
      const front = shape(d, [70, 530], [120, 540, 166, 544, 188, 572], [204, 594, 212, 620, 218, 660], [34, 660], [44, 620, 58, 590, 70, 530]);
      path(ctx, front, { fill: base, stroke: ink, width: 2 });
      clipped(ctx, front, () => { path(ctx, shape(d, [176, 550], [156, 590, 158, 620, 168, 660], [240, 660], [230, 540]), { fill: shade }); path(ctx, shape(d, [60, 600], [84, 612, 70, 660], [30, 660]), { fill: shade }); });
      path(ctx, shape(d, [70, 528], [96, 534], [112, 584], [92, 588], [98, 604], [38, 660], [54, 600, 66, 570, 70, 528]), { fill: mix(base, '#ffffff', 0.12), stroke: ink });
    }
    for (const d of [-1, 1]) {
      const wing = shape(d, [44, 510], [62, 516], [84, 558, 74, 578, 52, 600], [30, 596, 12, 600, 0, 606], [26, 580, 46, 552, 44, 510]);
      path(ctx, wing, { fill: cloth, stroke: ink });
      clipped(ctx, wing, () => path(ctx, shape(d, [44, 505], [56, 550, 40, 580, 0, 606], [-10, 580], [20, 500]), { fill: fold }));
    }
    // ribbon at the collar
    const tie = shift(o.eyes, -0.08, 0.9), dark = shift(o.eyes, -0.2, 0.9);
    for (const d of [-1, 1]) {
      path(ctx, shape(d, [2, 606], [14, 622, 22, 640, 26, 664], [8, 664], [6, 640, 2, 620, 0, 612]), { fill: dark, stroke: ink });
      path(ctx, shape(d, [3, 603], [16, 588, 34, 584, 42, 590], [46, 602, 44, 614, 38, 620], [24, 618, 12, 612, 3, 608]), { fill: tie, stroke: ink });
      path(ctx, shape(d, [6, 605], [18, 602, 26, 603, 34, 606], [22, 611, 14, 609, 6, 605]), { fill: dark });
    }
    path(ctx, (c) => c.roundRect(-6.5, 598, 13, 14, 4), { fill: tie, stroke: ink });
  }
}

/* ---------- background, 1024 x 1024 ---------- */
function background(ctx, o) {
  if (o.background === 'none') return;
  const base = o.backdrop, [L, C, H] = hexToLch(base), rand = random(97);
  const deep = lchToHex([L - 0.13, Math.max(C, 0.02) * 1.35, H]), low = mix(base, '#ffd9dc', 0.7);
  if (o.background === 'plain') { ctx.fillStyle = base; ctx.fillRect(0, 0, 1024, 1024); return; }
  ctx.fillStyle = linear(ctx, 0, 0, 0, 1024, [0, deep], [0.45, base], [1, low]);
  ctx.fillRect(0, 0, 1024, 1024);
  const star = (x, y, r) => { glow(ctx, x, y, r * 1.6, '#ffffff', 0.6); path(ctx, (c) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.16 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q * 1.15); } c.closePath(); }, { fill: '#ffffff' }); };
  if (o.background === 'halo') {
    glow(ctx, 512, 420, 600, '#ffffff', 0.55);
    for (const [r, w, a] of [[452, 3, 0.8], [474, 1.5, 0.55]]) path(ctx, ellipse(512, 470, r, r), { stroke: alpha('#ffffff', a), width: w });
  }
  if (o.background === 'gradient' || o.background === 'rays') {
    glow(ctx, 930, 70, 420, '#ffffff', 0.9);
    // clouds along the bottom
    for (const [y, a] of [[770, 0.4], [860, 0.75]]) path(ctx, (c) => {
      for (let i = 0; i < 16; i++) { const r = 34 + rand() * 62, x = i * 70 + rand() * 40 - 20; c.moveTo(x + r * 1.3, y + 90); c.ellipse(x, y + 90, r * 1.3, r, 0, 0, Math.PI * 2); }
      c.rect(0, y + 90, 1024, 300);
    }, { fill: alpha(mix(low, '#ffffff', 0.6), a) });
  }
  if (o.background === 'rays') for (let i = 0; i < 8; i++) {
    const a = 1.7 + i * 0.19 + rand() * 0.05, b = a + 0.04 + rand() * 0.06;
    path(ctx, (c) => { c.moveTo(980, -20); c.lineTo(980 + 1700 * Math.cos(a), 1700 * Math.sin(a)); c.lineTo(980 + 1700 * Math.cos(b), 1700 * Math.sin(b)); c.closePath(); }, { fill: linear(ctx, 980, 0, 300, 900, alpha('#ffffff', 0.55), alpha('#ffffff', 0)) });
  }
  if (o.background === 'dots') for (let i = 0; i < 24; i++) { const r = 16 + rand() * 60, a = 0.14 + rand() * 0.24; path(ctx, ellipse(rand() * 1024, rand() * 1024, r, r), { fill: alpha('#ffffff', a) }); }
  for (const [x, y, r] of [[78, 200, 22], [160, 96, 13], [946, 330, 20], [872, 150, 12], [60, 470, 10], [968, 560, 12]]) star(x, y, r);
}

export function draw(ctx, character, size = 1024) {
  const o = { ...DEFAULTS, ...character }, s = hairShape(o), col = palette(o), k = 1024 / VIEW.size;
  ctx.save();
  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.lineCap = ctx.lineJoin = 'round';
  background(ctx, o);
  ctx.translate(512, -VIEW.top * k);
  ctx.scale(k, k);

  backHair(ctx, o, s, col);
  ctx.save();
  ctx.translate(0, faceShape(o).chin - 480);
  body(ctx, o, col);
  ctx.restore();
  ears(ctx, o, col);
  path(ctx, facePath(o), { fill: col.skin });
  hairShadow(ctx, o, s, col);
  skinDetails(ctx, o, col);
  path(ctx, o.fringe === 'none' ? facePath(o) : cheeks(o), { stroke: col.ink, width: 2 });
  mouth(ctx, o, col);
  const closed = (d) => o.expression === 'happy' || (o.expression === 'wink' && d === 1);
  const eyes = (overlay) => { for (const d of [-1, 1]) { eye(ctx, o, col, d, closed(d), overlay); brow(ctx, o, col, d); } };
  eyes(false);
  if (o.fringe !== 'none') dome(ctx, o, s, col);
  looseHair(ctx, o, s, col);
  frontHair(ctx, o, s, col);
  // anime habit: lashes and brows shine through the hair
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.rect(-112, 200, 224, 200);
  ctx.clip();
  eyes(true);
  ctx.restore();
  glasses(ctx, o);
  ctx.restore();
}
