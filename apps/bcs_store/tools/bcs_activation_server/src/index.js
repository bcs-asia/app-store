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
 * then needs a new token under the new one (bcs_activation.js's PUBLIC_KEY_PEM has to change in lockstep).
 *
 *   GET /v1/reactivate.json?hwid=<sha256 hex>   -> a catalog.json shape (schema 2, one component) carrying the envelope
 *
 * Self-reactivation for a car that was already activated once (a row already exists for its hwid) but lost its local
 * token - an app-manager/OAP reset, a wiped data folder, exactly the class of bug 3.4.30 itself had. bcs_store cannot
 * reach the internet directly on a real car (see apps/bcs_store/src/bcs_config.js's STATS_URL comment), so it can only
 * read this the same way it already reads announcements: added as a hidden https *source*, fetched by the native
 * updater (which does have internet access), and reporting back as if it were a tiny app catalog - never reaches
 * bcs_activation.js's own network boundary (it has none). Deliberately carries NO bearer secret, unlike /v1/activate:
 * this endpoint could be called by anyone who knows a hwid (not secret - just sha256 of /etc/machine-id - but not
 * something a stranger can derive without having had root on that exact car once), yet it can only ever reissue a
 * token for a car this Worker already has a prior /v1/activate record for, with the SAME vin already on file - it can
 * never mint a first activation. No shared secret ever ships inside bcs_store's own code, unlike the Installer's
 * INSTALLER_TOKEN, which is acceptable there only because the Installer is a tool BCS controls distribution of, not
 * something installed onto every car. */

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const HWID_RE = /^[0-9a-f]{64}$/;
const NO_SHA = '0'.repeat(64);     // analytics/worker's own placeholder artifact sha256: never actually fetched (announcements/this are never installed)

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

/* Shapes a signed envelope as the one-component catalog bcs_store's store.js (_applyReactivation) knows how to pull it
 * back out of: schema 2, like analytics/worker's feedCatalog(), with a placeholder artifact that is never installed
 * or fetched (component.optional + hidden by store.js, same as an announcement). The two base64 strings the envelope
 * actually needs go in `description` and `author` - the two string fields a catalog component is guaranteed to carry
 * through the native updater unmodified, because that is exactly what already carries an announcement's text and date
 * today. No envelope (a hwid this Worker has never signed for before): an empty catalog - indistinguishable, to
 * anything reading it as a feed, from a feed with nothing to say right now. */
function reactivateCatalog(envelope, origin) {
    if (!envelope) {
        return { schema: 2, components: [] };
    }
    return { schema: 2, components: [{
        id: 'bcs-reactivation', kind: 'app', title: 'BCS Reactivation', version: '1.0.0', optional: true,
        mguHmi: ['ID7', 'ID8'],
        description: envelope.signature,
        author: envelope.payload,
        artifact: { name: 'bcs-reactivation@1.0.0.tgz', size: 1, sha256: NO_SHA, url: `${origin}/v1/none.tgz` }
    }] };
}

async function reactivate(env, request) {
    const url = new URL(request.url);
    const hwid = String(url.searchParams.get('hwid') || '').trim().toLowerCase();
    if (!HWID_RE.test(hwid) || !env.DB) {
        // never a 4xx/5xx here: bcs_store only ever sees this URL as a catalog source, and an error status just
        // shows as that source failing to check, same as a flaky connection - no different handling needed either way
        return json(reactivateCatalog(null, url.origin));
    }
    let row = null;
    try {
        row = await env.DB.prepare('SELECT vin FROM activations WHERE hwid = ? ORDER BY issued_at DESC LIMIT 1').bind(hwid).first();
    } catch (e) { /* treated as no prior activation below */ }
    if (!row) {
        return json(reactivateCatalog(null, url.origin));
    }
    const issued = Math.floor(Date.now() / 1000);
    const envelope = await signPayload(env, { product: 'BCS_STORE', hwid, vin: row.vin || '', issued });
    try {
        const cf = request.cf || {};
        await env.DB.prepare('INSERT INTO activations (hwid, vin, issued_at, ip, country, via) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(hwid, row.vin || '', issued, shorten(request.headers.get('cf-connecting-ip') || ''), String(cf.country || ''), 'self').run();
    } catch (e) { /* the log is for your own records; a DB hiccup must never block reactivating a car */ }
    return json(reactivateCatalog(envelope, url.origin));
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (request.method === 'POST' && url.pathname === '/v1/activate') {
            return activate(env, request);
        }
        if (request.method === 'GET' && url.pathname === '/v1/reactivate.json') {
            return reactivate(env, request);
        }
        return json({ error: 'not found' }, 404);
    }
};

export { shorten, pemToDer, reactivateCatalog };
