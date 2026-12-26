// The male character. Same colors, body and long hair as in draw.js, but its own face, eyes and short hair:
// - longer, narrower head; eyes in the upper half of the face, narrow, with one heavy lash line
// - the cheek runs straight down to a jaw corner beside the mouth, then straight to a flat chin
// - thick brows close to the eyes, a nose with a bridge, a wider mouth
// - short hair is a few thick locks that end in points, with tips that stand off the head
import { EYE, alpha, clipped, ellipse, mix, multiply, path, pen, shape } from './pen.js';

export function maleShape(o) {
  const w = (108 + 3 * o.jaw) * o.faceWidth, down = 163 * o.faceLength;
  return {
    w, chin: EYE + down, cheek: EYE + down * 0.1, turnX: w * (0.73 + 0.09 * o.jaw), turnY: EYE + down * (0.66 + 0.03 * o.jaw), tip: 8 + 13 * o.jaw,
    bend: 0.3, reach: 0.36, // jaw corner: harder than on the female face
    nose: EYE + down * 0.43, mouth: EYE + down * 0.645, eyeX: 56 * o.faceWidth,
  };
}

/* ---------- face ---------- */
const EYES = { // h: opening, lift: outer corner, iris: size
  round: { h: 1.4, lift: 2, iris: 0.68 },
  sharp: { h: 1.18, lift: 6, iris: 0.63 },
  droopy: { h: 1.18, lift: -4, iris: 0.63 },
  narrow: { h: 0.86, lift: 5, iris: 0.57 },
};
export function maleEye(ctx, o, col, d, f, mood, closed, overlay, iris) {
  const e = EYES[o.eyeShape], h = e.h * (mood.open || 1), L = -e.lift, k = o.eyeSize * 1.1;
  ctx.save();
  ctx.translate(d * f.eyeX, EYE + 4);
  ctx.scale(k, k);
  if (closed) {
    path(ctx, shape(d, [-28, 9], [-14, -5, 18, -8, 40, 6], [18, -2, -10, 1, -28, 9]), { fill: col.lash, stroke: col.lash, width: 1.4 });
    pen(ctx, d, [-16, -9, 0, -15, 16, -14, 30, -7], 1.1, col.skinDeep);
    ctx.restore();
    return;
  }
  const top = -15 * h, low = 13;
  const white = shape(d, [-28, 8], [-20, top + 5, 8, top - 3, 36, -5 * h + L], [35, 3, 27, low - 2, 14, low], [0, low + 2, -16, low, -28, 8]);
  if (!overlay) {
    path(ctx, white, { fill: '#ffffff' });
    clipped(ctx, white, () => {
      ctx.save();
      ctx.translate(d * 3, -17);
      iris(ctx, o, e.iris, true);
      ctx.restore();
      path(ctx, shape(d, [-40, -40], [50, -40], [50, 0], [22, top + 8, -4, top + 8, -40, 12]), { fill: 'rgba(60,50,90,.3)' }); // shadow of the lid
    });
    pen(ctx, d, [-8, low + 1, 4, low + 2.6, 18, low + 1.6, 31, low - 7], 1.7, alpha(col.lash, 0.9), [0, 0.4]);
    pen(ctx, d, [-16, low + 9, -4, low + 12, 8, low + 12, 18, low + 9], 1.1, col.skinDeep);
  }
  // one lash line, thin at the nose, thick outside, with a pointed end
  path(ctx, shape(d, [-32, 12], [-22, top + 1, 6, top - 9, 34, -8 * h + L], [39, -8 * h + L, 44, -9 * h + L, 49, -12 * h + L], [45, -3 * h + L, 40, 2 + L * 0.6, 34, 5 + L * 0.3], [35, L, 33, -2 * h + L, 28, -3.5 * h + L * 0.8], [12, top + 3.5, -14, top + 6, -32, 12]), { fill: col.lash });
  pen(ctx, d, [-20, top - 2, -4, top - 13, 16, top - 14, 34, top - 4 + L * 0.6], 1.3, mix(col.skinDeep, col.lash, 0.3));
  ctx.restore();
}

export function maleBrow(ctx, o, col, d, f, mood) {
  const y = EYE - 36 - 9 * (o.eyeSize - 1) + mood.brow * 0.7, x = f.eyeX, t = mood.tilt;
  path(ctx, shape(d, [x - 30, y - 1 + t], [x - 12, y - 6 + t * 0.4, x + 6, y - 11, x + 20, y - 11], [x + 31, y - 9, x + 40, y - 3, x + 46, y + 5], [x + 34, y - 2, x + 27, y - 4, x + 18, y - 4], [x + 4, y - 3, x - 12, y + 1 + t * 0.6, x - 29, y + 6 + t]), { fill: o.fringe === 'none' ? '#4a342e' : mix(col.hairInk, col.hair, 0.12) });
}

export function maleNose(ctx, col, f) {
  const y = f.nose;
  path(ctx, shape(1, [4, y - 40], [8, y - 20], [13, y - 2], [8, y + 3, 3, y + 4, 0, y + 3], [4, y - 6, 4, y - 24, 4, y - 40]), { fill: col.skinShade });
  pen(ctx, 1, [5, y - 40, 7, y - 26, 9, y - 16, 13, y - 5], 1.1, col.skinDeep, [0, 0.4]);
  pen(ctx, 1, [-6, y + 1, -3, y + 5, 3, y + 5, 7, y + 1], 1.9, col.ink, [0.2, 0.2]);
}

export function maleMouth(ctx, o, col, f) {
  const y = f.mouth, ink = mix(col.ink, '#6a2a34', 0.2), lip = multiply(col.skinDeep, '#f0d4d2');
  const open = (w, h) => {
    const build = shape(1, [-w, y - 3], [-w * 0.4, y - 1, w * 0.4, y - 1, w, y - 5], [w * 0.7, y + h * 0.8, w * 0.3, y + h, 0, y + h], [-w * 0.3, y + h, -w * 0.7, y + h * 0.8, -w, y - 3]);
    path(ctx, build, { fill: '#8e3442' });
    clipped(ctx, build, () => {
      path(ctx, shape(1, [-w, y - 8], [w, y - 8], [w, y + 2], [w * 0.3, y + 3.5, -w * 0.3, y + 3.5, -w, y + 2]), { fill: '#ffffff' });
      path(ctx, ellipse(0, y + h, w * 0.6, h * 0.36), { fill: '#d8727c' });
    });
    path(ctx, build, { stroke: ink, width: 1.6 });
  };
  if (o.expression === 'happy') open(23, 16);
  else if (o.expression === 'wink') open(18, 11);
  else if (o.expression === 'surprised') path(ctx, ellipse(0, y + 1, 7, 7), { fill: '#8e3442', stroke: ink, width: 1.6 });
  else if (o.expression === 'smile') pen(ctx, 1, [-20, y - 1.5, -9, y + 3.5, 8, y + 3, 22, y - 5], 2, ink, [0.4, 0.9]);
  else if (o.expression === 'serious') pen(ctx, 1, [-18, y + 2, -7, y - 2, 7, y - 2, 18, y + 2], 2.2, ink, [0.5, 0.5]);
  else pen(ctx, 1, [-18, y, -7, y + 0.8, 7, y + 0.4, 18, y - 0.8], 2, ink, [0.4, 0.4]);
  pen(ctx, 1, [-8, y + 12 + (o.expression === 'happy' ? 10 : 0), -3, y + 14 + (o.expression === 'happy' ? 10 : 0), 3, y + 14 + (o.expression === 'happy' ? 10 : 0), 8, y + 12 + (o.expression === 'happy' ? 10 : 0)], 1.8, lip);
}

/* ---------- short hair ---------- */
export const maleTop = (o) => EYE - 262 * (0.7 + (0.3 * o.hairTop) / 1.15);
const wide = (o, d) => 1 + ((d < 0 ? o.hairLeft : o.hairRight) - 1.22) * 0.35;

// Outline of the head of hair: from the crown down each side over tips that point outward.
function mane(o, grow = 0) {
  const t = maleTop(o), low = (o.hairLength - 0.4) * 60; // longer hair: lower tips
  const side = (d) => {
    const k = wide(o, d), y = d < 0 ? 9 : 0, g = grow;
    return [
      [0, t + 8 - g],
      [[46, t - 14 - g], [98, t - 4 - g], [130, t + 42]],
      [[143, t + 58], [160, t + 68], [184, t + 66 + y]], // tips: out, then back to the head
      [[176, t + 80 + y], [168, t + 88 + y], [158, t + 92 + y]],
      [[168, t + 122], [182, t + 146], [203, t + 158 + y]],
      [[188, t + 166 + y], [174, t + 166 + y], [162, t + 162 + y]],
      [[166, t + 192], [172, t + 214], [186, t + 236 + y + low * 0.4]],
      [[168, t + 234 + y], [154, t + 226 + y], [146, t + 216 + y]],
      [[146, t + 246], [146, t + 270], [152, t + 292 + y + low]],
      [[136, t + 278 + y], [126, t + 262], [120, t + 246]],
      [[118, t + 268], [115, t + 284], [108, t + 304 + low * 0.6]],
      [[104, t + 282], [103, t + 262], [102, t + 236]],
    ].map((p, i) => (i ? p.map(([x, v]) => [d * x * k, v]) : p));
  };
  return (c) => {
    const right = side(1), left = side(-1), line = o.fringe === 'up' ? t + 118 : t + 96;
    c.moveTo(...right[0]);
    for (const p of right.slice(1)) c.bezierCurveTo(...p.flat());
    const l = left.slice(1).map((p, i) => [p, i ? left[i][2] : left[0]]).reverse();
    c.bezierCurveTo(96, t + 180, 70, line, 0, line);
    c.bezierCurveTo(-70, line, -96, t + 180, ...left[left.length - 1][2]);
    for (const [p, end] of l) c.bezierCurveTo(...p[1], ...p[0], ...end);
    c.closePath();
  };
}

// Locks over the forehead: [mirror, points]. Each one is root, outer edge, tip, inner edge.
function bangs(o) {
  const t = maleTop(o), lock = (d, ...p) => shape(d, ...p);
  const temple = (d) => lock(d, [36, t + 40], [92, t + 62, 128, t + 150, 113 * o.faceWidth, t + 292], [108, t + 246, 100, t + 210, 88, t + 180], [74, t + 130, 54, t + 90, 36, t + 40]);
  if (o.fringe === 'up') return [
    lock(-1, [20, t + 30], [70, t + 40, 116, t + 110, 104, t + 232], [98, t + 176, 86, t + 142, 60, t + 122], [40, t + 100, 26, t + 70, 20, t + 30]),
    lock(1, [6, t + 30], [70, t + 30, 122, t + 110, 104, t + 232], [98, t + 172, 80, t + 138, 48, t + 122], [26, t + 100, 10, t + 70, 6, t + 30]),
    lock(1, [-4, t + 58], [22, t + 84, 34, t + 124, 20, t + 190], [18, t + 150, 6, t + 124, -22, t + 116], [-20, t + 90, -14, t + 70, -4, t + 58]),
  ];
  if (o.fringe === 'full') return [
    temple(-1), temple(1),
    lock(-1, [6, t + 34], [60, t + 60, 104, t + 150, 82, t + 262], [76, t + 236, 66, t + 214, 52, t + 196], [30, t + 150, 10, t + 90, 6, t + 34]),
    lock(1, [4, t + 34], [62, t + 60, 108, t + 150, 90, t + 256], [80, t + 230, 70, t + 210, 58, t + 194], [34, t + 150, 8, t + 90, 4, t + 34]),
    lock(-1, [-6, t + 34], [36, t + 80, 62, t + 170, 38, t + 272], [30, t + 240, 20, t + 214, 4, t + 196], [-6, t + 150, -10, t + 90, -6, t + 34]),
    lock(1, [-4, t + 34], [36, t + 80, 68, t + 160, 50, t + 262], [38, t + 236, 26, t + 214, 10, t + 200], [0, t + 150, -8, t + 90, -4, t + 34]),
    lock(1, [-12, t + 50], [16, t + 110, 22, t + 190, -4, t + 268], [-8, t + 236, -16, t + 210, -26, t + 190], [-28, t + 140, -20, t + 90, -12, t + 50]),
  ];
  if (o.fringe === 'left' || o.fringe === 'right') {
    const f = o.fringe === 'right' ? 1 : -1; // the side the hair falls to
    return [
      temple(-1), temple(1),
      lock(-f, [30, t + 34], [74, t + 60, 108, t + 130, 98, t + 236], [88, t + 196, 76, t + 160, 60, t + 130], [46, t + 100, 34, t + 70, 30, t + 34]),
      lock(f, [-30, t + 34], [50, t + 40, 118, t + 130, 96, t + 262], [88, t + 232, 78, t + 212, 64, t + 196], [40, t + 150, -10, t + 110, -30, t + 34]),
      lock(f, [-32, t + 36], [30, t + 60, 84, t + 150, 58, t + 276], [50, t + 240, 38, t + 212, 20, t + 190], [-4, t + 150, -32, t + 110, -32, t + 36]),
      lock(f, [-34, t + 40], [0, t + 80, 48, t + 160, 14, t + 256], [10, t + 220, -2, t + 188, -18, t + 164], [-32, t + 130, -40, t + 80, -34, t + 40]),
    ];
  }
  return [ // parted
    temple(-1), temple(1),
    lock(-1, [-6, t + 34], [54, t + 26, 118, t + 110, 90, t + 268], [84, t + 226, 72, t + 196, 54, t + 172], [32, t + 140, 4, t + 100, -6, t + 34]),
    lock(1, [6, t + 34], [70, t + 26, 126, t + 120, 99, t + 256], [92, t + 214, 76, t + 180, 56, t + 156], [34, t + 126, 12, t + 90, 6, t + 34]),
    lock(-1, [-6, t + 36], [34, t + 70, 78, t + 150, 46, t + 288], [44, t + 236, 30, t + 194, 10, t + 160], [2, t + 130, -10, t + 80, -6, t + 36]),
    lock(1, [6, t + 38], [32, t + 80, 62, t + 140, 58, t + 226], [46, t + 184, 28, t + 154, 14, t + 134], [6, t + 104, 4, t + 70, 6, t + 38]),
  ];
}

export function maleBack(ctx, o, col) {
  const t = maleTop(o), y = t + 330 + (o.hairLength - 0.4) * 70;
  path(ctx, (c) => {
    c.moveTo(-128, t + 160);
    c.bezierCurveTo(-134, t + 240, -122, y - 30, -104, y + 6);
    c.quadraticCurveTo(-98, y - 8, -94, y - 20); c.quadraticCurveTo(-86, y + 10, -66, y + 30);
    c.lineTo(66, y + 30);
    c.quadraticCurveTo(86, y + 10, 94, y - 20); c.quadraticCurveTo(98, y - 8, 104, y + 6);
    c.bezierCurveTo(122, y - 30, 134, t + 240, 128, t + 160);
    c.closePath();
  }, { fill: col.hairDeep, stroke: col.hairInk });
}

export function maleHairShadow(ctx, o, col) {
  ctx.translate(4, 11);
  path(ctx, mane(o), { fill: col.skinShade });
  for (const build of bangs(o)) path(ctx, build, { fill: col.skinShade });
}

export function maleHair(ctx, o, col) {
  const t = maleTop(o);
  // light from the upper left: the shape moved toward the light stays bright, the rest is shadow
  const solid = (build, dx, dy, dark = col.hairShade, width = 1.9) => {
    path(ctx, build, { fill: dark });
    clipped(ctx, build, () => { ctx.translate(dx, dy); path(ctx, build, { fill: col.hair }); });
    path(ctx, build, { stroke: col.hairInk, width });
  };
  solid(mane(o), -16, -13);
  clipped(ctx, mane(o), () => {
    path(ctx, shape(1, [-104, t + 236], [-96, t + 130, -60, t + 84, 0, t + 84], [60, t + 84, 96, t + 130, 104, t + 236], [122, t + 250], [118, t + 120, 70, t + 52, 0, t + 52], [-70, t + 52, -118, t + 120, -122, t + 250]), { fill: col.hairDeep }); // depth behind the front locks
    for (const d of [-1, 1]) for (const [x, y, a, b, w] of [[122, 100, 168, 76, 3.4], [124, 150, 184, 158, 4.2], [124, 196, 170, 226, 3.6], [122, 210, 144, 274, 2.6], [110, 60, 140, 62, 2]]) {
      pen(ctx, d, [18, t + 26, x * 0.62, t + 24 + y * 0.12, x, t + y * 0.7, a * wide(o, d), t + b], w, alpha(col.hairInk, 0.85), [0, 0]);
    }
  });
  for (const build of bangs(o)) solid(build, -7, -8);
  for (const build of bangs(o)) clipped(ctx, build, () => shine(ctx, o, col, t));
  // hairs that stand up at the crown
  for (const [d, x, y, a, b, w] of [[-1, 6, 14, 58, -26, 6], [1, 6, 14, 78, -16, 5], [1, 2, 12, 24, -24, 3.4]]) pen(ctx, d, [x, t + y, x + 6, t - 8, a * 0.6, t + b * 0.9, a, t + b + 8], w, col.hairInk, [0.9, 0]);
}

// Short slanted strokes of light on the bend of the locks.
function shine(ctx, o, col, t) {
  for (const [d, x, y, l, w] of [[-1, 72, 98, 30, 5], [-1, 60, 90, 22, 3], [-1, 86, 116, 18, 3], [1, 62, 84, 30, 5], [1, 78, 100, 24, 3.4], [1, 46, 82, 16, 2.6], [-1, 40, 88, 18, 3]]) {
    pen(ctx, d, [x - l * 0.42, t + y - l * 0.7, x - l * 0.1, t + y - l * 0.3, x + l * 0.1, t + y, x + l * 0.22, t + y + l * 0.4], w, alpha(col.hairLight, 0.85));
  }
}
