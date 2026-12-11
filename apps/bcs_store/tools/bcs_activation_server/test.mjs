// node --test test.mjs : the Worker against a real SQLite database (node:sqlite) behind a D1-shaped wrapper, and real
// RSA-SHA256 verification of what it signs (what apps/bcs_store/src/bcs_activation.js does on the car).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { shorten } from './src/index.js';

function d1() {
    const db = new DatabaseSync(':memory:');
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    return { prepare: (sql) => { const st = db.prepare(sql); let args = [];
        const o = { bind: (...a) => { args = a; return o; }, run: async () => { st.run(...args); return {}; }, first: async () => st.get(...args) || null,
            all: async () => ({ results: st.all(...args) }) }; return o; }, raw: db };
}

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });

function env(extra) {
    return Object.assign({ DB: d1(), ACTIVATION_PRIVATE_KEY: privateKey, INSTALLER_TOKEN: 's3cret-installer-token' }, extra);
}

const HWID = 'ab'.repeat(32);
const VIN = 'WBA00000000000001';

const call = (e, path, bodyObj, headers, cf) => {
    const req = new Request(`https://x.example${path}`, { method: 'POST',
        headers: Object.assign({ 'content-type': 'application/json' }, headers || {}),
        body: bodyObj === undefined ? undefined : JSON.stringify(bodyObj) });
    if (cf) { Object.defineProperty(req, 'cf', { value: cf }); }
    return worker.fetch(req, e);
};
const auth = (token) => ({ authorization: `Bearer ${token}` });

test('shorten', () => {
    assert.equal(shorten('203.0.113.77'), '203.0.113.0');
    assert.equal(shorten('2001:db8:abcd:12:1:2:3:4'), '2001:db8:abcd::');
    assert.equal(shorten(''), '');
});

test('no token, wrong token: unauthorized', async () => {
    const e = env();
    assert.equal((await call(e, '/v1/activate', { vin: VIN, hwid: HWID })).status, 401);
    assert.equal((await call(e, '/v1/activate', { vin: VIN, hwid: HWID }, auth('nope'))).status, 401);
});

test('bad vin, bad hwid: 400, nothing signed', async () => {
    const e = env();
    assert.equal((await call(e, '/v1/activate', { vin: 'TOO-SHORT', hwid: HWID }, auth(e.INSTALLER_TOKEN))).status, 400);
    assert.equal((await call(e, '/v1/activate', { vin: VIN, hwid: 'not-hex' }, auth(e.INSTALLER_TOKEN))).status, 400);
    assert.equal((await call(e, '/v1/activate', { vin: VIN, hwid: HWID.slice(0, 10) }, auth(e.INSTALLER_TOKEN))).status, 400);
    assert.equal(env().DB.raw.prepare('SELECT COUNT(*) AS n FROM activations').get().n, 0);
});

test('a correct request: a token that verifies with the matching public key, and only that key', async () => {
    const e = env();
    const res = await call(e, '/v1/activate', { vin: VIN, hwid: HWID }, auth(e.INSTALLER_TOKEN), { country: 'MY' });
    assert.equal(res.status, 200);
    const envelope = await res.json();
    assert.ok(envelope.payload && envelope.signature, 'an envelope comes back');
    const payload = Buffer.from(envelope.payload, 'base64');
    const signature = Buffer.from(envelope.signature, 'base64');
    const verifier = createVerify('RSA-SHA256');
    verifier.update(payload); verifier.end();
    assert.equal(verifier.verify(publicKey, signature), true, 'verifies with the matching public key (what bcs_activation.js does on the car)');
    const otherKeyPair = generateKeyPairSync('rsa', { modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    const v2 = createVerify('RSA-SHA256'); v2.update(payload); v2.end();
    assert.equal(v2.verify(otherKeyPair.publicKey, signature), false, 'does not verify with a different public key');
    const data = JSON.parse(payload.toString('utf8'));
    assert.equal(data.product, 'BCS_STORE');
    assert.equal(data.hwid, HWID);
    assert.equal(data.vin, VIN);
    assert.ok(Number.isInteger(data.issued) && data.issued > 0);

    const row = e.DB.raw.prepare('SELECT hwid, vin, ip, country FROM activations').get();
    assert.deepEqual([row.hwid, row.vin, row.country], [HWID, VIN, 'MY'], 'logged for your own records');
});

test('vin is optional (an install without one typed yet still gets a token bound to the hwid)', async () => {
    const e = env();
    const res = await call(e, '/v1/activate', { hwid: HWID }, auth(e.INSTALLER_TOKEN));
    assert.equal(res.status, 200);
    const envelope = await res.json();
    const data = JSON.parse(Buffer.from(envelope.payload, 'base64').toString('utf8'));
    assert.equal(data.vin, '');
});

test('unknown route: 404', async () => {
    const e = env();
    const res = await worker.fetch(new Request('https://x.example/v1/nope'), e);
    assert.equal(res.status, 404);
});
