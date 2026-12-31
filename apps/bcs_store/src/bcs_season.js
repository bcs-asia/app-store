'use strict';
/* 3.6.8: the New Year picture of the country the car is in, chosen by BCS (analytics/worker/src/season.js). The feed lists it as components
 * bcs-season-<country>-<i>of<n>, whose icons are the picture's rows, cut because the updater keeps icons of up to 128 KiB. The parts have one
 * palette and one width, so they are put together without decoding to pixels, once, and kept in <data>/season: later starts, and a car
 * without internet, read that one file. Only the car's own picture is ever here; until it is, or where the country has none, the look's own
 * picture shows (src/bcs_newyear_assets.js). get() does no I/O: screenOf() calls it for every frame. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { writeFileDurable, makeDir } = require('./bcs_fs.js');

const PART = /^bcs-season-([a-z]{2})-([1-6])of([1-6])$/;
const SIG = Buffer.from('89504e470d0a1a0a', 'hex');
const MAX_PART = 128 * 1024, MAX_ALL = 768 * 1024, SIDE = 1024;
const VER = /^\d{1,3}\.\d{1,3}\.\d{1,10}$/;

const CRC = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) { c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; }
        t.push(c >>> 0);
    }
    return t;
})();
function chunk(type, body) {
    const b = Buffer.concat([Buffer.alloc(4), Buffer.from(type, 'latin1'), body, Buffer.alloc(4)]);
    let c = 0xffffffff;
    for (let i = 4; i < b.length - 4; i++) { c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); }
    b.writeUInt32BE(body.length, 0);
    b.writeUInt32BE((c ^ 0xffffffff) >>> 0, b.length - 4);
    return b;
}

/* One part: { w, h, pal, z }, or an error for anything but an 8-bit palette PNG. */
function read(buf) {
    if (buf.length > MAX_PART || !buf.slice(0, 8).equals(SIG)) { throw new Error('season: not a PNG part'); }
    const p = { z: [] };
    for (let o = 8; o + 12 <= buf.length;) {
        const n = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = o + 8;
        if (d + n + 4 > buf.length) { throw new Error('season: part cut off'); }
        const body = buf.slice(d, d + n);
        if (type === 'IHDR') { p.head = body; } else if (type === 'PLTE') { p.pal = body; } else if (type === 'IDAT') { p.z.push(body); }
        o = d + n + 4;
    }
    if (!p.head || p.head.length !== 13 || !p.pal || !p.z.length || p.head[8] !== 8 || p.head[9] !== 3 || p.head[12] !== 0) { throw new Error('season: not an 8-bit palette part'); }
    p.w = p.head.readUInt32BE(0);
    p.h = p.head.readUInt32BE(4);
    if (!(p.w >= 1 && p.w <= SIDE && p.h >= 1 && p.h <= SIDE)) { throw new Error('season: part too big'); }
    return p;
}

/* A part's rows, inflated as a stream that stops when there is more than its header says (Node 8 has no other bound). */
function rows(p, cb) {
    const want = p.h * (p.w + 1), got = [], z = zlib.createInflate();
    let n = 0, done = false;
    const end = (e) => { if (!done) { done = true; z.close(); cb(e, e ? null : Buffer.concat(got)); } };
    z.on('data', (b) => { n += b.length; if (n > want) { end(new Error('season: part longer than it says')); } else { got.push(b); } });
    z.on('error', end);
    z.on('end', () => {
        const all = got.length ? Buffer.concat(got) : Buffer.alloc(0);
        if (n !== want) { end(new Error('season: part shorter than it says')); return; }
        for (let y = 0; y < p.h; y++) { if (all[y * (p.w + 1)] !== 0) { end(new Error('season: filtered rows')); return; } }
        end(null);
    });
    z.end(Buffer.concat(p.z));
}

/* The parts, top to bottom -> one PNG. */
function join(bufs, cb) {
    let parts;
    try {
        parts = bufs.map(read);
        if (parts.some((p) => p.w !== parts[0].w || !p.pal.equals(parts[0].pal)) || parts.reduce((n, p) => n + p.h, 0) > SIDE) { throw new Error('season: the parts are not of one picture'); }
    } catch (e) { cb(e); return; }
    const all = [];
    const next = (i) => {
        if (i < parts.length) { rows(parts[i], (e, r) => { if (e) { cb(e); } else { all.push(r); next(i + 1); } }); return; }
        zlib.deflate(Buffer.concat(all), (e, z) => {
            if (e) { cb(e); return; }
            const head = Buffer.from(parts[0].head);
            head.writeUInt32BE(parts.reduce((n, p) => n + p.h, 0), 4);
            cb(null, Buffer.concat([SIG, chunk('IHDR', head), chunk('PLTE', parts[0].pal), chunk('IDAT', z), chunk('IEND', Buffer.alloc(0))]));
        });
    };
    next(0);
}

const uri = (buf) => `data:image/png;base64,${buf.toString('base64')}`;

class Season {
    constructor(opts) {
        this.dir = opts.dir;
        this.key = '';           // '<country> <version>' of the picture in use
        this.src = '';
        this._busy = '';
        this._bad = '';          // parts that could not be put together: not tried again in this run
    }

    _file(n) { return path.join(this.dir, n); }

    /* The kept picture, at the start of the Store. */
    load() {
        try {
            const key = fs.readFileSync(this._file('key'), 'utf8').trim(), buf = fs.readFileSync(this._file('picture.png'));
            if (/^[a-z]{2} [\d.]+ \d+$/.test(key) && Number(key.split(' ')[2]) === buf.length && buf.length <= MAX_ALL && buf.slice(0, 8).equals(SIG)) {
                this.key = key.split(' ').slice(0, 2).join(' ');
                this.src = uri(buf);
            }
        } catch (e) { /* none kept */ }
    }

    isPart(c) { return !!c && PART.test(String(c.id)); }

    /* The feed's components after a read of the feed that worked; changed() when another picture is to be drawn. */
    hear(list, changed) {
        const mine = (list || []).filter((c) => this.isPart(c));
        if (!mine.length) {
            if (this.key) { this._drop(); changed(); }          // this country has no picture (any more)
            return;
        }
        const m = PART.exec(mine[0].id), n = Number(m[3]), v = String(mine[0].version || '');
        const parts = [];
        for (let i = 1; i <= n; i++) { parts.push(mine.find((c) => c.id === `bcs-season-${m[1]}-${i}of${n}` && String(c.version) === v)); }
        const key = `${m[1]} ${v}`;
        if (!VER.test(v) || key === this.key || key === this._busy || key === this._bad || parts.some((c) => !c || typeof c.icon !== 'string' || !path.isAbsolute(c.icon))) {
            return;                                              // here already, or not all fetched yet: the picture shown stays
        }
        let bufs;
        try { bufs = parts.map((c) => { if (fs.statSync(c.icon).size > MAX_PART) { throw new Error('season: part too big'); } return fs.readFileSync(c.icon); }); } catch (e) { return; }
        this._busy = key;
        join(bufs, (e, png) => {
            if (this._busy !== key) { return; }                  // another country's was asked for meanwhile, or none
            this._busy = '';
            if (e || png.length > MAX_ALL) { this._bad = key; return; }
            this.key = key;
            this.src = uri(png);
            this._keep(png);
            changed();
        });
    }

    _keep(png) {
        try {
            makeDir(this.dir);
            try { fs.unlinkSync(this._file('key')); } catch (e) { /* none */ }
            writeFileDurable(this._file('picture.png'), png);
            writeFileDurable(this._file('key'), `${this.key} ${png.length}`);
        } catch (e) { /* shown in this run only */ }
    }

    _drop() {
        this.key = '';
        this.src = '';
        this._busy = '';
        ['key', 'picture.png'].forEach((n) => { try { fs.unlinkSync(this._file(n)); } catch (e) { /* none */ } });
    }
}

/* The one the screens draw from (src/store_frame.js); store.js sets it. */
let live = null;
module.exports = { Season, join, use: (s) => { live = s; }, get: () => (live && live.src) || '' };
