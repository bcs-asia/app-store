'use strict';
/* BCS's own server as the source of the full BCS Store and BCS's apps (3.7.0; ota/README.md).
 *
 * The server is one https source of the car's updater, with the same address for every car (so a USB stick can be a copy of it). The updater
 * sends this install's id with each request, as a "code" (its MGU-Codes header: to that server only). The server knows from BCS-stats
 * whether that car is activated: if so it lists the full Store and the apps, else BCS Store Lite alone. No one signs in or types anything.
 *
 * The move from GitHub, one request at a time, each on the updater's next state:
 *   1. the server is added as a source, beside the GitHub ones;
 *   2. this install's id is added to it as a code;
 *   3. only when BCS has turned the move on for this car (the server's answer to the code says "move"), the server has just been read and
 *      lists everything a GitHub source does, at that version or a newer one, that GitHub source is removed. The updater then hands
 *      its apps to the source that lists them under the same id and title: nothing is installed again.
 * Until all that is so GitHub stays, and the car updates as before. When BCS turns the move off again, holds() is false and the Store adds the
 * GitHub sources back. The full Store that came from the server itself has moved already, whatever the switch says.
 *
 * The way back (3.7.1; before it a moved car could not go back: all it had then belonged to the server, see the line above). Two things start
 * it: the server's answer says "back" for this car, or the server could not be read for two days while the car's other sources could
 * (watch()). Then the Store wants the GitHub sources again, and once they list everything the car has from the server, at that version
 * or a newer one, the server is removed: the updater hands the apps to GitHub, and nothing is installed again. After a week the server is tried again.
 *
 * Pure: next() says what to ask, the caller sends it (src/store.js; Store Lite's src/lite.js). */
const MOVE = /\bmove\b/, BACK = /\bback\b/;
const DOWN_MS = 48 * 3600 * 1000, BACK_MS = 7 * 24 * 3600 * 1000, CLOCK_SET = Date.UTC(2026, 11, 1);     // a head unit's clock can start in the past
const AGAIN_MS = 10 * 60 * 1000;        // one that was refused or came to nothing is asked again after this
const CODES_SINCE = [0, 8, 64];         // mgu-updater before this knows no codes; every BCS Updater does

const parts = (v) => String(v || '').split('.').map((n) => Number(n) || 0);
function cmp(a, b) {
    const x = parts(a), y = parts(b);
    for (let i = 0; i < 3; i++) {
        if ((x[i] || 0) !== (y[i] || 0)) { return (x[i] || 0) < (y[i] || 0) ? -1 : 1; }
    }
    return 0;
}

const label = (src) => String((src && (src.label || src.repo)) || '');
const isMoved = (repo, moved) => (moved || []).some((m) => m.toLowerCase() === String(repo).toLowerCase());
const sourceOf = (st, o) => (st && Array.isArray(st.sources) && o.url ? st.sources.find((s) => s && label(s) === o.url) || null : null);
const comps = (st) => (st && Array.isArray(st.components) ? st.components.filter(Boolean) : []);
const baseId = (c) => c.listedId || c.id;

function takesCodes(st, o) {
    const v = st && st.updater && st.updater.version;
    return o.link === 'bcs-updater' || (!!v && cmp(v, CODES_SINCE.join('.')) >= 0);
}

/* The server's kept answer to this install's id: { ok, status }, or null while it is not there. The state gives a code's last 4 characters only. */
function answer(st, o) {
    const src = sourceOf(st, o);
    const list = src && Array.isArray(src.codes) ? src.codes : [];
    const end = String(o.code || '').slice(-4).toLowerCase();
    return (end && list.find((c) => c && String(c.last4).toLowerCase() === end)) || null;
}

/* The car takes BCS's apps from the server: activated, and the move is on for it, or its Store came from there. */
function holds(st, o) {
    const src = sourceOf(st, o);
    const a = answer(st, o);
    if (o.back || !src || !a || !a.ok || (!o.always && BACK.test(String(a.status || '')))) {
        return false;
    }
    return !!o.always || MOVE.test(String(a.status || '')) || comps(st).some((c) => c.id === o.store && c.installed && c.source === src.id);
}

/* What old lists, or the car has from it, that the server does not list at that version or a newer one: ids (none: old can go). */
function missing(st, old, src) {
    const theirs = comps(st).filter((r) => r.source === src.id);
    return comps(st).filter((c) => c.source === old.id).filter((c) => !theirs.some((r) => baseId(r) === baseId(c) &&
        cmp(r.version, c.version) >= 0 && cmp(r.version, c.installed) >= 0)).map((c) => baseId(c));
}

/* What is kept of the way back, from one state to the next: { back: since when, or 0, down: since when the server cannot be read, or 0 }. */
function watch(st, o, kept) {
    const k = { back: Number(kept && kept.back) || 0, down: Number(kept && kept.down) || 0 };
    if (o.now < CLOCK_SET) { return k; }
    if (k.back && (o.now - k.back >= BACK_MS || o.now < k.back)) { k.back = 0; k.down = 0; }
    const src = sourceOf(st, o);
    if (!src) { return k; }
    const a = answer(st, o);
    if (src.status === 'ok') {
        k.down = 0;
        if (!k.back && a && a.ok && BACK.test(String(a.status || ''))) { k.back = o.now; }
    } else if (src.status === 'error' && st.sources.some((s) => s && s !== src && !s.usb && !s.builtin && s.type !== 'usb' && s.status === 'ok')) {
        if (!k.down || o.now < k.down) { k.down = o.now; }
        if (!k.back && o.now - k.down >= DOWN_MS) { k.back = o.now; }
    }
    return k;
}

/* On the way back: the server can go, as GitHub's sources, just read, list all the car has from it. */
function covered(st, o, src) {
    const olds = st.sources.filter((s) => s && s.status === 'ok' && isMoved(label(s), o.moved)).map((s) => s.id);
    return olds.length > 0 && comps(st).filter((c) => c.source === src.id && c.installed).every((c) =>
        comps(st).some((r) => olds.indexOf(r.source) >= 0 && baseId(r) === baseId(c) && cmp(r.version, c.installed) >= 0));
}

/* The next request for the updater, or null. o: { url, moved, store: this app's id, code: this install's id ('' while the car is not activated),
 * link: the updater in use, back: on the way back (watch), always: move whatever the switch says, tried: an object kept by the caller, now }. */
function next(st, o) {
    if (!o.url || !st || !Array.isArray(st.sources) || !o.code || st.busy) {
        return null;
    }
    const once = (key, req) => {
        if (o.tried[key] && o.now - o.tried[key] < AGAIN_MS && o.now >= o.tried[key]) { return null; }
        o.tried[key] = o.now;
        return req;
    };
    const src = sourceOf(st, o);
    if (o.back) {
        return src && covered(st, o, src) ? once(`back:${src.id}`, { op: 'source-remove', id: src.id }) : null;
    }
    if (!src) {
        return takesCodes(st, o) ? once('add', { op: 'source-add', type: 'https', url: o.url }) : null;
    }
    if (!Array.isArray(src.codes)) {
        return null;
    }
    const mine = answer(st, o);
    if (!mine) {
        const stale = src.codes.find((c) => c && c.ok === false);       // an id this install had before
        return (stale && once(`code-remove:${stale.id}`, { op: 'code-remove', source: src.id, id: stale.id })) ||
            once('code', { op: 'code-add', source: src.id, code: o.code });
    }
    if (src.status !== 'ok' || !holds(st, o)) {
        return null;
    }
    const old = st.sources.find((s) => s && !s.builtin && !s.usb && s.id !== src.id && isMoved(label(s), o.moved) && !missing(st, s, src).length);
    return old ? once(`drop:${old.id}`, { op: 'source-remove', id: old.id }) : null;
}

module.exports = { next, holds, watch, answer, sourceOf, missing, isMoved, takesCodes, cmp, AGAIN_MS, DOWN_MS, BACK_MS };
