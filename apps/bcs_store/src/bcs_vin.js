'use strict';
/* This car's VIN (chassis number), read from the head unit's own OAP SDK, so BCS Store can tell BCS which car an
 * install belongs to even on cars set up without an activation token (the technician-typed VIN that src/bcs_activation.js
 * carries). BMW's SDK ships getVin as a public util (oap-sdk/src/utils/getVin.js, the one x_call uses before an
 * emergency call); it is listed in mgu-app.json's "sdk" so the car's linker bundles it. Everything here fails quietly
 * to '': a VIN is only ever sent when a real, valid 17-character one is read, so a car that cannot read it is left
 * exactly as it was. Nothing here is ever shown on screen.
 *
 * Nothing in this file verifies the VIN against anything or decides whether the Store runs - like bcs_activation.js's
 * read(), it only reports what the car says its VIN is; bcs_lock.js alone decides whether the Store is locked. */

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;    // ISO 3779: 17 characters, the letters I/O/Q never used

// The SDK's getVin, resolved once. undefined = not looked up yet; null = this SDK build has none; else the function.
let resolved;
function sdkGetVin() {
    if (resolved !== undefined) {
        return resolved;
    }
    resolved = null;
    try {
        // a literal require so the car's linker (and browserify) bundles it; required lazily and caught so a build
        // whose SDK lacks it can never stop the Store from loading
        let m = require('oap-sdk/src/utils/getVin');
        if (m && typeof m !== 'function' && typeof m.getVin === 'function') {
            m = m.getVin;
        }
        if (typeof m === 'function') {
            resolved = m;
        }
    } catch (e) {
        resolved = null;
    }
    return resolved;
}

/* A value from getVin (a string, or an object carrying one) as a valid upper-case VIN, or '' if it is not one. */
function clean(v) {
    const raw = v && typeof v === 'object' ? (v.vin || v.VIN || '') : v;
    const s = String(raw == null ? '' : raw).trim().toUpperCase();
    return VIN_RE.test(s) ? s : '';
}

function available() {
    return typeof sdkGetVin() === 'function';
}

/* Resolves to this car's VIN, or '' when it cannot be read or is not a valid VIN. Never rejects, never throws, and
 * always settles within timeoutMs (default 8 s) so a getVin that hangs can never hold anything up. `app` is the
 * OnlineApp instance; some SDK builds take it, some take nothing, so both call shapes are tried. */
function readVin(app, timeoutMs) {
    const fn = sdkGetVin();
    if (typeof fn !== 'function') {
        return Promise.resolve('');
    }
    return new Promise((resolve) => {
        let done = false;
        const finish = (v) => {
            if (!done) {
                done = true;
                resolve(clean(v));
            }
        };
        const timer = setTimeout(() => finish(''), timeoutMs || 8000);
        if (timer && timer.unref) {
            timer.unref();
        }
        let r;
        try {
            r = fn(app);
        } catch (e) {
            try { r = fn(); } catch (e2) { r = ''; }
        }
        if (r && typeof r.then === 'function') {
            r.then((v) => { clearTimeout(timer); finish(v); }, () => { clearTimeout(timer); finish(''); });
        } else {
            clearTimeout(timer);
            finish(r);
        }
    });
}

module.exports = { readVin, clean, available, VIN_RE };
