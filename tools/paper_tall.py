"""The Comuna deck's opening film sits whole in the middle on its own paper, the paper twice the film's size. On an
upright window the film is as wide as the window, so twice its height falls short of the window's height and the
slide's own colour showed as a band above and below, 48 px each at 768 by 1024 on 4 Dec 2026. The film cannot grow instead: the word
runs from 3% to 97% of its width.

This runs the paper on above and below until it is square, enough for any window down to 1:2, by carrying its top and
bottom rows outward and softening the join. The middle keeps the paper's own pixels, so where it meets the film
nothing moves.

    python3 tools/paper_tall.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

DIR = Path(__file__).resolve().parent.parent / "img/deck/comuna/intro"
SOFT, BLEND = 60, 240              # blur radius of the run-on, and how far into the paper it fades out
paper = Image.open(DIR / "moon-time-paper.jpg").convert("RGB")
W, H = paper.size
EXT = (W - H) // 2                 # rows added above and below
src = np.asarray(paper, dtype=np.float32)
tall = np.concatenate([np.repeat(src[:1], EXT, axis=0), src, np.repeat(src[-1:], EXT, axis=0)])
soft = np.asarray(Image.fromarray(tall.round().astype(np.uint8)).filter(ImageFilter.GaussianBlur(SOFT)), dtype=np.float32)
y = np.arange(tall.shape[0], dtype=np.float32)
into = np.minimum(y - EXT, EXT + H - 1 - y)                    # rows into the original paper; negative outside it
mask = np.clip(1 - into / BLEND, 0, 1)[:, None, None]
out = mask * soft + (1 - mask) * tall
core = out[EXT + BLEND:EXT + H - BLEND]
assert np.array_equal(core.round(), src[BLEND:H - BLEND]), "the paper's middle must keep its own pixels"
Image.fromarray(out.round().astype(np.uint8)).save(DIR / "moon-time-paper-tall.jpg", quality=86, optimize=True, progressive=True)
print("moon-time-paper-tall.jpg", W, "x", tall.shape[0])
