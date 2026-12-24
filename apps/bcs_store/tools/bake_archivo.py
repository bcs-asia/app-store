#!/usr/bin/env python3
"""Bakes the headings' glyph atlases (src/font_wide.js) from Archivo, SIL Open Font License 1.1
(src/LICENSE-Archivo.txt), at width 118 and weight 600:

    python3 tools/bake_archivo.py <archivo-latin-standard-normal.woff2>

The file is @fontsource-variable/archivo's (npm, 5.3.1). Needs fonttools, brotli and Pillow. ASCII only: a heading with
another letter is drawn in Inter (src/kit_fonts.js), so no language loads a second font. `digits` is the large number of Updates.
"""
import json, os, sys, tempfile
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_fonts
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SIZES, DIGITS = [36, 54], [130]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    f = TTFont(sys.argv[1])
    f.flavor = None
    f = instancer.instantiateVariableFont(f, {'wdth': 118, 'wght': 600})
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.ttf')
        f.save(p)
        wide = [bake_fonts.bake(p, s) for s in SIZES]
        bake_fonts.TEXT = '0123456789?'
        digits = [bake_fonts.bake(p, s) for s in DIGITS]
    for k, l in (('wide', wide), ('digits', digits)):
        for a in l:
            a['key'] = 'Archivo %s 118-600@%d' % (k, a['size'])
    out = os.path.join(bake_fonts.SRC, 'font_wide.js')
    with open(out, 'w') as o:
        o.write('/* Archivo glyph atlases (width 118, weight 600), baked by tools/bake_archivo.py.\n'
                ' * Copyright 2020 The Archivo Project Authors. SIL Open Font License 1.1: src/LICENSE-Archivo.txt */\n'
                "'use strict';\nmodule.exports = %s;\n" % json.dumps({'wide': {'sizes': wide}, 'digits': {'sizes': digits}}, separators=(',', ':')))
    print(out, os.path.getsize(out), [(a['size'], a['atlasW'], a['atlasH']) for a in wide + digits])


main()
