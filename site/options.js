// The character: every value that the drawing reads. Lengths are relative to the face, so photos of any size give the same scale.
export const DEFAULTS = Object.freeze({
  skin: '#fbe3d8',
  hair: '#3a3560',
  eyes: '#3f86c9',
  clothes: '#2e3148',
  backdrop: '#a9c6e6',
  faceWidth: 1, // 1 = average
  jaw: 0.45, // 0 pointed, 1 square
  eyeShape: 'round',
  eyeSize: 1,
  expression: 'smile',
  blush: true,
  glasses: 'none',
  fringe: 'right',
  hairTop: 1.15, // eye line to top of the hair, in face heights
  hairLeft: 1.22, // center to outer edge of the hair, in half face widths
  hairRight: 1.22,
  hairLength: 0.55, // eye line to lower end of the hair, in face heights
  outfit: 'jacket',
  background: 'halo',
});

export const CHOICES = Object.freeze({
  eyeShape: { round: 'Round', sharp: 'Sharp', droopy: 'Droopy', narrow: 'Narrow' },
  expression: { smile: 'Smile', neutral: 'Neutral', happy: 'Happy', serious: 'Serious', surprised: 'Surprised', wink: 'Wink' },
  glasses: { none: 'None', round: 'Round', square: 'Square' },
  fringe: { full: 'Full', left: 'Swept left', right: 'Swept right', parted: 'Parted', up: 'Swept up', none: 'No hair' },
  outfit: { jacket: 'Jacket', hoodie: 'Hoodie', shirt: 'Shirt', tee: 'T-shirt' },
  background: { halo: 'Halo', gradient: 'Gradient', rays: 'Rays', dots: 'Bokeh', plain: 'Plain', none: 'Transparent' },
});

export const LIMITS = Object.freeze({
  faceWidth: [0.9, 1.1],
  jaw: [0, 1],
  eyeSize: [0.8, 1.2],
  hairTop: [1, 1.5],
  hairLeft: [1.05, 1.6],
  hairRight: [1.05, 1.6],
  hairLength: [0.15, 2.3],
});
