// Color conversion. OKLab is used because equal distances in it look about equally different.
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const LINEAR = Float64Array.from({ length: 256 }, (_, i) => toLinear(i / 255));

export function rgbToLab(r, g, b) {
  const R = LINEAR[r], G = LINEAR[g], B = LINEAR[b];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function labToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export const labToLch = ([L, a, b]) => [L, Math.hypot(a, b), Math.atan2(b, a)];

// Colors outside sRGB lose chroma, not hue.
export function lchToHex([L, C, h]) {
  L = clamp(L, 0, 1);
  let rgb;
  for (let i = 0; i < 24; i++) {
    rgb = labToLinear([L, C * Math.cos(h), C * Math.sin(h)]);
    if (rgb.every((c) => c >= -0.001 && c <= 1.001)) break;
    C *= 0.9;
  }
  return '#' + rgb.map((c) => Math.round(toGamma(clamp(c, 0, 1)) * 255).toString(16).padStart(2, '0')).join('');
}

export function hexToLch(hex) {
  const n = parseInt(hex.slice(1), 16);
  return labToLch(rgbToLab(n >> 16, (n >> 8) & 255, n & 255));
}

// Shift a color: lightness and hue are added, chroma is multiplied.
export function shift(hex, dL, chroma = 1, dHue = 0) {
  const [L, C, h] = hexToLch(hex);
  return lchToHex([L + dL, C * chroma, h + dHue]);
}
