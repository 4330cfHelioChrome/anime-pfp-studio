# Anime PFP Studio: design

**Goal:** turn a photo in a fixed format into an anime-style profile picture with plain calculation (no AI model), in the browser, on GitHub Pages.

**Non-goals:** exact likeness, accepting any photo, accounts, uploads to a server.

## Approaches
- **Draw a new character from measurements (chosen):** looks like an anime avatar; likeness is limited to colors, face shape and hair.
- Photo filter: closer likeness, but looks like a filtered photo.

## Photo format
One person, facing forward, plain background, forehead and eyes visible, whole hair in the frame. Without AI the face cannot be found reliably, so the user lines the photo up with a guide and corrects four points (two eyes, mouth, chin).

## Parts
| File | Job |
|---|---|
| `site/color.js` | hex, RGB, OKLab and OKLCH conversion |
| `site/measure.js` | pixels + points -> colors, face shape, hair shape, photo checks |
| `site/options.js` | default character, list of choices, limits |
| `site/draw.js` | character -> canvas, on a 1024 x 1024 grid |
| `site/app.js` | photo alignment, properties, export |

`character = defaults + measured + edited by hand`. A new measurement never overwrites a manual edit; "Reset to photo" removes the edits.

## Rules
- Drawing style: color webtoon. Slim face, hair built from tapered strands, hard violet shadows, soft light. Reference pictures are never stored or copied.
- Failed checks are warnings with a reason; every value can still be corrected by hand.
- Skin keeps its measured tone. It is not lightened to a standard anime tone.
- No dependencies, no network requests except the site's own files.
- Look follows Starblast Ship Studio: dark, thin lines, square controls, IBM Plex Sans, panels side by side; tabs on a phone.
- Tests must pass before a deployment.

## Plan
1. color, options, measure with tests on synthetic faces
2. draw, with a test that every option draws finite numbers
3. page, then check in a real browser on desktop and phone sizes
4. workflow, README, deployment
