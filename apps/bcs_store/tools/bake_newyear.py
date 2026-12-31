#!/usr/bin/env python3
"""The look Happy New Year's pictures, from BCS's own artwork (2003 x 785): python3 tools/bake_newyear.py <picture.png>
Writes src/bcs_newyear_assets.js: PHOTO the picture (1024 x 400, 8-bit palette: src/kit_png.js takes 1024 px a side) without its
words, which the Store's cards would cut in half; WORD those words, "HAPPY NEW YEAR 2027", whole, for Home's header, SPARK one of its fireworks for the cards. Nothing is drawn anew."""
import base64, io, os, sys
import imagequant, numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size
def png(i, colors):
    q = imagequant.quantize_pil_image(i.convert('RGBA'), dithering_level=1.0, max_colors=colors); b = io.BytesIO(); q.save(b, 'PNG', optimize=True); print(i.size, len(b.getvalue()) >> 10, 'KB')
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
h = round(W / 2.56); y = (H - h) // 2
def sky(i):        # the sky behind the words: each column from the sky above them to the sky below, with the picture's own grain
    a = np.asarray(i, np.float32).copy(); x0, x1, y0, y1 = 20, 770, 96, 374; top = a[y0 - 16:y0, x0:x1].mean(0); low = a[y1:y1 + 6, x0:x1].mean(0); low[660:] = low[600:650].mean(0)      # (a tower's top stands there)
    k = np.ones(61) / 61; soft = lambda v: np.stack([np.convolve(np.pad(v[:, c], 30, 'edge'), k, 'valid') for c in range(3)], 1); t = np.linspace(0, 1, y1 - y0)[:, None, None]
    new = soft(top) * (1 - t) + soft(low) * t; g = a[10:80, x0:x1]; g = g - g.mean((0, 1)); new += np.tile(g - soft(g.mean(0)), (4, 1, 1))[:y1 - y0] * .6
    m = np.ones((y1 - y0, x1 - x0), np.float32); e = np.linspace(0, 1, 14); m[:14] *= e[:, None]; m[-14:] *= e[::-1, None]; m[:, :14] *= e; m[:, -14:] *= e[::-1]
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m[..., None]) + new * m[..., None]; return Image.fromarray(a.clip(0, 255).round().astype(np.uint8))
photo = sky(im).crop((0, max(0, y), W, max(0, y) + min(h, H))).resize((1024, 400), Image.LANCZOS)
def cut(box, size, lo, hi, white):       # light on the blue sky: how far a pixel is from the sky (its red, which the sky has none of) is its opacity
    a = np.asarray(im.crop(box), np.float32); r = a[..., 0]; al = np.clip((r - lo) / (hi - lo), 0, 1)
    sky = np.median(a[r < lo], 0) if (r < lo).any() else np.float32([5, 40, 120]); c = np.clip((a - sky * (1 - al[..., None])) / np.maximum(al, .08)[..., None], 0, 255)
    if white: c = np.maximum(c, c.max(2, keepdims=True) * .9)
    p = np.dstack([c * al[..., None], al * 255]); p = np.stack([np.asarray(Image.fromarray(p[..., i]).resize(size, Image.BOX if size[0] * 2 < box[2] - box[0] else Image.LANCZOS)) for i in range(4)], 2)
    k = np.clip(p[..., 3:], 1, 255) / 255; return Image.fromarray(np.dstack([np.clip(p[..., :3] / k, 0, 255), np.clip(p[..., 3], 0, 255)]).round().astype(np.uint8), 'RGBA')
word = cut((44, 116, 736, 364), (346, 124), 42, 150, False)
w = np.asarray(word).copy(); w[108:, 326:, 3] = 0; word = Image.fromarray(w, 'RGBA')      # (a tower's mast)
f = (1318, 4, 1790, 316); spark = cut(f, (236, 156), 62, 190, True); a = np.asarray(spark).copy(); yy, xx = np.mgrid[0:156, 0:236]
a[..., 3] = (a[..., 3] * np.clip((1 - np.hypot((xx - 132) / 104, (yy - 60) / 84)) * 2.4, 0, 1)).astype(np.uint8); spark = Image.fromarray(a, 'RGBA')      # its neighbours' sparks left out
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'bcs_newyear_assets.js')
open(out, 'w').write("'use strict';\n/* The look Happy New Year's pictures, from BCS's own artwork (a BCS M4 before Kuala Lumpur's skyline, December 2026): made by\n * tools/bake_newyear.py, 8-bit palette PNGs. PHOTO the backdrop, WORD its greeting for Home's header, SPARK a firework for the cards. */\nmodule.exports = {\n    PHOTO: '%s',\n    WORD: '%s',\n    SPARK: '%s'\n};\n" % (png(photo, 256), png(word, 64), png(spark, 48)))
