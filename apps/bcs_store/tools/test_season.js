'use strict';
/* The country's New Year picture (src/bcs_season.js): node tools/test_season.js */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const season = require('../src/bcs_season.js'), png = require('../src/kit_png.js');
const PICS = path.join(__dirname, '..', '..', '..', 'analytics', 'worker', 'public', 'season');
const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-season-')), 'season');
const parts = (cc, v) => { const f = fs.readdirSync(PICS).filter((n) => n.indexOf(`${cc}-`) === 0).sort(); return f.map((n, i) => ({ id: `bcs-season-${cc}-${i + 1}of${f.length}`, version: v || '1.0.5', icon: path.join(PICS, n) })); };
const hear = (s, list) => new Promise((ok) => { let n = 0; s.hear(list, () => { n++; }); setTimeout(() => ok(n), 700); });
let checks = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); checks++; };
(async () => {
    const all = fs.readdirSync(PICS).map((n) => n.slice(0, 2)).filter((c, i, a) => a.indexOf(c) === i);
    eq(all.length, 29, 'every country');
    for (const cc of all) {
        const src = parts(cc).map((p) => fs.readFileSync(p.icon));
        const whole = await new Promise((ok, no) => season.join(src, (e, b) => (e ? no(e) : ok(b)))), img = png.decode(whole), px = src.map((b) => png.decode(b));
        eq([img.w, img.h, Buffer.from(img.data).equals(Buffer.concat(px.map((p) => Buffer.from(p.data))))], [1024, 400, true], `${cc}: the parts' own pixels, in order`);
    }
    const s = new season.Season({ dir }); s.load(); season.use(s);
    eq([s.key, season.get()], ['', ''], 'nothing kept: the look\'s own picture');
    eq(await hear(s, []), 0, 'no picture for this country: nothing changes');
    const sg = parts('sg');
    eq([await hear(s, sg.map((p, i) => (i ? p : Object.assign({}, p, { icon: undefined })))), s.key], [0, ''], 'not all fetched yet');
    eq([await hear(s, sg), s.key, season.get().slice(0, 22)], [1, 'sg 1.0.5', 'data:image/png;base64,'], 'put together');
    eq(await hear(s, sg), 0, 'once');
    const again = new season.Season({ dir }); again.load(); eq([again.key, again.src === s.src], ['sg 1.0.5', true], 'kept for the next start');
    eq([await hear(s, parts('jp').slice(1)), s.key], [0, 'sg 1.0.5'], 'another country, not all there: the old one stays');
    eq([await hear(s, parts('jp')), s.key], [1, 'jp 1.0.5'], 'another country');
    eq([await hear(s, parts('jp', '1.0.6')), s.key], [1, 'jp 1.0.6'], 'a new picture for it');
    const mixed = parts('sg', '1.0.9'); mixed[0].icon = parts('de')[0].icon; eq([await hear(s, mixed), s.key], [0, 'jp 1.0.6'], 'parts of two pictures are not joined');
    const bad = path.join(path.dirname(dir), 'x.png'); fs.writeFileSync(bad, 'no'); const b = parts('sg', '1.0.8'); b[1].icon = bad; eq([await hear(s, b), s.key], [0, 'jp 1.0.6'], 'a broken part');
    eq([await hear(s, []), s.key, season.get(), fs.existsSync(path.join(dir, 'picture.png'))], [1, '', '', false], 'a country without one: the look\'s own again, nothing left on the disk');
    fs.writeFileSync(path.join(dir, 'key'), 'sg 1.0.5 999'); fs.writeFileSync(path.join(dir, 'picture.png'), 'cut'); const cut = new season.Season({ dir }); cut.load(); eq(cut.key, '', 'a file cut off by a power loss is not used');
    eq([s.isPart({ id: 'bcs-season-sg-1of3' }), s.isPart({ id: 'bcsnews-x' }), s.isPart(null)], [true, false, false]);
    console.log(`season: ${checks} checks pass`);
})().catch((e) => { console.error(e); process.exit(1); });
