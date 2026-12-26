// Draws the character on a 1024 x 1024 grid in the look of a color webtoon: slim face, layered hair strands,
// hard violet shadows and soft light. Every shape is computed from the values in options.js.
import { clamp, hexToLch, lchToHex, shift } from './color.js';
import { DEFAULTS } from './options.js';

const CX = 512, EYE_Y = 528, UNIT = 246; // UNIT: eye line to chin
const FACE_W = 166;
const at = (v) => EYE_Y + v * UNIT;

/* ---------- helpers ---------- */
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const p = channels(a), q = channels(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };
const multiply = (a, b) => { const p = channels(a), q = channels(b); return toHex(p.map((v, i) => (v * q[i]) / 255)); };
const alpha = (hex, a) => hex + Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
const lightness = (hex) => hexToLch(hex)[0];
const lerp = (a, b, t) => a + (b - a) * t;
// Fixed pseudo random numbers: the same values always give the same picture.
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function path(ctx, build, { fill, stroke, width = 3 } = {}) {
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
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
function glow(ctx, x, y, r, color, a, squash = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(0.5, alpha(color, a * 0.4));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
}
const ellipse = (x, y, rx, ry, turn = 0) => (c) => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
// A line that is thick in the middle and thin at both ends, like a pen stroke.
function pen(ctx, [x0, y0], [x1, y1], [x2, y2], width, color) {
  const dx = x2 - x0, dy = y2 - y0, n = Math.hypot(dx, dy) || 1, ox = (-dy / n) * width, oy = (dx / n) * width;
  path(ctx, (c) => { c.moveTo(x0, y0); c.quadraticCurveTo(x1 + ox, y1 + oy, x2, y2); c.quadraticCurveTo(x1 - ox, y1 - oy, x0, y0); c.closePath(); }, { fill: color, stroke: color, width: 0.8 });
}

/* ---------- colors ---------- */
function palette(o) {
  const [L, C] = hexToLch(o.hair), light = L > 0.7, pale = C < 0.05;
  return {
    skin: o.skin,
    skinShade: multiply(o.skin, '#d3aebe'),
    skinDeep: multiply(o.skin, '#a27a95'),
    skinInk: mix(multiply(o.skin, '#6a4052'), '#2a1626', 0.35),
    hair: o.hair,
    hairShade: multiply(o.hair, light ? (pale ? '#bcb6d8' : '#dcbcc0') : '#8f84b0'),
    hairDeep: multiply(o.hair, light ? (pale ? '#9089b6' : '#b08ca0') : '#5c5280'),
    hairLight: light ? mix(o.hair, '#ffffff', 0.72) : mix(shift(o.hair, 0.2, 1.1), '#b9b4f0', 0.28),
    hairInk: mix(multiply(o.hair, '#4a3a5c'), '#120c1c', light ? 0.3 : 0.6),
    lash: mix(multiply(o.hair, '#3a2c40'), '#140d18', 0.7),
    glow: mix(o.backdrop, '#ffffff', 0.55),
  };
}

/* ---------- hair strands ---------- */
// A strand follows a cubic curve; it is widest near the middle and ends in a point.
const profile = (t) => Math.min(1, 0.4 + t * 1.6) * (1 - t ** 2) ** 0.85;
function strand(points, w) {
  const [a, b, c, d] = points, n = 18, line = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    const p = [0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]);
    const v = [0, 1].map((k) => 3 * s * s * (b[k] - a[k]) + 6 * s * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]));
    const m = Math.hypot(...v) || 1;
    line.push({ x: p[0], y: p[1], nx: -v[1] / m, ny: v[0] / m, w: (w / 2) * profile(t), t });
  }
  return line;
}
const trace = (c, pts) => {
  for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  c.lineTo(...pts[pts.length - 1]);
};
const edge = (line, f) => line.map((p) => [p.x + p.nx * p.w * f, p.y + p.ny * p.w * f]);
const ribbon = (line, f0, f1) => (c) => {
  const a = edge(line, f0), b = edge(line, f1).reverse();
  c.moveTo(...a[0]);
  trace(c, a);
  c.lineTo(...b[0]);
  trace(c, b);
  c.closePath();
};

function paintStrand(ctx, line, col, { dark = 0, shine = null, side = 1, tip = null, contour = false, rand }) {
  const a = line[0], z = line[line.length - 1];
  const w0 = Math.max(...line.map((p) => p.w)) * 2;
  const base = dark ? mix(col.hair, col.hairShade, dark) : col.hair;
  const shade = dark ? mix(col.hairShade, col.hairDeep, dark) : col.hairShade;
  path(ctx, ribbon(line, -1, 1), { fill: linear(ctx, a.x, a.y, z.x, z.y + 0.01, base, base, tip ? mix(base, tip, 0.22) : base) });
  path(ctx, ribbon(line, -side * lerp(0.2, 0.55, rand()), -side), { fill: linear(ctx, a.x, a.y, z.x, z.y + 0.01, alpha(shade, 0.2), shade, shade) });
  if (shine !== null) { // glossy slivers where the strand crosses the light band
    const count = w0 > 90 ? 5 : 3;
    for (let k = 0; k < count; k++) {
      const f = lerp(-0.8, 0.5, (k + rand() * 0.7) / count) * side, h = lerp(34, 92, rand()), up = lerp(-14, 14, rand());
      const part = line.filter((p) => { const y = shine(p.x) + up; return p.t > 0.08 && p.y > y - h / 2 && p.y < y + h / 2; });
      if (part.length < 2) continue;
      const wide = lerp(0.07, 0.2, rand()), pts = part.map((p, i) => ({ ...p, q: Math.sin((Math.PI * i) / (part.length - 1)) * wide }));
      path(ctx, (c) => {
        pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x + p.nx * p.w * (f + p.q), p.y + p.ny * p.w * (f + p.q)));
        pts.reverse().forEach((p) => c.lineTo(p.x + p.nx * p.w * (f - p.q), p.y + p.ny * p.w * (f - p.q)));
        c.closePath();
      }, { fill: alpha(col.hairLight, dark ? 0.35 : 0.8) });
    }
  }
  const ink = linear(ctx, a.x, a.y, z.x, z.y + 0.01, alpha(col.hairInk, contour ? 0.35 : 0), alpha(col.hairInk, contour ? 1 : 0.55), col.hairInk, col.hairInk);
  for (const f of [-1, 1]) path(ctx, (c) => { const e = edge(line, f); c.moveTo(...e[0]); trace(c, e); }, { stroke: ink, width: 2.4 });
  for (let k = 0; k < (w0 > 90 ? 5 : 2); k++) { // fine lines inside
    const f = lerp(-0.6, 0.6, rand()), from = 5 + Math.floor(rand() * 4);
    path(ctx, (c) => { const e = edge(line, f).slice(from, from + 9); c.moveTo(...e[0]); trace(c, e); }, { stroke: alpha(col.hairInk, 0.4), width: 1.3 });
  }
}

/* ---------- proportions ---------- */
function shapes(o) {
  const w = FACE_W * o.faceWidth, out = (v) => w * (1.13 + (v - 1) * 0.55);
  return { w, top: at(-(0.56 + 0.72 * o.hairTop)), left: out(o.hairLeft), right: out(o.hairRight), end: at(o.hairLength), long: o.hairLength > 0.85 };
}
const reach = (s, u) => (u < 0 ? s.left : s.right);

const facePath = ({ w }, jaw) => (c) => {
  const jx = w * (0.74 + 0.14 * jaw), jy = at(0.56 + 0.05 * jaw), chin = 15 + 20 * jaw;
  c.moveTo(CX - w * 0.98, at(-0.45));
  c.bezierCurveTo(CX - w * 1.02, at(-0.05), CX - w * 0.98, at(0.26), CX - jx, jy);
  c.bezierCurveTo(CX - jx * 0.8, at(0.74), CX - chin * 2.2, at(0.97), CX - chin, at(0.99));
  c.quadraticCurveTo(CX, at(1.02), CX + chin, at(0.99));
  c.bezierCurveTo(CX + chin * 2.2, at(0.97), CX + jx * 0.8, at(0.74), CX + jx, jy);
  c.bezierCurveTo(CX + w * 0.98, at(0.26), CX + w * 1.02, at(-0.05), CX + w * 0.98, at(-0.45));
  c.bezierCurveTo(CX + w * 0.92, at(-1.22), CX - w * 0.92, at(-1.22), CX - w * 0.98, at(-0.45));
  c.closePath();
};

/* ---------- body ---------- */
const NECK = 68;
const neckPath = (c) => {
  c.moveTo(CX - NECK - 8, at(0.55));
  c.bezierCurveTo(CX - NECK, at(1), CX - NECK, at(1.18), CX - NECK - 62, at(1.38));
  c.lineTo(CX - 60, 1090);
  c.lineTo(CX + 60, 1090);
  c.lineTo(CX + NECK + 62, at(1.38));
  c.bezierCurveTo(CX + NECK, at(1.18), CX + NECK, at(1), CX + NECK + 8, at(0.55));
  c.closePath();
};
const torsoPath = (c) => {
  c.moveTo(CX - NECK - 22, at(1.27));
  c.bezierCurveTo(CX - 190, at(1.42), CX - 330, at(1.44), CX - 392, at(1.72));
  c.quadraticCurveTo(CX - 424, at(1.9), CX - 436, 1100);
  c.lineTo(CX + 436, 1100);
  c.quadraticCurveTo(CX + 424, at(1.9), CX + 392, at(1.72));
  c.bezierCurveTo(CX + 330, at(1.44), CX + 190, at(1.42), CX + NECK + 22, at(1.27));
  c.lineTo(CX, at(2.02));
  c.closePath();
};

function neck(ctx, col) {
  path(ctx, neckPath, { fill: col.skin, stroke: col.skinInk });
  clipped(ctx, neckPath, () => {
    path(ctx, (c) => { c.moveTo(CX - 160, at(0.5)); c.lineTo(CX + 160, at(0.5)); c.lineTo(CX + 90, at(1.12)); c.quadraticCurveTo(CX + 34, at(1.22), CX + 8, at(1.44)); c.quadraticCurveTo(CX - 30, at(1.3), CX - 100, at(1.3)); c.closePath(); }, { fill: col.skinShade });
    path(ctx, (c) => { c.moveTo(CX - 160, at(0.5)); c.lineTo(CX + 160, at(0.5)); c.lineTo(CX + 74, at(1)); c.quadraticCurveTo(CX, at(1.15), CX - 90, at(1.08)); c.closePath(); }, { fill: col.skinDeep });
  });
  for (const d of [-1, 1]) {
    pen(ctx, [CX + d * 50, at(1.14)], [CX + d * 40, at(1.3)], [CX + d * 13, at(1.47)], 1.6, col.skinInk);
    pen(ctx, [CX + d * 20, at(1.49)], [CX + d * 60, at(1.46)], [CX + d * 112, at(1.5)], 1.6, col.skinInk);
  }
}

function clothes(ctx, o) {
  const L = lightness(o.clothes), base = o.clothes, shade = multiply(base, L > 0.7 ? '#c3bcd8' : '#8d86ae'), deep = multiply(base, L > 0.7 ? '#9a90ba' : '#625c84');
  const ink = mix(multiply(base, '#40364e'), '#100c18', 0.55), light = mix(base, '#ffffff', L > 0.7 ? 0.5 : 0.16);
  const cloth = (build, fill = base) => path(ctx, build, { fill, stroke: ink });
  const poly = (d, pts) => (c) => { pts.forEach(([x, v], i) => c[i ? 'lineTo' : 'moveTo'](CX + d * x, at(v))); c.closePath(); };

  if (o.outfit === 'hoodie') cloth((c) => { c.moveTo(CX - 236, at(1.6)); c.bezierCurveTo(CX - 236, at(1.1), CX - 130, at(0.98), CX, at(0.98)); c.bezierCurveTo(CX + 130, at(0.98), CX + 236, at(1.1), CX + 236, at(1.6)); c.closePath(); }, deep);
  if (o.outfit === 'jacket' || o.outfit === 'shirt') cloth((c) => { c.moveTo(CX - 104, at(1.3)); c.quadraticCurveTo(CX, at(1.02), CX + 104, at(1.3)); c.closePath(); }, o.outfit === 'jacket' ? '#c9c4dc' : deep);
  return () => { // the part in front of the neck
    if (o.outfit === 'jacket') {
      path(ctx, poly(1, [[-100, 1.27], [0, 1.62], [100, 1.27], [150, 2.45], [-150, 2.45]]), { fill: '#f7f6fc', stroke: ink });
      path(ctx, poly(1, [[-60, 1.45], [0, 1.66], [44, 1.5], [60, 2.45], [-20, 2.45]]), { fill: '#cfcae2' });
      const tie = multiply(o.eyes, '#8a7f9c');
      path(ctx, poly(1, [[-20, 1.6], [20, 1.6], [15, 1.73], [36, 2.45], [-36, 2.45], [-15, 1.73]]), { fill: tie, stroke: ink });
      path(ctx, poly(1, [[4, 1.6], [20, 1.6], [15, 1.73], [36, 2.45], [10, 2.45]]), { fill: multiply(tie, '#9a90b4') });
    }
    const front = o.outfit === 'jacket' ? (c) => { // open in front
      for (const d of [-1, 1]) { c.moveTo(CX + d * 90, at(1.27)); c.bezierCurveTo(CX + d * 190, at(1.42), CX + d * 330, at(1.44), CX + d * 392, at(1.72)); c.quadraticCurveTo(CX + d * 424, at(1.9), CX + d * 436, 1100); c.lineTo(CX + d * 56, 1100); c.closePath(); }
    } : o.outfit === 'shirt' ? (c) => { torsoPath(c); } : (c) => {
      c.moveTo(CX - 92, at(1.27)); c.bezierCurveTo(CX - 190, at(1.42), CX - 330, at(1.44), CX - 392, at(1.72)); c.quadraticCurveTo(CX - 424, at(1.9), CX - 436, 1100); c.lineTo(CX + 436, 1100);
      c.quadraticCurveTo(CX + 424, at(1.9), CX + 392, at(1.72)); c.bezierCurveTo(CX + 330, at(1.44), CX + 190, at(1.42), CX + 92, at(1.27)); c.quadraticCurveTo(CX, at(1.78), CX - 92, at(1.27)); c.closePath();
    };
    path(ctx, front, { fill: linear(ctx, 0, at(1.3), 0, 1040, light, base, base), stroke: ink });
    clipped(ctx, front, () => { // folds
      for (const [d, pts] of [
        [-1, [[450, 1.5], [330, 1.66], [286, 2.45], [450, 2.45]]], [1, [[450, 1.5], [350, 1.7], [320, 2.45], [450, 2.45]]],
        [1, [[70, 1.3], [190, 1.5], [150, 1.72], [120, 2.45], [40, 2.45]]], [-1, [[230, 1.46], [212, 1.8], [160, 2.05], [196, 1.72]]], [1, [[300, 1.5], [262, 1.86], [214, 2.02], [246, 1.76]]],
      ]) path(ctx, poly(d, pts), { fill: shade });
      path(ctx, poly(-1, [[450, 1.7], [352, 1.84], [330, 2.45], [450, 2.45]]), { fill: deep });
      path(ctx, poly(1, [[450, 1.7], [382, 1.84], [364, 2.45], [450, 2.45]]), { fill: deep });
      for (const d of [-1, 1]) pen(ctx, [CX + d * 330, at(1.62)], [CX + d * 300, at(1.8)], [CX + d * 296, 1040], 1.8, ink);
    });
    path(ctx, front, { stroke: ink, width: 3.4 });

    if (o.outfit === 'jacket') {
      for (const d of [-1, 1]) {
        cloth(poly(d, [[76, 1.2], [104, 1.24], [118, 1.44], [66, 1.72], [6, 1.6], [62, 1.42]]), '#fdfcff');
        path(ctx, poly(d, [[62, 1.42], [118, 1.44], [66, 1.72], [44, 1.66]]), { fill: '#d5d0e6' });
        cloth(poly(d, [[104, 1.24], [146, 1.35], [206, 1.62], [164, 1.68], [184, 1.78], [60, 2.45], [38, 2.45], [100, 1.62]]), d < 0 ? light : base);
        path(ctx, poly(d, [[100, 1.62], [118, 1.6], [70, 2.45], [38, 2.45]]), { fill: shade });
      }
    } else if (o.outfit === 'shirt') {
      for (const d of [-1, 1]) {
        cloth(poly(d, [[78, 1.16], [112, 1.22], [156, 1.52], [96, 1.86], [22, 1.98], [70, 1.5]]), d < 0 ? light : base);
        path(ctx, poly(d, [[70, 1.5], [104, 1.44], [96, 1.86], [22, 1.98]]), { fill: shade });
      }
      pen(ctx, [CX, at(2)], [CX + 4, at(2.1)], [CX + 2, 1040], 2, ink);
    } else if (o.outfit === 'hoodie') {
      for (const d of [-1, 1]) {
        const flap = (c) => { c.moveTo(CX + d * 80, at(1.12)); c.bezierCurveTo(CX + d * 190, at(1.12), CX + d * 262, at(1.36), CX + d * 226, at(1.62)); c.bezierCurveTo(CX + d * 160, at(1.76), CX + d * 60, at(1.84), CX, at(2)); c.bezierCurveTo(CX + d * 22, at(1.72), CX + d * 104, at(1.5), CX + d * 80, at(1.12)); c.closePath(); };
        cloth(flap, d < 0 ? light : base);
        clipped(ctx, flap, () => path(ctx, (c) => { c.moveTo(CX + d * 80, at(1.1)); c.bezierCurveTo(CX + d * 130, at(1.3), CX + d * 150, at(1.6), CX + d * 20, at(1.9)); c.lineTo(CX - d * 20, at(2)); c.lineTo(CX + d * 40, at(1.3)); c.closePath(); }, { fill: shade }));
        pen(ctx, [CX + d * 176, at(1.24)], [CX + d * 200, at(1.42)], [CX + d * 150, at(1.66)], 1.6, ink);
        path(ctx, (c) => { c.moveTo(CX + d * 58, at(1.76)); c.quadraticCurveTo(CX + d * 70, at(1.9), CX + d * 62, 1050); }, { stroke: ink, width: 9 });
        path(ctx, (c) => { c.moveTo(CX + d * 58, at(1.76)); c.quadraticCurveTo(CX + d * 70, at(1.9), CX + d * 62, 1050); }, { stroke: L > 0.7 ? shade : '#d8d4e6', width: 5 });
      }
    } else {
      const collar = (c) => { c.moveTo(CX - 92, at(1.27)); c.quadraticCurveTo(CX, at(1.78), CX + 92, at(1.27)); };
      path(ctx, collar, { stroke: ink, width: 24 });
      path(ctx, collar, { stroke: shade, width: 18 });
    }
  };
}

function ear(ctx, col, s, d) {
  const x = CX + d * s.w * 0.97, X = (v) => x + d * v;
  const build = (c) => { c.moveTo(X(-10), at(-0.08)); c.bezierCurveTo(X(24), at(-0.26), X(50), at(-0.1), X(38), at(0.1)); c.bezierCurveTo(X(30), at(0.22), X(18), at(0.4), X(-8), at(0.4)); c.closePath(); };
  path(ctx, build, { fill: d < 0 ? col.skin : col.skinShade, stroke: col.skinInk });
  path(ctx, (c) => { c.moveTo(X(6), at(-0.06)); c.bezierCurveTo(X(34), at(-0.12), X(28), at(0.08), X(14), at(0.24)); c.quadraticCurveTo(X(16), at(0.08), X(4), at(0.04)); c.closePath(); }, { fill: col.skinDeep });
}

/* ---------- hair ---------- */
function backHair(ctx, o, s, col) {
  if (o.fringe === 'none') return;
  const rand = random(11), deepest = { ...col, hair: col.hairShade, hairShade: col.hairDeep, hairLight: mix(col.hairShade, col.hairLight, 0.35) };
  if (!s.long) { // short hair behind the ears and the neck
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
      const e = reach(s, d), x = CX + d * e * lerp(0.9, 0.5, i / 3), y = clamp(s.end, at(0.3), at(0.66)) + [-26, 6, 26, 30][i];
      paintStrand(ctx, strand([[CX + d * e * 0.5, s.top + 120], [CX + d * e * 1.05, at(-0.7)], [x + d * 4, at(0.1)], [x + d * lerp(4, 26, rand()), y]], 92), deepest, { dark: 0.4, side: d, rand });
    }
    return;
  }
  const spread = 1.06 + 0.1 * Math.min(1, o.hairLength - 0.85), end = s.end + 24;
  path(ctx, (c) => {
    c.moveTo(CX, s.top + 40);
    c.bezierCurveTo(CX + s.right * 1.1, s.top + 40, CX + s.right * spread, at(0), CX + s.right * spread * 0.9, end - 120);
    c.quadraticCurveTo(CX, end - 90, CX - s.left * spread * 0.9, end - 120);
    c.bezierCurveTo(CX - s.left * spread, at(0), CX - s.left * 1.1, s.top + 40, CX, s.top + 40);
    c.closePath();
  }, { fill: linear(ctx, 0, at(0), 0, end, col.hairDeep, mix(col.hairDeep, col.hairShade, 0.5)) });
  for (let i = 0; i < 14; i++) {
    const d = i % 2 ? 1 : -1, f = 0.18 + (0.86 * Math.floor(i / 2)) / 6, e = reach(s, d) * spread, x = CX + d * e * f;
    const y = end - (1 - f) * 10 + lerp(-46, 26, rand());
    paintStrand(ctx, strand([[CX + d * e * f * 0.6, s.top + 110], [CX + d * e * lerp(f, 1, 0.5) * 1.12, at(-0.5)], [x + d * lerp(-6, 34, rand()), lerp(at(0), y, 0.62)], [x + d * lerp(-34, 16, rand()), y]], lerp(76, 112, rand())), deepest, { dark: f > 0.8 ? 0 : 0.35, side: d, shine: f > 0.7 ? (px) => at(0.5) + Math.abs(px - CX) * 0.1 : null, rand });
  }
}

// Front strands: [tip x in half face widths, tip height from the eye line, width, bend of the tip]. Painted in this order.
const FRINGES = {
  full: { part: 0.04, spread: 0.7, list: [[-0.98, 0.16, 92, -10], [0.98, 0.18, 92, 10], [-0.74, -0.04, 128, 14], [0.78, -0.02, 128, -14], [-0.4, -0.1, 126, 22], [0.44, -0.11, 126, -20], [0.26, -0.13, 124, -10], [-0.14, -0.14, 124, 12], [0.05, -0.04, 110, 20], [-0.6, 0.08, 52, 18], [0.63, 0.09, 52, -18], [-0.2, 0.03, 46, 20], [0.24, -0.01, 50, -16], [0.88, 0.16, 40, -10]] },
  parted: { part: 0, spread: 0.16, list: [[-1, 0.3, 96, -14], [1, 0.32, 96, 14], [-0.93, 0.02, 132, 12], [0.94, 0.04, 132, -12], [-0.72, -0.12, 132, 30], [0.74, -0.1, 132, -30], [-0.44, -0.34, 118, 34], [0.46, -0.32, 118, -34], [-0.8, 0.14, 50, 20], [0.84, 0.17, 50, -22], [-0.56, -0.06, 34, 26]] },
  right: { part: -0.36, spread: 0.2, list: [[-1, 0.24, 92, -14], [1, 0.2, 92, 12], [-0.92, -0.04, 122, 10], [-0.7, -0.24, 118, 22], [0.95, 0.04, 128, -10], [0.72, -0.02, 136, -22], [0.42, -0.08, 132, -32], [0.12, -0.12, 112, -40], [0.55, 0.13, 58, -30], [0.24, 0.04, 54, -34], [-0.03, -0.02, 40, -30], [0.84, 0.18, 46, -18], [-0.8, 0.02, 40, 18]] },
  up: { part: 0, spread: 0.7, list: [[-1, 0.1, 64, -8], [1, 0.12, 64, 8], [-0.98, -0.14, 74, 6], [0.98, -0.12, 74, -6]] },
};
FRINGES.left = { part: 0.36, spread: 0.2, list: FRINGES.right.list.map(([u, v, w, b]) => [-u, v, w, -b]) };

function frontStrands(o, s) {
  const style = FRINGES[o.fringe], px = CX + style.part * s.w, out = [];
  const lower = clamp((o.hairLength - 0.5) * 0.5, -0.14, 0.12); // short hair also has a shorter fringe
  for (const [u, v, w, bend] of style.list) {
    const outer = Math.abs(u) >= 0.95, d = Math.sign(u - style.part) || 1, e = reach(s, d);
    const root = [px + (u - style.part) * s.w * style.spread * 0.6, s.top + 34 + Math.abs(u) * 26];
    const tip = [CX + u * s.w * (outer ? 1.02 : 1), at(v + lower)];
    if (outer && s.long) tip[1] = Math.min(s.end - 20, at(1.75));
    else if (outer) tip[1] = at(clamp(o.hairLength * 0.7, 0.08, 0.5));
    const wide = lerp(tip[0], CX + d * e, outer ? 0.62 : 0.34);
    out.push({ line: strand([root, [lerp(root[0], wide, 0.62), root[1] - 2], [wide, lerp(root[1], Math.min(tip[1], at(0.3)), 0.56)], [tip[0] - bend * 0.9, tip[1]]], w * (outer && s.long ? 1.1 : 1)), side: d, outer });
  }
  return out;
}

function capPath(o, s) {
  // The hairline is flat for hair combed up; otherwise it rises to a point at the parting.
  const up = o.fringe === 'up', part = CX + FRINGES[o.fringe].part * s.w, peak = at({ up: -0.66, full: -0.56 }[o.fringe] ?? -0.9), low = at(up ? -0.6 : -0.5);
  return (c) => {
    c.moveTo(CX - s.w * 0.96, at(0.02));
    c.quadraticCurveTo(CX - s.left * 1.02, at(0.06), CX - s.left * 0.99, at(-0.3));
    c.bezierCurveTo(CX - s.left * 1.02, lerp(s.top, at(-0.3), 0.42), CX - s.left * 0.56, s.top + 2, CX - 8, s.top);
    c.bezierCurveTo(CX + s.right * 0.56, s.top + 2, CX + s.right * 1.02, lerp(s.top, at(-0.3), 0.42), CX + s.right * 0.99, at(-0.3));
    c.quadraticCurveTo(CX + s.right * 1.02, at(0.06), CX + s.w * 0.96, at(0.02));
    c.quadraticCurveTo(CX + s.w * 0.92, at(-0.3), CX + s.w * 0.7, low);
    c.quadraticCurveTo(part + s.w * 0.2, peak + 26, part, peak);
    c.quadraticCurveTo(part - s.w * 0.2, peak + 26, CX - s.w * 0.7, low);
    c.quadraticCurveTo(CX - s.w * 0.92, at(-0.3), CX - s.w * 0.96, at(0.02));
    c.closePath();
  };
}

function hairShadow(ctx, o, s, col, face) {
  if (o.fringe === 'none') return;
  clipped(ctx, face, () => {
    ctx.save();
    ctx.translate(9, 26);
    path(ctx, capPath(o, s), { fill: col.skinShade });
    for (const { line } of frontStrands(o, s)) path(ctx, ribbon(line, -1.05, 1.05), { fill: col.skinShade });
    ctx.restore();
  });
}

function frontHair(ctx, o, s, col) {
  if (o.fringe === 'none') return;
  const rand = random(29), cap = capPath(o, s);
  const shine = (x) => lerp(s.top, at(-0.3), 0.46) + ((x - CX) / 190) ** 2 * 34;
  path(ctx, cap, { fill: linear(ctx, 0, s.top, 0, at(0), col.hair, col.hairShade, col.hairDeep, col.hairDeep), stroke: col.hairInk, width: 3.4 });
  // outer strands: they shape the outline
  for (const d of [-1, 1]) {
    const e = reach(s, d), rows = d < 0
      ? [[0.96, 0.2, 112, 2], [1.02, -0.1, 126, 30], [0.97, -0.5, 104, 40]]
      : [[0.97, 0.16, 118, 6], [1.04, -0.2, 124, 34], [0.95, -0.62, 96, 36]];
    for (const [f, v, w, flick] of rows) paintStrand(ctx, strand([[CX + d * e * 0.06, s.top + 24], [CX + d * e * 0.62, s.top + 14 + (v + 0.56) * 60], [CX + d * e * (f - 0.04), at(v - 0.46)], [CX + d * (e * f + flick), at(v)]], w), col, { side: d, shine, dark: 0.12, contour: true, rand });
  }
  if (o.fringe === 'up') { // hair combed up and back from the forehead
    for (const [u, lean] of [[-0.8, -0.2], [0.82, 0.2], [-0.56, -0.1], [0.6, 0.18], [-0.32, 0.02], [0.36, 0.2], [-0.08, 0.14], [0.14, 0.2]]) {
      const x = CX + u * s.w;
      const tx = CX + (u * 0.98 + lean * 0.5) * reach(s, u), round = 1 - Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(u * 0.98 + lean * 0.5)) ** 2));
      const ty = s.top - 16 + round * (at(-0.3) - s.top);
      paintStrand(ctx, strand([[x, at(-0.5 - 0.13 * (1 - u * u))], [x + u * 10, at(-0.78)], [lerp(x, tx, 0.5), lerp(at(-0.8), ty, 0.8)], [tx, ty]], 104), col, { side: u < 0 ? -1 : 1, shine, rand });
    }
  }
  for (const { line, side, outer } of frontStrands(o, s)) paintStrand(ctx, line, col, { side, shine, dark: outer ? 0.18 : 0, tip: outer ? null : col.skin, rand });
  // loose hairs
  for (const [x0, y0, x1, y1, x2, y2] of [[0, 8, 60, -34, 118, -8], [-30, 10, -84, -22, -132, 24], [20, 6, 40, -26, 74, -30]]) pen(ctx, [CX + x0, s.top + y0], [CX + x1, s.top + y1], [CX + x2, s.top + y2], 2.6, col.hairInk);
  for (const d of [-1, 1]) { const e = reach(s, d); pen(ctx, [CX + d * e * 0.96, at(-0.62)], [CX + d * e * 1.12, at(-0.44)], [CX + d * (e * 1.12 + 16), at(-0.16)], 2, col.hairInk); }
}

/* ---------- face ---------- */
const EYES = { // w and h: half width and height; lift: outer corner; brow: thickness
  round: { w: 49, h: 34, lift: 5, brow: 7 },
  sharp: { w: 51, h: 26, lift: 11, brow: 11 },
  droopy: { w: 50, h: 31, lift: -7, brow: 6 },
  narrow: { w: 51, h: 21, lift: 6, brow: 9 },
};
const EXPRESSIONS = { // open: eye opening, brow: height, tilt: inner end down (+) or up (-)
  smile: { open: 1, brow: 0, tilt: 1 },
  neutral: { open: 0.95, brow: 2, tilt: 2 },
  happy: { open: 0, brow: -8, tilt: -4 },
  serious: { open: 0.86, brow: 11, tilt: 11 },
  surprised: { open: 1.16, brow: -14, tilt: -4 },
  wink: { open: 1, brow: -2, tilt: 0 },
};

function eye(ctx, o, col, x, dir, closed) {
  const e = EYES[o.eyeShape], mood = EXPRESSIONS[o.expression], size = o.eyeSize, ink = col.lash;
  const w = e.w * size, h = e.h * size * (mood.open || 1), X = (v) => v * dir * w; // -1 inner corner, 1 outer corner
  ctx.save();
  ctx.translate(x, EYE_Y);
  if (closed) {
    path(ctx, (c) => { c.moveTo(X(-1), 8); c.bezierCurveTo(X(-0.5), -20, X(0.5), -24, X(1.16), 8); c.bezierCurveTo(X(0.5), -11, X(-0.4), -12, X(-1), 8); c.closePath(); }, { fill: ink });
    pen(ctx, [X(0.72), -8], [X(1), -6], [X(1.34), -8], 2.4, ink);
    pen(ctx, [X(-0.6), -26], [X(0.2), -36], [X(0.9), -22], 1.4, col.skinInk);
    ctx.restore();
    return;
  }
  const inner = 9 * size, outer = -e.lift * size;
  const lid = (c, dy = 0) => c.bezierCurveTo(X(-0.62), -h * 0.92 + dy, X(0.36), -h * 1.2 + dy, X(1), outer + dy * 0.4);
  const build = (c) => {
    c.moveTo(X(-1), inner);
    lid(c);
    c.bezierCurveTo(X(0.86), h * 0.46, X(0.5), h * 0.74, X(0.06), h * 0.74);
    c.bezierCurveTo(X(-0.4), h * 0.74, X(-0.7), h * 0.52, X(-1), inner);
    c.closePath();
  };
  path(ctx, build, { fill: linear(ctx, 0, -h, 0, h * 0.7, '#b9b3cf', '#f1effa', '#ffffff') });
  clipped(ctx, build, () => {
    const r = Math.max(h * 0.86, 25 * size), rx = Math.min(r * 0.86, 27 * size), ix = X(-0.03), iy = -h * 0.2;
    path(ctx, ellipse(ix, iy, rx, r), { fill: linear(ctx, 0, iy - r, 0, iy + r, shift(o.eyes, -0.3, 0.9), shift(o.eyes, -0.12, 1.1), shift(o.eyes, 0.06, 1.25), shift(o.eyes, 0.24, 1.15)), stroke: shift(o.eyes, -0.32, 0.8), width: 2.6 });
    clipped(ctx, ellipse(ix, iy, rx, r), () => {
      for (let i = 0; i < 9; i++) { // fibers of the iris
        const a = Math.PI * (0.08 + (0.84 * i) / 8);
        pen(ctx, [ix + Math.cos(a) * rx * 0.45, iy + Math.sin(a) * r * 0.45], [ix + Math.cos(a) * rx * 0.7, iy + Math.sin(a) * r * 0.7], [ix + Math.cos(a) * rx * 0.94, iy + Math.sin(a) * r * 0.94], 0.8, alpha(shift(o.eyes, 0.3, 1), 0.75));
      }
      path(ctx, ellipse(ix, iy, rx * 0.4, r * 0.42), { fill: shift(o.eyes, -0.45, 0.7) });
      path(ctx, (c) => { c.rect(-w * 1.2, -h * 2, w * 2.4, h * 1.6); }, { fill: alpha(shift(o.eyes, -0.42, 0.7), 0.55) });
      glow(ctx, ix, iy + r * 0.78, rx * 0.9, shift(o.eyes, 0.36, 1), 0.85, 0.6);
    });
    // the light comes from the left in both eyes
    path(ctx, ellipse(ix - rx * 0.4, iy - r * 0.26, rx * 0.25, r * 0.24, 0.2), { fill: '#ffffff' });
    path(ctx, ellipse(ix + rx * 0.44, iy + r * 0.4, rx * 0.12, r * 0.12), { fill: '#ffffff' });
  });
  // upper lashes: a wedge that grows toward the outer corner and ends in points
  path(ctx, (c) => {
    c.moveTo(X(-1.1), inner + 4);
    c.bezierCurveTo(X(-0.7), -h * 0.94 - 4, X(0.34), -h * 1.2 - 9 * size, X(1.02), outer - 9 * size);
    c.lineTo(X(1.36), outer - 13 * size);
    c.lineTo(X(1.17), outer - 1);
    c.lineTo(X(1.28), outer + 1);
    c.quadraticCurveTo(X(1.08), outer + 8, X(0.93), outer + 13 * size);
    c.bezierCurveTo(X(0.84), outer - 2, X(0.36), -h * 1.2 + 6, X(-0.02), -h * 0.86 + 3);
    c.bezierCurveTo(X(-0.4), -h * 0.72 + 3, X(-0.76), -h * 0.24, X(-1.1), inner + 4);
    c.closePath();
  }, { fill: ink });
  pen(ctx, [X(0.28), -h * 1.02 - 4], [X(0.62), -h * 1.08 - 8], [X(0.86), outer - 24 * size], 2, ink);
  // lower lid, crease, inner corner
  pen(ctx, [X(1), outer + 8], [X(0.72), h * 0.66], [X(0.08), h * 0.78], 1.9, ink);
  pen(ctx, [X(0.7), h * 0.52], [X(0.8), h * 0.66], [X(0.94), h * 0.74], 1.5, ink);
  pen(ctx, [X(-0.62), h * 0.64], [X(-0.3), h * 0.8], [X(0.08), h * 0.78], 0.9, alpha(col.skinInk, 0.8));
  pen(ctx, [X(-0.74), -h * 0.72 - 9], [X(0.14), -h * 1.2 - 17], [X(1.06), outer - 19 * size], 1.7, col.skinInk);
  pen(ctx, [X(-1.1), inner + 4], [X(-1), inner + 6], [X(-0.86), inner + 5], 1.4, multiply(o.skin, '#c0707c'));
  ctx.restore();
}

function brow(ctx, o, col, x, dir) {
  const e = EYES[o.eyeShape], m = EXPRESSIONS[o.expression], y = EYE_Y - 40 - e.h * 0.55 * o.eyeSize + m.brow, t = e.brow;
  const color = o.fringe === 'none' ? '#3a2a26' : mix(col.hairInk, col.hairShade, lightness(o.hair) > 0.6 ? 0.55 : 0.12);
  path(ctx, (c) => {
    c.moveTo(x - dir * 44, y + m.tilt + t * 0.5);
    c.lineTo(x - dir * 41, y + m.tilt - t * 0.7);
    c.quadraticCurveTo(x + dir * 14, y - 16 - m.tilt * 0.5 - t * 0.6, x + dir * 60, y - 3 - e.lift * 0.7 - m.tilt * 0.6);
    c.quadraticCurveTo(x + dir * 18, y - 8 - m.tilt * 0.4 + t * 0.4, x - dir * 44, y + m.tilt + t * 0.5);
    c.closePath();
  }, { fill: color });
}

function nose(ctx, col) {
  path(ctx, (c) => { c.moveTo(CX + 1, at(0.14)); c.quadraticCurveTo(CX + 15, at(0.32), CX + 20, at(0.41)); c.quadraticCurveTo(CX + 11, at(0.45), CX - 1, at(0.45)); c.quadraticCurveTo(CX + 5, at(0.36), CX + 1, at(0.14)); c.closePath(); }, { fill: col.skinShade });
  pen(ctx, [CX - 5, at(0.452)], [CX + 3, at(0.468)], [CX + 12, at(0.447)], 1.8, col.skinInk);
  path(ctx, ellipse(CX - 4, at(0.385), 3, 5.5, 0.2), { fill: alpha('#ffffff', 0.75) });
}

function mouth(ctx, o, col) {
  const y = at(0.655), ink = col.skinInk, inside = '#7c2b3c';
  const open = (w, h) => {
    const build = (c) => { c.moveTo(CX - w, y - 6); c.quadraticCurveTo(CX - w * 0.3, y, CX, y - 2); c.quadraticCurveTo(CX + w * 0.3, y, CX + w, y - 6); c.bezierCurveTo(CX + w * 0.62, y + h, CX - w * 0.62, y + h, CX - w, y - 6); c.closePath(); };
    path(ctx, build, { fill: inside });
    clipped(ctx, build, () => {
      path(ctx, ellipse(CX, y + h * 0.86, w * 0.56, h * 0.4), { fill: '#d8707c' });
      path(ctx, (c) => c.rect(CX - w * 0.76, y - 12, w * 1.52, 15), { fill: '#fbfaff' });
    });
    path(ctx, build, { stroke: ink, width: 2.4 });
  };
  if (o.expression === 'happy') open(35, 34);
  else if (o.expression === 'wink') open(26, 24);
  else if (o.expression === 'surprised') { path(ctx, ellipse(CX, y + 3, 12, 14), { fill: inside, stroke: ink, width: 2.4 }); } else {
    const [w, curve] = { smile: [31, 11], neutral: [23, 2], serious: [25, -5] }[o.expression];
    pen(ctx, [CX - w, y - curve * 0.6], [CX - w * 0.2, y + curve + 2], [CX + w, y - curve * 0.6], 2.6, ink);
    for (const d of [-1, 1]) pen(ctx, [CX + d * (w - 5), y - curve * 0.45], [CX + d * w, y - curve * 0.7], [CX + d * (w + 5), y - curve * 0.9 - 1], 2, ink);
  }
  const low = ['happy', 'wink', 'surprised'].includes(o.expression) ? 0.8 : 0.725;
  pen(ctx, [CX - 14, at(low)], [CX, at(low + 0.022)], [CX + 14, at(low)], 3, alpha(col.skinDeep, 0.6));
}

function faceLight(ctx, o, s, col, face) {
  clipped(ctx, face, () => {
    // shadow on the side away from the light
    path(ctx, (c) => {
      c.moveTo(CX + s.w * 1.1, at(-0.5));
      c.lineTo(CX + s.w * 0.86, at(0.02));
      c.quadraticCurveTo(CX + s.w * 0.86, at(0.32), CX + s.w * 0.6, at(0.56));
      c.quadraticCurveTo(CX + s.w * 0.42, at(0.8), CX + 14, at(1.04));
      c.lineTo(CX + s.w * 1.2, at(1.04));
      c.closePath();
    }, { fill: col.skinShade });
    glow(ctx, CX - s.w * 0.3, at(0.3), 150, mix(o.skin, '#ffffff', 0.7), 0.5);
    if (o.blush) {
      const [L, C] = hexToLch(o.skin), tint = lchToHex(L > 0.65 ? [L - 0.1, C + 0.09, 0.25] : [L + 0.02, C + 0.05, 0.4]);
      for (const d of [-1, 1]) {
        const x = CX + d * 96 * o.faceWidth;
        glow(ctx, x, at(0.27), 58, tint, 0.62, 0.55);
        for (let i = -1; i < 2; i++) pen(ctx, [x + i * 13 + 5, at(0.225)], [x + i * 13 + 1, at(0.25)], [x + i * 13 - 5, at(0.285)], 1, alpha(multiply(tint, '#d08a98'), 0.7));
      }
    }
  });
}

function glasses(ctx, o, gap) {
  if (o.glasses === 'none') return;
  const frame = '#1c1922';
  for (const d of [-1, 1]) {
    const x = CX + d * gap, y = EYE_Y + 5;
    const lens = o.glasses === 'round' ? ellipse(x, y, 61, 57) : (c) => c.roundRect(x - 62, y - 38, 124, 80, 15);
    path(ctx, lens, { fill: 'rgba(225,232,255,.1)', stroke: frame, width: 4.5 });
    clipped(ctx, lens, () => path(ctx, (c) => { c.moveTo(x - 34, y + 70); c.lineTo(x + 8, y - 70); c.lineTo(x + 28, y - 70); c.lineTo(x - 14, y + 70); c.closePath(); }, { fill: 'rgba(255,255,255,.17)' }));
    pen(ctx, [x + d * 61, y - 9], [x + d * 76, y - 13], [CX + d * FACE_W * o.faceWidth, y - 14], 2.6, frame);
  }
  path(ctx, (c) => { c.moveTo(CX - gap + 60, EYE_Y); c.quadraticCurveTo(CX, EYE_Y - 12, CX + gap - 60, EYE_Y); }, { stroke: frame, width: 4.5 });
}

/* ---------- background: painted behind the finished character ---------- */
function background(ctx, o) {
  if (o.background === 'none') return;
  const layer = [], base = o.backdrop, light = mix(base, '#ffffff', 0.62), dark = multiply(base, '#8d86b4'), rand = random(97);
  const add = (f) => layer.push(f);
  if (o.background === 'plain') add(() => { ctx.fillStyle = base; ctx.fillRect(0, 0, 1024, 1024); });
  else add(() => { ctx.fillStyle = linear(ctx, 200, 0, 824, 1024, mix(base, light, 0.35), base, dark); ctx.fillRect(0, 0, 1024, 1024); });
  if (o.background !== 'plain') for (let i = 0; i < 9; i++) { // soft patches, like an out-of-focus room
    const x = rand() * 1024, y = rand() * 1024, r = 160 + rand() * 220, c = i % 3 ? light : dark;
    add(() => glow(ctx, x, y, r, c, 0.32));
  }
  if (o.background === 'halo') {
    add(() => glow(ctx, CX, 400, 560, '#ffffff', 0.75));
    for (const [r, w, a] of [[418, 26, 0.22], [418, 5, 0.85], [452, 2, 0.6]]) add(() => path(ctx, ellipse(CX, 420, r, r), { stroke: alpha('#ffffff', a), width: w }));
  }
  if (o.background === 'rays') for (let i = 0; i < 9; i++) {
    const a = 0.25 + i * 0.17 + rand() * 0.06, b = a + 0.03 + rand() * 0.07;
    add(() => path(ctx, (c) => { c.moveTo(-60, -80); c.lineTo(-60 + 1700 * Math.cos(a), -80 + 1700 * Math.sin(a)); c.lineTo(-60 + 1700 * Math.cos(b), -80 + 1700 * Math.sin(b)); c.closePath(); }, { fill: linear(ctx, 0, 0, 800, 900, alpha('#ffffff', 0.6), alpha('#ffffff', 0)) }));
  }
  if (o.background === 'dots') for (let i = 0; i < 26; i++) {
    const x = rand() * 1024, y = rand() * 1024, r = 14 + rand() * 62, a = 0.12 + rand() * 0.22;
    add(() => path(ctx, ellipse(x, y, r, r), { fill: alpha('#ffffff', a), stroke: alpha('#ffffff', a), width: 2 }));
  }
  if (o.background !== 'plain') for (let i = 0; i < 34; i++) { // floating specks of light
    const x = rand() * 1024, y = rand() * 1024, r = 1.5 + rand() * 4;
    add(() => { glow(ctx, x, y, r * 4, '#ffffff', 0.7); path(ctx, ellipse(x, y, r * 0.6, r * 0.6), { fill: alpha('#ffffff', 0.9) }); });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  for (const f of layer.reverse()) f(); // everything goes behind, so the front layer comes first
  ctx.restore();
}

export function draw(ctx, character, size = 1024) {
  const o = { ...DEFAULTS, ...character };
  const s = shapes(o), col = palette(o), face = facePath(s, o.jaw), gap = 81 * o.faceWidth;
  ctx.save();
  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(CX, 1024); // the bust fills the frame
  ctx.scale(1.12, 1.12);
  ctx.translate(-CX, -1010);

  backHair(ctx, o, s, col);
  ctx.save(); // a slim neck and shoulders
  ctx.translate(CX, -22);
  ctx.scale(0.88, 1);
  ctx.translate(-CX, 0);
  const front = clothes(ctx, o);
  neck(ctx, col);
  front();
  ctx.restore();
  for (const d of [-1, 1]) ear(ctx, col, s, d);
  path(ctx, face, { fill: col.skin, stroke: col.skinInk, width: 3 });
  faceLight(ctx, o, s, col, face);
  hairShadow(ctx, o, s, col, face);
  nose(ctx, col);
  mouth(ctx, o, col);
  const features = () => {
    for (const d of [-1, 1]) {
      eye(ctx, o, col, CX + d * gap, d, o.expression === 'happy' || (o.expression === 'wink' && d === 1));
      brow(ctx, o, col, CX + d * gap, d);
    }
  };
  // Eyes lie under the hair. A faint copy on top keeps them readable through the fringe.
  features();
  frontHair(ctx, o, s, col);
  ctx.save();
  ctx.globalAlpha = 0.3;
  features();
  ctx.restore();
  glasses(ctx, o, gap);
  ctx.restore();

  // light on the character only: warm-white from the upper left, violet from below
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  glow(ctx, 190, 110, 520, col.glow, 0.26);
  ctx.fillStyle = linear(ctx, 0, 620, 0, 1024, alpha('#4a3a78', 0), alpha('#4a3a78', 0.3));
  ctx.fillRect(0, 620, 1024, 404);
  ctx.restore();
  background(ctx, o);
  ctx.restore();
}
