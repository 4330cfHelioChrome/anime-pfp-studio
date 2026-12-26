// Draws the character on a 1024 x 1024 grid. Every shape is computed from the values in options.js.
import { hexToLch, lchToHex, shift } from './color.js';
import { DEFAULTS } from './options.js';

const CX = 512, EYE_Y = 575, CHIN_Y = 792, FACE_W = 212, FACE_H = CHIN_Y - EYE_Y;

const line = (hex, dL = -0.3) => { // outline: a dark version of the fill
  const [L, C, h] = hexToLch(hex);
  return lchToHex([Math.max(0.13, Math.min(L + dL, 0.42)), Math.min(C, 0.09), h]);
};
const shade = (hex, amount = 0.11) => { // shadows are darker and a little redder; dark colors need a smaller step
  const L = hexToLch(hex)[0];
  return shift(hex, -amount * Math.min(1, 0.3 + L * 0.9), L < 0.6 ? 0.95 : 1.12, L < 0.6 ? -0.04 : -0.12);
};

function path(ctx, build, { fill, stroke, width = 5 } = {}) {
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
const ellipse = (x, y, rx, ry) => (c) => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);

/* ---------- background ---------- */
function background(ctx, o) {
  if (o.background === 'none') return;
  const base = o.backdrop, light = shift(base, 0.09, 0.8), dark = shift(base, -0.1, 1.15);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 1024);
  if (o.background === 'gradient' || o.background === 'dots') {
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  }
  if (o.background === 'halo') {
    path(ctx, ellipse(CX, 470, 440, 440), { fill: light });
    path(ctx, ellipse(CX, 470, 474, 474), { stroke: light, width: 6 });
  }
  if (o.background === 'rays') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, b = a + Math.PI / 16;
      path(ctx, (c) => { c.moveTo(CX, 520); c.lineTo(CX + 900 * Math.cos(a), 520 + 900 * Math.sin(a)); c.lineTo(CX + 900 * Math.cos(b), 520 + 900 * Math.sin(b)); c.closePath(); }, { fill: light });
    }
  }
  if (o.background === 'dots') {
    for (let r = 0; r < 14; r++) for (let q = 0; q < 14; q++) path(ctx, ellipse(q * 80 + (r % 2) * 40, r * 80, 5 + r, 5 + r), { fill: light });
  }
}

/* ---------- shapes that depend on the measurements ---------- */
function shapes(o) {
  const w = FACE_W * o.faceWidth;
  const top = EYE_Y - (120 + 215 * o.hairTop);
  const edge = (v) => w * (1.02 + (v - 1) * 0.75);
  return { w, top, left: edge(o.hairLeft), right: edge(o.hairRight), end: EYE_Y + FACE_H * o.hairLength };
}

const facePath = ({ w }, jaw) => (c) => {
  const jx = w * (0.66 + 0.16 * jaw), jy = 718 + 16 * jaw, chin = 18 + 34 * jaw;
  c.moveTo(CX - w, 430);
  c.bezierCurveTo(CX - w * 1.01, 560, CX - w * 0.97, 640, CX - jx, jy);
  c.quadraticCurveTo(CX - jx * 0.62, 768, CX - chin, CHIN_Y - 3);
  c.quadraticCurveTo(CX, CHIN_Y + 5, CX + chin, CHIN_Y - 3);
  c.quadraticCurveTo(CX + jx * 0.62, 768, CX + jx, jy);
  c.bezierCurveTo(CX + w * 0.97, 640, CX + w * 1.01, 560, CX + w, 430);
  c.bezierCurveTo(CX + w * 0.98, 210, CX - w * 0.98, 210, CX - w, 430);
  c.closePath();
};

/* ---------- body ---------- */
const bodyPath = (c) => {
  c.moveTo(CX - 74, 872);
  c.bezierCurveTo(CX - 150, 906, CX - 282, 908, CX - 330, 1040);
  c.lineTo(CX + 330, 1040);
  c.bezierCurveTo(CX + 282, 908, CX + 150, 906, CX + 74, 872);
  c.closePath();
};
const neckPath = (c) => {
  c.moveTo(CX - 66, 700);
  c.bezierCurveTo(CX - 62, 830, CX - 64, 872, CX - 104, 896);
  c.quadraticCurveTo(CX, 1010, CX + 104, 896);
  c.bezierCurveTo(CX + 64, 872, CX + 62, 830, CX + 66, 700);
  c.closePath();
};

function body(ctx, o) {
  const ink = line(o.clothes), dark = shade(o.clothes, 0.08), skinInk = line(o.skin);
  if (o.outfit === 'hoodie') { // the hood behind the neck
    path(ctx, (c) => { c.moveTo(CX - 210, 960); c.bezierCurveTo(CX - 230, 830, CX - 120, 800, CX, 800); c.bezierCurveTo(CX + 120, 800, CX + 230, 830, CX + 210, 960); c.closePath(); }, { fill: dark, stroke: ink });
  }
  path(ctx, bodyPath, { fill: o.clothes, stroke: ink, width: 6 });
  clipped(ctx, bodyPath, () => {
    for (const s of [-1, 1]) path(ctx, (c) => { c.moveTo(CX + s * 350, 900); c.quadraticCurveTo(CX + s * 236, 960, CX + s * 226, 1040); c.lineTo(CX + s * 350, 1040); c.closePath(); }, { fill: dark });
  });
  path(ctx, neckPath, { fill: o.skin, stroke: skinInk });
  clipped(ctx, neckPath, () => path(ctx, (c) => { c.moveTo(CX - 120, 690); c.lineTo(CX + 120, 690); c.lineTo(CX + 90, 800); c.quadraticCurveTo(CX + 10, 890, CX - 90, 822); c.closePath(); }, { fill: shade(o.skin) }));

  if (o.outfit === 'hoodie') {
    for (const s of [-1, 1]) {
      path(ctx, (c) => {
        c.moveTo(CX + s * 72, 858);
        c.bezierCurveTo(CX + s * 150, 850, CX + s * 214, 890, CX + s * 204, 950);
        c.bezierCurveTo(CX + s * 150, 996, CX + s * 50, 1010, CX, 1040);
        c.bezierCurveTo(CX + s * 10, 980, CX + s * 84, 930, CX + s * 72, 858);
        c.closePath();
      }, { fill: o.clothes, stroke: ink });
      path(ctx, (c) => { c.moveTo(CX + s * 66, 974); c.quadraticCurveTo(CX + s * 74, 1000, CX + s * 68, 1040); }, { stroke: shift(o.clothes, hexToLch(o.clothes)[0] > 0.7 ? -0.3 : 0.35, 0.5), width: 9 });
    }
  } else if (o.outfit === 'shirt') {
    const collar = shift(o.clothes, 0.07);
    path(ctx, (c) => { c.moveTo(CX, 978); c.lineTo(CX, 1040); }, { stroke: ink });
    for (const s of [-1, 1]) path(ctx, (c) => { c.moveTo(CX + s * 70, 846); c.lineTo(CX + s * 122, 888); c.lineTo(CX + s * 104, 1004); c.lineTo(CX, 968); c.quadraticCurveTo(CX + s * 64, 920, CX + s * 70, 846); c.closePath(); }, { fill: collar, stroke: ink });
  } else {
    path(ctx, (c) => { c.moveTo(CX - 106, 893); c.quadraticCurveTo(CX, 1014, CX + 106, 893); }, { stroke: ink, width: 26 });
    path(ctx, (c) => { c.moveTo(CX - 106, 893); c.quadraticCurveTo(CX, 1014, CX + 106, 893); }, { stroke: dark, width: 16 });
  }
}

/* ---------- hair ---------- */
function backHair(ctx, o, s) {
  if (o.fringe === 'none') return;
  const long = o.hairLength > 0.85;
  const end = long ? s.end + 30 : EYE_Y + 96 + 95 * o.hairLength;
  const grow = long ? 1.04 + Math.min(0.12, (o.hairLength - 0.85) * 0.12) : 0.9;
  const l = CX - s.left * grow, r = CX + s.right * grow, n = long ? 8 : 6;
  const build = (c) => {
    c.moveTo(l, end - 60);
    c.bezierCurveTo(l - 4, EYE_Y - 40, CX - s.left * 1.02, s.top + 10, CX, s.top + 6);
    c.bezierCurveTo(CX + s.right * 1.02, s.top + 10, r + 4, EYE_Y - 40, r, end - 60);
    for (let i = 0; i < n; i++) { // tips along the lower end, from right to left
      const x0 = r + ((l - r) * i) / n, x1 = r + ((l - r) * (i + 1)) / n, side = i < n / 2 ? 1 : -1, odd = Math.min(i, n - 1 - i) % 2;
      const tip = end + (odd ? 6 : 26) - Math.abs(i + 0.5 - n / 2) * 7;
      const tx = (x0 + x1) / 2 + side * 14;
      c.quadraticCurveTo(x0 - 4, end - 20, tx, tip);
      c.quadraticCurveTo(x1 + 4, end - 16, x1, end - (i === n - 1 ? 60 : 44));
    }
    c.closePath();
  };
  path(ctx, build, { fill: shade(o.hair, 0.1), stroke: line(o.hair), width: 6 });
  clipped(ctx, build, () => {
    for (const f of [-0.82, -0.6, 0.6, 0.82]) path(ctx, (c) => { const x = CX + f * (f < 0 ? s.left : s.right) * grow; c.moveTo(x * 0.96 + CX * 0.04, EYE_Y); c.quadraticCurveTo(x + f * 16, (EYE_Y + end) / 2, x, end); }, { stroke: shade(o.hair, 0.19), width: 5 });
  });
}

// Fringe outlines from left to right: valley, tip, valley, tip ... valley. x in half face widths, y on the grid.
const SWEPT = [[-0.99, 430], [-0.9, 575], [-0.62, 385], [-0.4, 340], [-0.28, 470], [-0.06, 392], [0.16, 528], [0.3, 432], [0.52, 562], [0.62, 470], [0.84, 612], [0.99, 480]];
const FRINGES = {
  full: [[-0.99, 460], [-0.84, 566], [-0.68, 455], [-0.5, 534], [-0.33, 438], [-0.12, 542], [0.06, 442], [0.26, 536], [0.42, 440], [0.6, 540], [0.74, 458], [0.88, 572], [0.99, 460]],
  parted: [[-0.99, 480], [-0.88, 606], [-0.72, 470], [-0.62, 552], [-0.44, 418], [-0.32, 470], [0.02, 322], [0.34, 476], [0.45, 418], [0.63, 556], [0.73, 470], [0.89, 610], [0.99, 480]],
  up: [[-0.99, 470], [-0.93, 540], [-0.86, 420], [-0.66, 372], [-0.52, 392], [-0.4, 346], [-0.14, 362], [0.04, 334], [0.2, 366], [0.42, 346], [0.56, 396], [0.7, 374], [0.87, 420], [0.94, 540], [0.99, 470]],
  right: SWEPT,
  left: SWEPT.map(([x, y]) => [-x, y]).reverse(),
};
const CROWN = { full: 0.05, parted: 0.02, up: 0.1, right: -0.4, left: 0.4 };

function frontShape(o, s) {
  const pts = FRINGES[o.fringe].map(([x, y]) => [CX + x * s.w, y]);
  const crown = [CX + CROWN[o.fringe] * s.w, s.top + 26];
  const lock = Math.min(Math.max(s.end, EYE_Y + 48), EYE_Y + 330); // lower end of the locks beside the face
  const inner = (c) => { // valley -> tip -> valley, bent away from the crown
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const bend = Math.sign((x0 + x1) / 2 - crown[0]) * 9;
      c.quadraticCurveTo((x0 + x1) / 2 + bend, y1 > y0 ? y0 + (y1 - y0) * 0.62 : y1 + (y0 - y1) * 0.5, x1, y1);
    }
  };
  const build = (c) => {
    const [L, R] = [s.left, s.right];
    c.moveTo(...pts[0]);
    inner(c);
    // right lock, then the outside up to the crown and down the left side
    c.quadraticCurveTo(CX + s.w * 0.92, (EYE_Y + lock) / 2, CX + s.w * 0.9, lock);
    c.quadraticCurveTo(CX + R * 1.02, lock - 60, CX + R * 1.02, EYE_Y - 30);
    c.lineTo(CX + R * 1.1, EYE_Y - 8);
    c.quadraticCurveTo(CX + R * 1.08, EYE_Y - 120, CX + R * 0.98, EYE_Y - 175);
    c.lineTo(CX + R * 1.06, EYE_Y - 172);
    c.bezierCurveTo(CX + R * 0.98, s.top + 95, CX + R * 0.55, s.top + 4, CX + 26, s.top);
    c.quadraticCurveTo(CX + 6, s.top - 6, CX - 10, s.top - 26);
    c.quadraticCurveTo(CX - 14, s.top - 6, CX - 34, s.top + 2);
    c.bezierCurveTo(CX - L * 0.55, s.top + 8, CX - L * 0.98, s.top + 95, CX - L * 1.06, EYE_Y - 172);
    c.lineTo(CX - L * 0.98, EYE_Y - 175);
    c.quadraticCurveTo(CX - L * 1.08, EYE_Y - 120, CX - L * 1.1, EYE_Y - 8);
    c.lineTo(CX - L * 1.02, EYE_Y - 30);
    c.quadraticCurveTo(CX - L * 1.02, lock - 60, CX - s.w * 0.9, lock);
    c.quadraticCurveTo(CX - s.w * 0.92, (EYE_Y + lock) / 2, ...pts[0]);
    c.closePath();
  };

  return { build, pts, crown, lock };
}

function hairShadow(ctx, o, s, face) {
  if (o.fringe === 'none') return;
  clipped(ctx, face, () => {
    ctx.save();
    ctx.translate(6, 22);
    path(ctx, frontShape(o, s).build, { fill: shade(o.skin) });
    ctx.restore();
  });
}

function frontHair(ctx, o, s) {
  if (o.fringe === 'none') return;
  const { build, pts, crown, lock } = frontShape(o, s);
  const ink = line(o.hair), dark = shade(o.hair), light = shift(o.hair, 0.1, 1.05, 0.08);
  path(ctx, build, { fill: o.hair });
  clipped(ctx, build, () => {
    // second tone: one side of each strand, and the outer sides of the head
    for (let i = 2; i < pts.length; i += 2) {
      const [tx, ty] = pts[i - 1], [vx, vy] = pts[i], [px] = pts[i - 2];
      const right = (tx + vx) / 2 > crown[0], [ox, oy] = right ? [vx, vy] : pts[i - 2];
      path(ctx, (c) => { c.moveTo(tx, ty + 4); c.quadraticCurveTo((tx + ox) / 2 + (right ? 12 : -12), (ty + oy) / 2, ox, oy); c.quadraticCurveTo(ox + (crown[0] - ox) * 0.2, oy - 70, ox + (crown[0] - ox) * 0.3, oy - 110); c.quadraticCurveTo(tx + (vx - px) * (right ? 0.12 : -0.12), ty - 90, tx, ty + 4); }, { fill: dark });
    }
    for (const [d, e] of [[-1, s.left], [1, s.right]]) path(ctx, (c) => {
      c.moveTo(CX + d * e * 1.2, s.top + 120);
      c.quadraticCurveTo(CX + d * e * 0.9, EYE_Y - 160, CX + d * (s.w * 0.5 + e * 0.5), EYE_Y - 20);
      c.lineTo(CX + d * s.w * 0.9, lock + 6);
      c.lineTo(CX + d * e * 1.3, lock);
      c.closePath();
    }, { fill: dark });
    // highlight: a jagged band round the head
    const y = s.top + (EYE_Y - s.top) * 0.36, half = Math.min(s.left, s.right) * 0.7, n = 9;
    path(ctx, (c) => {
      const arc = (f) => y + 34 * f * f;
      c.moveTo(CX - half, arc(1));
      for (let i = 0; i < n; i++) {
        const f = -1 + (2 * (i + 0.5)) / n, g = -1 + (2 * (i + 1)) / n;
        c.lineTo(CX + f * half, arc(f) - (i % 2 ? 14 : 26));
        c.lineTo(CX + g * half, arc(g) - 4);
      }
      for (let i = n - 1; i >= 0; i--) {
        const f = -1 + (2 * (i + 0.5)) / n, g = -1 + (2 * i) / n;
        c.lineTo(CX + f * half, arc(f) + (i % 2 ? 34 : 18));
        c.lineTo(CX + g * half, arc(g) + 4);
      }
      c.closePath();
    }, { fill: light });
    // strand lines from the valleys toward the crown
    for (let i = 2; i < pts.length - 2; i += 2) {
      const [x, yy] = pts[i];
      path(ctx, (c) => { c.moveTo(x, yy); c.quadraticCurveTo(x + (crown[0] - x) * 0.1, yy - (yy - s.top) * 0.35, x + (crown[0] - x) * 0.4, yy - (yy - s.top) * 0.6); }, { stroke: ink, width: 3.5 });
    }
  });
  path(ctx, build, { stroke: ink, width: 6 });
}

/* ---------- face ---------- */
const EYES = { // lift: height of the outer corner, h: height, w: width
  round: { lift: 4, h: 62, w: 1 },
  sharp: { lift: 20, h: 52, w: 1.06 },
  droopy: { lift: -14, h: 56, w: 1.02 },
  narrow: { lift: 12, h: 40, w: 1.08 },
};
const EXPRESSIONS = { // open: eye opening, brow: height, tilt: inner end down (+) or up (-)
  smile: { open: 1, brow: 0, tilt: -3 },
  neutral: { open: 0.94, brow: 4, tilt: 0 },
  happy: { open: 0, brow: -8, tilt: -6 },
  serious: { open: 0.8, brow: 16, tilt: 16 },
  surprised: { open: 1.12, brow: -20, tilt: -6 },
  wink: { open: 1, brow: -2, tilt: -4 },
};

function eye(ctx, o, x, dir, closed) {
  const e = EYES[o.eyeShape], mood = EXPRESSIONS[o.expression], size = o.eyeSize;
  const ink = line(o.hair, -0.35), w = 54 * e.w * size, h = e.h * 1.08 * size * (mood.open || 1);
  ctx.save();
  ctx.translate(x, EYE_Y + 14);
  const X = (v) => v * dir * w; // -1 inner corner, 1 outer corner
  if (closed) {
    path(ctx, (c) => { c.moveTo(X(-1), 14); c.quadraticCurveTo(X(0.05), -44, X(1.08), 12); c.quadraticCurveTo(X(0.05), -22, X(-1), 14); c.closePath(); }, { fill: ink, stroke: ink, width: 5 });
    path(ctx, (c) => { c.moveTo(X(0.86), -4); c.lineTo(X(1.32), 0); }, { stroke: ink, width: 6 });
    ctx.restore();
    return;
  }
  const outer = -e.lift - 4;
  const upper = (c) => c.bezierCurveTo(X(-0.7), -h * 0.92, X(0.5), -h * 1.12, X(1), outer);
  const build = (c) => {
    c.moveTo(X(-0.96), 6);
    upper(c);
    c.bezierCurveTo(X(0.94), h * 0.55, X(0.55), h * 0.82, X(0.05), h * 0.8);
    c.bezierCurveTo(X(-0.5), h * 0.8, X(-0.86), h * 0.5, X(-0.96), 6);
    c.closePath();
  };
  path(ctx, build, { fill: '#fdfdff' });
  clipped(ctx, build, () => {
    path(ctx, (c) => { c.rect(-80, -h * 1.2, 160, h * 0.72); }, { fill: '#cdd2e2' });
    const ix = X(-0.02), iy = 0, rx = 36 * size, ry = Math.max(h * 0.76, 36 * size);
    const g = ctx.createLinearGradient(0, iy - ry, 0, iy + ry);
    g.addColorStop(0, shift(o.eyes, -0.26));
    g.addColorStop(0.5, o.eyes);
    g.addColorStop(1, shift(o.eyes, 0.2, 1.05));
    path(ctx, ellipse(ix, iy, rx, ry), { fill: g, stroke: shift(o.eyes, -0.32), width: 5 });
    path(ctx, ellipse(ix, iy - 2, rx * 0.42, ry * 0.46), { fill: shift(o.eyes, -0.42, 0.8) });
    path(ctx, ellipse(ix, iy + ry * 0.62, rx * 0.55, ry * 0.2), { fill: shift(o.eyes, 0.3, 0.9) });
    // the light comes from the same side in both eyes
    path(ctx, ellipse(ix - 12 * size, iy - ry * 0.42, 11 * size, 13 * size), { fill: '#fff' });
    path(ctx, ellipse(ix + 14 * size, iy + ry * 0.34, 5.5 * size, 6.5 * size), { fill: '#fff' });
  });
  // upper lashes: thicker toward the outer corner
  path(ctx, (c) => {
    c.moveTo(X(-1.02), 10);
    c.bezierCurveTo(X(-0.76), -h * 0.92 - 8, X(0.5), -h * 1.12 - 16, X(1.02), outer - 14);
    c.lineTo(X(1.3), outer - 16);
    c.quadraticCurveTo(X(1.14), outer + 2, X(1.02), outer + 12);
    c.bezierCurveTo(X(0.5), -h * 1.12 + 3, X(-0.66), -h * 0.92 + 5, X(-0.94), 8);
    c.closePath();
  }, { fill: ink });
  path(ctx, (c) => { c.moveTo(X(0.92), h * 0.42); c.quadraticCurveTo(X(0.6), h * 0.8, X(0.05), h * 0.83); }, { stroke: ink, width: 4 });
  path(ctx, (c) => { c.moveTo(X(-0.55), -h * 0.82 - 15); c.quadraticCurveTo(X(0.2), -h - 20, X(0.86), outer - 30); }, { stroke: line(o.skin), width: 3.5 });
  ctx.restore();
}

function brow(ctx, o, x, dir) {
  const m = EXPRESSIONS[o.expression], y = EYE_Y - 78 + m.brow;
  const color = line(o.fringe === 'none' ? '#5a4638' : o.hair, -0.18);
  path(ctx, (c) => {
    c.moveTo(x - dir * 46, y + m.tilt);
    c.quadraticCurveTo(x + dir * 14, y - 22 - m.tilt * 0.4, x + dir * 58, y + 4 - m.tilt * 0.5);
    c.quadraticCurveTo(x + dir * 12, y - 9 - m.tilt * 0.4, x - dir * 44, y + 11 + m.tilt);
    c.closePath();
  }, { fill: color });
}

function mouth(ctx, o) {
  const ink = line(o.skin, -0.4), y = 718, red = '#a8404c';
  const open = (w, h) => {
    const build = (c) => { c.moveTo(CX - w, y - 8); c.quadraticCurveTo(CX, y + 2, CX + w, y - 8); c.bezierCurveTo(CX + w * 0.7, y + h, CX - w * 0.7, y + h, CX - w, y - 8); c.closePath(); };
    path(ctx, build, { fill: red });
    clipped(ctx, build, () => {
      path(ctx, ellipse(CX, y + h * 0.85, w * 0.62, h * 0.42), { fill: '#e8808a' });
      path(ctx, (c) => c.rect(CX - w * 0.78, y - 14, w * 1.56, 17), { fill: '#fff' });
    });
    path(ctx, build, { stroke: ink, width: 4.5 });
  };
  if (o.expression === 'happy') open(44, 48);
  else if (o.expression === 'wink') open(32, 34);
  else if (o.expression === 'surprised') path(ctx, ellipse(CX, y + 2, 13, 17), { fill: red, stroke: ink, width: 4.5 });
  else path(ctx, (c) => {
    const curve = { smile: 15, neutral: 2, serious: -8 }[o.expression], w = o.expression === 'smile' ? 34 : 22;
    c.moveTo(CX - w, y - curve * 0.3);
    c.quadraticCurveTo(CX, y + curve, CX + w, y - curve * 0.3);
  }, { stroke: ink, width: 5 });
}

function glasses(ctx, o, gap) {
  if (o.glasses === 'none') return;
  const frame = '#23262e';
  for (const d of [-1, 1]) {
    const x = CX + d * gap, y = EYE_Y + 16;
    const lens = o.glasses === 'round' ? ellipse(x, y, 76, 74) : (c) => c.roundRect(x - 78, y - 56, 156, 116, 22);
    path(ctx, lens, { fill: 'rgba(255,255,255,.13)', stroke: frame, width: 8 });
    path(ctx, (c) => { c.moveTo(x - 46, y + 30); c.lineTo(x - 14, y - 36); }, { stroke: 'rgba(255,255,255,.5)', width: 7 });
    path(ctx, (c) => { c.moveTo(x + d * 76, y - 14); c.lineTo(CX + d * FACE_W * o.faceWidth, y - 26); }, { stroke: frame, width: 8 });
  }
  path(ctx, (c) => { c.moveTo(CX - gap + 75, EYE_Y + 8); c.quadraticCurveTo(CX, EYE_Y - 8, CX + gap - 75, EYE_Y + 8); }, { stroke: frame, width: 8 });
}

export function draw(ctx, character, size = 1024) {
  const o = { ...DEFAULTS, ...character };
  const s = shapes(o), face = facePath(s, o.jaw), gap = 104 * o.faceWidth, skinInk = line(o.skin);
  ctx.save();
  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.lineCap = ctx.lineJoin = 'round';

  background(ctx, o);
  ctx.translate(CX, 1024); // the bust fills more of the frame
  ctx.scale(1.1, 1.1);
  ctx.translate(-CX, -1024);
  backHair(ctx, o, s);
  body(ctx, o);
  for (const d of [-1, 1]) {
    const x = CX + d * s.w;
    path(ctx, (c) => { c.moveTo(x - d * 8, 556); c.bezierCurveTo(x + d * 44, 528, x + d * 40, 610, x - d * 8, 652); c.closePath(); }, { fill: o.skin, stroke: skinInk });
    path(ctx, (c) => { c.moveTo(x + d * 4, 580); c.quadraticCurveTo(x + d * 22, 574, x + d * 10, 616); }, { stroke: shade(o.skin, 0.16), width: 5 });
  }
  path(ctx, face, { fill: o.skin, stroke: skinInk, width: 5.5 });

  if (o.blush) {
    const [L, C] = hexToLch(o.skin), tint = lchToHex(L > 0.65 ? [L - 0.08, C + 0.075, 0.33] : [L + 0.02, C + 0.05, 0.4]);
    for (const d of [-1, 1]) {
      const x = CX + d * gap * 1.18, g = ctx.createRadialGradient(x, 672, 2, x, 672, 46);
      g.addColorStop(0, tint + 'b0');
      g.addColorStop(1, tint + '00');
      clipped(ctx, face, () => path(ctx, ellipse(x, 672, 46, 30), { fill: g }));
    }
  }
  path(ctx, (c) => { c.moveTo(CX + 3, 652); c.quadraticCurveTo(CX + 11, 664, CX - 3, 667); }, { stroke: shade(o.skin, 0.24), width: 4.5 });
  mouth(ctx, o);

  const features = () => {
    for (const d of [-1, 1]) {
      eye(ctx, o, CX + d * gap, d, o.expression === 'happy' || (o.expression === 'wink' && d === 1));
      brow(ctx, o, CX + d * gap, d);
    }
  };
  // Eyes lie over the hair's shadow and under the hair. A faint copy on top keeps them readable through the fringe.
  hairShadow(ctx, o, s, face);
  clipped(ctx, face, features);
  frontHair(ctx, o, s);
  ctx.save();
  ctx.globalAlpha = 0.28;
  features();
  ctx.restore();
  glasses(ctx, o, gap);
  ctx.restore();
}
