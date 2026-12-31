#!/usr/bin/env python3
"""The New Year pictures by country, for src/season.js: python3 bake_season.py <folder of the owner's CC.webp pictures>
Each picture whole, its words too, as one 1024 x 400 palette PNG cut into rows (the updater keeps pictures of up to 128 KiB): public/season/<cc>-<part>.png.
All parts of a picture have the same palette and no row filter, so the Store puts them together again (apps/bcs_store/src/bcs_season.js).
src/season_pics.js lists them; the version is the picture's own, so a new picture is fetched by the cars that had the old one."""
import glob, hashlib, json, os, re, struct, sys, zlib
import imagequant, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'public', 'season'); os.makedirs(OUT, exist_ok=True); W, H, MAX = 1024, 400, 124 * 1024
for f in glob.glob(os.path.join(OUT, '*.png')): os.remove(f)
chunk = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b))
def png(rows, pal):
    raw = b''.join(b'\0' + r.tobytes() for r in rows)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, len(rows), 8, 3, 0, 0, 0)) + chunk(b'PLTE', pal) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
pics = {}
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*'))):
    m = re.match(r'^([A-Z]{2})\.(webp|png|jpg)$', os.path.basename(f))
    if not m: continue
    im = Image.open(f).convert('RGB'); w, h = im.size; k = min(w / W, h / H); cw, ch = W * k, H * k; x, y = (w - cw) / 2, (h - ch) / 2
    im = im.resize((W, H), Image.LANCZOS, box=(x, y, x + cw, y + ch))
    q = imagequant.quantize_pil_image(im.convert('RGBA'), dithering_level=1.0, max_colors=256); pal = bytes((q.getpalette('RGB') + [0] * 768)[:768]); a = np.asarray(q, np.uint8)
    for n in range(2, 7):
        cuts = [round(H * i / n) for i in range(n + 1)]; parts = [png(a[cuts[i]:cuts[i + 1]], pal) for i in range(n)]
        if max(map(len, parts)) <= MAX: break
    cc = m.group(1)
    for i, p in enumerate(parts, 1): open(os.path.join(OUT, '%s-%d.png' % (cc.lower(), i)), 'wb').write(p)
    pics[cc] = {'v': '1.0.%d' % int(hashlib.sha256(b''.join(parts)).hexdigest()[:6], 16), 'sha': [hashlib.sha256(p).hexdigest() for p in parts]}
    print(cc, n, 'parts', sum(map(len, parts)) >> 10, 'KB, biggest', max(map(len, parts)) >> 10)
open(os.path.join(HERE, 'src', 'season_pics.js'), 'w').write('/* Made by bake_season.py: the pictures in public/season, by country. */\nexport const PICS = {\n' + ',\n'.join("    %s: %s" % (c, json.dumps(p)) for c, p in pics.items()) + '\n};\n')
