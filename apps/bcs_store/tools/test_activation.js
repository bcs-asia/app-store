'use strict';
/* BCS Store activation token (3.4.33): reading, verifying, and writing it - no longer anything that locks the Store
 * by itself (src/bcs_lock.js does that, tested separately in tools/test_lock.js). Uses a throwaway test RSA keypair
 * (activation.read/verifyPayload/writeToken take an explicit public key for exactly this) - the real one lives only
 * in tools/bcs_activation_server/, never in this repository or this test. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const activation = require('../src/bcs_activation.js');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });

function sign(payloadObj) {
    const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(payload);
    signer.end();
    return { payload: payload.toString('base64'), signature: signer.sign(privateKey).toString('base64') };
}

function tmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-activation-test-'));
}

const realHwid = activation.hwid();

// --- verifyPayload: the signature logic on its own ---
(() => {
    const envelope = sign({ product: 'BCS_STORE', hwid: 'abc123', vin: 'WBA00000000000001', issued: 1700000000 });
    eq(activation.verifyPayload(envelope, publicKey), { product: 'BCS_STORE', hwid: 'abc123', vin: 'WBA00000000000001', issued: 1700000000 },
        'a correctly signed envelope verifies and gives its payload back');
    const wrongKeyPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    eq(activation.verifyPayload(envelope, wrongKeyPair.publicKey), null, 'signed with a different key: rejected');
    const tampered = Object.assign({}, envelope);
    const sigBuf = Buffer.from(tampered.signature, 'base64');
    sigBuf[0] ^= 0xff;
    tampered.signature = sigBuf.toString('base64');
    eq(activation.verifyPayload(tampered, publicKey), null, 'one flipped bit in the signature: rejected');
    const wrongProduct = sign({ product: 'SOMETHING_ELSE', hwid: 'abc123' });
    eq(activation.verifyPayload(wrongProduct, publicKey), null, 'the right signature but the wrong product: rejected');
    const noHwid = sign({ product: 'BCS_STORE' });
    eq(activation.verifyPayload(noHwid, publicKey), null, 'no hwid in the payload: rejected');
    eq(activation.verifyPayload({ payload: 'not base64 json!!', signature: envelope.signature }, publicKey), null,
        'a payload that is not JSON: rejected, not thrown');
    eq(activation.parseEnvelope('{not json'), null, 'a token file that is not JSON at all: rejected, not thrown');
    eq(activation.parseEnvelope(JSON.stringify({ payload: 'x' })), null, 'an envelope missing signature: rejected');
})();

// --- read(): no token file at all ---
(() => {
    const dir = tmpDir();
    eq(activation.read(dir, publicKey), null, 'no token file: null, not an exception');
})();

// --- read(): a valid signed token for this car ---
(() => {
    const dir = tmpDir();
    const envelope = sign({ product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000001', issued: 1700000000 });
    fs.writeFileSync(path.join(dir, activation.TOKEN_FILE), JSON.stringify(envelope));
    eq(activation.read(dir, publicKey), { product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000001', issued: 1700000000 },
        'a token signed for this car\'s own hwid: read back whole');
})();

// --- read(): a token for a different car (someone else's token copied onto this data folder, or the reverse) ---
(() => {
    const dir = tmpDir();
    const envelope = sign({ product: 'BCS_STORE', hwid: 'not-this-cars-hwid', vin: 'WBA00000000000002', issued: 1700000000 });
    fs.writeFileSync(path.join(dir, activation.TOKEN_FILE), JSON.stringify(envelope));
    eq(activation.read(dir, publicKey), null, 'a token signed for a different car: rejected');
})();

// --- read(): a token present but garbage ---
(() => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, activation.TOKEN_FILE), 'not even json');
    eq(activation.read(dir, publicKey), null, 'an unreadable token file: rejected, not thrown');
})();

// --- read(): the production path, no explicit key (uses the real embedded PUBLIC_KEY_PEM) ---
(() => {
    const dir = tmpDir();
    eq(activation.read(dir), null, 'with the real key and no token written: null (the production path)');
})();

// --- writeToken(): only ever writes a verified envelope for this exact car ---
(() => {
    const dir = tmpDir();
    const envelope = sign({ product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000003', issued: 1700000000 });
    eq(activation.writeToken(dir, envelope, publicKey), true, 'a correctly signed envelope for this car: written');
    eq(activation.read(dir, publicKey), { product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000003', issued: 1700000000 },
        'read() sees exactly what writeToken() wrote');
    eq((fs.statSync(path.join(dir, activation.TOKEN_FILE)).mode & 0o777), 0o644, 'written 644: the payload is not secret');
})();
(() => {
    const dir = tmpDir();
    const envelope = sign({ product: 'BCS_STORE', hwid: 'someone-elses-hwid', vin: 'WBA00000000000004', issued: 1700000000 });
    eq(activation.writeToken(dir, envelope, publicKey), false, 'an envelope for a different car: not written');
    ok(!fs.existsSync(path.join(dir, activation.TOKEN_FILE)), 'nothing left on disk from a rejected write');
})();

// --- vinSent()/markVinSent(): a plain one-time local marker ---
(() => {
    const dir = tmpDir();
    eq(activation.vinSent(dir), false, 'a fresh data folder: the VIN has not been sent yet');
    activation.markVinSent(dir);
    eq(activation.vinSent(dir), true, 'marked once: stays sent from then on');
})();

console.log(`activation: ${checks} checks pass`);
