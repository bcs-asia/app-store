// node --test analytics/worker/test.mjs : the Worker against a real SQLite database (node:sqlite) behind a D1-shaped wrapper
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { shorten } from './src/index.js';

function d1() {
    const db = new DatabaseSync(':memory:');
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    return { prepare: (sql) => { const st = db.prepare(sql); let args = [];
        const o = { bind: (...a) => { args = a; return o; }, run: async () => ({ meta: { changes: st.run(...args).changes } }), first: async () => st.get(...args) || null,
            all: async () => ({ results: st.all(...args) }) }; return o; }, raw: db };
}
const ID = '0b0e7c52-4c3e-4f1d-9d38-0123456789ab';
const call = (env, method, path, body, headers, cf) => {
    const req = new Request(`https://x.example${path}`, { method, headers: Object.assign({ 'content-type': 'application/json' }, headers || {}), body: body === undefined ? undefined : JSON.stringify(body) });
    if (cf) { Object.defineProperty(req, 'cf', { value: cf }); }
    return worker.fetch(req, env);
};

test('shorten', () => {
    assert.equal(shorten('203.0.113.77'), '203.0.113.0');
    assert.equal(shorten('2001:db8:abcd:12:1:2:3:4'), '2001:db8:abcd::');
    assert.equal(shorten(''), ''); assert.equal(shorten('nonsense'), '');
});

test('ping, throttle, totals, opt-out, auth', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret' };
    const ping = (id, ip, cf, ev) => call(env, 'POST', '/v1/ping', { v: 1, id, ev: ev || 'ping', ver: '3.3.0', hmi: 'ID7' }, { 'cf-connecting-ip': ip }, cf);

    assert.equal((await ping(ID, '203.0.113.77', { country: 'MY', region: 'Selangor', city: 'Petaling Jaya' })).status, 200);
    const row = env.DB.raw.prepare('SELECT * FROM installs').get();
    assert.deepEqual([row.country, row.region, row.city, row.ip, row.ver, row.hmi, row.pings], ['MY', 'Selangor', 'Petaling Jaya', '203.0.113.0', '3.3.0', 'ID7', 1]);
    await ping(ID, '203.0.113.78', { country: 'MY' });                         // within 30 s: ignored
    assert.equal(env.DB.raw.prepare('SELECT pings FROM installs').get().pings, 1, 'throttled');
    env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 600');
    await ping(ID, '203.0.113.79', { country: 'MY', region: 'Selangor', city: 'Shah Alam' });
    assert.deepEqual([env.DB.raw.prepare('SELECT city, pings FROM installs').get()].map((r) => [r.city, r.pings])[0], ['Shah Alam', 2], 'updated');
    await ping('11111111-2222-4333-8444-555555555555', '198.51.100.5', { country: 'SG', city: 'Singapore' }, 'open');
    env.DB.raw.exec("UPDATE installs SET last_seen = last_seen - 100000 WHERE id LIKE '1111%'");

    // bad requests
    for (const b of [{ v: 1, id: 'nope', ev: 'ping' }, { v: 2, id: ID, ev: 'ping' }, { v: 1, id: ID, ev: 'evil' }]) {
        assert.equal((await call(env, 'POST', '/v1/ping', b)).status, 400);
    }
    assert.equal((await call(env, 'GET', '/api/stats')).status, 401);
    assert.equal((await call(env, 'GET', '/api/stats', undefined, { authorization: 'Bearer wrong' })).status, 401);
    assert.equal((await call({ DB: env.DB }, 'GET', '/api/stats', undefined, { authorization: 'Bearer undefined' })).status, 401, 'no token configured: closed');
    const s = await (await call(env, 'GET', '/api/stats', undefined, { authorization: 'Bearer s3cret' })).json();
    assert.deepEqual([s.installed, s.online, s.active24h, s.active7d], [2, 1, 1, 2]);
    assert.deepEqual(s.byCountry.map((c) => [c.k, c.n, c.online]), [['MY', 1, 1], ['SG', 1, 0]]);
    assert.equal(s.recent[0].id, '0b0e7c52'); assert.equal(s.recent[0].ip, '203.0.113.0');
    assert.ok(!JSON.stringify(s).includes(ID), 'the full install id never leaves the server');

    assert.equal((await call(env, 'POST', '/v1/optout', { v: 1, id: ID })).status, 200);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM installs').get().n, 1, 'opt-out deletes the row');
    const page = await call(env, 'GET', '/');
    assert.equal(page.status, 200); assert.match(await page.text(), /BCS Store Live/);
    assert.equal((await call(env, 'GET', '/nope')).status, 404);
});

test('feed: check-in by the updater, announcements as a catalog, photos', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret' };
    const news = { items: [
        { id: '2026-11-19-Sepang Track Day', title: 'BCS SEPANG TRACK DAY', text: 'Free entry.', date: '2026-11-19', image: '2026-11-19-sepang.png' },
        { id: 'bad', title: '', text: '', date: '2026-11-19' }, { id: 'nodate', title: 'x', date: 'soon' }] };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const fetched = [];
    env.GET_RAW = async (u) => { fetched.push(u); return u.endsWith('news.json') ? new Response(JSON.stringify(news)) : u.endsWith('.png') && u.includes('sepang') ? new Response(png) : new Response('no', { status: 404 }); };
    const r = await call(env, 'GET', `/v1/feed.json?id=${ID}&v=3.3.4&hmi=ID7`, undefined, { 'cf-connecting-ip': '203.0.113.9' }, { country: 'MY', region: 'Selangor', city: 'Shah Alam' });
    assert.equal(r.status, 200);
    const cat = await r.json();
    assert.equal(cat.schema, 2); assert.equal(cat.components.length, 1, 'only the well formed announcement');
    const c = cat.components[0];
    assert.match(c.id, /^[a-z0-9][a-z0-9_-]{0,63}$/); assert.equal(c.id, 'bcsnews-2026-11-19-sepang-track-day');
    assert.deepEqual([c.title, c.description, c.author, c.version, c.kind, c.optional], ['BCS SEPANG TRACK DAY', 'Free entry.', '2026-11-19', '1.0.0', 'app', true]);
    assert.equal(c.artifact.name, `${c.id}@1.0.0.tgz`); assert.match(c.artifact.sha256, /^[0-9a-f]{64}$/);
    assert.equal(c.icon, 'https://x.example/v1/img/2026-11-19-sepang.png');
    const row = env.DB.raw.prepare('SELECT * FROM installs').get();
    assert.deepEqual([row.ver, row.hmi, row.country, row.city, row.ip], ['3.3.4', 'ID7', 'MY', 'Shah Alam', '203.0.113.0'], 'the feed request is the check-in');
    // no id or a bad one: still a catalog, nothing recorded; GitHub down: an empty catalog (the check-in still counts)
    assert.equal((await (await call(env, 'GET', '/v1/feed.json?id=nope')).json()).components.length, 1);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM installs').get().n, 1);
    env.GET_RAW = async () => { throw new Error('down'); };
    assert.deepEqual(await (await call(env, 'GET', `/v1/feed.json?id=11111111-2222-4333-8444-555555555555`)).json(), { schema: 2, components: [] });
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM installs').get().n, 2);
    // photos: only a plain png name
    env.GET_RAW = async (u) => (u.includes('sepang') ? new Response(png) : new Response('no', { status: 404 }));
    const img = await call(env, 'GET', '/v1/img/2026-11-19-sepang.png');
    assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png'); assert.equal((await img.arrayBuffer()).byteLength, 4);
    assert.equal((await call(env, 'GET', '/v1/img/other.png')).status, 404);
    assert.equal((await call(env, 'GET', '/v1/img/..%2Fnews.json')).status, 404);
    assert.equal((await call(env, 'GET', '/v1/img/x.txt')).status, 404);
});

test('remote lock: dashboard lock/unlock (by prefix, never the full id), lock-all, the feed marker', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret' };
    const ID2 = '11111111-2222-4333-8444-555555555555';
    const auth = { authorization: 'Bearer s3cret' };
    await call(env, 'POST', '/v1/ping', { v: 1, id: ID, ev: 'open', ver: '3.4.33', hmi: 'ID7' });
    await call(env, 'POST', '/v1/ping', { v: 1, id: ID2, ev: 'open', ver: '3.4.33', hmi: 'ID7' });
    const prefix = ID.slice(0, 8);

    // unauthenticated: every lock endpoint is closed
    for (const p of ['/api/lock', '/api/unlock', '/api/lock-all', '/api/unlock-all']) {
        assert.equal((await call(env, 'POST', p, p.endsWith('all') ? undefined : { id: prefix })).status, 401, p);
    }
    // a bad id (not an 8-char hex prefix, and never the full UUID either) is rejected
    assert.equal((await call(env, 'POST', '/api/lock', { id: ID }, auth)).status, 400, 'the full id is not accepted, only its prefix');
    assert.equal((await call(env, 'POST', '/api/lock', { id: 'zz' }, auth)).status, 400);

    // lock one: by its dashboard-shown prefix only
    let r = await call(env, 'POST', '/api/lock', { id: prefix }, auth);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).changed, 1);
    assert.equal(env.DB.raw.prepare('SELECT locked FROM installs WHERE id = ?').get(ID).locked, 1);
    assert.equal(env.DB.raw.prepare('SELECT locked FROM installs WHERE id = ?').get(ID2).locked, 0, 'the other install is untouched');

    // the dashboard numbers: a locked count, a locked flag per row, and the full id still never leaves the server
    const s = await (await call(env, 'GET', '/api/stats', undefined, auth)).json();
    assert.equal(s.locked, 1);
    assert.deepEqual(s.recent.map((x) => [x.id, x.locked]).sort(), [[ID.slice(0, 8), 1], [ID2.slice(0, 8), 0]]);
    assert.ok(!JSON.stringify(s).includes(ID) && !JSON.stringify(s).includes(ID2), 'the full install id never leaves the server, locked or not');

    // the feed: the locked install's catalog carries the lock marker, first; the other install's does not
    const lockedCat = await (await call(env, 'GET', `/v1/feed.json?id=${ID}&v=3.4.33&hmi=ID7`)).json();
    assert.equal(lockedCat.components[0].id, 'bcs-remote-lock');
    const openCat = await (await call(env, 'GET', `/v1/feed.json?id=${ID2}&v=3.4.33&hmi=ID7`)).json();
    assert.ok(!openCat.components.some((c) => c.id === 'bcs-remote-lock'));

    // unlock the one install: by prefix again
    r = await call(env, 'POST', '/api/unlock', { id: prefix }, auth);
    assert.equal((await r.json()).changed, 1);
    assert.equal(env.DB.raw.prepare('SELECT locked FROM installs WHERE id = ?').get(ID).locked, 0);

    // lock all, then unlock all
    assert.equal((await (await call(env, 'POST', '/api/lock-all', undefined, auth)).json()).changed, 2);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM installs WHERE locked = 1').get().n, 2);
    const lockedCat2 = await (await call(env, 'GET', `/v1/feed.json?id=${ID2}&v=3.4.33&hmi=ID7`)).json();
    assert.equal(lockedCat2.components[0].id, 'bcs-remote-lock', 'lock-all reaches every install, not just the one touched before');
    assert.equal((await (await call(env, 'POST', '/api/unlock-all', undefined, auth)).json()).changed, 2);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM installs WHERE locked = 1').get().n, 0);

    // CSV export carries the locked column too
    await call(env, 'POST', '/api/lock', { id: prefix }, auth);
    const csv = (await (await call(env, 'GET', '/api/export.csv', undefined, auth)).text()).trim().split('\r\n');
    assert.match(csv[0], /,locked,chassis_vin$/);
    assert.match(csv.find((l) => l.startsWith(ID)), /,yes,$/);
});

test('feed.json never blanks a known version/hmi it does not carry', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret' };
    await call(env, 'POST', '/v1/ping', { v: 1, id: ID, ev: 'open', ver: '3.4.38', hmi: 'ID7' }, { 'cf-connecting-ip': '203.0.113.9' });
    assert.deepEqual([env.DB.raw.prepare('SELECT ver, hmi FROM installs').get().ver, env.DB.raw.prepare('SELECT hmi FROM installs').get().hmi], ['3.4.38', 'ID7']);
    env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 600');
    // a feed.json check-in with no &v=/&hmi= at all (stats-sharing off, or an old client): the last known values stay
    await call(env, 'GET', `/v1/feed.json?id=${ID}`);
    assert.deepEqual([env.DB.raw.prepare('SELECT ver FROM installs').get().ver, env.DB.raw.prepare('SELECT hmi FROM installs').get().hmi], ['3.4.38', 'ID7'], 'version/hmi not blanked by a check-in that carried none');
    env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 600');
    // a later check-in with a real, different version does still update it
    await call(env, 'GET', `/v1/feed.json?id=${ID}&v=3.4.39&hmi=ID8`);
    assert.deepEqual([env.DB.raw.prepare('SELECT ver FROM installs').get().ver, env.DB.raw.prepare('SELECT hmi FROM installs').get().hmi], ['3.4.39', 'ID8'], 'a real value still updates normally');
});

test('activation: the one-time VIN on feed.json, kept alongside the install record, looked up either way', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret' };
    const ID2 = '11111111-2222-4333-8444-555555555555';
    const auth = { authorization: 'Bearer s3cret' };
    const vin = 'WBA12345678901234';
    assert.equal(vin.length, 17);

    await call(env, 'GET', `/v1/feed.json?id=${ID}&v=3.4.39&hmi=ID8&vin=${vin.toLowerCase()}`);
    const row = env.DB.raw.prepare('SELECT * FROM activations').get();
    assert.deepEqual([row.install_id, row.vin], [ID, vin], 'stored upper-case, under the install id');
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM installs').get().n, 1, 'installs row exists too, with no vin of its own');
    assert.ok(!('vin' in env.DB.raw.prepare('SELECT * FROM installs').get()), 'the installs table itself never gets a vin column');

    // a retried/duplicate &vin= on the same install does not add a second row or move the time
    env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 600');
    await call(env, 'GET', `/v1/feed.json?id=${ID}&v=3.4.39&hmi=ID8&vin=${vin}`);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM activations').get().n, 1, 'one activation only, ever');

    // a bad (non-VIN-shaped) value is ignored rather than stored
    await call(env, 'GET', `/v1/feed.json?id=${ID2}&v=3.4.39&hmi=ID8&vin=not-a-vin`);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM activations').get().n, 1);

    // lookup: closed without the dash token
    assert.equal((await call(env, 'GET', `/api/activation-lookup?vin=${vin}`)).status, 401);
    assert.equal((await call(env, 'GET', `/api/activation-lookup?vin=${vin}`, undefined, { authorization: 'Bearer wrong' })).status, 401);
    // bad vin shape: 400, never queried
    assert.equal((await call(env, 'GET', '/api/activation-lookup?vin=short', undefined, auth)).status, 400);
    // found: only the 8-char prefix and the time come back, lower-case input matches too
    const found = await (await call(env, 'GET', `/api/activation-lookup?vin=${vin.toLowerCase()}`, undefined, auth)).json();
    assert.deepEqual(found, { found: true, id: ID.slice(0, 8), activatedAt: found.activatedAt });
    assert.ok(!JSON.stringify(found).includes(ID), 'the full install id never comes back either');
    // not found: a well-formed VIN nobody activated with
    assert.deepEqual(await (await call(env, 'GET', `/api/activation-lookup?vin=ZZZ99999999999999`, undefined, auth)).json(), { found: false });

    // the chassis number is joined into both the main stats listing and the CSV export (PRIVACY.md: kept alongside
    // this install's record), an install with none shows no vin rather than erroring, and the full install id is
    // still never sent out by /api/stats even with a vin attached
    const s = await (await call(env, 'GET', '/api/stats', undefined, auth)).json();
    const r1 = s.recent.find((x) => x.id === ID.slice(0, 8));
    const r2 = s.recent.find((x) => x.id === ID2.slice(0, 8));
    assert.equal(r1.vin, vin);
    assert.ok(!r2.vin, 'the bad-shaped vin was never recorded, so this install has none');
    assert.ok(!JSON.stringify(s).includes(ID), 'the full install id still never leaves the server');

    const csv = (await (await call(env, 'GET', '/api/export.csv', undefined, auth)).text()).trim().split('\r\n');
    assert.match(csv[0], /,chassis_vin$/);
    assert.match(csv.find((l) => l.startsWith(ID)), new RegExp(`,${vin}$`), 'the full id and its vin are on the same CSV row');
    assert.match(csv.find((l) => l.startsWith(ID2)), /,$/, 'an install with no activation ends the row with an empty chassis_vin');
});

test('export all: every install as CSV, token needed, formulas defused', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret' };
    for (let i = 0; i < 150; i++) {
        const id = `0b0e7c52-4c3e-4f1d-9d38-${String(i).padStart(12, '0')}`;
        await call(env, 'POST', '/v1/ping', { v: 1, id, ev: 'open', ver: '3.3.0', hmi: 'ID7' }, { 'cf-connecting-ip': '203.0.113.5' }, { country: 'MY', region: '=cmd', city: 'Kuala Lumpur' });
    }
    assert.equal((await call(env, 'GET', '/api/export.csv')).status, 401);
    const r = await call(env, 'GET', '/api/export.csv', undefined, { authorization: 'Bearer s3cret' });
    assert.equal(r.status, 200);
    const lines = (await r.text()).trim().split('\r\n');
    assert.equal(lines.length, 151, 'a header and all 150 installs (the dashboard lists 100)');
    assert.match(lines[0], /^install_id,first_seen_utc/);
    assert.match(lines[1], /^0b0e7c52-4c3e-4f1d-9d38-000000000000,/, 'the whole id');
    assert.ok(lines[1].includes("'=cmd") || !lines[1].includes(',=cmd'), 'a formula-like cell is quoted');
});
