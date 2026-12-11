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
 * out by its own update. So an install with no token BUT with data already left by an earlier version (the look file,
 * the stats install-id, a tripped feed flag, saved news) is treated as already legitimate the first time this version
 * runs, and a small local marker (data/activation-legacy) remembers that decision from then on - it is not a signed
 * token and proves nothing to a court, only to this one Store, so it is not a hole a third party can reuse: a copy with
 * no prior data (any fresh install, anywhere that is not this car's own upgrade) still has nothing to grandfather and
 * stays locked. */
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
    if (hasPriorData(dataDir)) {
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

module.exports = { status, hwid, parseEnvelope, verifyEnvelope, verifyPayload, hasPriorData, PUBLIC_KEY_PEM,
    TOKEN_FILE, LEGACY_FILE, PRIOR_MARKERS };
