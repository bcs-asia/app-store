'use strict';
/* BCS Store activation token: who installed this, and on which car - no longer anything that locks the Store by
 * itself (see bcs_lock.js for that; store.js 3.4.26 to 3.4.31 tried tying the lock to this file directly, and the
 * fallout from that - a correctly-signed token sitting at the wrong path leaving a bench car stuck locked, with no
 * way back short of a technician - is exactly why the two are kept apart now).
 *
 * Token: { payload: base64(UTF-8 JSON bytes), signature: base64(RSA-SHA256 of those exact bytes) }, written by the
 * BCS Installer's install_bcs_store step as data/activation.json (bcs_store_activation.sh), or by tools/inject_token.js
 * for a manual/field injection. The payload: { product: 'BCS_STORE', hwid, vin, issued }. hwid is this car's
 * /etc/machine-id, sha256'd; a token only verifies on the car it was issued for. vin is the 17-character chassis
 * number the technician typed into the Installer at enrollment - carried here only so the Store can tell BCS once
 * which car this is (bcs_lock.js's vinOnce, store.js's _feedUrl), never checked against anything itself. The private
 * key that signs a token lives only in the BCS activation server (tools/bcs_activation_server/, a Cloudflare Worker) -
 * never in this app, never in the Installer, never in this repository. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { writeFileDurable } = require('./bcs_fs.js');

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
const VIN_SENT_FILE = 'vin-sent';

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

/* Writes a fresh token to TOKEN_FILE in dataDir, but only once it has verified for this exact car - used by
 * store.js's hidden reactivation source and by tools/inject_token.js for a manual field injection, never trusting
 * an envelope blindly. A bad, foreign, or unparseable envelope (including one signed for a different car) is simply
 * not written (returns false); nothing is ever half-written. 644: the payload is not secret. */
function writeToken(dataDir, envelope, publicKeyPem) {
    const data = verifyPayload(envelope, publicKeyPem || PUBLIC_KEY_PEM);
    if (!data || data.hwid !== hwid()) {
        return false;
    }
    try {
        fs.mkdirSync(dataDir, { recursive: true });
        const file = path.join(dataDir, TOKEN_FILE);
        writeFileDurable(file, JSON.stringify(envelope));
        fs.chmodSync(file, 0o644);
        return true;
    } catch (e) {
        return false;
    }
}

/* This car's verified token data ({ product, hwid, vin, issued }), or null: no file, a file that does not parse,
 * one that does not verify, or one signed for a different car (an image or backup restored onto different hardware).
 * Pure read - never writes anything, never decides whether the Store runs (bcs_lock.js does that, separately). */
function read(dataDir, publicKeyPem) {
    const envelope = parseEnvelope(readFile(path.join(dataDir, TOKEN_FILE)));
    if (!envelope) {
        return null;
    }
    const data = verifyPayload(envelope, publicKeyPem || PUBLIC_KEY_PEM);
    return data && data.hwid === hwid() ? data : null;
}

/* Whether this car's VIN (from its verified token) has already been told to BCS once (store.js's _feedUrl, PRIVACY.md):
 * a local marker, nothing more - re-reading it off a wiped data folder correctly reports it as not sent yet, same as
 * any other once-only marker this app keeps (bcs_news.js, bcs_stats.js's install-id). */
function vinSent(dataDir) {
    return fs.existsSync(path.join(dataDir, VIN_SENT_FILE));
}

function markVinSent(dataDir) {
    try {
        fs.mkdirSync(dataDir, { recursive: true });
        fs.writeFileSync(path.join(dataDir, VIN_SENT_FILE), String(Math.floor(Date.now() / 1000)));
    } catch (e) { /* tried again next launch */ }
}

module.exports = { read, hwid, parseEnvelope, verifyEnvelope, verifyPayload, writeToken, vinSent, markVinSent,
    PUBLIC_KEY_PEM, TOKEN_FILE };
