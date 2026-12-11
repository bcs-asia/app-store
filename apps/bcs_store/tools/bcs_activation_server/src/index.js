/* BCS Store activation: a Cloudflare Worker (free tier) with a D1 database, next to bcs-stats (analytics/worker). Signs the
 * token the BCS Installer writes onto a car so bcs_store refuses to run unless it carries one for that exact car
 * (apps/bcs_store/src/bcs_activation.js) - the one thing that stops someone adding bcs-asia/app-store as a source in a
 * different store app and getting a working BCS Store without the Installer.
 *
 *   POST /v1/activate   Authorization: Bearer <INSTALLER_TOKEN>   { vin, hwid }   -> { payload, signature }
 *
 * hwid: sha256(/etc/machine-id) of the car, computed by the Installer over SSH before it calls this (never the raw
 * machine-id itself). vin: the 17-character VIN the technician typed into the Installer, carried in the token for
 * records only - bcs_activation.js checks the hwid, not the VIN. issued: this call's own time, in the signed payload.
 *
 * INSTALLER_TOKEN is a shared secret the Installer's own source carries (BCS_MGU_Installer_v3.py), not a secret kept
 * from a determined attacker who decompiles it - its job is to stop anonymous internet traffic from minting tokens for
 * free, not to be unbreakable. The real backstop is that ACTIVATION_PRIVATE_KEY never leaves this Worker: whoever has
 * INSTALLER_TOKEN can ask for a token for any one car, but still only this Worker can sign one, so there is a server
 * log (D1, below) of exactly what was issued, when, and from where. Rotate INSTALLER_TOKEN (wrangler secret put) if it
 * ever leaks; rotate ACTIVATION_PRIVATE_KEY (keygen.js) only if you must, since every car activated under the old key
 * then needs a new token under the new one (bcs_activation.js's PUBLIC_KEY_PEM has to change in lockstep). */

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const HWID_RE = /^[0-9a-f]{64}$/;

const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function same(a, b) {            // constant-time compare, like analytics/worker's auth check
    if (a.length !== b.length) { return false; }
    let d = 0;
    for (let i = 0; i < a.length; i++) { d |= a.charCodeAt(i) ^ b.charCodeAt(i); }
    return d === 0;
}

function shorten(ip) {           // analytics/worker's own shorten(), copied rather than imported (a separate Worker)
    if (!ip) { return ''; }
    if (ip.includes(':')) { return `${ip.split(':').slice(0, 3).join(':')}::`; }
    const p = ip.split('.');
    return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.0` : '';
}

function pemToDer(pem) {
    const b64 = pem.replace(/-----BEGIN [^-]+-----/, '').replace(/-----END [^-]+-----/, '').replace(/\s+/g, '');
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
}

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

async function body(request) {
    const text = await request.text();
    if (text.length > 2048) { return null; }
    try { return JSON.parse(text); } catch (e) { return null; }
}

async function signPayload(env, payloadObj) {
    const key = await crypto.subtle.importKey('pkcs8', pemToDer(env.ACTIVATION_PRIVATE_KEY),
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const payload = new TextEncoder().encode(JSON.stringify(payloadObj));
    const signature = await crypto.subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, key, payload);
    return { payload: b64(payload), signature: b64(signature) };
}

async function activate(env, request) {
    const auth = request.headers.get('authorization') || '';
    const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!env.INSTALLER_TOKEN || !given || !same(given, env.INSTALLER_TOKEN)) {
        return json({ error: 'unauthorized' }, 401);
    }
    const req = await body(request);
    if (!req) {
        return json({ error: 'bad request' }, 400);
    }
    const vin = String(req.vin || '').trim().toUpperCase();
    const hwid = String(req.hwid || '').trim().toLowerCase();
    if (vin && !VIN_RE.test(vin)) {
        return json({ error: 'vin: must be 17 characters, no I/O/Q' }, 400);
    }
    if (!HWID_RE.test(hwid)) {
        return json({ error: 'hwid: must be a sha256 hex digest (64 hex characters)' }, 400);
    }
    const issued = Math.floor(Date.now() / 1000);
    const envelope = await signPayload(env, { product: 'BCS_STORE', hwid, vin, issued });
    if (env.DB) {
        const cf = request.cf || {};
        try {
            await env.DB.prepare('INSERT INTO activations (hwid, vin, issued_at, ip, country) VALUES (?, ?, ?, ?, ?)')
                .bind(hwid, vin, issued, shorten(request.headers.get('cf-connecting-ip') || ''), String(cf.country || '')).run();
        } catch (e) { /* the log is for your own records; a DB hiccup must never block activating a car */ }
    }
    return json(envelope, 200);
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (request.method === 'POST' && url.pathname === '/v1/activate') {
            return activate(env, request);
        }
        return json({ error: 'not found' }, 404);
    }
};

export { shorten, pemToDer };
