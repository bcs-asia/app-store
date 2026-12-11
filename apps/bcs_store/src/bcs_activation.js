'use strict';
/* BCS Store activation: whether this install is allowed to run.
 *
 * Why: the mgu-store sources mechanism is public by design (every store app, including this one, reads any GitHub
 * repo's releases/catalog.json as an installable source: see the BCS_SOURCES list in store.js). That means a copy of
 * bcs_store's own published release can be added as a source in another store app and installed without going
 * through the BCS Installer. This module is the only thing that stops that copy from doing anything once installed:
 * on every launch the Store checks for a signed activation token in its data folder, and if it is missing, invalid,
 * or made for a different car, the drawn screens show nothing but a lock message (src/store_ui.js lockedView).
 *
 * Token: { payload: base64(UTF-8 JSON bytes), signature: base64(RSA-SHA256 of those exact bytes) }, written by the
 * BCS Installer's install_bcs_store step as data/activation.json, right after mgu-install.js finishes (bcs_store_activation.sh,
 * added to mgu-install.js's --bcs-config extras). The payload: { product: 'BCS_STORE', hwid, vin, issued }. hwid is this
 * car's /etc/machine-id, sha256'd; a token only verifies on the car it was issued for. The private key that signs it lives
 * only in the BCS activation server (tools/bcs_activation_server/, run as a Cloudflare Worker next to bcs-stats) - never in
 * this app, never in the Installer, never in this repository.
 *
 * Grandfathering: a car already running bcs_store before this check existed has no token and would otherwise be locked
 * out by its own update. So an install with no token BUT with evidence of an earlier install is treated as already
 * legitimate the first time this version runs, and a small local marker (data/activation-legacy) remembers that
 * decision from then on - it is not a signed token and proves nothing to a court, only to this one Store, so it is
 * not a hole a third party can reuse: a copy with no prior install (any fresh install, anywhere that is not this
 * car's own upgrade) still has nothing to grandfather and stays locked.
 *
 * The evidence is two independent things, either is enough:
 *  - mgu-deploy's own bookkeeping (hasPriorInstall): mgu-deploy.js lays a new version at
 *    /var/opt/bcs_store/versions/<version>/ and only prunes an older version's folder once the new one is confirmed
 *    up, so on an upgrade's first run (old and new both fresh-launched OTA or through the Installer) versions/ still
 *    holds more than this one. This is true for literally any prior install, because it is mgu-deploy's job, not
 *    bcs_store's own - unlike the markers below it does not depend on the app ever having written anything.
 *  - app-level markers left by an earlier version (the look file, the stats install-id, a tripped feed flag, saved
 *    news): kept as a second, independent check, but these can all legitimately be absent on a long-running, never-
 *    customised car (install-id in particular is never written while STATS_URL is empty, see bcs_stats.js), so they
 *    are not relied on alone any more. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Matches the private key held only by the BCS activation server (tools/bcs_activation_server/). Replacing this file's
// key requires re-signing every car's token, so treat it the same as a release's signing key.
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA6RGDBAU6ISrJdlMJ1LCE
SbdkeDHJcmXpkpuABFteYaWaWtSX63nE9IqKkwKd67QONVA5UrAChD4uDTMi8+bg
nHseqTYI5tPtyfFDDxlABYv0ebAkdglainrHqPETgsAtFeheeIgfE4qtNb92U1YL
uzMpzIoJrlEkPZh/vbYo0qJdnRG2LsuwWgnpF/6R5XE9nlPBNIlEcPxN1pVna4Lx
D7+69DW7IyddpHTgF2z4w23+U1LLwalfLVSqvVNdWIAM4AZEiSV2UZRtLb6YmnOr
lt50HRElRd6av9IEtqFaCyCjfMgWUmoTShHu9cWuPlM8pVoa3pYYuAIcmm2U6aIn
7QIDAQAB
-----END PUBLIC KEY-----
`;

// This version's own folder name (.../bcs_store/versions/<THIS>/src/bcs_activation.js): mgu-deploy's layout, not
// anything this app chose, so it is read from where this file actually sits rather than from mgu-app.json/package.json
// (both of which could in principle disagree with where mgu-deploy actually placed this file).
const SELF_VERSION_DIR = path.basename(path.join(__dirname, '..'));

const TOKEN_FILE = 'activation.json';
const LEGACY_FILE = 'activation-legacy';
// Any of these existing means this data folder was already in use by bcs_store before the activation gate shipped
// (3.4.26): see their writers in store.js, bcs_news.js and bcs_stats.js.
const PRIOR_MARKERS = ['look', 'install-id', 'feed-tripped', 'feed-swapped'];

function readFile(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    } catch (e) {
        return null;
    }
}

/* This car's hardware id, the same value bcs_stats.js already falls back to as a statistics seed. Hashed so the raw
 * machine-id (which other things on the car may also use) never needs to leave this function. '' when it cannot be read. */
function hwid() {
    try {
        return crypto.createHash('sha256').update(fs.readFileSync('/etc/machine-id', 'utf8').trim()).digest('hex');
    } catch (e) {
        return '';
    }
}

function parseEnvelope(raw) {
    let envelope;
    try {
        envelope = JSON.parse(raw);
    } catch (e) {
        return null;
    }
    if (!envelope || typeof envelope.payload !== 'string' || typeof envelope.signature !== 'string') {
        return null;
    }
    return envelope;
}

/* The envelope's payload once its signature verifies against publicKeyPem, else null. Node's crypto.verify/createVerify
 * (not the ed25519 curve name, which the car's old Node does not have: see bcs_stats.js's install-id comment) works back
 * to very old Node versions, which is why this is RSA-SHA256 and not the Ed25519 the BCS Installer's own PC license uses.
 * Split from verifyEnvelope so tools/test_activation.js can check the signature logic with a throwaway test keypair,
 * never the real one (which exists only in tools/bcs_activation_server/, not in this app or this repository). */
function verifyPayload(envelope, publicKeyPem) {
    try {
        const payload = Buffer.from(envelope.payload, 'base64');
        const signature = Buffer.from(envelope.signature, 'base64');
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(payload);
        verifier.end();
        if (!verifier.verify(publicKeyPem, signature)) {
            return null;
        }
        const data = JSON.parse(payload.toString('utf8'));
        if (!data || data.product !== 'BCS_STORE' || typeof data.hwid !== 'string' || !data.hwid) {
            return null;
        }
        return data;
    } catch (e) {
        return null;
    }
}

function verifyEnvelope(envelope) {
    return verifyPayload(envelope, PUBLIC_KEY_PEM);
}

/* Writes a fresh token to TOKEN_FILE in dataDir, but only once it has verified for this exact car - used solely by
 * store.js's hidden reactivation source (_applyReactivation), which gets the envelope from the BCS activation server
 * over the updater (tools/bcs_activation_server/'s /v1/reactivate.json), never from anything this app trusts blindly.
 * A bad, foreign, or unparseable envelope is simply not written (returns false); nothing is ever half-written. Same
 * 644 permissions as the Installer's own write (bcs_store_activation.sh) - the payload is not secret. */
function writeToken(dataDir, envelope, publicKeyPem) {
    const data = verifyPayload(envelope, publicKeyPem || PUBLIC_KEY_PEM);
    if (!data || data.hwid !== hwid()) {
        return false;
    }
    try {
        fs.mkdirSync(dataDir, { recursive: true });
        const file = path.join(dataDir, TOKEN_FILE);
        fs.writeFileSync(file, JSON.stringify(envelope));
        fs.chmodSync(file, 0o644);
        return true;
    } catch (e) {
        return false;
    }
}

function hasPriorData(dataDir) {
    if (PRIOR_MARKERS.some((name) => fs.existsSync(path.join(dataDir, name)))) {
        return true;
    }
    try {
        return fs.readdirSync(path.join(dataDir, 'news')).length > 0;
    } catch (e) {
        return false;
    }
}

/* True when mgu-deploy's own versions/ folder (a sibling of dataDir, both directly under /var/opt/bcs_store/ - see
 * store.js's DATA_DIR) holds more than this running version: see the file header. versionDir: this version's own
 * folder name (versions/<version>), passed in rather than read from __dirname so tests can use a throwaway layout;
 * callers outside tests pass the real one (status() works it out from dataDir and module.filename). A dataDir that
 * is not actually inside a versions/<v>/.../data layout (a test fixture with no versions/ sibling at all) simply has
 * nothing to find and returns false, same as any other missing-evidence case. */
function hasPriorInstall(dataDir, versionDir) {
    try {
        const versions = path.join(path.dirname(dataDir), 'versions');
        const entries = fs.readdirSync(versions).filter((name) => {
            try {
                return fs.statSync(path.join(versions, name)).isDirectory();
            } catch (e) {
                return false;
            }
        });
        return entries.some((name) => name !== versionDir);
    } catch (e) {
        return false;
    }
}

/* Whether this install may run: { active, reason }. reason is 'token' (a valid token for this car), 'legacy' (grandfathered,
 * see above), or why not: 'missing' (no token and nothing to grandfather), 'invalid' (a token file that does not parse,
 * does not verify, or is signed for a different car). Pure read of dataDir plus /etc/machine-id; the one write (the legacy
 * marker, the first time an eligible car is seen with no token) is the single exception, and only happens once.
 * publicKeyPem: the real key (PUBLIC_KEY_PEM) unless given, which is only ever done by tools/test_activation.js, with a
 * throwaway test keypair, so the real private key never needs to exist anywhere this runs. */
function status(dataDir, publicKeyPem) {
    if (process.env.BCS_ACTIVATION_TEST === '1' && !publicKeyPem) {
        // the env is for the tests only (BCS_FEED_TEST, BCS_LOOP_MAX): the test fixtures are not a car with a token or
        // prior data of their own, and activation has its own test (test_activation.js)
        return { active: true, reason: 'test' };
    }
    const key = publicKeyPem || PUBLIC_KEY_PEM;
    const tokenPath = path.join(dataDir, TOKEN_FILE);
    const legacyPath = path.join(dataDir, LEGACY_FILE);
    const raw = readFile(tokenPath);
    if (raw !== null) {
        const envelope = parseEnvelope(raw);
        const data = envelope && verifyPayload(envelope, key);
        if (data && data.hwid === hwid()) {
            return { active: true, reason: 'token' };
        }
        // a token is present but wrong: never fall back to legacy for a car that was given a bad one
        return { active: false, reason: 'invalid' };
    }
    if (fs.existsSync(legacyPath)) {
        return { active: true, reason: 'legacy' };
    }
    if (hasPriorInstall(dataDir, SELF_VERSION_DIR) || hasPriorData(dataDir)) {
        try {
            fs.mkdirSync(dataDir, { recursive: true });
            fs.writeFileSync(legacyPath, String(Math.floor(Date.now() / 1000)));
            return { active: true, reason: 'legacy' };
        } catch (e) {
            // could not be written: treated as missing below, tried again next launch
        }
    }
    return { active: false, reason: 'missing' };
}

module.exports = { status, hwid, parseEnvelope, verifyEnvelope, verifyPayload, writeToken, hasPriorData, hasPriorInstall,
    SELF_VERSION_DIR, PUBLIC_KEY_PEM, TOKEN_FILE, LEGACY_FILE, PRIOR_MARKERS };
