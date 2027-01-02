// The painted style: recolors finished portraits (site/parts) by plain calculation.
// Each portrait has a mask: red = hair, green = irises (above LOW) or clothes (below LOW), blue = skin.
// Pixels outside every mask (lashes, whites of the eyes, mouth) keep their color.
import { background, glasses } from './draw.js';
import { clamp, hexToLch, lchToHex } from './color.js';
import { baseOf } from './options.js';
import { EYE, ellipse, lerp, mix, multiply, path, pen } from './pen.js';

export const SIZE = 1024;
const LOW = 590;
// Where things are in the portraits. eyes: x, y, outer side; shapes: tilt, opening; drawn: the expression of the portrait.
const RIGS = {
  female: { skin: [251, 236, 228], eyes: [[412, 403, -1], [611, 403, 1]], mouth: [512, 533], wide: 1, drawn: 'smile', blush: true,
    shapes: { round: [0, 1], sharp: [-0.09, 0.93], droopy: [0.1, 0.97], narrow: [-0.03, 0.8] } },
  male: { skin: [251, 236, 228], eyes: [[416, 393, -1], [608, 393, 1]], mouth: [512, 550], wide: 1.2, drawn: 'neutral', blush: false,
    shapes: { round: [0.03, 1.16], sharp: [0, 1], droopy: [0.1, 1.03], narrow: [-0.02, 0.82] } },
};
const rigOf = (o) => RIGS[o.type === 'male' ? 'male' : 'female'];

export const isPainted = (o) => o.style !== 'drawn';
export const CUTS = { female: ['long', 'bob', 'twin'], male: ['short', 'wolf'] };
export function cutOf(o) { // the chosen cut, or the one nearest to the measured length
  const male = o.type === 'male';
  if (CUTS[male ? 'male' : 'female'].includes(o.hairCut)) return o.hairCut;
  return male ? (o.hairLength > 0.62 ? 'wolf' : 'short') : o.hairLength > 1.4 ? 'long' : 'bob';
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Color for each of 256 brightness steps. ref: brightness of the plain, unshaded area.
function ramp(at) {
  const table = new Uint8Array(768);
  for (let i = 0; i < 256; i++) table.set(rgb(lchToHex(at(i / 255))), i * 3);
  return table;
}
function materialRamp(hex, ref, gloss) {
  const [L, C, H] = hexToLch(hex), dark = 1 - L;
  return ramp((l) => {
    if (l <= ref) { const t = l / ref; return [L * t ** (1.15 + dark * 0.5) + 0.02 * (1 - t), C * (1 + t * (1 - t)), H]; }
    const t = (l - ref) / (1 - ref);
    return [lerp(L, Math.min(Math.max(0.99, L), L + Math.max(0.03, 0.1 + gloss * dark)), t), C * (1 - (gloss > 0 ? 0.45 : 0.05) * t), H];
  });
}
function irisRamp(hex) {
  const [L, C, H] = hexToLch(hex), mid = clamp(L, 0.35, 0.75);
  return ramp((l) => (l < 0.42 ? [lerp(0.16, mid, l / 0.42), C * lerp(0.6, 1.1, l / 0.42), H] : [lerp(mid, 0.97, (l - 0.42) / 0.58), C * (1 - ((l - 0.42) / 0.58) ** 2), H]));
}

// art, mask and the result: RGBA bytes, SIZE x SIZE.
export function recolor(art, mask, o) {
  const out = new Uint8ClampedArray(art), rig = rigOf(o), [mx, my] = rig.mouth;
  const hair = materialRamp(o.hair, 0.9, 0.45), cloth = materialRamp(o.clothes, 0.95, -0.12), iris = irisRamp(o.eyes), skin = rgb(o.skin);
  for (let i = 0, p = 0; i < art.length; i += 4, p++) {
    if (!art[i + 3]) continue;
    const h = mask[i] / 255, g = mask[i + 1] / 255, s = mask[i + 2] / 255;
    if (h + g + s === 0) continue;
    const l = Math.round(0.299 * art[i] + 0.587 * art[i + 1] + 0.114 * art[i + 2]) * 3, small = p < LOW * SIZE ? iris : cloth;
    const keep = Math.max(0, 1 - h - g - s), sum = h + g + s + keep;
    for (let c = 0; c < 3; c++) {
      const v = art[i + c];
      out[i + c] = (h * hair[l + c] + g * small[l + c] + s * Math.min(255, (v * skin[c]) / rig.skin[c]) + keep * v) / sum;
    }
  }
  if (o.blush !== rig.blush) for (const [x, y, side] of rig.eyes) {
    if (rig.blush) patch(out, [x + side * 8, y + 52], 74, 34, (px, py, c) => skin[c], { mask });
    else patch(out, [x + side * 6, y + 62], 62, 30, (px, py, c) => skin[c] * [1, 0.8, 0.8][c], { mask, edge: 1, strength: 0.45 });
  }
  if (o.expression !== rig.drawn) patch(out, rig.mouth, Math.round(54 * rig.wide), 22, (px, py, c) => lerp(out[((my - 28) * SIZE + px) * 4 + c], out[((my + 27) * SIZE + px) * 4 + c], (py - my + 28) / 55));
  reshapeEyes(out, o);
  return out;
}

// Fill a soft ellipse; with a mask only its skin.
function patch(out, [x, y], rx, ry, color, { mask, edge = 3, strength = 1 } = {}) {
  for (let py = y - ry; py <= y + ry; py++) for (let px = x - rx; px <= x + rx; px++) {
    const i = (py * SIZE + px) * 4, r = ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2;
    const a = clamp((1 - r) * edge, 0, 1) * strength * (mask ? mask[i + 2] / 255 : 1);
    if (a) for (let c = 0; c < 3; c++) out[i + c] = lerp(out[i + c], color(px, py, c), a);
  }
}

// Scale, open and tilt the area of each eye; the change fades out toward the edge.
function reshapeEyes(out, o) {
  const rig = rigOf(o), [tilt, open] = rig.shapes[o.eyeShape], scale = 1 + (o.eyeSize - 1) * 0.6 + (o.expression === 'surprised' ? 0.06 : 0);
  if (!tilt && open === 1 && scale === 1) return;
  const from = out.slice(), RX = 98, RY = 78;
  for (const [x, y, side] of rig.eyes) for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) {
    const r = (dx / RX) ** 2 + (dy / RY) ** 2;
    if (r >= 1) continue;
    const w = (1 - r * r) ** 2, a = -tilt * side * w;
    const sx = x + (dx * Math.cos(a) - dy * Math.sin(a)) / lerp(1, scale, w), sy = y + (dx * Math.sin(a) + dy * Math.cos(a)) / lerp(1, scale * open, w);
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0, i = (y0 * SIZE + x0) * 4, j = ((y + dy) * SIZE + x + dx) * 4;
    for (let c = 0; c < 4; c++) out[j + c] = lerp(lerp(from[i + c], from[i + 4 + c], fx), lerp(from[i + SIZE * 4 + c], from[i + SIZE * 4 + 4 + c], fx), fy);
  }
}

function mouth(ctx, o) {
  const rig = rigOf(o), x = 0, y = 0, ink = mix(multiply(o.skin, '#6a3038'), '#2a1018', 0.35), line = (p, w) => pen(ctx, 1, p, w, ink, [0.3, 0.3]);
  if (o.expression === rig.drawn) return;
  ctx.save();
  ctx.translate(...rig.mouth);
  ctx.scale(rig.wide, 1);
  if (o.expression === 'smile') line([-27, -3, -12, 4, 12, 4, 27, -3], 3);
  if (o.expression === 'neutral') line([x - 24, y, x - 9, y + 1.5, x + 9, y + 1.5, x + 24, y], 3);
  if (o.expression === 'serious') line([x - 23, y + 3, x - 9, y - 2, x + 9, y - 2, x + 23, y + 3], 3.2);
  if (o.expression === 'surprised') path(ctx, ellipse(x, y + 3, 11, 14), { fill: '#a8434f', stroke: ink, width: 2.4 });
  if (o.expression === 'happy') {
    const lips = (c) => { c.moveTo(x - 33, y - 9); c.quadraticCurveTo(x, y - 1, x + 33, y - 9); c.bezierCurveTo(x + 26, y + 17, x + 12, y + 25, x, y + 25); c.bezierCurveTo(x - 12, y + 25, x - 26, y + 17, x - 33, y - 9); c.closePath(); };
    path(ctx, lips, { fill: '#93333f' });
    ctx.save();
    ctx.beginPath();
    lips(ctx);
    ctx.clip();
    path(ctx, ellipse(x, y + 26, 21, 14), { fill: '#e98a8e' });
    path(ctx, (c) => { c.moveTo(x - 33, y - 12); c.lineTo(x + 33, y - 12); c.lineTo(x + 26, y - 1); c.quadraticCurveTo(x, y + 5, x - 26, y - 1); c.closePath(); }, { fill: '#fffaf8' });
    ctx.restore();
    path(ctx, lips, { stroke: ink, width: 2.2 });
  }
  ctx.restore();
}

const pixels = async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, SIZE, SIZE).data;
};
const loaded = {};
export const loadPart = (cut) => (loaded[cut] ??= Promise.all([pixels(`parts/${cut}.webp`), pixels(`parts/${cut}-mask.webp`)]).catch((e) => { delete loaded[cut]; throw e; }));

let layer = null;
export function paint(ctx, character, [art, mask]) {
  const o = { ...baseOf(character.type), ...character };
  layer ??= Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  layer.getContext('2d').putImageData(new ImageData(recolor(art, mask, o), SIZE, SIZE), 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.lineCap = ctx.lineJoin = 'round';
  background(ctx, o);
  // Only the middle changes its width; the sides fill up, so the shoulders still reach the edge.
  const wide = 1 + (o.faceWidth - 1) * 0.6, half = 320, side = SIZE / 2 - half, to = Math.round(half * wide), rest = SIZE / 2 - to;
  ctx.drawImage(layer, 0, 0, side, SIZE, 0, 0, rest, SIZE);
  ctx.drawImage(layer, side, 0, half * 2, SIZE, rest, 0, to * 2, SIZE);
  ctx.drawImage(layer, SIZE - side, 0, side, SIZE, SIZE - rest, 0, rest, SIZE);
  ctx.translate(SIZE / 2, 0);
  ctx.scale(to / half, 1);
  ctx.translate(-SIZE / 2, 0);
  mouth(ctx, o);
  ctx.translate(SIZE / 2, rigOf(o).eyes[0][1] - EYE * 1.34);
  ctx.scale(1.34, 1.34);
  glasses(ctx, { ...o, type: 'female', faceWidth: 1 });
  ctx.restore();
}
