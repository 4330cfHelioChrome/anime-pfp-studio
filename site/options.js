// The character: every value that the drawing reads. Lengths are relative to the face, so photos of any size give the same scale.
export const DEFAULTS = Object.freeze({
  type: 'female',
  style: 'painted',
  skin: '#fdeae3',
  hair: '#f4c3cf',
  eyes: '#3f9f78',
  clothes: '#f7f6fb',
  backdrop: '#a9c4ec',
  faceWidth: 1, // 1 = average
  faceLength: 1, // eye line to chin; longer looks older
  jaw: 0.15, // 0 pointed, 1 square
  eyeShape: 'round',
  eyeSize: 1,
  expression: 'smile',
  blush: true,
  glasses: 'none',
  fringe: 'full',
  hairTop: 1.15, // eye line to top of the hair, in face heights
  hairLeft: 1.22, // center to outer edge of the hair, in half face widths
  hairRight: 1.22,
  hairLength: 2, // eye line to lower end of the hair, in face heights
  outfit: 'sweater',
  background: 'gradient',
});

// The male example. Values that are not listed are those of DEFAULTS.
const MALE = Object.freeze({
  ...DEFAULTS,
  type: 'male',
  hair: '#4d3d3a',
  eyes: '#c2553a',
  clothes: '#2f3550',
  skin: '#fbe6da',
  backdrop: '#8fa9d6',
  jaw: 0.35,
  eyeShape: 'sharp',
  expression: 'neutral',
  blush: false,
  fringe: 'parted',
  hairLength: 0.4,
  outfit: 'jacket',
});
export const baseOf = (type) => (type === 'male' ? MALE : DEFAULTS);

export const CHOICES = Object.freeze({
  type: { female: 'Female', male: 'Male' },
  style: { painted: 'Painted', drawn: 'Drawn' },
  hairCut: { long: 'Long', bob: 'Bob', twin: 'Twin tails', short: 'Short', wolf: 'Wolf cut' }, // painted style
  eyeShape: { round: 'Round', sharp: 'Sharp', droopy: 'Droopy', narrow: 'Narrow' },
  expression: { smile: 'Smile', neutral: 'Neutral', happy: 'Happy', serious: 'Serious', surprised: 'Surprised', wink: 'Wink' },
  glasses: { none: 'None', round: 'Round', square: 'Square' },
  fringe: { full: 'Full', left: 'Swept left', right: 'Swept right', parted: 'Parted', up: 'Swept up', none: 'No hair' },
  outfit: { sweater: 'Sweater', jacket: 'Jacket', hoodie: 'Hoodie', shirt: 'Shirt', tee: 'T-shirt' },
  background: { halo: 'Halo', gradient: 'Sky', rays: 'Rays', dots: 'Bokeh', plain: 'Plain', none: 'Transparent' },
});

export const LIMITS = Object.freeze({
  faceWidth: [0.9, 1.1],
  faceLength: [0.9, 1.15],
  jaw: [0, 1],
  eyeSize: [0.8, 1.2],
  hairTop: [1, 1.5],
  hairLeft: [1.05, 1.6],
  hairRight: [1.05, 1.6],
  hairLength: [0.15, 2.3],
});
