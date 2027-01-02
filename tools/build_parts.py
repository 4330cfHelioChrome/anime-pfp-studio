"""Cuts the painted portraits into the files in site/parts. Needs Python with numpy and Pillow.

Usage: python3 tools/build_parts.py folder site/parts
The folder holds name.png (portrait on a green background) and name-map.png (its flat region colors) for
every name in NAMES. bob.png has no map: it uses the eyes of long-map.png and tells skin from hair by color.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

SIZE = 1024
NAMES = ('long', 'bob', 'twin', 'short', 'wolf')


def read(path):
    return np.asarray(Image.open(path).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)).astype(float) / 255


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cut_out(rgb):
    """Remove the green background, also the part that shines through thin strands."""
    r, g, b = np.moveaxis(rgb, 2, 0)
    alpha = np.clip(1.03 - np.clip(g - np.maximum(r, b), 0, 1) * 1.1, 0, 1)
    alpha[alpha < 0.06] = 0
    color = (rgb - (1 - alpha[..., None]) * np.array([0.02, 0.98, 0.02])) / np.maximum(alpha, 0.06)[..., None]
    color = np.clip(color, 0, 1)
    color[..., 1] = np.minimum(color[..., 1], np.maximum(color[..., 0], color[..., 2]))
    return color, alpha


def save(name, out, color, alpha, hair, small, skin):
    rgba = np.dstack([color, alpha])
    Image.fromarray((rgba * 255 + 0.5).astype('uint8')).save(f'{out}/{name}.webp', quality=93, method=6)
    mask = np.clip((np.dstack([hair, small, skin]) - 0.08) / 0.84, 0, 1) * (alpha[..., None] > 0)
    Image.fromarray((mask * 255 + 0.5).astype('uint8')).save(f'{out}/{name}-mask.webp', lossless=True, method=6)


folder, out = sys.argv[1:]
yy, xx = np.mgrid[0:SIZE, 0:SIZE]
low = yy > 590  # clothes are only below this line and the irises only above it, so they share a channel
near = lambda a: np.asarray(Image.fromarray((a * 255).astype('uint8')).filter(ImageFilter.BoxBlur(5))) / 255 + 1e-4
for name in NAMES:
    male = name in ('short', 'wolf')
    brow = (yy > 322) & (yy < 366) if male else (yy > 300) & (yy < 336)
    R, G, B = np.moveaxis(read(f"{folder}/{'long' if name == 'bob' else name}-map.png"), 2, 0)
    iris = np.clip(B - np.maximum(R, G), 0, 1) * ~low
    black = 1 - np.maximum(np.maximum(R, G), B)  # eye, lashes, nose and mouth keep their color
    color, alpha = cut_out(read(f'{folder}/{name}.png'))
    warm = step(color[..., 0] - color[..., 2], 0.03, 0.075)
    light = color.max(2)
    keep = np.where(low | brow, 0, black) * (1 - warm * step(light, 0.55, 0.75))
    if male:
        keep = keep * np.where(yy < 374, 1 - step(light, 0.38, 0.55), 1)  # strands in front of the lashes
    if name != 'bob':
        cloth = np.clip(np.minimum(R, B) - G, 0, 1) * low
        hair = np.clip(R - np.maximum(G, B), 0, 1)
        skin = np.clip(np.minimum(R, G) - B, 0, 1)
        edge = np.clip(1 - cloth - hair - skin - iris, 0, 1) * low  # outlines and buttons belong to what is next to them
        cloth = cloth + edge * near(cloth) / (near(cloth) + near(hair))
    else:
        cloth = (yy > 655) * (1 - warm)
        neck = np.abs(xx - 512) < 76 + np.clip(yy - 640, 0, 20)
        cloth = np.where((yy > 655) & ~neck, 1, cloth)
        warm = warm * (xx > 330) * (xx < 694) * (yy > 180) * ((yy < 590) | neck)
        skin = warm
        keep = keep * np.where(yy < 386, 1 - step(light, 0.38, 0.55), 1)  # strands in front of the lashes
        for x in (414, 610):  # the whites of the eyes
            eye = (((xx - x) / 56) ** 2 + ((yy - 402) / 38) ** 2 < 1) & (yy > (384 if x < 512 else 398))
            keep = np.where(eye, np.maximum(keep, (1 - warm) * (1 - iris)), keep)
    skin = np.maximum(skin, warm * (black > 0.4) * step(light, 0.55, 0.75) * ~low)
    skin = skin * (yy > 165) * np.where(brow, warm, 1)  # brows have the color of the hair
    middle = (np.abs(xx - 512) < 72) & (yy > 465) & (yy < 590)  # nose and mouth
    skin, keep = np.where(middle, 1, skin), np.where(middle, 0, keep)
    rest = np.clip(1 - keep - iris - skin - cloth, 0, 1)
    if name != 'bob':  # soft edges between skin and lashes are skin, not hair
        edge = np.clip(rest - hair, 0, 1) * ~low * ~brow * (yy > 165)
        share = near(skin) / (near(skin) + near(hair))
        skin, rest = skin + edge * share, rest - edge * share
    save(name, out, color, alpha, rest, np.where(low, cloth, iris), skin)
