'use strict';
/* BCS remote lock: a safety switch BCS can flip for one install (or every install) from the BCS Store Live dashboard,
 * with no new app release - the App itself cannot reach the internet on a head unit (see bcs_stats.js), so like the
 * BCS feed and self-reactivation before it, this rides the one channel that does reach it: the native updater
 * polling a BCS-controlled URL the App added as a hidden source, and the App reading the answer back out of state.
 *
 * This file is meant to be copied as-is into any other BCS app (BCS RevCore, BCS Sound, BCS YouTube, ...): it has no
 * dependency on bcs_store itself, only Node's fs/path and a data directory to keep its small local files in. Each
 * app wires LOCK_COMPONENT_ID detection into its own feed-reading code the same way bcs_store does (store.js's
 * _shownFeed) and renders its own lock screen from wanted().
 *
 * Fails open, on purpose: until the App has actually heard from the feed at least once, or whenever it cannot reach
 * it, wanted() is false. A car that has never had the chance to check in is never locked out by a guess, and a
 * network hiccup never locks a car that was never told to be. Only an explicit "locked" answer, once received and
 * cached locally, keeps the lock in effect between check-ins (so later going properly offline does not quietly
 * un-lock it either) - updated every time the feed is read again, in either direction.
 *
 * One exception (3.4.61), only where opts.known is given (BCS Store): a brand-new install starts locked, until BCS has answered
 * once (begin() marks it, applyFeed() ends it). Before, it stayed open until the first answer, which on a car set up with
 * the MGU Store never came before a restart: its updater gives BCS Store no key, so the feed could not be added. An install
 * that was there before is never marked, so an update locks nobody; a car with BCS's activation token (known) is not held.
 *
 * And a second, hold() (3.5.1, stricter in 3.5.2), with opts.held: a Store the updater gives no key was not set up by BCS, and cannot
 * add the feed. It is held the same way, also with an old "not locked" answer cached from before auto-lock: only BCS's word that this
 * car is activated (ACTIVE_COMPONENT_ID in the feed, kept in lock-ok) opens it, or any answer once it has the key.
 *
 * The backdoor: tapping the BCS logo TAPS_NEEDED times, each within TAP_WINDOW_MS of the last, lifts the lock on this
 * one install without internet, to get a technician unstuck. With opts.version (BCS Store, 3.4.59) it works once for
 * each version of the app: the marker holds the version it was used in, so an update ends the exemption (a car BCS
 * still locks is locked again) and gives the taps back. Without opts.version it works once per install, for good.
 */
const fs = require('fs');
const path = require('path');
const { writeFileDurable, makeDir } = require('./bcs_fs.js');

const LOCK_COMPONENT_ID = 'bcs-remote-lock';   // present in the feed's components: this install should lock; absent: should not
const ACTIVE_COMPONENT_ID = 'bcs-activated';    // present: BCS has activated this car (the Worker sends it to 3.5.2 and later)
const TAPS_NEEDED = 10;
const TAP_WINDOW_MS = 4000;      // each tap must follow the last within this long, or the count starts over

class Lock {
    constructor(opts) {
        const o = opts || {};
        // a function, like bcs_stats.js's Stats.version: resolved fresh every call, not captured once, so a test
        // fixture that reassigns the data directory after construction (tools/test_store.js's app._dataDir) is honoured
        this.dir = typeof o.dir === 'function' ? o.dir : () => o.dir;
        this.version = typeof o.version === 'function' ? o.version : () => o.version;
        this.known = typeof o.known === 'function' ? o.known : null;
        this.held = typeof o.held === 'function' ? o.held : () => false;     // the updater gives this Store no key
        this._hold = false;     // hold() in this run, also when its marker could not be written
        this._taps = 0;
        this._tapAt = 0;
    }

    /* At the app's start, before its install id is made: a data folder with no id and no lock file is a new install, which waits
     * for BCS's first answer. A marker that cannot be written leaves it open. */
    begin() {
        if (this.known && !this._read('install-id') && !this._read('lock-state') && !this._read('lock-override')) {
            this._write('lock-pending', '1');
        }
    }

    /* The updater runs but this Store has no key (store.js _lockStep): waits for BCS, unless BCS has said it is activated. The marker
     * stays once the key is there, until the first answer. */
    hold() {
        if (this.known && !this.known() && this.held() && !this.pending() && this._read('lock-ok') !== '1') {
            this._hold = true;
            this._write('lock-pending', '1');
        }
    }

    /* A new install, or one without the key, that BCS has not answered yet. */
    pending() { return !!this.known && (this._hold || this._read('lock-pending') === '1'); }

    /* BCS's own last word was "locked", or it is that this car is activated: not a new install that merely waited for its first answer. */
    told() { return this._read('lock-state') === '1' || this._read('lock-ok') === '1'; }

    /* BCS's last word: this car is activated (3.7.0: what the full Store and its updates from BCS's server need). */
    active() { return this._read('lock-ok') === '1'; }

    /* What the marker holds when the backdoor was used here: the app's version, or '1' where the app gives none. */
    _mark() { return String(this.version() || '') || '1'; }

    _file(n) { return path.join(this.dir(), n); }

    _read(n) { try { return fs.readFileSync(this._file(n), 'utf8').trim(); } catch (e) { return ''; } }

    _write(n, v) {
        try {
            makeDir(this.dir());
            // fsync'd: this app fails open when it has no cached answer, so a "locked" cache lost to an abrupt
            // power-off (not a clean shutdown) would quietly un-lock a car until its next check-in, and a lost
            // lock-override marker would mean the one-time backdoor stops being one-time
            writeFileDurable(this._file(n), v);
        } catch (e) { /* best-effort, like every other local marker this app keeps */ }
    }

    /* Written only when it changes: this runs with every state of the updater. */
    _keep(n, v) {
        if (this._read(n) !== v) {
            this._write(n, v);
        }
    }

    /* True once the backdoor was used in this version (or, without versions, ever): wanted() is then false whatever
     * the feed says, and tap() always returns false - the sequence is spent. */
    overridden() { return this._read('lock-override') === this._mark(); }

    /* Whether c (one of the feed's raw components, before anything strips it for display) is the lock marker - the
     * caller removes it from what it shows the same way it already removes news items, and calls applyFeed with
     * the full list so a car that was locked and is no longer is updated as promptly as one that just got locked. */
    isMarker(c) { return !!c && (c.id === LOCK_COMPONENT_ID || c.id === ACTIVE_COMPONENT_ID); }

    /* Called once per feed read with its raw components (or an empty/missing list when the feed itself is down or
     * not yet reached - that is exactly the "fails open" case, since an absent marker reads as unlocked). Persists
     * what was just seen so wanted() reflects it until the next read, then returns the state just recorded. */
    applyFeed(components) {
        const has = (id) => Array.isArray(components) && components.some((c) => !!c && c.id === id);
        const locked = has(LOCK_COMPONENT_ID);
        const active = !locked && has(ACTIVE_COMPONENT_ID);
        this._keep('lock-state', locked ? '1' : '0');
        if (this.known) {
            this._keep('lock-ok', active ? '1' : '0');
        }
        if (this.pending() && (active || !this.held())) {
            this._hold = false;
            try { fs.unlinkSync(this._file('lock-pending')); } catch (e) { this._write('lock-pending', '0'); }
        }
        return locked;
    }

    /* The effective lock state right now: the override wins outright, otherwise the last state applyFeed recorded
     * (false before the first-ever successful read - see the file header). */
    wanted() {
        if (this.overridden()) {
            return false;
        }
        if (this.pending() && !this.known()) {
            return true;
        }
        return this._read('lock-state') === '1';
    }

    /* How many taps are still to come, once a few were made (3.5.10: the popup counts them down); 0 before that and after a pause. */
    tapsLeft() { return this._taps >= 3 && Date.now() - this._tapAt <= TAP_WINDOW_MS ? TAPS_NEEDED - this._taps : 0; }

    /* One logo tap. Returns true exactly once per version (see _mark): the tap that completes the sequence for
     * the first time, which is also the moment it writes lock-override and spends the backdoor for good. Every
     * other call (too few taps so far, too slow, or already spent) returns false. */
    tap() {
        if (this.overridden()) {
            return false;
        }
        const now = Date.now();
        if (now - this._tapAt > TAP_WINDOW_MS) {
            this._taps = 0;
        }
        this._tapAt = now;
        this._taps += 1;
        if (this._taps < TAPS_NEEDED) {
            return false;
        }
        this._taps = 0;
        this._write('lock-override', this._mark());
        return true;
    }
}

module.exports = { Lock, LOCK_COMPONENT_ID, ACTIVE_COMPONENT_ID, TAPS_NEEDED, TAP_WINDOW_MS };
