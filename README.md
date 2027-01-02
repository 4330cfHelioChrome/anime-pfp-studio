# Anime PFP Studio

Turn a front-facing photo into an anime-style profile picture. Plain calculation in your browser: no AI, no upload.

Live: https://4330cfheliochrome.github.io/anime-pfp-studio/

## Photo format
- One person, facing the camera
- Plain background in another color than the hair
- Eyes visible, whole hair in the frame
- Even light, no hat or sunglasses
- JPG, PNG or WebP

## Use
1. Open, drop or paste a photo.
2. Drag and zoom it until the face fits the guide.
3. Drag the four points onto the eyes, mouth and chin.
4. Choose *Female* or *Male* under Properties > Character (not read from the photo). Correct colors and shapes. A green dot marks values changed by hand.
5. **Save PNG** (1024 x 1024). The *Transparent* pattern saves it without a background.

Keyboard: focus the photo, press `P` for the next point, move it with the arrow keys (`Shift`: larger steps).

## How it works
1. The background is found by spreading inward from the edges of the photo.
2. Median colors are read at places given by the four points: skin, hair, eyes, clothes.
3. Face width, jaw, fringe, and the height, sides and length of the hair are measured.
4. *Painted* style: a finished portrait, chosen by the measured hair length, is recolored pixel by pixel. Face width, eyes and mouth are adjusted.
5. *Drawn* style: a character is drawn from lines with all measured values.

*Painted* is the default. Female cuts: long, bob, twin tails. Male cuts: short, wolf cut. Twin tails are never chosen by the measurement: pick them under *Hair > Cut*.

The painted portraits and their region maps, the source of `site/parts`, were made once with an AI image generator (Canva). The page itself runs no AI: it only calculates colors and positions.

The picture is a new character, not a filtered photo. It shares colors, face shape and hair with the photo; it is not an exact likeness. Expression, eye shape, glasses and outfit are not read from the photo: choose them by hand.

## Drawing rules (*Drawn* style)
| Part | Rule |
|---|---|
| Eyes | On two thirds of the head height, wide apart. Heavy upper lashes, almost no lower lid, dark top and bright bottom of the iris, star-shaped light |
| Face | One flowing line per side: fullest just under the eye, turning just below the mouth, then a slight curve to a small round chin tip. *Jaw* flattens the cheeks and widens the chin, *Length* moves the chin down: both look older or more masculine. Front locks cover the cheeks |
| Nose, mouth | A dot and a short line |
| Hair | Few large panels that meet at the crown, thin tapered lines, one flat shadow, one band of light |
| Color | Flat fills with one hard shadow; outlines in a dark version of the fill, not black |

The male character has its own construction. The unit is the distance from the eye line to the chin.

| Part | Rule |
|---|---|
| Face | Half width 0.7, tapering from the cheek, turn beside the mouth, then about 40 degrees to a blunt chin |
| Eyes | 0.37 from the middle, about twice as wide as high, one lash line; thick flat brows close above |
| Nose, mouth | Nose tip at 0.5 with a shadow on one side; mouth at 0.66, wider than the nose |
| Hair | One smooth mass, 1.55 above the eye line, with few flicks. The fringe falls from the part and ends in blades. Ears stay visible |
| Body | Neck almost as wide as the jaw, sloping into broad shoulders |

## Changes
- **2.1.0**: *Painted* style for the male character (short hair, wolf cut); twin tails for the female character.
- **2.0.0**: *Painted* style with finished portraits, long hair and bob (*Properties > Character > Style*, *Hair > Cut*).
- **1.5.1**: shorter and wider faces for both characters.
- **1.5.0**: male character rebuilt: face, eyes, nose, mouth, ears, hair and body.
- **1.4.0**: male character (*Properties > Character > Type*); the GitHub link is an icon in the footer.
- **1.3.0**: new face outline without corners, fuller cheeks, longer lower face; *Length* control for the face.
- **1.2.0**: drawing rebuilt from measured anime proportions; *Sweater* outfit; *Sky* pattern in place of *Gradient*.
- **1.1.0**: new drawing style (color webtoon), *Jacket* outfit, *Bokeh* pattern in place of *Dots*, painted backgrounds with light.
- **1.0.0**: first version.

## Files
| File | Job |
|---|---|
| `site/measure.js` | reads the photo |
| `site/draw.js` | draws the character: female face, hair, body, background |
| `site/paint.js` | recolors and adjusts the painted portraits |
| `site/parts/` | painted portraits and their masks (red: hair, green: eyes and clothes, blue: skin) |
| `tools/build_parts.py` | cuts new portraits into `site/parts` (Python, numpy, Pillow; not needed to run the site) |
| `site/male.js` | male face, hair and body |
| `site/pen.js` | drawing helpers |
| `site/options.js` | default character, choices and limits |
| `site/color.js` | color conversion |
| `site/app.js`, `site/index.html`, `site/style.css` | the page |

No libraries. The font is IBM Plex Sans (SIL Open Font License, `site/fonts/`).

## Run locally
```bash
python3 -m http.server -d site
```
Then open http://localhost:8000.

## Test
Requires Node.js 22 or later.
```bash
npm test
```

## Deploy
Pushing to `main` runs the tests and publishes `site/` with GitHub Actions.
One-time setup: repository **Settings > Pages > Build and deployment > Source: GitHub Actions**.
