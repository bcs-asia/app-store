// node --test analytics/worker/test.mjs : the Worker against a real SQLite database (node:sqlite) behind a D1-shaped wrapper
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { shorten } from './src/index.js';
import { monthsOn, today } from './src/cluster.js';
import { said } from './src/apps.js';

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
    // this test is about announcements, not locking; auto-lock is on by default, so turn it off here
    await call(env, 'POST', '/api/auto-lock', { on: false }, { authorization: 'Bearer s3cret' });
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

test('activation: the VIN on feed.json, kept alongside the install record, looked up either way', async () => {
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

test('activating a car by its code and VIN; locking only the cars that are not', async () => {
    const act = new DatabaseSync(':memory:');
    act.exec(readFileSync(new URL('../../apps/bcs_store/tools/bcs_activation_server/schema.sql', import.meta.url), 'utf8'));
    const wrap = (db) => ({ prepare: (sql) => { const st = db.prepare(sql); let args = []; const o = { bind: (...a) => { args = a; return o; }, first: async () => st.get(...args) || null }; return o; } });
    const env = { DB: d1(), DASH_TOKEN: 's3cret', ACTIVATION_DB: wrap(act), GET_RAW: async () => new Response('{"items":[]}') };
    const auth = { authorization: 'Bearer s3cret' };
    const ids = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc', 'dddddddd', 'eeeeeeee'].map((p) => `${p}-4c3e-4f1d-9d38-0123456789ab`);
    const [none, inst, cust, again, fresh] = ids;
    const V1 = 'WBA7E31090KA12345', V2 = 'WBA7E31090KA54321';
    const open = async (id, vin) => !(await (await call(env, 'GET', `/v1/feed.json?id=${id}&v=3.4.59&hmi=ID7${vin ? `&vin=${vin}` : ''}`)).json()).components.some((c) => c.id === 'bcs-remote-lock');
    const post = async (p, b) => { const r = await call(env, 'POST', p, b, auth); return [r.status, await r.json()]; };

    for (const p of ['/api/activate', '/api/deactivate', '/api/lock-unregistered', '/api/auto-lock']) {
        assert.equal((await call(env, 'POST', p, { id: 'aaaaaaaa', vin: V1, on: true })).status, 401, p);
    }
    // auto-lock is ON by default now; turn it off for the deterministic section below, then test it on its own at the end
    assert.equal((await (await call(env, 'GET', '/api/stats', undefined, auth)).json()).autoLock, true, 'auto-lock defaults on');
    await post('/api/auto-lock', { on: false });
    // three cars: installed from GitHub without a VIN; by the BCS Installer; a customer without a VIN
    act.prepare('INSERT INTO activations (hwid, vin, issued_at) VALUES (?, ?, ?)').run('0'.repeat(64), V1, 1);
    assert.deepEqual([await open(none), await open(inst, V1), await open(cust)], [true, true, true], 'nothing is locked until BCS says so');
    assert.deepEqual((await post('/api/lock-unregistered'))[1].changed, 2, 'the installer car is left out');
    assert.deepEqual([await open(none), await open(inst, V1), await open(cust)], [false, true, false]);
    await post('/api/lock-all');
    assert.equal(await open(inst, V1), true, 'an activated car is not locked by Lock all');
    await post('/api/lock', { id: 'bbbbbbbb' });
    assert.equal(await open(inst, V1), true, 'nor by its own Lock');

    // the customer calls: the code from the popup (capitals) and the VIN
    assert.equal((await post('/api/activate', { id: 'CCCCCCCC', vin: 'SHORT' }))[0], 400);
    assert.equal((await post('/api/activate', { id: 'C', vin: V2 }))[0], 400);
    assert.equal((await post('/api/deactivate', { id: '99999999' }))[0], 404);
    assert.deepEqual(await post('/api/activate', { id: 'CCCCCCCC', vin: V2.toLowerCase() }), [200, { ok: true }]);
    assert.equal(await open(cust), true, 'open at its next check-in');
    let s = await (await call(env, 'GET', '/api/stats', undefined, auth)).json();
    const row = (p) => s.recent.find((r) => r.id === p);
    assert.deepEqual([row('cccccccc').vin, row('cccccccc').activated, row('cccccccc').how, row('cccccccc').locked], [V2, 1, 'staff', 0], 'the typed VIN is kept');
    assert.deepEqual([row('bbbbbbbb').how, s.activated, s.notActivated, s.locked, s.autoLock], ['installer', 2, 1, 1, false]);
    assert.deepEqual((await (await call(env, 'GET', `/api/activation-lookup?vin=${V2}`, undefined, auth)).json()).id, 'cccccccc', 'and found by it');

    // the same VIN for another car is asked about first
    const [st, b] = await post('/api/activate', { id: 'aaaaaaaa', vin: V2 });
    assert.deepEqual([st, b.other], [409, 'cccccccc']);
    assert.equal(await open(none), false, 'nothing changed');
    assert.equal((await post('/api/activate', { id: 'aaaaaaaa', vin: V2, move: true }))[0], 200);
    await post('/api/lock', { id: 'cccccccc' });
    assert.deepEqual([await open(none), await open(cust)], [true, false], 'moved');

    // the Store set up again on an activated car: a new id, the same VIN
    await post('/api/auto-lock', { on: true });
    // auto-lock stays inert until the fleet is protected, so turning it on never locks a car already in the field
    assert.equal(await open('99aaaaaa-4c3e-4f1d-9d38-0123456789ab'), true, 'before Protect: a brand-new install is NOT locked');
    assert.equal((await post('/api/protect-existing'))[1].protected >= 1, true, 'protect the current fleet once');
    assert.equal(await open(again, V1), true, 'the car stays activated');
    assert.equal(await open(fresh), false, 'auto-lock: a new car that is not activated starts locked (after Protect)');
    assert.equal(await open(inst, V1), true);

    // taken back: locked, also under another id, and the installer's record does not bring it back
    await post('/api/deactivate', { id: 'bbbbbbbb' });
    await post('/api/deactivate', { id: 'dddddddd' });
    assert.deepEqual([await open(inst, V1), await open(again, V1)], [false, false]);
    assert.equal(await open('ffffffff-4c3e-4f1d-9d38-0123456789ab', V1), false);

    // the installer's database not there: a car that is not activated stays locked, and nothing fails
    env.ACTIVATION_DB = { prepare: () => { throw new Error('down'); } };
    assert.equal(await open(fresh, 'WBA7E31090KA99999'), false);
    delete env.ACTIVATION_DB;
    assert.equal(await open(fresh, 'WBA7E31090KA99999'), false);
});

test('an existing customer is never locked by the 3.4.59 update', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') };
    const auth = { authorization: 'Bearer s3cret' };
    const post = async (p, b) => { const r = await call(env, 'POST', p, b, auth); return r.json(); };
    const feed = async (id, vin) => !(await (await call(env, 'GET', `/v1/feed.json?id=${id}&v=3.4.5&hmi=ID7${vin ? `&vin=${vin}` : ''}`)).json()).components.some((c) => c.id === 'bcs-remote-lock');
    const old1 = '0b0e7c52-aaaa-4f1d-9d38-000000000001';   // an old GitHub-source customer, no VIN ever
    const old2 = '0b0e7c52-aaaa-4f1d-9d38-000000000002';   // an old customer that had reported its VIN
    const V = 'WBA7E31090KA11111';
    // they have been checking in for weeks (several pings), before auto-lock existed
    for (let i = 0; i < 3; i++) { await call(env, 'POST', '/v1/ping', { v: 1, id: old1, ev: 'ping', ver: '3.4.5', hmi: 'ID7' }); env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 600'); }
    await call(env, 'GET', `/v1/feed.json?id=${old2}&v=3.4.5&hmi=ID7&vin=${V}`); env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 600');

    // auto-lock is on by default; the operator protects the fleet, then enables locking
    assert.equal((await (await call(env, 'GET', '/api/stats', undefined, auth)).json()).fleetProtected, false);
    await post('/api/protect-existing');
    assert.equal((await (await call(env, 'GET', '/api/stats', undefined, auth)).json()).fleetProtected, true);

    // the update lands: both existing customers keep working, locked or not
    assert.equal(await feed(old1), true, 'existing customer with no VIN: not locked by the update');
    assert.equal(await feed(old2, V), true, 'existing customer that reported a VIN: not locked');

    // the VIN-reporting customer survives an app-manager data wipe (new install id, same VIN) - still not locked
    assert.equal(await feed('0b0e7c52-bbbb-4f1d-9d38-000000000002', V), true, 'same car after a data wipe (new id, same VIN): still not locked');

    // but a genuinely new GitHub install that BCS never had is locked
    assert.equal(await feed('0b0e7c52-cccc-4f1d-9d38-000000000009', 'WBA7E31090KA99999'), false, 'a new GitHub-source install is locked');
});

// The whole way of a Store installed from the GitHub source, with the Store's own lock (apps/bcs_store/src/bcs_lock.js): held without a
// key, still locked by BCS's first answer, and opened by its car code and VIN. The updater between them is not part of this.
test('a GitHub install: locked, activated by car code and VIN, opens and stays open', async () => {
    const { createRequire } = await import('node:module');
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { Lock } = createRequire(import.meta.url)('../../apps/bcs_store/src/bcs_lock.js');
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('nope', { status: 404 }) };
    const auth = { authorization: 'Bearer s3cret' };
    const post = async (p, b) => { const r = await call(env, 'POST', p, b || {}, auth); return [r.status, await r.json()]; };
    const VIN = 'WBA00000000000001';
    const dir = mkdtempSync(join(tmpdir(), 'bcs-e2e-'));
    writeFileSync(join(dir, 'install-id'), ID);         // it was there before 3.4.61, and was once told "not locked"
    writeFileSync(join(dir, 'lock-state'), '0');
    let key = false;
    const make = (v) => new Lock({ dir, version: () => v, known: () => false, held: () => !key });
    const ask = async (l, v, id = ID) => l.applyFeed((await (await call(env, 'GET', `/v1/feed.json?id=${id}&v=${v}&hmi=ID7`)).json()).components);
    await post('/api/protect-existing');

    let l = make('3.5.2'); l.begin(); l.hold();
    assert.equal(l.wanted(), true, 'locked before the restart');
    const code = ID.slice(0, 8).toUpperCase();
    assert.deepEqual(await post('/api/activate', { id: code, vin: VIN }), [200, { ok: true, waiting: true }], 'before its first check-in: kept');
    assert.deepEqual(await post('/api/deactivate', { id: code }), [200, { ok: true }], 'and taken back');
    key = true; l = make('3.5.2'); l.begin();
    assert.equal(l.wanted(), true, 'locked after the restart, before the answer');
    await ask(l, '3.5.2');
    assert.equal(l.wanted(), true, 'BCS answers: not activated');
    assert.deepEqual(await post('/api/activate', { id: code, vin: VIN }), [200, { ok: true }], 'car code and VIN');
    assert.equal(l.wanted(), true, 'until it asks again');
    await ask(l, '3.5.2');
    assert.equal(l.wanted(), false, 'Check again: open');
    l = make('3.5.3'); l.begin(); l.hold();
    assert.equal(l.wanted(), false, 'open after the next update');
    await ask(l, '3.5.3');
    assert.equal(l.wanted(), false, 'and stays open');
    key = false; l = make('3.5.3'); l.begin(); l.hold();
    assert.equal(l.wanted(), false, 'also when the key is lost: BCS said it is activated');
    key = true;
    const ids = async (v) => (await (await call(env, 'GET', `/v1/feed.json?id=${ID}&v=${v}&hmi=ID7`)).json()).components.map((c) => c.id);
    assert.deepEqual([await ids('3.5.1'), await ids('3.5.2')], [[], ['bcs-activated']], 'the marker only to Stores that know it');
    await post('/api/deactivate', { id: code });
    await ask(l, '3.5.3');
    assert.equal(l.wanted(), true, 'taken back: locked');
});

test('need-vin: every car without a registered chassis number is locked, protected ones too, until activated with one', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') };
    const auth = { authorization: 'Bearer s3cret' };
    const post = async (p, b) => { const r = await call(env, 'POST', p, b || {}, auth); return [r.status, await r.json()]; };
    const [noVin, sent, typed, late] = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc', 'dddddddd'].map((p) => `${p}-4c3e-4f1d-9d38-0123456789ab`);
    const V = (n) => `WBA0000000000000${n}`;
    const ids = async (id, vin) => (await (await call(env, 'GET', `/v1/feed.json?id=${id}&v=3.5.2&hmi=ID7${vin ? `&vin=${vin}` : ''}`)).json()).components.map((c) => c.id);
    await ids(noVin); await ids(sent, V(1)); await ids(typed);
    await post('/api/protect-existing');
    await post('/api/activate', { id: 'cccccccc', vin: V(2) });
    const stats = async () => (await call(env, 'GET', '/api/stats', undefined, auth)).json();
    let s = await stats();
    assert.deepEqual([s.needVin, s.noVin, s.locked, s.activated], [false, 1, 0, 3], 'off at first: nothing locked, and how many it would lock');
    assert.deepEqual(await ids(noVin), ['bcs-activated']);
    assert.equal((await call(env, 'POST', '/api/need-vin', { on: true })).status, 401);
    assert.equal((await post('/api/need-vin', { on: 'yes' }))[0], 400);
    assert.deepEqual(await post('/api/need-vin', { on: true }), [200, { ok: true, on: true }]);
    s = await stats();
    assert.deepEqual([s.needVin, s.noVin, s.locked, s.activated], [true, 1, 1, 2]);
    assert.deepEqual([await ids(noVin), await ids(sent, V(1)), await ids(typed)], [['bcs-remote-lock'], ['bcs-activated'], ['bcs-activated']], 'the protected car without a number is locked');
    assert.deepEqual(await ids(late, V(3)), ['bcs-remote-lock'], 'a new car that only sends its own number is not registered');
    await post('/api/unlock', { id: 'aaaaaaaa' });
    assert.deepEqual(await ids(noVin), ['bcs-remote-lock'], 'only a chassis number opens it');
    await post('/api/activate', { id: 'aaaaaaaa', vin: V(4) });
    assert.deepEqual(await ids(noVin), ['bcs-activated'], 'code and chassis number: open');
    await post('/api/deactivate', { id: 'aaaaaaaa' });
    assert.deepEqual(await ids(noVin), ['bcs-remote-lock'], 'taken back: locked');
    await post('/api/need-vin', { on: false });
    assert.deepEqual(await ids(sent, V(1)), ['bcs-activated'], 'off again');
    assert.match(await exportCsvText(env, auth), /aaaaaaaa.*,no,yes,/);
});
const exportCsvText = async (env, auth) => (await call(env, 'GET', '/api/export.csv', undefined, auth)).text();

test('a car activated by its code before its first check-in opens after the restart', async () => {
    const { createRequire } = await import('node:module');
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { Lock } = createRequire(import.meta.url)('../../apps/bcs_store/src/bcs_lock.js');
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('nope', { status: 404 }) };
    const post = async (p, b) => { const r = await call(env, 'POST', p, b || {}, { authorization: 'Bearer s3cret' }); return [r.status, await r.json()]; };
    const VIN = 'WBA00000000000001', code = ID.slice(0, 8).toUpperCase(), OTHER = 'aaaaaaaa-0000-4000-8000-000000000000';
    const ask = async (id) => (await (await call(env, 'GET', `/v1/feed.json?id=${id}&v=3.5.7&hmi=ID7`)).json()).components.map((c) => c.id);
    await post('/api/protect-existing'); await post('/api/need-vin', { on: true });
    assert.equal((await post('/api/activate', { id: code, vin: 'SHORT' }))[0], 400);
    assert.deepEqual(await post('/api/activate', { id: code, vin: VIN }), [200, { ok: true, waiting: true }]);
    assert.deepEqual(await ask(OTHER), ['bcs-remote-lock'], 'another car stays locked');
    const dir = mkdtempSync(join(tmpdir(), 'bcs-early-'));
    writeFileSync(join(dir, 'install-id'), ID);
    let key = false;
    const make = () => new Lock({ dir, version: () => '3.5.7', known: () => false, held: () => !key });
    let l = make(); l.begin(); l.hold(); assert.equal(l.wanted(), true);
    key = true; l = make(); l.begin();
    const got = await ask(ID);
    assert.deepEqual(got, ['bcs-activated']);
    l.applyFeed(got.map((id) => ({ id }))); assert.equal(l.wanted(), false, 'open at its first check-in');
    assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM settings WHERE k LIKE 'early:%'").get().n, 0, 'used once');
    assert.equal((await post('/api/activate', { id: 'bbbbbbbb', vin: VIN }))[0], 409, 'a VIN another car has');
    await post('/api/activate', { id: 'aaaaaaab', vin: 'WBA00000000000002' });
    env.DB.raw.exec("UPDATE settings SET v = 'WBA00000000000002 1' WHERE k = 'early:aaaaaaab'");
    assert.deepEqual(await ask('aaaaaaab-0000-4000-8000-000000000000'), ['bcs-remote-lock'], 'after 30 days: no more');
});

test('search: by car code and by chassis number, whole or a part', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('nope', { status: 404 }) };
    const auth = { authorization: 'Bearer s3cret' };
    const post = async (p, b, h) => { const r = await call(env, 'POST', p, b || {}, h || auth); return [r.status, await r.json()]; };
    const A = 'c429b3d5-0000-4000-8000-000000000000', B = 'c4290000-0000-4000-8000-000000000001', VA = 'WBA00000000CG9711', VB = 'WBS11111111AB1234';
    await call(env, 'GET', `/v1/feed.json?id=${A}&v=3.5.10&hmi=ID7&vin=${VA}`); await call(env, 'GET', `/v1/feed.json?id=${B}&v=3.5.10&hmi=ID8`);
    await post('/api/activate', { id: 'C4290000', vin: VB });
    const ids = async (q) => (await post('/api/search', { q }))[1].cars.map((c) => c.id).sort();
    assert.equal((await post('/api/search', { q: 'C429' }, { authorization: 'Bearer wrong' }))[0], 401);
    for (const q of ['', 'C4', '%%%', '___', null]) { assert.equal((await post('/api/search', { q }))[0], 400, `${q}: too short`); }
    assert.deepEqual(await ids('C429B3D5'), ['c429b3d5'], 'a car code');
    assert.deepEqual(await ids('c429'), ['c4290000', 'c429b3d5'], 'the start of one');
    assert.deepEqual(await ids(VA.toLowerCase()), ['c429b3d5'], 'the number the car sent');
    assert.deepEqual(await ids(' CG9 711 '), ['c429b3d5'], 'its end, with spaces');
    assert.deepEqual(await ids('AB1234'), ['c4290000'], 'the number typed at the activation');
    assert.deepEqual(await ids('ZZZ999'), []);
    const [, one] = await post('/api/search', { q: 'C4290000' });
    assert.deepEqual([one.cars[0].activated, one.cars[0].vin, one.cars[0].hmi, one.more], [1, VB, 'ID8', false]);
    assert.ok(!JSON.stringify(one).includes(B), 'the full install id never leaves the server');
    await post('/api/activate', { id: 'DDDD1111', vin: 'WBA22222222222222' });
    assert.deepEqual((await post('/api/search', { q: 'DDDD' }))[1].waiting.map((w) => w.id), ['dddd1111'], 'a car activated before its first check-in');
    assert.equal((await post('/api/search', { q: '2222222' }))[1].waiting.length, 1);
});

test('BCS Cluster: six months from the first check-in, kept with the car, renewed, turned off and on', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') };
    const A = '3fa9c21b-0000-4000-8000-000000000001', B = '71d0e4aa-0000-4000-8000-000000000002', V = 'WBASAMPLE00E12345';
    const lic = async (id, more) => (await (await call(env, 'GET', `/v1/feed.json?id=${id}&v=3.6.1&hmi=ID7${more}`)).json()).components.map((c) => c.id).filter((x) => /^bcs-lic-/.test(x));
    const api = async (what, b, tok) => { const r = await call(env, b ? 'POST' : 'GET', `/api/cluster${what}`, b || undefined, { authorization: `Bearer ${tok || 's3cret'}` }); return [r.status, await r.json()]; };
    const t = today(Math.floor(Date.now() / 1000)), six = monthsOn(t, 6), year = monthsOn(t, 12);
    assert.deepEqual([monthsOn('20261226', 6), monthsOn('20270831', 6)], ['20270626', '20280229']);
    assert.deepEqual(await lic(A, ''), [], 'a Store that does not say so hears nothing'); assert.deepEqual(await lic(A, '&cl=x'), []);
    assert.deepEqual(await lic(A, '&cl=1.30.0'), [`bcs-lic-cluster-on-${six}`]);
    env.DB.raw.exec("UPDATE clusters SET starts = '20260101', ends = '20260701'");
    assert.deepEqual(await lic(A, '&cl=1.30.1&vin=' + V), ['bcs-lic-cluster-on-20260701'], 'a later check-in begins nothing anew');
    assert.deepEqual(await lic(B, '&cl=1.30.1&vin=' + V), ['bcs-lic-cluster-on-20260701'], 'nor does the same car under a new id');
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM clusters').get().n, 1);
    // the chassis number only at the second check-in of a new id
    assert.deepEqual(await lic(A, '&cl=1.30.1'), ['bcs-lic-cluster-on-20260701'], 'the chassis number is known by the id');
    env.DB.raw.exec('DELETE FROM activations'); const C = 'c0c0c0c0-0000-4000-8000-000000000003'; assert.deepEqual(await lic(C, '&cl=1.30.1'), [`bcs-lic-cluster-on-${six}`]); assert.deepEqual(await lic(C, '&cl=1.30.1&vin=' + V), ['bcs-lic-cluster-on-20260701']); assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM clusters').get().n, 1);
    // the page
    assert.equal((await api('', null, 'no'))[0], 401); assert.equal((await api('/off', { id: V }, 'no'))[0], 401);
    let [, d] = await api(''); assert.deepEqual([d.installed, d.active, d.expired, d.off, d.cars[0].id, d.cars[0].vin], [1, 0, 1, 0, 'c0c0c0c0', V]); assert.ok(!JSON.stringify(d).includes(C), 'never the whole id');
    assert.equal((await api('/search', { q: 'e12345' }))[1].cars.length, 1); assert.equal((await api('/search', { q: 'C0C0' }))[1].cars.length, 1); assert.equal((await api('/search', { q: '%%%' }))[0], 400); assert.equal((await api('/search', { q: 'zzz' }))[1].cars.length, 0);
    assert.deepEqual((await api('/renew', { id: 'C0C0C0C0' }))[1].ends, year, 'over: from today'); assert.equal((await api('/renew', { id: V, from: '20260701' }))[0], 409, 'a page from before the renewal'); assert.equal((await api('/renew', { id: V, from: year }))[1].ends, monthsOn(t, 24), 'not over: from its last day');
    [, d] = await api(''); assert.deepEqual([d.cars[0].trial, d.cars[0].next], [false, monthsOn(t, 36)]);
    assert.equal((await api('/off', { id: V }))[1].off, 1); assert.deepEqual(await lic(C, '&cl=1.30.1'), [`bcs-lic-cluster-off-${monthsOn(t, 24)}`]); assert.equal((await api('/on', { id: 'c0c0c0c0' }))[1].off, 0);
    assert.equal((await api('/renew', { id: V, ends: '2027-02-30' }))[0], 400); assert.equal((await api('/renew', { id: V, ends: '2028-01-31' }))[1].ends, '20280131'); assert.deepEqual(await lic(C, '&cl=1.30.1'), ['bcs-lic-cluster-on-20280131']);
    assert.equal((await api('/off', { id: 'c0c0' }))[0], 400); assert.equal((await api('/off', { id: 'ffffffff' }))[0], 404); assert.equal((await api('/x', { id: V }))[0], 404);
    const page = await call(env, 'GET', '/cluster'); assert.equal(page.status, 200); assert.match(await page.text(), /BCS Cluster licenses/);
    // the database without the new table: the feed answers as before
    env.DB.raw.exec('DROP TABLE clusters'); assert.deepEqual(await lic(C, '&cl=1.30.1'), []);
});

test('All apps: what each car has, by app and by the country of its first check-in', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') };
    const A = 'aaaa0001-0000-4000-8000-000000000001', B = 'bbbb0002-0000-4000-8000-000000000002', C = 'cccc0003-0000-4000-8000-000000000003', V = 'WBASAMPLE00E12345';
    const feed = async (id, v, more, cf) => { const r = await call(env, 'GET', `/v1/feed.json?id=${id}&v=${v}&hmi=ID7${more}`, undefined, {}, cf); assert.equal(r.status, 200); env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 60'); };
    const api = async (what, b, tok) => { const r = await call(env, b ? 'POST' : 'GET', `/api/apps${what}`, b || undefined, { authorization: `Bearer ${tok || 's3cret'}` }); return [r.status, await r.json()]; };
    const count = async () => Object.fromEntries((await api(''))[1].apps.map((a) => [a.id, a.cars]));
    assert.deepEqual(said('bcs_nav:1.8.41,bcs_nav:1,evil:1.0,bcs_x:<b>,bcs_engine_dev:0.1.0,bcs_store:3.6.5', null), { list: [['bcs_nav', '1.8.41']], whole: true });
    assert.deepEqual(said('bcs_engine:0.2.1,bcs_youtube8:1.3.2', null).list, [['bcs_engine', '0.2.1'], ['bcs_youtube', '1.3.2']], 'BCS TUBE is one app on both iDrives');
    assert.deepEqual([said(null, null), said('', 'x'), said('rubbish', null), said('none', '1.0')], [null, null, null, { list: [], whole: true }]);
    await feed(A, '3.6.5', '&cl=1.36.1&apps=bcs_cluster_theme:1.36.1,bcs_nav:1.8.41', { country: 'MY', city: 'Kuala Lumpur' });
    await feed(B, '3.6.4', '&cl=1.36.0', { country: 'SG', city: 'Singapore' });
    await feed(C, '3.6.4', '', {});
    assert.deepEqual(await count(), { bcs_store: 3, bcs_cluster_theme: 2, bcs_nav: 1, bcs_youtube: 0 });
    let [, d] = await api('');
    assert.deepEqual([d.cars, d.reporting, d.countries.map((c) => [c.k, c.n.bcs_store, c.n.bcs_nav || 0]).sort()], [3, 1, [['', 1, 0], ['MY', 1, 1], ['SG', 1, 0]]]);
    assert.deepEqual(d.apps[1].versions, [{ v: '1.36.1', n: 1 }, { v: '1.36.0', n: 1 }]);
    // it drives abroad: installed from Malaysia all the same; NAV updated, Cluster removed, TUBE new
    await feed(A, '3.6.5', `&cl=1.36.1&apps=bcs_nav:1.8.42,bcs_youtube:1.0.23&vin=${V}`, { country: 'TH', city: 'Hat Yai' });
    assert.deepEqual(await count(), { bcs_store: 3, bcs_cluster_theme: 1, bcs_nav: 1, bcs_youtube: 1 });
    const cars = async (b) => (await api('/cars', b))[1].cars;
    let [a] = await cars({ q: 'E12345' });
    assert.deepEqual([a.id, a.country, a.city, a.nowIn, a.reports, a.apps.map((x) => x.title + ' ' + x.v)], ['aaaa0001', 'MY', 'Kuala Lumpur', 'TH', true, ['BCS NAV 1.8.42', 'BCS TUBE 1.0.23']]);
    assert.deepEqual([(await cars({ app: 'bcs_cluster_theme' })).map((x) => x.id), (await cars({ country: 'SG' })).map((x) => x.id), (await cars({ country: '-' })).map((x) => x.id), (await cars({})).length, (await cars({ app: 'bcs_nav', country: 'SG' })).length], [['bbbb0002'], ['bbbb0002'], ['cccc0003'], 3, 0]);
    // the same car under a new install id counts once; an older Store's word takes nothing away
    await feed(B, '3.6.5', `&apps=bcs_nav:1.8.42&vin=${V}`, { country: 'SG' });
    assert.deepEqual(await count(), { bcs_store: 3, bcs_cluster_theme: 0, bcs_nav: 1, bcs_youtube: 0 });
    await feed(B, '3.6.4', '&cl=1.36.1'); assert.equal((await count()).bcs_nav, 1);
    await feed(B, '3.6.5', '&apps=none'); assert.deepEqual([(await count()).bcs_nav, (await count()).bcs_cluster_theme], [0, 0]);
    await feed(B, '3.6.5', '&apps=bcs_engine:0.2.0'); assert.equal((await api(''))[1].apps[4].title, 'BCS Engine', 'a new app shows by itself');
    for (const [p, b] of [['', null], ['/cars', {}]]) { assert.equal((await api(p, b, 'no'))[0], 401); }
    assert.equal((await api('/cars', { q: 'ab' }))[0], 400); assert.equal((await api('/x', {}))[0], 404);
    assert.ok(!JSON.stringify([await cars({}), (await api(''))[1]]).includes(A), 'never the whole id');
    assert.match(await (await call(env, 'GET', '/apps')).text(), /BCS apps installed/);
    // cars from before the tables, and the file run once more
    env.DB.raw.exec('DELETE FROM origins; DELETE FROM app_installs'); env.DB.raw.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    assert.deepEqual([(await cars({ q: 'aaaa' }))[0].country, (await count()).bcs_cluster_theme], ['TH', 1]);
    await call(env, 'POST', '/v1/optout', { v: 1, id: A }); assert.equal(env.DB.raw.prepare('SELECT (SELECT COUNT(*) FROM origins WHERE install_id = ?1) + (SELECT COUNT(*) FROM app_installs WHERE install_id = ?1) AS n').get(A).n, 0);
    env.DB.raw.exec('DROP TABLE app_installs'); await feed(B, '3.6.5', '&apps=bcs_nav:1.0.0'); assert.equal((await api(''))[0], 503);
});

test('BCS Cluster themes: one a car, the most used first', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') }, id = (n) => `aaaa000${n}-0000-4000-8000-00000000000${n}`;
    const feed = async (n, more) => { const r = await call(env, 'GET', `/v1/feed.json?id=${id(n)}&v=3.6.6&hmi=ID7${more}`); assert.equal(r.status, 200); env.DB.raw.exec('UPDATE installs SET last_seen = last_seen - 60'); };
    const get = async () => (await (await call(env, 'GET', '/api/cluster', undefined, { authorization: 'Bearer s3cret' })).json()).themes, top = async () => (await get()).list.filter((t) => t.cars).map((t) => [t.title, t.cars]);
    const C = '&cl=1.49.0&apps=bcs_cluster_theme:1.49.0';
    assert.equal((await (await call(env, 'GET', '/api/apps', undefined, { authorization: 'Bearer s3cret' })).json()).themes, undefined, 'on the Cluster page only');
    assert.deepEqual([(await get()).cars, (await get()).list.length], [0, 8], 'every theme is listed, with no car too');
    await feed(1, `${C}&ct=eve`); await feed(2, `${C}&ct=anya`); await feed(3, `${C}&ct=eve`); await feed(4, C); await feed(5, '&apps=bcs_nav:1.0.0&ct=eve');
    assert.deepEqual(await top(), [['Blue Racer Eve', 2], ['Pink Racer Anya', 1]], 'only cars with BCS Cluster');
    await feed(3, `${C}&ct=anya`); assert.deepEqual(await top(), [['Pink Racer Anya', 2], ['Blue Racer Eve', 1]], 'a change moves the car');
    await feed(3, C); await feed(3, `${C}&ct=%3Cb%3E`); await feed(3, `${C}&ct=${'x'.repeat(40)}`); assert.equal((await top())[0][1], 2, 'nothing said, or rubbish: the last one stays');
    await feed(2, `${C}&ct=new_look`); assert.deepEqual((await top()).map((t) => t[0]).sort(), ['Blue Racer Eve', 'Pink Racer Anya', 'new look'], 'a new theme shows by itself');
    await feed(1, '&apps=none'); assert.deepEqual((await top()).some((t) => t[0] === 'Blue Racer Eve'), false, 'BCS Cluster removed');
    await call(env, 'POST', '/v1/optout', { v: 1, id: id(3) }); assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM cluster_themes WHERE install_id = ?').get(id(3)).n, 0);
    env.DB.raw.exec('DROP TABLE cluster_themes'); await feed(2, `${C}&ct=eve`); assert.equal(await get(), null, 'the table not made yet: the page works without it');
});

test('season: the picture of the country the car is online from, only to Stores that know it', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') };
    const feed = async (v, country) => (await (await call(env, 'GET', `/v1/feed.json?id=${ID}&v=${v}&hmi=ID7`, undefined, {}, { country })).json()).components.filter((c) => /^bcs-season/.test(c.id));
    const sg = await feed('3.6.8', 'SG'); assert.ok(sg.length >= 2); assert.match(sg[0].id, /^bcs-season-sg-1of\d$/); assert.equal(sg[0].icon, 'https://x.example/season/sg-1.png');
    assert.deepEqual([(await feed('3.6.7', 'SG')).length, (await feed('', 'SG')).length, (await feed('3.6.8', 'MY')).length, (await feed('3.6.8', undefined)).length, (await feed('3.6.8', 'constructor')).length], [0, 0, 0, 0, 0]);
    assert.equal((await feed('3.10.0', 'JP'))[0].id.slice(0, 13), 'bcs-season-jp');
    const { createHash } = await import('node:crypto'), { PICS } = await import('./src/season_pics.js'); assert.equal(Object.keys(PICS).length, 29);
    for (const cc of Object.keys(PICS)) { PICS[cc].sha.forEach((sha, i) => { const b = readFileSync(new URL(`./public/season/${cc.toLowerCase()}-${i + 1}.png`, import.meta.url)); assert.ok(b.length <= 128 * 1024); assert.equal(createHash('sha256').update(b).digest('hex'), sha); }); }
});

test('season: one car shown another country, from the page', async () => {
    const env = { DB: d1(), DASH_TOKEN: 's3cret', GET_RAW: async () => new Response('{"items":[]}') }, auth = { authorization: 'Bearer s3cret' };
    const feed = async () => ((await (await call(env, 'GET', `/v1/feed.json?id=${ID}&v=3.6.8&hmi=ID7`, undefined, {}, { country: 'MY' })).json()).components.find((c) => /^bcs-season/.test(c.id)) || {}).icon;
    const set = async (b) => { const r = await call(env, 'POST', '/api/season', b, auth); return [r.status, (await r.json()).tests]; }, code = ID.slice(0, 8);
    assert.equal((await call(env, 'GET', '/api/season')).status, 401); assert.equal((await call(env, 'POST', '/api/season', { id: code, country: 'SG' })).status, 401);
    assert.equal((await set({ id: code, country: 'SG' }))[0], 404, 'no such car yet'); assert.equal(await feed(), undefined, 'Malaysia: the Store\'s own');
    assert.deepEqual(await set({ id: code.toUpperCase(), country: 'SG' }), [200, [{ id: code, country: 'SG' }]]); assert.equal(await feed(), 'https://x.example/season/sg-1.png');
    assert.equal((await set({ id: code, country: 'MY' }))[0], 400); assert.equal((await set({ id: 'x', country: 'SG' }))[0], 400);
    assert.deepEqual(await set({ id: code, country: '' }), [200, []]); assert.equal(await feed(), undefined);
});
