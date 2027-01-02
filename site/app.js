import { draw } from './draw.js';
import { GUIDE, measure } from './measure.js';
import { CUTS, cutOf, isPainted, loadPart, paint } from './paint.js';
import { CHOICES, DEFAULTS, LIMITS, baseOf } from './options.js';

const $ = (id) => document.getElementById(id);
const SIDE = 640; // photo canvas
const SAMPLE = 320; // size of the image that is measured
const POINTS = Object.keys(GUIDE);
const NAMES = { eyeA: 'Eye', eyeB: 'Eye', mouth: 'Mouth', chin: 'Chin' };

let photo = null; // source canvas
let view = { x: 0, y: 0, zoom: 1, angle: 0 }; // offset in canvas pixels
let points = structuredClone(GUIDE);
let active = 0; // point moved by the arrow keys
let measured = {}, edits = {};

const character = () => { const o = { ...baseOf(edits.type), ...measured, ...edits }; return { ...o, hairCut: cutOf(o), ...(isPainted(o) && o.expression === 'wink' ? { expression: 'happy' } : {}) }; }; // no painted wink
const keepType = () => Object.fromEntries(['type', 'style'].filter((k) => edits[k]).map((k) => [k, edits[k]])); // kept by a reset and a new photo
const status = (text) => { $('status').textContent = text; };

/* ---------- portrait ---------- */
let queued = false;
function redraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
}
let job = 0;
async function render() {
  const id = ++job, o = character(), ctx = $('portrait').getContext('2d');
  if (!isPainted(o)) return draw(ctx, o);
  try {
    const part = await loadPart(o.hairCut);
    if (id === job) paint(ctx, o, part);
  } catch {
    if (id !== job) return;
    draw(ctx, o);
    status('The painted portrait could not be loaded; this is the drawn style.');
  }
}

/* ---------- photo ---------- */
function placePhoto(ctx, size) {
  const k = size / SIDE, fit = (SIDE / Math.min(photo.width, photo.height)) * view.zoom;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.translate(SIDE / 2 + view.x, SIDE / 2 + view.y);
  ctx.rotate((view.angle * Math.PI) / 180);
  ctx.scale(fit, fit);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, -photo.width / 2, -photo.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawPhoto() {
  const ctx = $('photo').getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, SIDE, SIDE);
  if (photo) placePhoto(ctx, SIDE);
  // guide: head, eye line, middle
  const guide = (build) => {
    for (const [color, width] of [['rgba(0,0,0,.55)', 5], ['rgba(232,234,238,.85)', 2]]) { ctx.beginPath(); build(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
  };
  ctx.setLineDash([10, 8]);
  guide(() => ctx.ellipse(SIDE / 2, SIDE * 0.5, SIDE * 0.2, SIDE * 0.29, 0, 0, Math.PI * 2));
  guide(() => { ctx.moveTo(SIDE * 0.24, SIDE * GUIDE.eyeA.y); ctx.lineTo(SIDE * 0.76, SIDE * GUIDE.eyeA.y); });
  ctx.setLineDash([]);
  if (!photo) return;
  ctx.font = '600 15px "IBM Plex Sans", sans-serif';
  POINTS.forEach((key, i) => {
    const x = points[key].x * SIDE, y = points[key].y * SIDE, on = i === active;
    ctx.beginPath();
    ctx.arc(x, y, on ? 11 : 9, 0, Math.PI * 2);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = on ? '#7ab8a3' : '#e8eaee';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#000';
    ctx.strokeText(NAMES[key], x + 16, y + 24);
    ctx.fillText(NAMES[key], x + 16, y + 24);
  });
}

function showChecks(list) {
  $('checks').replaceChildren(...list.map(({ level, text }) => {
    const li = document.createElement('li');
    li.className = level;
    li.textContent = text;
    return li;
  }));
}

let timer = 0;
function measureSoon() {
  drawPhoto();
  clearTimeout(timer);
  if (photo) timer = setTimeout(measureNow, 120);
}
function measureNow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SAMPLE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  placePhoto(ctx, SAMPLE);
  const result = measure(ctx.getImageData(0, 0, SAMPLE, SAMPLE), points);
  if (Object.keys(result.character).length) measured = result.character;
  showChecks(result.checks.length ? result.checks : [{ level: 'ok', text: 'The photo fits the format.' }]);
  syncFields();
  redraw();
}

function resetAlignment() {
  view = { x: 0, y: 0, zoom: 1, angle: 0 };
  points = structuredClone(GUIDE);
  $('zoom').value = 1;
  $('rotate').value = 0;
}

let request = 0;
async function load(file) {
  if (!file) return;
  const id = ++request;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file); // applies the photo's own rotation
  } catch {
    if (id === request) status('This file could not be read. Use a JPG, PNG or WebP image.');
    return;
  }
  if (id !== request) return bitmap.close();
  const k = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  photo = document.createElement('canvas');
  photo.width = Math.max(1, Math.round(bitmap.width * k));
  photo.height = Math.max(1, Math.round(bitmap.height * k));
  const ctx = photo.getContext('2d');
  ctx.fillStyle = '#b7c4d0'; // shows through transparent images
  ctx.fillRect(0, 0, photo.width, photo.height);
  ctx.drawImage(bitmap, 0, 0, photo.width, photo.height);
  bitmap.close();
  edits = keepType();
  resetAlignment();
  $('empty').hidden = true;
  $('align').hidden = false;
  showPane('photo');
  status('Fit the face to the guide, then place the four points.');
  measureSoon();
}

/* ---------- alignment with mouse, touch and keyboard ---------- */
const pointers = new Map();
let grabbed = null;
const local = (e) => {
  const r = $('photo').getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * SIDE, y: ((e.clientY - r.top) / r.height) * SIDE, scale: SIDE / r.width };
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function setZoom(zoom, at = { x: SIDE / 2, y: SIDE / 2 }) {
  zoom = Math.min(6, Math.max(1, zoom));
  const f = zoom / view.zoom, half = SIDE / 2; // the spot under the pointer stays in place
  view.x = (view.x + half - at.x) * f + at.x - half;
  view.y = (view.y + half - at.y) * f + at.y - half;
  view.zoom = zoom;
  $('zoom').value = zoom;
  measureSoon();
}
$('photo').addEventListener('pointerdown', (e) => {
  if (!photo) return;
  const p = local(e);
  $('photo').setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, p);
  grabbed = null;
  if (pointers.size === 1) {
    const near = POINTS.map((k) => Math.hypot(points[k].x * SIDE - p.x, points[k].y * SIDE - p.y));
    const best = near.indexOf(Math.min(...near));
    if (near[best] < (e.pointerType === 'mouse' ? 16 : 26) * p.scale) { grabbed = POINTS[best]; active = best; }
  }
  $('photo').classList.add('drag');
  drawPhoto();
});
$('photo').addEventListener('pointermove', (e) => {
  const old = pointers.get(e.pointerId);
  if (!old) return;
  const p = local(e);
  if (pointers.size === 2) { // pinch
    const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
    const before = Math.hypot(old.x - other.x, old.y - other.y), after = Math.hypot(p.x - other.x, p.y - other.y);
    if (before > 5) setZoom((view.zoom * after) / before, other);
  } else if (grabbed) {
    points[grabbed] = { x: clamp01(points[grabbed].x + (p.x - old.x) / SIDE), y: clamp01(points[grabbed].y + (p.y - old.y) / SIDE) };
  } else {
    view.x += p.x - old.x;
    view.y += p.y - old.y;
  }
  pointers.set(e.pointerId, p);
  measureSoon();
});
for (const type of ['pointerup', 'pointercancel']) $('photo').addEventListener(type, (e) => {
  pointers.delete(e.pointerId);
  grabbed = null;
  if (!pointers.size) $('photo').classList.remove('drag');
});
$('photo').addEventListener('wheel', (e) => {
  if (!photo) return;
  e.preventDefault();
  setZoom(view.zoom * Math.exp(-e.deltaY * 0.0015), local(e));
}, { passive: false });
$('photo').addEventListener('keydown', (e) => {
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!photo || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === 'p') active = (active + 1) % POINTS.length;
  else if (move) {
    e.preventDefault();
    const p = points[POINTS[active]], step = (e.shiftKey ? 10 : 2) / SIDE;
    points[POINTS[active]] = { x: clamp01(p.x + move[0] * step), y: clamp01(p.y + move[1] * step) };
  } else return;
  measureSoon();
});
$('zoom').addEventListener('input', (e) => setZoom(+e.target.value));
$('rotate').addEventListener('input', (e) => { view.angle = +e.target.value; measureSoon(); });
$('realign').addEventListener('click', () => { resetAlignment(); measureSoon(); });

/* ---------- opening files ---------- */
$('open').addEventListener('click', () => $('file').click());
$('empty').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => { load(e.target.files[0]); e.target.value = ''; });
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', (e) => { e.preventDefault(); $('drop').classList.remove('over'); load(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => load([...e.clipboardData.files].find((f) => f.type.startsWith('image/'))));

/* ---------- properties ---------- */
const GROUPS = {
  Character: { type: 'Type', style: 'Style' },
  Face: { skin: 'Skin', faceWidth: 'Width', faceLength: 'Length', jaw: 'Jaw', blush: 'Blush' },
  Eyes: { eyes: 'Color', eyeShape: 'Shape', eyeSize: 'Size', expression: 'Expression', glasses: 'Glasses' },
  Hair: { hair: 'Color', hairCut: 'Cut', fringe: 'Fringe', hairLength: 'Length', hairTop: 'Height', hairLeft: 'Left side', hairRight: 'Right side' },
  Clothes: { clothes: 'Color', outfit: 'Outfit' },
  Background: { backdrop: 'Color', background: 'Pattern' },
};
const DRAWN_ONLY = ['faceLength', 'jaw', 'fringe', 'hairLength', 'hairTop', 'hairLeft', 'hairRight', 'outfit'];
const fields = {};
function buildFields() {
  for (const [title, list] of Object.entries(GROUPS)) {
    const details = document.createElement('details'), summary = document.createElement('summary'), box = document.createElement('div');
    details.open = true;
    summary.textContent = title;
    box.className = 'fields';
    for (const [key, name] of Object.entries(list)) {
      const label = document.createElement('label'), span = document.createElement('span');
      let input, output = null;
      label.className = 'fld';
      span.textContent = name;
      if (CHOICES[key]) {
        input = document.createElement('select');
        for (const [value, text] of Object.entries(CHOICES[key])) input.add(new Option(text, value));
      } else {
        input = document.createElement('input');
        if (LIMITS[key]) { input.type = 'range'; [input.min, input.max] = LIMITS[key]; input.step = 0.01; } else input.type = typeof DEFAULTS[key] === 'boolean' ? 'checkbox' : 'color';
        if (input.type !== 'checkbox') output = document.createElement('output');
      }
      input.addEventListener('input', () => {
        edits[key] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? +input.value : input.value;
        syncFields();
        redraw();
      });
      label.append(span, input, ...(output ? [output] : []));
      fields[key] = { label, input, output };
      box.append(label);
    }
    details.append(summary, box);
    $('props').append(details);
  }
}
function syncFields() {
  const now = character(), painted = isPainted(now);
  for (const key of DRAWN_ONLY) fields[key].label.hidden = painted;
  fields.hairCut.label.hidden = !painted;
  const offer = (key, ok) => { for (const option of fields[key].input.options) option.hidden = option.disabled = !ok(option.value); };
  offer('hairCut', (v) => CUTS[now.type].includes(v));
  offer('expression', (v) => v !== 'wink' || !painted);
  for (const [key, { label, input, output }] of Object.entries(fields)) {
    if (input.type === 'checkbox') input.checked = now[key]; else input.value = now[key];
    if (output) output.value = LIMITS[key] ? now[key].toFixed(2) : now[key];
    label.classList.toggle('edited', key in edits);
  }
  $('reset').textContent = photo ? 'Reset to photo' : 'Reset';
}

/* ---------- toolbar ---------- */
$('reset').addEventListener('click', () => { edits = keepType(); syncFields(); redraw(); });
$('random').addEventListener('click', () => { // only what a photo does not decide
  const pick = (key) => { const list = Object.keys(CHOICES[key]).filter((v) => v !== 'none'); return list[Math.floor(Math.random() * list.length)]; };
  for (const key of ['eyeShape', 'expression', 'outfit', 'background']) edits[key] = pick(key);
  syncFields();
  redraw();
});
$('crop').addEventListener('click', (e) => {
  const v = e.target.dataset.v;
  if (!v) return;
  for (const b of $('crop').children) b.setAttribute('aria-pressed', b.dataset.v === v);
  $('view').classList.toggle('circle', v === 'circle');
});
$('save').addEventListener('click', async () => {
  await render();
  $('portrait').toBlob((blob) => {
    if (!blob) return status('The image could not be saved.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'anime-pfp.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    status('Saved anime-pfp.png (1024 x 1024).');
  }, 'image/png');
});
function showPane(name) {
  $('studio').dataset.pane = name;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.pane === name);
}
$('tabs').addEventListener('click', (e) => { if (e.target.dataset.pane) showPane(e.target.dataset.pane); });

buildFields();
syncFields();
showChecks([{ level: 'none', text: 'No photo yet.' }]);
drawPhoto();
redraw();
