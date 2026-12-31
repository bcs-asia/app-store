'use strict';
/* BCS Store's replaceable backdrop photo (3.4.27, src/bcs_custom_bg.js): an admin can drop a PNG/JPG/WebP at
 * <data>/background/<key>.(png|jpg|jpeg|webp) to replace a look's built-in picture without a new release, with an
 * optional <key>.overlay darkening it for readability. No disk access happens outside refresh(); get()/overlay()
 * only ever read what the last refresh() found, which store_frame.js's screenOf() (must stay I/O-free) relies on. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const customBg = require('../src/bcs_custom_bg.js');
const storeFrame = require('../src/store_frame.js');
const fixture = require('./fixture.js');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };

function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-custom-bg-test-')); }
const bgDir = (dir) => { const d = path.join(dir, 'background'); fs.mkdirSync(d, { recursive: true }); return d; };

// a minimal but genuine 1x1 PNG, so base64 round-tripping is a real check, not just string plumbing
const PNG_1X1 = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

// --- no override file at all: falls back to the embedded picture, no overlay ---
(() => {
    const dir = tmpDir();
    customBg.refresh(dir);
    eq(customBg.get('newyear', 'EMBEDDED'), 'EMBEDDED', 'no background/ dir yet: the embedded picture is used');
    eq(customBg.overlay('newyear'), 0, 'no override: no overlay either');
})();

// --- a live override photo: picked up, round-trips, and gets the default overlay ---
(() => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(bgDir(dir), 'newyear.png'), PNG_1X1);
    customBg.refresh(dir);
    const src = customBg.get('newyear', 'EMBEDDED');
    ok(src.startsWith('data:image/png;base64,'), 'a .png override is served as an image/png data URI');
    eq(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64'), PNG_1X1, 'the bytes round-trip exactly');
    eq(customBg.overlay('newyear'), customBg.DEFAULT_OVERLAY, 'no .overlay file: falls back to the default darkening');
    eq(customBg.get('carbon', 'EMBEDDED'), 'EMBEDDED', 'a different look with no file of its own is untouched');
    eq(customBg.overlay('red'), 0, 'a different look with no file of its own gets no overlay either');
})();

// --- .overlay file: read, clamped to 0..1, and a non-numeric one falls back to the default ---
(() => {
    const dir = tmpDir();
    const dir2 = bgDir(dir);
    fs.writeFileSync(path.join(dir2, 'carbon.jpg'), PNG_1X1);
    fs.writeFileSync(path.join(dir2, 'carbon.overlay'), '0.5');
    customBg.refresh(dir);
    ok(customBg.get('carbon', 'EMBEDDED').startsWith('data:image/jpeg;base64,'), '.jpg is served as image/jpeg');
    eq(customBg.overlay('carbon'), 0.5, 'a numeric .overlay file is used as-is');

    fs.writeFileSync(path.join(dir2, 'carbon.overlay'), '4');
    customBg.refresh(dir);
    eq(customBg.overlay('carbon'), 1, 'an out-of-range .overlay value is clamped to 1');

    fs.writeFileSync(path.join(dir2, 'carbon.overlay'), 'not-a-number');
    customBg.refresh(dir);
    eq(customBg.overlay('carbon'), customBg.DEFAULT_OVERLAY, 'a non-numeric .overlay file falls back to the default');
})();

// --- an oversized file is refused outright: falls back to the embedded picture, no overlay ---
(() => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(bgDir(dir), 'red.png'), Buffer.alloc(7 * 1024 * 1024, 1));
    customBg.refresh(dir);
    eq(customBg.get('red', 'EMBEDDED'), 'EMBEDDED', 'a file over the size cap is left out, not served');
    eq(customBg.overlay('red'), 0, 'and gets no overlay either, since there is no override in effect');
})();

// --- refresh() is cheap to call again: an unchanged file is not re-read (same data URI instance back) ---
(() => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(bgDir(dir), 'newyear.png'), PNG_1X1);
    customBg.refresh(dir);
    const first = customBg.get('newyear', 'EMBEDDED');
    customBg.refresh(dir);
    ok(customBg.get('newyear', 'EMBEDDED') === first, 'an untouched file is not re-read on the next refresh()');

    fs.writeFileSync(path.join(bgDir(dir), 'newyear.png'), Buffer.concat([PNG_1X1, Buffer.from([0])]));
    customBg.refresh(dir);
    ok(customBg.get('newyear', 'EMBEDDED') !== first, 'a changed file (different size) is re-read on the next refresh()');
})();

// --- integration: store_frame.js's screenOf() paints a dark rect over an override photo, matching its box ---
(() => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(bgDir(dir), 'newyear.png'), PNG_1X1);
    customBg.refresh(dir);
    const st = storeFrame.layoutOf(fixture.model({ look: 'newyear', tab: 'store' }), {}).st;
    const photo = st.components.find((c) => c.name === 'bgPhoto');
    const overlay = st.components.find((c) => c.name === 'bgOverlay');
    ok(photo && overlay, 'an override photo in effect gets a bgOverlay sibling component');
    eq([overlay.x, overlay.y, overlay.w, overlay.h], [photo.x, photo.y, photo.w, photo.h], 'the overlay matches the photo\'s own box');
    eq(overlay.opts.color, '#00000038', 'its alpha matches the default overlay strength (0.22 of 255 ≈ 0x38)');

    customBg.refresh(tmpDir());    // an empty dir: no override left for any look
    const stPlain = storeFrame.layoutOf(fixture.model({ look: 'newyear', tab: 'store' }), {}).st;
    ok(!stPlain.components.some((c) => c.name === 'bgOverlay'), 'no override in effect: no bgOverlay, screen unchanged from before this feature');
})();

console.log(`custom_bg: ${checks} checks pass`);
