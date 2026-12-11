'use strict';
/* BCS Store activation (3.4.26): the lock on installs that did not come through the BCS Installer. Uses a throwaway
 * test RSA keypair (activation.status/verifyPayload take an explicit public key for exactly this) - the real one lives
 * only in tools/bcs_activation_server/, never in this repository or this test. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const activation = require('../src/bcs_activation.js');
const { view } = require('../src/store_ui.js');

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

// --- status(): a fresh install, nothing written by any earlier version, no token ---
(() => {
    const dir = tmpDir();
    eq(activation.status(dir, publicKey), { active: false, reason: 'missing' },
        'a brand new data folder, no token, nothing to grandfather: locked');
    ok(!fs.existsSync(path.join(dir, activation.LEGACY_FILE)), 'nothing was written for a folder with nothing to grandfather');
})();

// --- status(): grandfathering a pre-3.4.26 install ---
activation.PRIOR_MARKERS.forEach((marker) => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, marker), 'x');
    eq(activation.status(dir, publicKey), { active: true, reason: 'legacy' },
        `a folder with a pre-existing '${marker}' and no token: grandfathered`);
    ok(fs.existsSync(path.join(dir, activation.LEGACY_FILE)), 'the legacy marker is written the first time');
    eq(activation.status(dir, publicKey), { active: true, reason: 'legacy' }, 'still grandfathered on a later launch, from the marker alone');
});
(() => {
    const dir = tmpDir();
    fs.mkdirSync(path.join(dir, 'news'));
    fs.writeFileSync(path.join(dir, 'news', 'item-1.json'), '{}');
    eq(activation.status(dir, publicKey), { active: true, reason: 'legacy' }, 'saved news also counts as prior data');
})();

// --- hasPriorInstall(): mgu-deploy's versions/ layout, independent of any app-level marker ---
function fakeInstallRoot(versionDirs) {
    const root = tmpDir();
    const versions = path.join(root, 'versions');
    fs.mkdirSync(versions);
    versionDirs.forEach((v) => fs.mkdirSync(path.join(versions, v)));
    const dataDir = path.join(root, 'data');
    fs.mkdirSync(dataDir);
    return dataDir;
}
(() => {
    const dataDir = fakeInstallRoot(['3.4.28']);
    eq(activation.hasPriorInstall(dataDir, '3.4.28'), false,
        'only this version under versions/ (a fresh install): nothing to grandfather from mgu-deploy alone');
    ok(!fs.existsSync(path.join(dataDir, '..', 'versions', 'nonexistent')), 'sanity: no stray version folder was created');
})();
(() => {
    const dataDir = fakeInstallRoot(['3.4.25', '3.4.28']);
    eq(activation.hasPriorInstall(dataDir, '3.4.28'), true,
        'an older version still sits alongside this one under versions/ (an upgrade, before mgu-deploy prunes it): grandfathered by mgu-deploy alone');
})();
(() => {
    // the exact incident this exists for: a car with NONE of the app-level PRIOR_MARKERS (never touched the theme
    // picker, stats never ran because STATS_URL is empty, feed-swap never hit its narrow timing window, and any
    // live news arrived only through setFeed(), which never touches disk) - but mgu-deploy's own versions/ folder
    // still proves this is an upgrade. status() always checks against SELF_VERSION_DIR (where bcs_activation.js
    // actually sits), so the fake layout's "current" entry has to be that, same as a real car's would be.
    const dataDir = fakeInstallRoot(['3.4.25', activation.SELF_VERSION_DIR]);
    eq(activation.status(dataDir, publicKey), { active: true, reason: 'legacy' },
        'zero app-level markers, no token, but an older version still present under versions/: grandfathered, not locked out');
    ok(fs.existsSync(path.join(dataDir, activation.LEGACY_FILE)), 'the legacy marker is written from the mgu-deploy signal alone');
})();
(() => {
    const dataDir = fakeInstallRoot([activation.SELF_VERSION_DIR]);
    eq(activation.status(dataDir, publicKey), { active: false, reason: 'missing' },
        'a genuinely fresh install (only this version under versions/, no app-level markers, no token): still locked');
})();

// --- status(): a valid signed token for this car ---
(() => {
    const dir = tmpDir();
    const envelope = sign({ product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000001', issued: Math.floor(Date.now() / 1000) });
    fs.writeFileSync(path.join(dir, activation.TOKEN_FILE), JSON.stringify(envelope));
    eq(activation.status(dir, publicKey), { active: true, reason: 'token' }, 'a token signed for this car\'s own hwid: active');
})();

// --- status(): a token for a different car (someone else's token copied onto this data folder, or the reverse) ---
(() => {
    const dir = tmpDir();
    const envelope = sign({ product: 'BCS_STORE', hwid: 'not-this-cars-hwid', vin: 'WBA00000000000002', issued: Math.floor(Date.now() / 1000) });
    fs.writeFileSync(path.join(dir, activation.TOKEN_FILE), JSON.stringify(envelope));
    eq(activation.status(dir, publicKey), { active: false, reason: 'invalid' }, 'a token signed for a different car: rejected, not grandfathered');
})();

// --- status(): a token present but garbage (never falls through to legacy even with prior data) ---
(() => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'look'), 'xmas');       // plenty of prior data
    fs.writeFileSync(path.join(dir, activation.TOKEN_FILE), 'not even json');
    eq(activation.status(dir, publicKey), { active: false, reason: 'invalid' },
        'an unreadable token file is never treated as no-token: it does not fall back to grandfathering');
})();

// --- status(): the installer's own build, with no explicit key (uses the real embedded PUBLIC_KEY_PEM) ---
(() => {
    const dir = tmpDir();
    eq(activation.status(dir), { active: false, reason: 'missing' },
        'with the real key and no BCS_ACTIVATION_TEST env, a fresh folder is locked (the production path)');
})();

// --- writeToken(): store.js's hidden reactivation source (the only caller) - never persists anything that does not verify ---
(() => {
    const dir = tmpDir();
    const good = sign({ product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000003', issued: Math.floor(Date.now() / 1000) });
    ok(activation.writeToken(dir, good, publicKey), 'a correctly signed envelope for this car\'s own hwid: written');
    eq(activation.status(dir, publicKey), { active: true, reason: 'token' }, 'and status() then reads it back as a normal token');
})();
(() => {
    const dir = tmpDir();
    const wrongCar = sign({ product: 'BCS_STORE', hwid: 'not-this-cars-hwid', vin: 'WBA00000000000004', issued: Math.floor(Date.now() / 1000) });
    eq(activation.writeToken(dir, wrongCar, publicKey), false, 'an envelope signed for a different car: refused, nothing written');
    eq(fs.existsSync(path.join(dir, activation.TOKEN_FILE)), false, 'no token file appears');
})();
(() => {
    const dir = tmpDir();
    eq(activation.writeToken(dir, { payload: 'not base64 json!!', signature: 'garbage' }, publicKey), false,
        'a garbage envelope: refused, not thrown');
    eq(fs.existsSync(path.join(dir, activation.TOKEN_FILE)), false, 'no token file appears');
})();
(() => {
    const dir = tmpDir();
    const wrongKeyPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    const signedWithOtherKey = sign({ product: 'BCS_STORE', hwid: realHwid, vin: 'WBA00000000000005', issued: Math.floor(Date.now() / 1000) });
    eq(activation.writeToken(dir, signedWithOtherKey, wrongKeyPair.publicKey), false,
        'a correctly-shaped envelope but checked against the wrong public key: refused');
})();

// --- the lock screen (src/store_ui.js view()): every tab, while not active ---
(() => {
    const base = { st: null, connected: false, secret: false, version: 'test', look: {}, stack: [], query: '', limit: {} };
    ['store', 'tools', 'installed', 'usb', 'news', 'settings'].forEach((tab) => {
        const v = view(Object.assign({}, base, { tab, activation: { active: false, reason: 'missing' } }));
        eq(v.screen, 'store', `tab '${tab}' while locked: still the lock screen`);
        ok(JSON.stringify(v.values).includes('Not activated'), `tab '${tab}' while locked: the lock message shows`);
        eq(v.values.grid.items, [], `tab '${tab}' while locked: no apps or tools listed`);
        ok(v.values.search.hidden, `tab '${tab}' while locked: Search is hidden`);
    });
    const realSt = { components: [], catalog: {}, updates: [], sources: [] };
    const unlocked = view(Object.assign({}, base, { tab: 'store', st: realSt, connected: true, activation: { active: true, reason: 'token' } }));
    ok(!JSON.stringify(unlocked.values).includes('Not activated'), 'active: true shows the ordinary screens again');
    const noField = view(Object.assign({}, base, { tab: 'store', st: realSt, connected: true }));
    ok(!JSON.stringify(noField.values).includes('Not activated'), 'no activation field at all (older tests, store_view fixtures): never locked');
})();

console.log(`activation: ${checks} checks pass`);
