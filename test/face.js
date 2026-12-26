// A synthetic "photo" with known colors and shapes, already aligned with the guide.
export function face(o = {}) {
  const c = { bg: [200, 215, 225], skin: [225, 175, 150], hair: [60, 40, 30], iris: [60, 120, 180], cloth: [160, 40, 50], length: 0.3, fringe: 'full', bald: false, noise: 0, dim: 1, ...o };
  const n = 200, data = new Uint8ClampedArray(n * n * 4);
  const inside = (x, y, a, b, rx, ry) => ((x - a) / rx) ** 2 + ((y - b) / ry) ** 2 <= 1;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let p = c.bg.map((v) => v + rand() * c.noise);
    const dx = x - 100;
    if (!c.bald && inside(x, y, 100, 80, 54, 52) && y < 94) p = c.hair;
    if (!c.bald && Math.abs(dx) < 54 && Math.abs(dx) > 28 && y >= 80 && y < 94 + c.length * 64) p = c.hair;
    if (y > 184 - Math.max(0, 26 - Math.abs(dx) * 0.2)) p = c.cloth;
    if (Math.abs(dx) < 16 && y > 140 && y < 178) p = c.skin;
    const line = { full: 76, up: 46, right: dx < 0 ? 46 : 74, left: dx > 0 ? 46 : 74, parted: 44 + Math.abs(dx) * 1.5 }[c.fringe];
    if (inside(x, y, 100, 100, 40, 59) && (c.bald || y > line)) p = c.skin;
    for (const ex of [80, 120]) {
      if (inside(x, y, ex, 94, 9, 5)) p = [240, 240, 240];
      if (inside(x, y, ex, 94, 4.5, 4.5)) p = c.iris;
      if (inside(x, y, ex, 94, 1.6, 1.6)) p = [10, 10, 10];
    }
    if (inside(x, y, 100, 132, 10, 2.5)) p = [170, 70, 75];
    for (let k = 0; k < 3; k++) data[(y * n + x) * 4 + k] = p[k] * c.dim;
    data[(y * n + x) * 4 + 3] = 255;
  }
  return { data, width: n, height: n };
}
