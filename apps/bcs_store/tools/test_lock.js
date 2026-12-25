'use strict';
/* BCS remote lock (src/bcs_lock.js): fails open until the feed actually says otherwise, stays locked across a mere
 * disconnection once it has, and the backdoor fires exactly once per install. No I/O beyond a throwaway temp folder. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Lock, LOCK_COMPONENT_ID, ACTIVE_COMPONENT_ID, TAPS_NEEDED, TAP_WINDOW_MS } = require('../src/bcs_lock.js');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };

function tmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-lock-test-'));
}

// --- fails open: before any feed has ever been read ---
(() => {
    const l = new Lock({ dir: tmpDir() });
    eq(l.wanted(), false, 'never heard from the feed at all: unlocked');
})();

// --- applyFeed(): the marker's presence (or absence) is what decides it ---
(() => {
    const l = new Lock({ dir: tmpDir() });
    eq(l.applyFeed([{ id: 'some-app' }, { id: LOCK_COMPONENT_ID }]), true, 'the marker present among other components: locked');
    eq(l.wanted(), true, 'cached: wanted() agrees right after');
    eq(l.applyFeed([{ id: 'some-app' }]), false, 'a later read with the marker gone: unlocked');
    eq(l.wanted(), false, 'cached: wanted() agrees right after');
})();
(() => {
    const l = new Lock({ dir: tmpDir() });
    eq(l.applyFeed([]), false, 'an empty components list: unlocked');
    eq(l.applyFeed(null), false, 'not even an array: unlocked, not thrown');
    eq(l.applyFeed(undefined), false, 'undefined: unlocked, not thrown');
})();
(() => {
    const l = new Lock({ dir: tmpDir() });
    eq(l.isMarker({ id: LOCK_COMPONENT_ID }), true, 'isMarker: the exact id');
    eq(l.isMarker({ id: 'bcs-remote-lock-ish' }), false, 'isMarker: a near-miss id is not the marker');
    eq(l.isMarker(null), false, 'isMarker: null is never the marker');
})();

// --- a lock, once cached, survives a later call this file's own doc promises it should (going offline is not an unlock) ---
(() => {
    const l = new Lock({ dir: tmpDir() });
    l.applyFeed([{ id: LOCK_COMPONENT_ID }]);
    eq(l.wanted(), true, 'locked by the feed');
    // store.js only ever calls applyFeed again on a successful read (feed.status === 'ok'); a missing/erroring/
    // checking feed in between calls nothing at all, so wanted() must still read the last real answer
    eq(l.wanted(), true, 'no further applyFeed call (as if the feed went quiet): still locked, not reset');
})();

// --- the dir is resolved fresh each time (a function), not captured once at construction ---
(() => {
    let dir = tmpDir();
    const l = new Lock({ dir: () => dir });
    l.applyFeed([{ id: LOCK_COMPONENT_ID }]);
    eq(l.wanted(), true, 'locked under the first dir');
    const dir2 = tmpDir();
    dir = dir2;
    eq(l.wanted(), false, 'the dir changed (a test fixture reassigning it, like app._dataDir): a fresh, unlocked folder');
})();

// --- the backdoor: TAPS_NEEDED taps, each within TAP_WINDOW_MS, grants a standing exemption exactly once ---
(() => {
    const l = new Lock({ dir: tmpDir() });
    l.applyFeed([{ id: LOCK_COMPONENT_ID }]);
    eq(l.wanted(), true, 'locked to start with');
    for (let i = 0; i < TAPS_NEEDED - 1; i++) {
        eq(l.tap(), false, `tap ${i + 1} of ${TAPS_NEEDED}: not enough yet`);
    }
    eq(l.wanted(), true, `still locked after ${TAPS_NEEDED - 1} taps`);
    eq(l.tap(), true, `tap ${TAPS_NEEDED}: the sequence completes`);
    eq(l.wanted(), false, 'unlocked the moment the sequence completes');
    eq(l.tap(), false, 'tapping again after it already fired: nothing happens (spent)');
    eq(l.wanted(), false, 'still unlocked');
    eq(l.applyFeed([{ id: LOCK_COMPONENT_ID }]), true, 'BCS can still flip the feed flag back to locked...');
    eq(l.wanted(), false, '...but the override outranks it: this install stays exempt for good');
})();

// --- the backdoor only counts a burst of taps, not scattered ones far apart ---
(() => {
    const l = new Lock({ dir: tmpDir() });
    for (let i = 0; i < TAPS_NEEDED - 1; i++) {
        eq(l.tap(), false, `tap ${i + 1}: not enough yet`);
    }
    l._tapAt -= TAP_WINDOW_MS + 500;      // simulate a long pause before the last tap
    eq(l.tap(), false, 'the gap was too long: the count restarted, so the sequence has not completed');
})();

// --- the backdoor persists across instances (a restart), via the one file it writes ---
(() => {
    const dir = tmpDir();
    const a = new Lock({ dir });
    for (let i = 0; i < TAPS_NEEDED; i++) { a.tap(); }
    eq(a.wanted(), false, 'unlocked in this instance');
    const b = new Lock({ dir });
    eq(b.overridden(), true, 'a fresh instance over the same data folder sees the override was already used');
    eq(b.tap(), false, 'and its own tap sequence is already spent too');
})();

// --- with a version (BCS Store): the backdoor works once for each version, and an update ends it ---
(() => {
    const dir = tmpDir();
    let version = '3.4.59';
    const make = () => new Lock({ dir, version: () => version });
    const burst = (l) => { let n = 0; for (let i = 0; i < TAPS_NEEDED; i++) { if (l.tap()) { n += 1; } } return n; };
    fs.writeFileSync(path.join(dir, 'lock-override'), '1');       // used for good in 3.4.58 or older
    let l = make();
    l.applyFeed([{ id: LOCK_COMPONENT_ID }]);
    eq(l.wanted(), true, 'an exemption from before versions counted has ended');
    eq(burst(l), 1, 'ten taps unlock it');
    eq(l.wanted(), false, 'unlocked');
    eq(make().wanted(), false, 'also after a restart in the same version');
    eq(burst(make()), 0, 'and the taps are spent in this version');
    version = '3.4.60';
    l = make();
    eq(l.wanted(), true, 'the next version is locked again, without hearing from the feed');
    eq(burst(l), 1, 'and has its ten taps back');
    eq(l.wanted(), false, 'unlocked for that version');
    eq(l.applyFeed([]), false, 'BCS unlocks it');
    eq(l.wanted(), false, 'unlocked anyway');
})();

// --- 3.4.61, with opts.known (BCS Store): a new install is locked until BCS answers; one that was there before is not ---
(() => {
    const make = (dir, known) => new Lock({ dir, version: () => '3.4.61', known: () => !!known });
    let dir = tmpDir();
    let l = make(dir); l.begin();
    eq([l.pending(), l.wanted()], [true, true], 'new install: locked at once');
    fs.writeFileSync(path.join(dir, 'install-id'), 'x');
    l = make(dir); l.begin();
    eq(l.wanted(), true, 'still locked after a restart, until BCS answers');
    eq(make(dir, true).wanted(), false, 'a car with an activation token is not held');
    l.applyFeed([]);
    eq([l.pending(), l.wanted()], [false, false], 'BCS answers not locked: open');
    l.begin();
    eq(l.wanted(), false, 'and stays open');
    dir = tmpDir(); l = make(dir); l.begin(); l.applyFeed([{ id: LOCK_COMPONENT_ID }]);
    eq([l.pending(), l.wanted()], [false, true], 'BCS answers locked: locked');
    ['install-id', 'lock-state', 'lock-override'].forEach((n) => {
        dir = tmpDir(); fs.writeFileSync(path.join(dir, n), '0'); l = make(dir); l.begin();
        eq(l.wanted(), false, `an install from before (${n}): the update does not lock it`);
    });
    dir = tmpDir(); l = make(dir); l.begin();
    for (let i = 0; i < TAPS_NEEDED; i++) { l.tap(); }
    eq(l.wanted(), false, 'ten taps open a new install too');
    dir = tmpDir(); l = new Lock({ dir }); l.begin();
    eq(l.wanted(), false, 'other apps (no opts.known): open until told, as before');
})();

// --- hold() (3.5.2): a Store without the updater's key is locked, whatever was cached, until BCS says it is activated or it has the key ---
(() => {
    let key = false, version = '3.5.2';
    const make = (dir, known) => new Lock({ dir, version: () => version, known: () => !!known, held: () => !key });
    const put = (n, v) => { const d = tmpDir(); fs.writeFileSync(path.join(d, n), v); return d; };
    let dir = put('install-id', 'x');
    let l = make(dir); l.begin();
    eq(l.wanted(), false, 'begin() alone leaves an older install open');
    l.hold();
    eq(l.wanted(), true, 'no key: locked');
    dir = put('lock-state', '0'); l = make(dir); l.begin(); l.hold();
    eq(l.wanted(), true, 'no key, and an old "not locked" answer: locked (3.5.1 left it open)');
    l.applyFeed([]); l.hold();
    eq(l.wanted(), true, 'a feed an earlier version left in the updater does not open it');
    key = true; l = make(dir); l.begin();
    eq(l.wanted(), true, 'after the restart that brings the key: still, until BCS answers');
    l.applyFeed([{ id: LOCK_COMPONENT_ID }]);
    eq([l.pending(), l.wanted()], [false, true], 'not activated: locked');
    l.applyFeed([{ id: ACTIVE_COMPONENT_ID }]);
    eq(l.wanted(), false, 'activated: open');
    key = false; l = make(dir); l.hold();
    eq(l.wanted(), false, 'an activated car that loses its key stays open');
    dir = put('lock-state', '0'); l = make(dir); l.hold(); l.applyFeed([{ id: ACTIVE_COMPONENT_ID }]); l.hold();
    eq(l.wanted(), false, 'activated while it has no key, through a feed that is still there: open');
    key = true; dir = put('lock-state', '0'); l = make(dir); l.hold();
    eq(l.wanted(), false, 'a car with the key is never held');
    l.applyFeed([]);
    eq(l.wanted(), false, 'nor by a BCS-stats that does not send the activated marker yet');
    key = false; l = make(tmpDir(), true); l.hold();
    eq([l.pending(), l.wanted()], [false, false], 'a car with an activation token is not held');
    dir = put('lock-override', '3.5.1'); l = make(dir); l.hold();
    eq(l.wanted(), true, 'the ten taps of the version before are over');
    dir = put('lock-override', '3.5.2'); l = make(dir); l.hold();
    eq(l.wanted(), false, 'ten taps in this version open it');
    l = make(path.join(put('a-file', 'x'), 'a-file', 'data')); l.hold();
    eq(l.wanted(), true, 'locked also when nothing can be written');
    l = new Lock({ dir: tmpDir(), held: () => true }); l.hold();
    eq(l.wanted(), false, 'other apps (no opts.known): never held');
    eq(l.isMarker({ id: ACTIVE_COMPONENT_ID }), true, 'the activated marker is never an announcement');
})();

console.log(`lock: ${checks} checks pass`);
