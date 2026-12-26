// The male character, drawn on its own construction. All lengths follow from "down", eye line to chin = 1:
// - face: half width 0.7, tapering from the cheek, turn beside the mouth, then about 40 degrees to a blunt chin
// - eyes 0.37 from the middle, twice as wide as high, flat; thick brows close above them
// - nose tip at 0.5 with a shadow on one side, mouth at 0.65, ears from the brow to the nose
// - hair: smooth round mass, 1.55 above the eye line, few flicks; the fringe is one mass with pointed ends
// - neck almost as wide as the jaw, sloping into broad shoulders
import { EYE, alpha, clipped, ellipse, lerp, mix, multiply, path, pen, shape } from './pen.js';

export function maleShape(o) {
  const w = 113 * o.faceWidth, down = 157 * o.faceLength;
  return {
    w, down, chin: EYE + down, cheek: EYE + down * 0.12, turnX: w * (0.7 + 0.08 * o.jaw), turnY: EYE + down * (0.64 + 0.04 * o.jaw), tip: 11 + 10 * o.jaw,
    bend: 0.26, reach: 0.5, nose: EYE + down * 0.5, mouth: EYE + down * 0.66, eyeX: 59 * o.faceWidth,
  };
}

/* ---------- face ---------- */
export function maleEars(ctx, col, f) {
  for (const d of [-1, 1]) {
    const x = f.w - 3, y = EYE;
    path(ctx, shape(d, [x - 4, y - 14], [x + 8, y - 38, x + 32, y - 40, x + 32, y - 14], [x + 32, y + 8, x + 22, y + 30, x + 14, y + 48], [x + 9, y + 60, x - 2, y + 60, x - 10, y + 50]), { fill: col.skin, stroke: col.ink, width: 1.9 });
    path(ctx, shape(d, [x + 2, y - 8], [x + 12, y - 28, x + 26, y - 26, x + 24, y - 8], [x + 22, y + 10, x + 14, y + 22, x + 6, y + 36], [x + 10, y + 16, x + 14, y + 4, x + 2, y - 8]), { fill: col.skinDeep });
    pen(ctx, d, [x + 5, y - 12, x + 12, y - 26, x + 24, y - 26, x + 24, y - 10], 1.5, col.ink);
  }
}

const EYES = { // h: opening, lift: outer corner, iris: size
  round: { h: 1.3, lift: 0, iris: 0.56 },
  sharp: { h: 1.04, lift: 4, iris: 0.52 },
  droopy: { h: 1.08, lift: -4, iris: 0.53 },
  narrow: { h: 0.76, lift: 2, iris: 0.5 },
};
export function maleEye(ctx, o, col, d, f, mood, closed, overlay, iris) {
  const e = EYES[o.eyeShape], h = e.h * (mood.open || 1), L = -e.lift, k = o.eyeSize * 1.06;
  ctx.save();
  ctx.translate(d * f.eyeX, EYE);
  ctx.scale(k, k);
  if (closed) {
    pen(ctx, d, [-27, 8, -12, -3, 16, -5, 38, 5], 5, col.lash, [0.2, 0.3]);
    pen(ctx, d, [-16, -8, 0, -13, 16, -12, 30, -6], 1.1, col.skinDeep);
    ctx.restore();
    return;
  }
  const top = -14 * h, low = 11;
  if (!overlay) {
    const white = shape(d, [-27, 9], [-20, top + 4, -8, top, 6, top], [20, top, 30, -9 * h + L, 36, -3 + L], [31, 5, 22, low, 8, low], [-6, low + 1, -18, low + 1, -27, 9]);
    path(ctx, white, { fill: '#ffffff' });
    clipped(ctx, white, () => {
      ctx.save();
      ctx.translate(d * 3, 33.5 * e.iris + (0.5 - h) * 1.5 - 31.5);
      iris(ctx, o, e.iris, true);
      ctx.restore();
      path(ctx, shape(d, [-34, -30], [44, -30], [44, 2 + L], [24, top + 6, -10, top + 6, -34, 12]), { fill: 'rgba(50,40,80,.28)' }); // shadow of the lid
    });
    pen(ctx, d, [-4, low + 1, 8, low + 2, 22, low + 0.5, 32, 4], 1.5, alpha(col.lash, 0.85), [0, 0.3]);
  }
  // lash line: thin at the nose, heavier outside, a short wing
  path(ctx, shape(d, [-31, 13], [-23, top + 1, -10, top - 4, 6, top - 5], [22, top - 5, 32, -11 * h + L - 3, 45, -9 + L], [41, -5 + L, 39, -2 + L, 36, L], [30, -8 * h + L, 20, top + 2.5, 6, top + 1.5], [-9, top + 1.5, -20, top + 6, -31, 13]), { fill: col.lash });
  pen(ctx, d, [-15, top - 5, -2, top - 10, 16, top - 10, 33, top - 1 + L], 1.2, mix(col.skinDeep, col.lash, 0.35));
  ctx.restore();
}

export function maleBrow(ctx, o, col, d, f, mood) {
  const x = f.eyeX, y = EYE - 6 - 14 * (o.eyeSize - 1) + mood.brow * 0.5, t = mood.tilt * 0.9;
  path(ctx, shape(d, [x - 31, y - 18 + t], [x - 32, y - 28 + t], [x - 14, y - 32 + t * 0.4, x + 4, y - 36, x + 18, y - 36], [x + 30, y - 35, x + 39, y - 30, x + 47, y - 22], [x + 36, y - 27, x + 27, y - 28.5, x + 17, y - 28], [x + 2, y - 27, x - 14, y - 22 + t * 0.6, x - 31, y - 18 + t]), { fill: o.fringe === 'none' ? '#3f2d2a' : mix(col.hairInk, col.hair, 0.15) });
}

export function maleNose(ctx, col, f) {
  const u = f.down / 178, y = (v) => EYE + v * u;
  path(ctx, shape(1, [-2, y(20)], [-5, y(40), -9, y(56), -15, y(70)], [-12, y(80), -4, y(86), 2, y(90)], [1, y(66), 0, y(42), -2, y(20)]), { fill: col.skinShade });
  pen(ctx, 1, [0, y(50), 1, y(66), 3, y(80), 2, y(90)], 1.5, col.ink, [0, 0.6]);
  pen(ctx, 1, [3, y(90), 0, y(91.5), -4, y(90), -7, y(87)], 1.6, col.ink, [0.8, 0]);
  pen(ctx, 1, [11, y(88), 13, y(86.5), 15, y(86.5), 17, y(87.5)], 1.4, col.ink, [0.4, 0]);
}

export function maleMouth(ctx, o, col, f) {
  const y = f.mouth, ink = mix(col.ink, '#5a2430', 0.2), low = o.expression === 'happy' ? 27 : o.expression === 'wink' || o.expression === 'surprised' ? 21 : 13;
  const open = (w, h) => {
    const build = shape(1, [-w, y - 3], [-w * 0.4, y, w * 0.4, y, w, y - 5], [w * 0.75, y + h * 0.8, w * 0.35, y + h, 0, y + h], [-w * 0.35, y + h, -w * 0.75, y + h * 0.8, -w, y - 3]);
    path(ctx, build, { fill: '#7c2c3a' });
    clipped(ctx, build, () => {
      path(ctx, shape(1, [-w, y - 8], [w, y - 8], [w, y + 3], [w * 0.3, y + 5, -w * 0.3, y + 5, -w, y + 3]), { fill: '#ffffff' });
      path(ctx, ellipse(0, y + h, w * 0.6, h * 0.34), { fill: '#cf6a74' });
    });
    path(ctx, build, { stroke: ink, width: 1.6 });
  };
  if (o.expression === 'happy') open(28, 18);
  else if (o.expression === 'wink') open(23, 12);
  else if (o.expression === 'surprised') path(ctx, ellipse(0, y + 3, 9, 7), { fill: '#7c2c3a', stroke: ink, width: 1.6 });
  else {
    const [a, b] = { smile: [-4, 3], serious: [3, -2], neutral: [0, 0.6] }[o.expression];
    pen(ctx, 1, [-26, y + a * 0.6, -10, y + b, 10, y + b, 28, y + a], 2, ink, [0.35, 0.35]);
    for (const [d, x] of [[-1, 26], [1, 28]]) pen(ctx, d, [x - 6, y + a * 0.6 + 0.6, x - 3, y + a * 0.8, x, y + a - 0.6, x + 2, y + a - 2], 2.4, ink, [0.3, 0.3]);
  }
  pen(ctx, 1, [-11, y + low, -4, y + low + 2.6, 4, y + low + 2.6, 11, y + low], 2.2, col.skinShade);
}

/* ---------- hair ---------- */
const maleTop = () => EYE - 260; // the hair is drawn at this height and stretched to its real one
export function onHead(ctx, o) {
  const k = 0.94 * (0.7 + (0.3 * o.hairTop) / 1.15);
  ctx.translate(0, EYE * (1 - k));
  ctx.scale(1, k);
}
const longer = (o) => Math.max(0, o.hairLength - 0.4);

// The fringe: where the hair parts, and for each side the ends and the gaps between them, from the part to the temple.
function fringe(o) {
  const swept = (f) => ({ part: -48 * f, sides: [
    [f, [[-54, 104], [-34, 234], [-10, 188], [4, 277], [30, 200], [42, 250], [62, 184], [78, 254], [92, 200], [105, 296]]],
    [-f, [[62, 104], [84, 244], [94, 190], [107, 292]]],
  ] });
  return {
    parted: { part: -14, sides: [
      [1, [[-14, 104], [2, 275], [24, 192], [34, 244], [56, 182], [76, 252], [90, 198], [105, 296]]],
      [-1, [[30, 104], [58, 232], [68, 178], [84, 253], [95, 198], [107, 292]]],
    ] },
    full: { part: -6, sides: [
      [1, [[-14, 206], [2, 274], [26, 190], [34, 250], [56, 184], [74, 258], [91, 198], [105, 296]]],
      [-1, [[4, 206], [28, 258], [42, 188], [62, 246], [78, 182], [90, 258], [99, 206], [108, 292]]],
    ] },
    right: swept(1), left: swept(-1),
    up: { part: 10, sides: [[1, [[98, 150], [107, 290]]], [-1, [[98, 150], [107, 290]]]] },
  }[o.fringe];
}
// Edge of one side: every end is a curved blade, bulging away from the part.
function edge(c, d, pts, t) {
  for (let i = 1; i < pts.length; i += 2) {
    const [ax, ay] = pts[i - 1], [x, y] = pts[i], [bx, by] = pts[i + 1] || [122, 190];
    c.bezierCurveTo(d * (ax - 1), t + lerp(ay, y, 0.4), d * (lerp(ax, x, 0.4) + 5), t + lerp(ay, y, 0.76), d * x, t + y); // the ends hook back toward the part
    c.bezierCurveTo(d * (lerp(x, bx, 0.62) + 3), t + lerp(y, by, 0.24), d * (bx + 1), t + lerp(y, by, 0.6), d * bx, t + by);
  }
}
const fringeShape = (o, [d, pts], part, t) => (c) => {
  c.moveTo(part, t + 30);
  c.quadraticCurveTo(lerp(part, d * pts[0][0], 0.6), t + lerp(30, pts[0][1], 0.5), d * pts[0][0], t + pts[0][1]);
  edge(c, d, pts, t);
  c.bezierCurveTo(d * 124, t + 120, d * 92, t + 40, part, t + 30);
  c.closePath();
};

// The mass of hair. Few flicks, different on both sides.
function mass(o) {
  const t = maleTop(o), p = fringe(o).part, l = longer(o) * 40;
  const wide = (d) => 1 + ((d < 0 ? o.hairLeft : o.hairRight) - 1.22) * 0.35;
  const right = [
    [[60, -6], [112, 14], [140, 54]],
    [[152, 72], [168, 84], [193, 84]], [[182, 96], [172, 101], [161, 102]],
    [[174, 128], [184, 146], [201, 156]], [[189, 162], [179, 162], [171, 159]],
    [[175, 184], [180, 206], [192, 224]], [[180, 225], [171, 219], [165, 210]],
    [[166, 236], [163, 262], [155, 286 + l]], [[152, 264], [149, 250], [142, 238]],
    [[132, 246], [122, 244], [115, 238]], [[113, 262], [109, 282], [103, 302 + l * 0.5]], [[99, 276], [99, 254], [98, 226]],
  ];
  const left = [
    [[-56, -4], [-104, 10], [-134, 50]],
    [[-146, 68], [-160, 82], [-182, 90]], [[-174, 98], [-166, 102], [-158, 103]],
    [[-170, 132], [-174, 156], [-173, 178]], [[-176, 196], [-184, 208], [-198, 214]], [[-186, 219], [-175, 217], [-167, 209]],
    [[-169, 234], [-170, 256], [-164, 280 + l]], [[-154, 264], [-150, 250], [-145, 234]],
    [[-140, 252], [-132, 262], [-122, 268]], [[-122, 256], [-120, 246], [-115, 238]], [[-113, 262], [-109, 282], [-103, 302 + l * 0.5]], [[-99, 276], [-99, 254], [-98, 226]],
  ];
  const at = (k) => ([x, y]) => [x * k, t + y];
  return (c) => {
    const start = [p, t + 9], line = o.fringe === 'up' ? 122 : 148;
    c.moveTo(...start);
    for (const s of right) c.bezierCurveTo(...s.map(at(wide(1))).flat());
    c.bezierCurveTo(98 * wide(1), t + 176, 78, t + line, 0, t + line);
    const L = left.map((s) => s.map(at(wide(-1))));
    c.bezierCurveTo(-78, t + line, -98 * wide(-1), t + 176, ...L[L.length - 1][2]);
    for (let i = L.length - 1; i >= 0; i--) c.bezierCurveTo(...L[i][1], ...L[i][0], ...(i ? L[i - 1][2] : start));
    c.closePath();
  };
}

// Hair behind the neck: short hair ends behind the ears, longer hair falls to the shoulders.
export function maleBack(ctx, o, col) {
  const t = maleTop(o), y = t + 292 + longer(o) * 170, w = 118 + Math.min(1, longer(o) * 1.6) * 32;
  const build = (c) => {
    c.moveTo(-140, t + 130);
    c.bezierCurveTo(-154, t + 210, -w - 4, y - 60, -w - 8, y + 4);
    for (const [x, v, nx, nv] of [[-w + 22, 34, -w + 30, -8], [-w + 58, 44, -40, 0], [w - 62, 40, w - 40, -4], [w - 20, 30, w - 12, -12]]) { c.quadraticCurveTo(x - 22, y + v - 14, x, y + v); c.quadraticCurveTo(nx - 2, y + v - 12, nx, y + nv); }
    c.quadraticCurveTo(w - 6, y - 6, w + 8, y + 4);
    c.bezierCurveTo(w + 4, y - 60, 154, t + 210, 140, t + 130);
    c.closePath();
  };
  path(ctx, build, { fill: col.hairDeep, stroke: col.hairInk });
  if (longer(o) > 0.3) clipped(ctx, build, () => { for (const d of [-1, 1]) for (const x of [84, 104, 122, 138]) pen(ctx, d, [x + 8, t + 230, x - 4, t + 320, x + 4, y - 60, x + 6, y + 10], 6, alpha(col.hairShade, 0.8)); });
}
// Long hair: a lock over each shoulder, drawn after the clothes.
export function maleLocks(ctx, o, col) {
  if (longer(o) < 0.75) return;
  const t = maleTop(o), y = t + 292 + longer(o) * 170;
  for (const d of [-1, 1]) {
    const build = shape(d, [98, t + 200], [92, t + 290, 78, y - 90, 104, y + 10], [116, y - 20, 122, y - 34, 126, y - 40], [128, y - 20, 136, y - 2, 148, y + 6], [176, y - 80, 142, t + 300, 150, t + 200]);
    path(ctx, build, { fill: col.hair, stroke: col.hairInk });
    clipped(ctx, build, () => {
      path(ctx, shape(d, [146, t + 200], [136, t + 300, 140, y - 80, 150, y + 6], [180, y], [180, t + 200]), { fill: col.hairShade });
      for (const x of [108, 122, 136]) pen(ctx, d, [x + 2, t + 220, x - 4, t + 320, x - 2, y - 80, x + 4, y - 20], 1.5, col.hairInk);
    });
  }
}

export function maleHairShadow(ctx, o, col) {
  const t = maleTop(o), { part, sides } = fringe(o);
  onHead(ctx, o);
  ctx.translate(3, 9);
  path(ctx, mass(o), { fill: col.skinShade });
  for (const s of sides) path(ctx, fringeShape(o, s, part, t), { fill: col.skinShade });
}

export function maleHair(ctx, o, col) {
  const t = maleTop(o), { part, sides } = fringe(o), whole = mass(o), up = o.fringe === 'up';
  path(ctx, whole, { fill: col.hair });
  clipped(ctx, whole, () => {
    // shadow away from the light, and the dark inside of the hair above the forehead
    path(ctx, shape(1, [122, t + 26], [152, t + 90, 158, t + 160, 140, t + 300], [230, t + 300], [230, t + 26]), { fill: col.hairShade });
    path(ctx, shape(-1, [176, t + 110], [166, t + 170, 158, t + 220, 134, t + 300], [230, t + 300], [230, t + 110]), { fill: col.hairShade });
    if (!up) path(ctx, shape(1, [-104, t + 236], [-96, t + 100], [part, t + 30], [96, t + 100], [104, t + 236], [60, t + 160], [-60, t + 160]), { fill: col.hairDeep });
    // long lines from the crown to the flicks
    for (const [d, x, y, w] of [[1, 160, 102, 3], [1, 171, 159, 3], [1, 165, 210, 3.4], [1, 142, 238, 3.2], [1, 128, 243, 2], [-1, 158, 103, 2.6], [-1, 167, 209, 3.4], [-1, 146, 236, 3], [-1, 130, 262, 2.2]]) {
      pen(ctx, d, [x, t + y, x - 8, t + y * 0.62, x * 0.74, t + 30 + y * 0.14, d * part + (x - d * part) * 0.3, t + 26], w, col.hairInk, [0.9, 0]);
    }
  });
  path(ctx, whole, { stroke: col.hairInk, width: 2 });

  if (up) { // combed back: lines rise from the hairline
    clipped(ctx, whole, () => {
      for (const x of [-92, -66, -40, -16, 12, 36, 62, 90]) {
        const y = t + 124 + (x / 98) ** 2 * 40;
        pen(ctx, 1, [x + 7, y, x * 1.02 + 7, t + 88, x * 0.8 + 6, t + 50, x * 0.45 + 8, t + 22], 11, col.hairShade, [0.8, 0]);
        pen(ctx, 1, [x, y, x * 1.02, t + 88, x * 0.8, t + 50, x * 0.45 + 4, t + 20], 2.2, col.hairInk, [0.9, 0]);
      }
    });
    for (const [x, y, w] of [[26, 214, 5], [14, 186, 3]]) pen(ctx, 1, [x - 16, t + 112, x + 6, t + 130, x + 12, t + y - 40, x, t + y], w, col.hairInk, [0.9, 0]);
  }
  for (const side of sides) {
    const [d, pts] = side, build = fringeShape(o, side, part, t);
    path(ctx, build, { fill: col.hair });
    clipped(ctx, build, () => {
      for (let i = 2; i < pts.length; i += 2) { // every gap continues as a line toward the part, with a shadow beside it
        const [x, y] = pts[i], q = d * part;
        const root = lerp(q, x, 0.22), curve = (a, stop) => [x + a, t + y + 4, x + 3 + a, t + y - 46, lerp(root, x, 0.86) + a * 0.6 + 8, t + stop + 34, lerp(root, x, stop > 60 ? 0.7 : 0), t + stop];
        pen(ctx, d, curve(7, 76), 14, col.hairShade);
        pen(ctx, d, curve(0, 34), 2.6, col.hairInk, [0.8, 0]);
        const [ex, ey] = pts[i + 1];
        pen(ctx, d, [ex + 1, t + ey - 16, ex + 8, t + ey - 60, ex + 6, t + ey - 116, lerp(q, ex, 0.72), t + 78], 1.3, col.hairInk);
      }
    });
    // outline only along the ends: the mass itself has no border toward the crown
    path(ctx, (c) => { c.moveTo(d * pts[0][0], t + pts[0][1]); edge(c, d, pts.slice(0), t); }, { stroke: col.hairInk, width: 1.9 });
    if (!up && pts[0][1] < 150) pen(ctx, 1, [part, t + 12, lerp(part, d * pts[0][0], 0.3), t + 40, d * pts[0][0], t + 74, d * pts[0][0], t + pts[0][1] + 2], 2.4, col.hairInk, [0.4, 0.8]);
  }
  // light: groups of thin strokes on the bend
  clipped(ctx, whole, () => light(ctx, col, t, -1));
  for (const side of sides) clipped(ctx, fringeShape(o, side, part, t), () => light(ctx, col, t, side[0]));
  // two hairs at the part
  pen(ctx, 1, [part, t + 12, part + 10, t - 10, part + 44, t - 18, part + 74, t - 2], 4, col.hairInk, [0.8, 0]);
  pen(ctx, 1, [part, t + 12, part - 10, t - 4, part - 26, t - 8, part - 42, t + 2], 3, col.hairInk, [0.8, 0]);
}
function light(ctx, col, t, side) {
  for (const [d, x, y, l] of [[-1, 104, 92, 40], [-1, 96, 86, 30], [-1, 112, 104, 26], [-1, 66, 92, 26], [1, 72, 84, 42], [1, 82, 92, 34], [1, 92, 104, 26], [1, 40, 84, 24], [1, 48, 92, 18]]) {
    if (d === side) pen(ctx, d, [x - l * 0.32, t + y - l * 0.5, x - l * 0.08, t + y - l * 0.24, x + l * 0.08, t + y + l * 0.1, x + l * 0.16, t + y + l * 0.5], 3.2, alpha(col.hairLight, 0.85));
  }
}

/* ---------- body: y is measured from the chin ---------- */
export function maleBody(ctx, o, col, f, light, shift) {
  const base = o.clothes, bright = light(base) > 0.7, n = 61 + 7 * o.jaw;
  const shade = multiply(base, bright ? '#cfd0e8' : '#a098c0'), deep = multiply(base, bright ? '#a9acd0' : '#6f688e'), ink = mix(multiply(base, '#5c5570'), '#1c1626', bright ? 0.45 : 0.65);
  ctx.save();
  ctx.translate(0, f.chin);
  if (o.outfit === 'hoodie') path(ctx, shape(1, [-150, 90], [-150, 18, -96, -4, -n, -6], [n, -6], [96, -4, 150, 18, 150, 90]), { fill: deep, stroke: ink });
  const neck = shape(1, [-n, -90], [-n + 2, -30, -n, 10, -n - 8, 30], [-n - 34, 52, -150, 66, -190, 78], [-190, 180], [190, 180], [190, 78], [150, 66, n + 34, 52, n + 8, 30], [n, 10, n - 2, -30, n, -90]);
  path(ctx, neck, { fill: col.skin, stroke: col.ink, width: 1.9 });
  clipped(ctx, neck, () => path(ctx, shape(1, [-90, -90], [90, -90], [n + 2, 6], [44, 34, 22, 44, 6, 62], [-6, 40, -34, 30, -n - 2, 2]), { fill: col.skinDeep }));
  for (const d of [-1, 1]) {
    pen(ctx, d, [n - 8, 22, n - 20, 48, 30, 78, 12, 96], 2.4, col.skinDeep, [0.2, 0.4]); // neck muscle
    pen(ctx, d, [16, 100, 40, 90, 70, 90, 116, 76], 2.2, col.skinDeep, [0.7, 0]); // collarbone
  }
  const deepV = o.outfit === 'shirt' || o.outfit === 'jacket', y0 = { sweater: 78, tee: 92, hoodie: 100 }[o.outfit];
  // torso: slope of the neck muscle, then the round of the shoulder
  const torso = shape(1, [n + 14, 34], [n + 46, 54, 170, 64, 222, 78], [268, 90, 292, 116, 302, 180], [-302, 180], [-292, 116, -268, 90, -222, 78], [-170, 64, -n - 46, 54, -n - 14, 34], ...(deepV ? [[0, 170]] : [[-n + 4, y0 - 8, -30, y0, 0, y0], [30, y0, n - 4, y0 - 8, n + 14, 34]]));
  const folds = (fill) => {
    for (const d of [-1, 1]) {
      path(ctx, shape(d, [252, 84], [226, 112, 222, 140, 232, 190], [330, 190], [330, 84]), { fill });
      path(ctx, shape(d, [150, 66], [138, 96, 112, 124, 84, 146], [124, 132, 152, 104, 164, 70]), { fill });
      pen(ctx, d, [226, 104, 212, 126, 210, 150, 216, 180], 1.8, ink, [0, 0.6]);
    }
  };
  path(ctx, torso, { fill: o.outfit === 'jacket' ? '#fbfaff' : base, stroke: ink, width: 2 });
  if (o.outfit !== 'jacket') clipped(ctx, torso, () => folds(shade));

  if (o.outfit === 'sweater' || o.outfit === 'tee') {
    const h = o.outfit === 'sweater' ? 18 : 9;
    const collar = shape(1, [-n - 14, 33], [-n + 4, y0 - 8, -30, y0, 0, y0], [30, y0, n - 4, y0 - 8, n + 14, 33], [n + 16 + h, 40], [n + 2, y0 + h - 6, 34, y0 + h, 0, y0 + h], [-34, y0 + h, -n - 2, y0 + h - 6, -n - 16 - h, 40], [-n - 14, 33]);
    path(ctx, collar, { fill: o.outfit === 'sweater' ? base : shade, stroke: ink });
    if (o.outfit === 'sweater') clipped(ctx, collar, () => { for (let i = -13; i <= 13; i++) { const a = (i / 13) * 1.45, x = Math.sin(a) * (n + 16), y = 33 + Math.cos(a) * (y0 - 36); path(ctx, shape(1, [x * 0.92, y - 3], [x * 1.12, y + 26]), { stroke: shade, width: 2.4 }); } });
  } else if (o.outfit === 'hoodie') {
    for (const d of [-1, 1]) {
      const flap = shape(d, [n + 2, 18], [n + 60, 12, 160, 44, 148, 82], [124, 116, 50, 118, 0, 150], [12, 112, n + 4, 84, n + 2, 18]);
      path(ctx, flap, { fill: base, stroke: ink });
      clipped(ctx, flap, () => path(ctx, shape(d, [n + 2, 10], [n + 30, 62, 74, 104, 4, 142], [-10, 160], [30, 40]), { fill: shade }));
      for (const [w, c] of [[6, ink], [3.4, bright ? shade : '#e9e6f4']]) path(ctx, shape(d, [38, 122], [46, 146, 42, 190]), { stroke: c, width: w });
    }
  } else {
    const coat = o.outfit === 'jacket', cloth = coat ? '#fbfaff' : base, fold = coat ? '#cfcfe6' : shade;
    if (coat) for (const d of [-1, 1]) {
      const front = shape(d, [n + 16, 34], [n + 48, 54, 170, 64, 222, 78], [268, 90, 292, 116, 302, 190], [40, 190], [56, 140, n + 6, 90, n + 16, 34]);
      path(ctx, front, { fill: base, stroke: ink, width: 2 });
      clipped(ctx, front, () => folds(shade));
      path(ctx, shape(d, [n + 14, 30], [n + 44, 44], [138, 112], [112, 118], [122, 136], [58, 190], [36, 190], [62, 140, n + 4, 90, n + 14, 30]), { fill: mix(base, '#ffffff', 0.1), stroke: ink });
    }
    for (const d of [-1, 1]) { // open collar with sharp points
      const wing = shape(d, [n + 2, 8], [n + 20, 20], [n + 34, 56, n + 30, 92, n + 6, 128], [44, 112, 22, 118, 4, 134], [30, 104, n + 6, 60, n + 2, 8]);
      path(ctx, wing, { fill: cloth, stroke: ink });
      clipped(ctx, wing, () => path(ctx, shape(d, [n, 0], [n + 16, 56, 50, 96, 4, 134], [-6, 120], [40, 20]), { fill: fold }));
    }
    if (coat) {
      const tie = shift(o.eyes, -0.14, 0.7), dark = shift(o.eyes, -0.26, 0.7);
      path(ctx, shape(1, [-9, 140], [9, 140], [20, 200], [-20, 200]), { fill: tie, stroke: ink });
      path(ctx, shape(1, [1, 140], [9, 140], [20, 200], [5, 200]), { fill: dark });
      path(ctx, shape(1, [-14, 120], [14, 120], [9, 143], [-9, 143], [-14, 120]), { fill: tie, stroke: ink });
    } else path(ctx, shape(1, [0, 138], [-3, 160, -2, 190]), { stroke: ink });
  }
  ctx.restore();
}
