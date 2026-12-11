'use strict';
/**
 * BCS Store: a replaceable backdrop photo for the Apps/Tools/USB cards (bgPhoto), swapped in without a new release -
 * for a seasonal promotion, a refreshed BCS Christmas scene, or anything else - by dropping a file on the car at
 *
 *   <data>/background/<key>.(png|jpg|jpeg|webp)
 *
 * where <key> is the look's photo id (src/bcs_look.js: 'xmas', 'carbon', 'red'). A look with no override file keeps
 * its own built-in picture (src/bcs_bg.js). No network, no app rebuild, no catalog release - the Store just needs to
 * start again (or be told to look again, refresh()) to pick up a new file placed at that path over SSH.
 *
 * An override photo may also bring a sibling <key>.overlay: a plain text file holding one number from 0 (no extra
 * darkening) to 1 (black). Admin photos rarely come pre-faded for the title text and cards the way the three built-in
 * backdrops were, so a photo with no .overlay file gets a sensible default (0.22) rather than none; a look with no
 * override photo gets none at all, same as before this feature existed.
 *
 * Split in two for the same reason src/bcs_look.js is: screenOf() (src/store_frame.js) draws every frame and must
 * stay I/O-free (tools/test_screens.js runs it with no disk), so get()/overlay() only ever read the in-memory cache
 * that refresh() (store.js, which already does its own I/O) fills in. refresh() itself is cheap to call again: each
 * key is a couple of stats, and a photo is only re-read and re-encoded when its size or mtime actually changed.
 */
const fs = require('fs');
const path = require('path');

const EXT_MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const EXTS = Object.keys(EXT_MIME);
const KEYS = ['xmas', 'carbon', 'red'];
const MAX_BYTES = 6 * 1024 * 1024;     // a sanity cap, not a quality target - see the BCS-admin README this ships with
const DEFAULT_OVERLAY = 0.22;

let cache = {};         // key -> dataUri (only ever replaced wholesale by refresh())
let stamps = {};        // key -> 'mtimeMs:size' of the file cache[key] was built from
let overlays = {};      // key -> 0..1, present only for a key that currently has a live override photo

function findFile(dir, key) {
    for (const ext of EXTS) {
        const p = path.join(dir, `${key}${ext}`);
        try {
            const st = fs.statSync(p);
            if (st.isFile() && st.size > 0) return { path: p, ext, stamp: `${st.mtimeMs}:${st.size}` };
        } catch (e) { /* not this extension, try the next */ }
    }
    return null;
}

/* The darkening strength for an override photo at `dir`/<key>.overlay, 0..1, defaulting to DEFAULT_OVERLAY when
 * that file is missing or not a plain number. Only ever called for a key that does have a live override. */
function readOverlay(dir, key) {
    try {
        const n = Number(fs.readFileSync(path.join(dir, `${key}.overlay`), 'utf8').trim());
        if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
    } catch (e) { /* no .overlay file, or it's not a number: use the default below */ }
    return DEFAULT_OVERLAY;
}

/* Re-check <dataDir>/background for each look's override file (and its optional .overlay) and refresh the in-memory
 * cache get()/overlay() read. Safe to call as often as wanted (e.g. once at startup, and again whenever Settings >
 * Theme is opened) - a look with no file, an unreadable file, or one over MAX_BYTES just falls back to the look's
 * own embedded picture, with no added overlay. */
function refresh(dataDir) {
    const dir = path.join(dataDir, 'background');
    const nextCache = {}, nextStamps = {}, nextOverlays = {};
    KEYS.forEach((key) => {
        const found = findFile(dir, key);
        if (!found) return;
        if (stamps[key] === found.stamp) {
            nextCache[key] = cache[key]; nextStamps[key] = found.stamp; nextOverlays[key] = overlays[key];
        } else {
            try {
                const buf = fs.readFileSync(found.path);
                if (buf.length > MAX_BYTES) return;    // left out of next*: falls back to the embedded photo
                nextCache[key] = `data:${EXT_MIME[found.ext]};base64,${buf.toString('base64')}`;
                nextStamps[key] = found.stamp;
            } catch (e) { return; }                    // left out of next*: falls back to the embedded photo
        }
        nextOverlays[key] = readOverlay(dir, key);
    });
    cache = nextCache;
    stamps = nextStamps;
    overlays = nextOverlays;
}

/* The data URI to draw for look-photo `key`, or `embedded` (the look's own built-in picture) when there's no live
 * override for it. Pure/in-memory - no I/O happens here, only inside refresh(). */
function get(key, embedded) { return cache[key] || embedded; }

/* The dark-overlay strength (0..1) to paint over `key`'s backdrop: 0 for a built-in picture (they're already faded
 * for readability), DEFAULT_OVERLAY or the admin's own <key>.overlay value for a live override. Pure/in-memory. */
function overlay(key) { return overlays[key] || 0; }

module.exports = { refresh, get, overlay, EXTS, KEYS, DEFAULT_OVERLAY };
