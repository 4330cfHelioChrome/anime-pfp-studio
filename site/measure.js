// Reads colors and proportions from an aligned square photo. Plain arithmetic: no trained model.
import { clamp, labToLch, lchToHex, rgbToLab } from './color.js';
import { LIMITS } from './options.js';

// Where the guide expects the face, as a share of the frame.
export const GUIDE = Object.freeze({
  eyeA: { x: 0.4, y: 0.47 },
  eyeB: { x: 0.6, y: 0.47 },
  mouth: { x: 0.5, y: 0.66 },
  chin: { x: 0.5, y: 0.79 },
});

// Lightness counts less than hue and chroma, because light and shadow change it on one surface.
const dist = (p, q) => Math.hypot(0.8 * (p[0] - q[0]), 2 * (p[1] - q[1]), 2 * (p[2] - q[2]));
const mid = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const median = (pixels) => [0, 1, 2].map((k) => mid(pixels.map((p) => p[k])));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const limit = (key, v) => Math.round(clamp(v, ...LIMITS[key]) * 100) / 100;

// Moving or turning the photo leaves empty corners. They take the color of the nearest photo pixel, first along columns, then along rows.
function fillEmpty(lab, w, h) {
  const run = (count, length, index) => {
    for (let a = 0; a < count; a++) {
      let first = 0;
      while (first < length && !lab[index(a, first)]) first++;
      if (first === length) continue;
      for (let b = 0, last = lab[index(a, first)]; b < length; b++) last = lab[index(a, b)] ??= last;
    }
  };
  run(w, h, (x, y) => y * w + x);
  run(h, w, (y, x) => y * w + x);
}

export function measure({ data, width: w, height: h }, points) {
  const px = {};
  for (const k of Object.keys(GUIDE)) px[k] = { x: points[k].x * w, y: points[k].y * h };
  const [left, right] = px.eyeA.x <= px.eyeB.x ? [px.eyeA, px.eyeB] : [px.eyeB, px.eyeA];
  const eye = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
  const iod = Math.hypot(right.x - left.x, right.y - left.y); // distance between the eyes
  const faceH = px.chin.y - eye.y;
  if (iod < w * 0.05 || px.mouth.y < eye.y + iod * 0.3 || px.chin.y < px.mouth.y + iod * 0.15) {
    return { character: {}, checks: [{ level: 'error', text: 'The points are out of order. Put them on both eyes, the mouth and the chin.' }] };
  }

  const lab = new Array(w * h);
  for (let i = 0; i < lab.length; i++) lab[i] = data[i * 4 + 3] > 200 ? rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) : null;
  if (!lab.some(Boolean)) return { character: {}, checks: [{ level: 'error', text: 'The photo is outside the frame. Use Reset alignment.' }] };
  fillEmpty(lab, w, h);
  const cx = (x) => clamp(Math.round(x), 0, w - 1);
  const cy = (y) => clamp(Math.round(y), 0, h - 1);
  const at = (x, y) => lab[cy(y) * w + cx(x)];
  const area = (x0, y0, x1, y1, keep = () => true) => {
    const out = [];
    for (let y = cy(y0); y <= cy(y1); y++) for (let x = cx(x0); x <= cx(x1); x++) if (keep(x, y)) out.push(lab[y * w + x]);
    return out;
  };
  const around = (x, y, r) => area(x - r, y - r, x + r, y + r);

  // Skin: both cheeks and the nose.
  const cheekY = eye.y + (px.mouth.y - eye.y) * 0.55;
  const cheekL = around(left.x, cheekY, iod * 0.12);
  const cheekR = around(right.x, cheekY, iod * 0.12);
  const skin = median([...cheekL, ...cheekR, ...around(eye.x, cheekY, iod * 0.08)]);

  // Background: grown inward from the upper edges of the frame.
  const edge = Math.max(1, Math.round(w * 0.03));
  const strips = [area(0, 0, edge, h * 0.4), area(0, 0, w, edge), area(w - edge, 0, w, h * 0.4)];
  const refs = strips.map(median);
  const spread = mean(strips.map((s, i) => mean(s.map((p) => dist(p, refs[i])))));
  const bg = new Uint8Array(w * h);
  const queue = [];
  const visit = (x, y, ref) => {
    const i = y * w + x;
    if (bg[i]) return;
    const d = dist(lab[i], refs[ref]);
    if (d < 0.11 && d < dist(lab[i], skin)) { // a light wall can be close to light skin
      bg[i] = 1;
      queue.push(i, ref);
    }
  };
  for (let y = 0; y < h * 0.4; y++) { visit(0, y, 0); visit(w - 1, y, 2); }
  for (let x = 0; x < w; x++) visit(x, 0, 1);
  for (let q = 0; q < queue.length; q += 2) {
    const x = queue[q] % w, y = (queue[q] / w) | 0, ref = queue[q + 1];
    if (x > 0) visit(x - 1, y, ref);
    if (x < w - 1) visit(x + 1, y, ref);
    if (y > 0) visit(x, y - 1, ref);
    if (y < h - 1) visit(x, y + 1, ref);
  }
  const isBg = (x, y) => bg[cy(y) * w + cx(x)] === 1;

  // Top of the head, then the hair color just under it.
  const browY = eye.y - iod * 0.45;
  const tops = [];
  for (let x = cx(eye.x - iod * 0.4); x <= cx(eye.x + iod * 0.4); x++) {
    let y = 0;
    while (y < browY && isBg(x, y)) y++;
    tops.push(y);
  }
  const top = mid(tops);
  let hair = median(area(eye.x - iod * 0.4, top + faceH * 0.05, eye.x + iod * 0.4, Math.max(top + faceH * 0.06, Math.min(top + faceH * 0.2, browY)), (x, y) => !isBg(x, y)).concat([at(eye.x, top + faceH * 0.08)]));
  const bald = dist(hair, skin) < 0.07;
  const isHair = (x, y) => {
    if (bald || isBg(x, y)) return false;
    const p = at(x, y), d = dist(p, hair);
    return d < 0.2 && d < dist(p, skin);
  };

  if (!bald) { // refine: the top alone is often a highlight
    const all = area(eye.x - iod * 1.3, top, eye.x + iod * 1.3, eye.y, isHair);
    if (all.length > 40) hair = median(all);
  }

  // Face width on two levels, searched from outside inward, because folds beside the nose can look like hair.
  // The wider side counts: on the other one, shadow can look like hair.
  const halfWidth = (y) => Math.max(...[-1, 1].map((dir) => {
    const near = Math.min(0.2, 0.75 * dist(refs[dir + 1], skin)); // stricter in front of a skin-colored wall
    let d = iod * 1.45, run = 0;
    while (d > iod * 0.5 && run < 3) {
      const x = eye.x + dir * d;
      run = !isBg(x, y) && !isHair(x, y) && dist(at(x, y), skin) < near ? run + 1 : 0;
      d--;
    }
    return d + run;
  }));
  const faceHalf = clamp(halfWidth(cheekY), iod * 0.8, iod * 1.4);
  const jawHalf = halfWidth(px.mouth.y);

  // Hairline: first hair above the brows, on five columns.
  const line = [-0.6, -0.3, 0, 0.3, 0.6].map((f) => {
    const x = eye.x + f * iod;
    let y = browY, run = 0;
    while (y > top && run < 3) { run = isHair(x, y) ? run + 1 : 0; y--; }
    return clamp((eye.y - y - run) / Math.max(1, eye.y - top), 0, 1);
  });
  const lineL = (line[0] + line[1]) / 2, lineR = (line[3] + line[4]) / 2, lineC = line[2];
  let fringe = 'full';
  if (bald) fringe = 'none';
  else if (lineC - Math.max(lineL, lineR) > 0.08) fringe = 'parted';
  else if (lineL - lineR > 0.1) fringe = 'right'; // forehead free on the left: hair falls to the right
  else if (lineR - lineL > 0.1) fringe = 'left';
  else if (Math.min(lineL, lineC, lineR) > 0.56) fringe = 'up';

  // Hair outline at the height of the temples: hair that continues outward from the face, upper quartile of the rows.
  // Hair in shadow can differ much from the hair color, so everything except background and skin counts.
  const isHead = (x, y) => !bald && x >= 0 && x < w && !isBg(x, y) && (isHair(x, y) || dist(at(x, y), skin) > 0.13);
  const side = (dir) => {
    const rows = [];
    for (let y = eye.y - iod * 0.6; y <= eye.y; y += 2) {
      let far = faceHalf * 0.9;
      for (let d = far; d < far + iod * 0.12 && d < faceHalf * 1.8; d++) if (isHead(eye.x + dir * d, y)) far = d;
      rows.push(far / faceHalf);
    }
    return rows.sort((a, b) => a - b)[Math.floor(rows.length * 0.75)];
  };

  // Hair length: how far down hair continues beside the face.
  let length = 0, gaps = 0;
  for (let t = 0.1; t <= 2.3 && gaps < 2 && eye.y + t * faceH < h; t += 0.1) {
    const y = eye.y + t * faceH;
    const share = Math.max(...[-1, 1].map((dir) => {
      let n = 0, hit = 0;
      for (let f = 0.7; f <= 1.35; f += 0.05) { n++; if (isHair(eye.x + dir * f * faceHalf, y)) hit++; }
      return hit / n;
    }));
    if (share > 0.25) { length = t; gaps = 0; } else gaps++;
  }

  // Iris: the most colorful half of the pixels near the eye points that are neither pupil nor reflection.
  const iris = [left, right].flatMap((p) => around(p.x, p.y, iod * 0.09)).filter((p) => p[0] > 0.2 && p[0] < 0.75 && dist(p, skin) > 0.1);
  iris.sort((a, b) => Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2]));
  const eyeColor = iris.length > 8 ? labToLch(median(iris.slice(0, iris.length >> 1))) : null;

  // Clothes: below the chin, without skin, background and long hair.
  const cloth = area(eye.x - iod * 1.3, px.chin.y + faceH * 0.5, eye.x + iod * 1.3, h - 1,
    (x, y) => !isBg(x, y) && dist(at(x, y), skin) > 0.12 && !(length > 1.2 && isHair(x, y)));

  // Measured colors, moved into the range where the drawing stays readable. Skin keeps its tone.
  const [sL, sC, sH] = labToLch(skin);
  const [hL, hC, hH] = labToLch(hair);
  const [bL, bC, bH] = labToLch(refs[1]);
  const character = {
    skin: lchToHex([clamp(sL + 0.05, 0.36, 0.92), clamp(sC, 0.03, 0.12), clamp(sH, 0.35, 1.45)]),
    backdrop: lchToHex(bC > 0.02 ? [clamp(bL, 0.55, 0.86), clamp(bC * 1.3, 0.05, 0.12), bH] : [0.82, 0.055, 4.4]),
    faceWidth: limit('faceWidth', 1 + (faceHalf / faceH / 0.62 - 1) * 0.6),
    jaw: limit('jaw', (jawHalf / faceHalf - 0.7) / 0.3),
    fringe,
    hairTop: limit('hairTop', (eye.y - top) / faceH),
    hairLeft: limit('hairLeft', side(-1)),
    hairRight: limit('hairRight', side(1)),
    hairLength: limit('hairLength', length),
  };
  if (!bald) character.hair = lchToHex([clamp(hL + 0.05, 0.27, 0.93), Math.min(hC * 1.35, 0.2), hH]);
  if (eyeColor) character.eyes = lchToHex([clamp(eyeColor[0] + 0.1, 0.45, 0.68), clamp(eyeColor[1] * 1.8, 0.03, 0.15), eyeColor[2]]);
  if (cloth.length > 40) {
    const [cL, cC, cH] = labToLch(median(cloth));
    character.clothes = lchToHex([clamp(cL, 0.27, 0.95), cC, cH]);
  }

  const checks = [];
  const warn = (bad, text) => { if (bad) checks.push({ level: 'warn', text }); };
  const bright = area(0, 0, w, h).map((p) => p[0]).sort((a, b) => a - b)[Math.floor(w * h * 0.95)];
  warn(bright < 0.45, 'The photo is very dark. Colors may be wrong.');
  warn(sC > 0.15 || sC < 0.012 || sH < 0.2 || sH > 1.75, 'The cheeks do not look like skin. Check the four points.');
  warn(spread > 0.09, 'The background is not plain. The hair outline may be wrong.');
  warn(Math.abs(median(cheekL)[0] - median(cheekR)[0]) > 0.13, 'One side of the face is in shadow. The skin color may be wrong.');
  warn(Math.abs(right.y - left.y) > iod * 0.15, 'The head is tilted. Use Rotate to level the eyes.');
  warn(top <= 2, 'The top of the hair is cut off or looks like the background. Zoom out.');
  warn(!bald && dist(hair, refs[1]) < 0.12, 'Hair and background have similar colors. Check the hair shape.');
  warn(!eyeColor, 'The eye color could not be read. Pick it by hand.');
  warn(cloth.length <= 40, 'No clothes are visible. Pick the color by hand.');
  return { character, checks };
}
