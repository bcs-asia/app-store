/* BCS Store usage statistics: a Cloudflare Worker with a D1 database. Receives the Store's check-ins (only from cars whose
 * owner switched sharing on), keeps one row per install and shows totals on a dashboard behind a token.
 *   POST /v1/ping    { v:1, id, ev:'open'|'ping', ver, hmi }   the Store, every five minutes while on
 *   POST /v1/optout  { v:1, id }                               the Store, when sharing is switched off: the row is deleted
 *   GET  /v1/feed.json?id=&v=&hmi=[&vin=]                      the BCS feed: the updater of a car reads it as a catalog (the Store adds it as a
 *                                                               hidden source: only the updater reaches the internet on a head unit). The request is
 *                                                               the check-in; the answer lists the announcements as components, plus the remote-lock
 *                                                               marker component (LOCK_ID below) when this install's `locked` column is set. 3.4.59:
 *                                                               the Store adds &vin= to this same request once it knows it, per
 *                                                               PRIVACY.md's "Activation" section - recorded into the separate activations table
 *                                                               below, never onto the install's own row.
 *   GET  /v1/img/<file>.png                                    an announcement's photo (from the GitHub announcements/ folder)
 *   GET  /api/stats  Authorization: Bearer <DASH_TOKEN>        the numbers
 *   GET  /api/export.csv  Authorization: Bearer <DASH_TOKEN>   every install, one row each (the dashboard's Export all button)
 *   POST /api/lock    Authorization: Bearer <DASH_TOKEN>  { id }   3.4.33: lock one install (id: its 8-char prefix, as shown on the dashboard)
 *   POST /api/unlock  Authorization: Bearer <DASH_TOKEN>  { id }   3.4.33: unlock one install, same way
 *   POST /api/lock-all    Authorization: Bearer <DASH_TOKEN>       3.4.33: lock every install (activated ones stay open)
 *   POST /api/unlock-all  Authorization: Bearer <DASH_TOKEN>       3.4.33: unlock every install
 *   GET  /api/activation-lookup?vin=  Authorization: Bearer <DASH_TOKEN>   3.4.39: this car's install id prefix (and
 *                                                               when it activated), for support when a customer gives their chassis number - the
 *                                                               only place a VIN and an install id ever meet, and only on this one deliberate lookup
 *   POST /api/search      Authorization: Bearer <DASH_TOKEN>  { q }           3.5.11: cars by car code or any part of the VIN
 *   POST /api/activate    Authorization: Bearer <DASH_TOKEN>  { id, vin, move? }   3.4.59: this car (id: its car code, the
 *                                                               8-char prefix) is activated under this VIN and unlocked. 409 when
 *                                                               another car has the VIN, unless move is true. A code that has not
 *                                                               checked in yet is kept 30 days for its first check-in (waiting: true)
 *   POST /api/deactivate  Authorization: Bearer <DASH_TOKEN>  { id }          3.4.59: takes it back, and locks the car
 *   POST /api/lock-unregistered  Authorization: Bearer <DASH_TOKEN>           3.4.59: locks every car that is not activated
 *   POST /api/auto-lock   Authorization: Bearer <DASH_TOKEN>  { on }          3.4.59: new installs start locked unless activated
 *   POST /api/need-vin    Authorization: Bearer <DASH_TOKEN>  { on }          3.5.2: every car without a registered chassis number is locked
 *   POST /api/protect-existing  Authorization: Bearer <DASH_TOKEN>        3.4.59: mark every current car safe before locking
 *   GET  /cluster, /api/cluster...                             3.6.1: BCS Cluster's licenses (src/cluster.js); the Store adds &cl= to the feed request
 *   GET  /apps, /api/apps...                                   3.6.5: every BCS app on every car, by country (src/apps.js); the Store adds &apps=
 *                                                               and (3.6.6) &ct=, the theme BCS Cluster shows
 *   GET/POST /api/season  Authorization: Bearer <DASH_TOKEN>  { id, country }   3.6.8: one car shown another country's New Year picture (src/season.js)
 *   GET  /           the dashboard (asks for the token)
 * The address is shortened before it is kept (IPv4 a.b.c.0, IPv6 its first three groups); location is Cloudflare's
 * country, region and city for the connection. The lock/unlock actions above take only the 8-char id prefix the
 * dashboard shows, never the full install id - /api/stats itself never sends that out (see its own test). */
import { DASHBOARD } from './dashboard.js';
import { CLUSTER_PAGE } from './cluster_page.js';
import { api as clusterApi, checkIn, today } from './cluster.js';
import { APPS_PAGE } from './apps_page.js';
import { seasonApi, seasonCountry, seasonParts } from './season.js';
import { api as appsApi, heard, heardTheme } from './apps.js';

const ONLINE_S = 10 * 60;          // online: heard from in the last ten minutes (two pings missed = gone)
const THROTTLE_S = 30;             // a check-in sooner than this after the last one is ignored
const RAW = 'https://raw.githubusercontent.com/bcs-asia/app-store/main/announcements/';
const IMG = /^[A-Za-z0-9._-]{1,100}\.png$/;
const NO_SHA = '0'.repeat(64);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VIN = /^[A-HJ-NPR-Z0-9]{17}$/;   // same shape src/store.js and src/bcs_activation.js already validate against
const ID_PREFIX = /^[0-9a-f]{8}$/;
// 3.4.33: the remote lock, as a component on the feed catalog - must match apps/bcs_store/src/bcs_lock.js's own
// LOCK_COMPONENT_ID exactly, since that is all the Store looks for to decide it has been remotely locked.
const LOCK_ID = 'bcs-remote-lock';
// 3.5.2: this car is activated (src/bcs_lock.js ACTIVE_COMPONENT_ID). Only to Stores that know it: an older one would show it in News
const ACTIVE_ID = 'bcs-activated';
const knowsActive = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v || '')); return !!m && (m[1] * 1e6 + m[2] * 1e3 + Number(m[3])) >= 3005002; };

// 3.4.59: an install's lock counts only while it is not activated (registrations.active)
// 3.5.2: with the setting need_vin on, a car counts as activated only with its chassis number: every other car is locked, those protected
// without one too, whatever installs.locked says. The number is the one typed here, else the one an activated car sent.
const NEED_VIN = "EXISTS (SELECT 1 FROM settings WHERE k = 'need_vin' AND v = '1')";
const REGISTERED = "(COALESCE(r.active, 0) = 1 AND COALESCE(NULLIF(r.vin, ''), a.vin, '') != '')";
const ACTIVE = `CASE WHEN ${NEED_VIN} THEN ${REGISTERED} ELSE COALESCE(r.active, 0) END`;
const LOCKED = `CASE WHEN ${NEED_VIN} THEN NOT ${REGISTERED} WHEN COALESCE(r.active, 0) = 1 THEN 0 ELSE i.locked END`;
const JOINED = 'installs i LEFT JOIN activations a ON a.install_id = i.id LEFT JOIN registrations r ON r.install_id = i.id';

const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export function shorten(ip) {
    if (!ip) { return ''; }
    if (ip.includes(':')) { return `${ip.split(':').slice(0, 3).join(':')}::`; }
    const p = ip.split('.');
    return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.0` : '';
}

const clean = (s, n) => String(s || '').replace(/[^\p{L}\p{N} .,'()/-]/gu, '').slice(0, n);

function same(a, b) {            // constant-time compare
    if (a.length !== b.length) { return false; }
    let d = 0;
    for (let i = 0; i < a.length; i++) { d |= a.charCodeAt(i) ^ b.charCodeAt(i); }
    return d === 0;
}

async function body(request) {
    const text = await request.text();
    if (text.length > 1024) { return null; }
    try { return JSON.parse(text); } catch (e) { return null; }
}

/* Every install as CSV (the dashboard lists only the latest 100). A cell that starts like a formula gets a quote in front, so a spreadsheet does not run it. */
const csvCell = (v) => { let t = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(t)) { t = `'${t}`; } return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const iso = (t) => new Date(t * 1000).toISOString().replace('T', ' ').slice(0, 19);
export async function exportCsv(db) {
    const { results } = await db.prepare(`SELECT i.id, i.first_seen, i.last_seen, i.ver, i.hmi, i.country, i.region, i.city, i.ip, i.pings,
        ${LOCKED} AS locked, ${ACTIVE} AS activated, COALESCE(NULLIF(r.vin, ''), a.vin) AS vin
        FROM ${JOINED} ORDER BY i.first_seen ASC`).all();
    const lines = [['install_id', 'first_seen_utc', 'last_seen_utc', 'store_version', 'idrive', 'country', 'region', 'city', 'address', 'check_ins', 'activated', 'locked', 'chassis_vin'].join(',')];
    (results || []).forEach((r) => lines.push([r.id, iso(r.first_seen), iso(r.last_seen), r.ver, r.hmi, r.country, r.region, r.city, r.ip, r.pings, r.activated ? 'yes' : 'no', r.locked ? 'yes' : 'no', r.vin || ''].map(csvCell).join(',')));
    return `${lines.join('\r\n')}\r\n`;
}

/* One check-in (the Store's POST /v1/ping, or the feed request): one row per install, a check-in within 30 s of the last one ignored. */
async function record(env, request, id, ver, hmi, now) {
    const cf = request.cf || {};
    const v = /^\d{1,3}(\.\d{1,3}){0,3}$/.test(ver) ? ver : '';
    const h = hmi === 'ID7' || hmi === 'ID8' ? hmi : '';
    const ip = shorten(request.headers.get('cf-connecting-ip'));
    // ver/hmi: keep the install's last known value rather than blanking it out, on any check-in that did not carry
    // a usable one (an old client on a feed.json poll that predates the &v= param, or one whose id, unusually, isn't
    // a valid semver). /v1/ping always carries a real ver, so this only ever matters for /v1/feed.json's check-ins -
    // without it, a car that is otherwise reporting fine could show no version every six hours when the feed (not
    // the stats ping) happens to be the thing recording it.
    await env.DB.prepare(`INSERT INTO installs (id, first_seen, last_seen, ver, hmi, country, region, city, ip, pings)
        VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1)
        ON CONFLICT(id) DO UPDATE SET last_seen = ?2, ver = CASE WHEN ?3 != '' THEN ?3 ELSE installs.ver END,
            hmi = CASE WHEN ?4 != '' THEN ?4 ELSE installs.hmi END, country = ?5, region = ?6, city = ?7, ip = ?8, pings = pings + 1
        WHERE installs.last_seen <= ?2 - ?9`)
        .bind(id, now, v, h, clean(cf.country, 2), clean(cf.region, 60), clean(cf.city, 60), ip, THROTTLE_S).run();
}

/* The Store's &vin= on feed.json (PRIVACY.md's "Activation" section). Kept in
 * its own table rather than a column on `installs`, so recording an activation never touches the install's own
 * row - but /api/stats, the dashboard's list and the CSV export all join it in by install id (PRIVACY.md: "kept
 * alongside this install's record, so BCS staff can identify which car an install belongs to"). 3.4.59:
 * the Store sends the VIN with every check-in once it knows it; the time of the first one stays. */
async function recordActivation(env, id, vin, now) {
    if (!VIN.test(vin)) { return; }
    try {
        await env.DB.prepare(`INSERT INTO activations (install_id, vin, activated_at) VALUES (?1, ?2, ?3)
            ON CONFLICT(install_id) DO UPDATE SET vin = ?2 WHERE activations.vin != ?2`).bind(id, vin, now).run();
    } catch (e) { /* best-effort, like the feed answers anyway on a record() failure above */ }
}

/* A car activated before its first check-in: a Store without the updater's key shows its car code but cannot ask BCS before a restart.
 * /api/activate keeps code and VIN (settings 'early:<code>', no new table); the first check-in with that code takes it, once. */
const EARLY_S = 30 * 86400;
const earlyKey = (code) => `early:${code}`;
async function claimEarly(env, id, now) {
    const k = earlyKey(id.slice(0, 8));
    const row = await env.DB.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first();
    if (!row) { return false; }
    const [vin, at] = row.v.split(' ');
    const ok = VIN.test(vin) && now - Number(at) <= EARLY_S;
    if (ok) {
        await env.DB.prepare('UPDATE registrations SET active = 0 WHERE vin = ? AND install_id != ?').bind(vin, id).run();
        await env.DB.prepare("INSERT OR IGNORE INTO registrations (install_id, vin, active, how, at) VALUES (?, ?, 1, 'staff', ?)").bind(id, vin, now).run();
        await env.DB.prepare('UPDATE installs SET locked = 0 WHERE id = ?').bind(id).run();
    }
    await env.DB.prepare('DELETE FROM settings WHERE k = ?').bind(k).run();
    return ok;
}

/* Whether this install is activated. One nobody has decided on yet is, for good, when its VIN was activated before: on
 * another install of the same car, or with the BCS Installer. One BCS took back stays so, also under a new install id. */
export async function activated(env, id, now) {
    const own = await env.DB.prepare('SELECT active FROM registrations WHERE install_id = ?').bind(id).first();
    if (own) { return !!own.active; }
    if (await claimEarly(env, id, now)) { return true; }
    const car = await env.DB.prepare('SELECT vin FROM activations WHERE install_id = ?').bind(id).first();
    if (!car || !car.vin) { return false; }
    const same = await env.DB.prepare('SELECT MAX(active) AS active FROM registrations WHERE vin = ?').bind(car.vin).first();
    let active = same && same.active !== null ? same.active : null;
    let how = 'car';
    if (active === null && env.ACTIVATION_DB) {
        how = 'installer';
        try {
            active = await env.ACTIVATION_DB.prepare('SELECT 1 AS y FROM activations WHERE vin = ? LIMIT 1').bind(car.vin).first() ? 1 : null;
        } catch (e) { active = null; }      // not reachable: asked again at the next check-in
    }
    if (active === null) { return false; }
    await env.DB.prepare('INSERT OR IGNORE INTO registrations (install_id, vin, active, how, at) VALUES (?, ?, ?, ?, ?)').bind(id, car.vin, active, how, now).run();
    return !!active;
}

/* 3.7.0, for BCS's own update server (ota/worker, the same database): whether this install may have the full Store and the apps. The very
 * rule the feed goes by, need_vin included. Throws when the database cannot be read: no answer is not "no". */
export async function mayDownload(env, id, now) {
    await activated(env, id, now);
    const row = await env.DB.prepare(`SELECT ${ACTIVE} AS active FROM ${JOINED} WHERE i.id = ?`).bind(id).first();
    return !!(row && row.active);
}

// 3.4.59: ON by default (the user's "anyone who downloads from the GitHub source, lock it"): a brand-new install that
// BCS has not activated starts locked. Turned off only by an explicit auto_lock = '0' from the dashboard.
// 3.4.59: the fleet has been grandfathered at least once. Until it has, auto-lock stays inert, so turning auto-lock on
// can never lock a car before every car already in the field is marked safe (the user's "don't lock existing clients").
const protectedAt = async (db) => { const r = await db.prepare("SELECT v FROM settings WHERE k = 'protected_at'").first(); return r ? Number(r.v) : 0; };

// Marks every install currently in the database as activated ('grandfather'), with its known VIN, so neither auto-lock
// nor "Lock all not activated" ever touches a car that was already a customer when this was run - even if that car later
// loses its install id (an app-manager data wipe) and comes back under a new id, because its VIN is registered active too.
async function protectExisting(env, now) {
    await env.DB.prepare(`INSERT INTO registrations (install_id, vin, active, how, at)
        SELECT i.id, COALESCE(a.vin, ''), 1, 'grandfather', ?1 FROM installs i LEFT JOIN activations a ON a.install_id = i.id
        ON CONFLICT(install_id) DO NOTHING`).bind(now).run();
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('protected_at', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(String(now)).run();
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM registrations WHERE active = 1').first();
    return (n && n.n) || 0;
}

const needVin = async (db) => ((await db.prepare("SELECT v FROM settings WHERE k = 'need_vin'").first()) || {}).v === '1';
const autoLock = async (db) => ((await db.prepare("SELECT v FROM settings WHERE k = 'auto_lock'").first()) || {}).v !== '0';

/* The announcements (announcements/news.json on GitHub) as the components of a catalog the updater reads (README.md of the updater:
 * schema 2; an entry needs an artifact, which is never installed here: the Store hides these). The date goes in `author`, the photo is `icon`
 * (a PNG of up to 128 KiB, announcements/<id>.png). 3.4.33: when `locked` is true (this install's own row says so),
 * the remote-lock marker (LOCK_ID) goes in first - a component shaped just like any other so the updater accepts it
 * without complaint, but src/bcs_lock.js on the Store only ever looks at its id. */
export function feedCatalog(news, origin, locked, active, license, season) {
    const list = news && Array.isArray(news.items) ? news.items : [];
    const seen = new Set();
    const components = [];
    if (locked) {
        components.push({ id: LOCK_ID, kind: 'app', title: 'BCS Store locked', description: 'This Store is not activated, please contact your installer or BCS Team for the unlock',
            version: '1.0.0', author: '1970-01-01', optional: true, mguHmi: ['ID7', 'ID8'],
            artifact: { name: `${LOCK_ID}@1.0.0.tgz`, size: 1, sha256: NO_SHA, url: `${origin}/v1/none.tgz` } });
    }
    if (active) {
        components.push({ id: ACTIVE_ID, kind: 'app', title: 'BCS Store activated', description: 'Activated by BCS', version: '1.0.0', author: '1970-01-01', optional: true,
            mguHmi: ['ID7', 'ID8'], artifact: { name: `${ACTIVE_ID}@1.0.0.tgz`, size: 1, sha256: NO_SHA, url: `${origin}/v1/none.tgz` } });
    }
    if (license) { components.push(license); }
    components.push(...(season || []));
    for (const x of list) {
        const id = `bcsnews-${String((x && x.id) || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}`.slice(0, 64).replace(/-+$/, '');
        const title = String((x && x.title) || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (!id || id === 'bcsnews' || !title || seen.has(id) || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) || components.length >= 30) { continue; }
        seen.add(id);
        const c = { id, kind: 'app', title, description: String(x.text || '').slice(0, 600), version: '1.0.0', author: x.date, optional: true,
            mguHmi: ['ID7', 'ID8'], artifact: { name: `${id}@1.0.0.tgz`, size: 1, sha256: NO_SHA, url: `${origin}/v1/none.tgz` } };
        if (IMG.test(String(x.image || ''))) { c.icon = `${origin}/v1/img/${x.image}`; }
        components.push(c);
    }
    return { schema: 2, components };
}

/* What the dashboard shows of a car: never the full install id. */
const CARS = `SELECT substr(i.id, 1, 8) AS id, i.first_seen AS firstSeen, i.last_seen AS lastSeen, i.ver, i.hmi,
            i.country, i.region, i.city, i.ip, i.pings, ${LOCKED} AS locked,
            ${ACTIVE} AS activated, COALESCE(r.how, '') AS how, COALESCE(NULLIF(r.vin, ''), a.vin) AS vin, a.vin AS carVin
            FROM ${JOINED}`;

/* The dashboard's search, over every car: the start of a car code, or any part of a chassis number (the last 7 characters are what people
 * read out). Letters and digits only are left of what was typed, so nothing in it is a pattern. */
export async function search(db, text, now) {
    const t = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
    if (t.length < 3) { return null; }
    const code = /^[0-9A-F]{3,8}$/.test(t) ? `${t.toLowerCase()}%` : '';
    const { results } = await db.prepare(`${CARS} WHERE (?1 != '' AND i.id LIKE ?1) OR r.vin LIKE ?2 OR a.vin LIKE ?2 ORDER BY i.last_seen DESC LIMIT 51`).bind(code, `%${t}%`).all();
    // activated by their code before their first check-in (claimEarly): not in the list of cars yet
    const early = (await db.prepare("SELECT k, v FROM settings WHERE k LIKE 'early:%'").all()).results || [];
    const waiting = early.map((e) => ({ id: e.k.slice(6), vin: e.v.split(' ')[0], at: Number(e.v.split(' ')[1]) || 0 }))
        .filter((e) => now - e.at <= EARLY_S && ((code && e.id.startsWith(t.toLowerCase())) || e.vin.includes(t)));
    const cars = results || [];
    return { now, onlineWindow: ONLINE_S, needVin: await needVin(db), cars: cars.slice(0, 50), more: cars.length > 50, waiting };
}

export async function stats(db, now) {
    const one = async (sql, ...a) => (await db.prepare(sql).bind(...a).first()) || {};
    const all = async (sql, ...a) => (await db.prepare(sql).bind(...a).all()).results || [];
    const t = await one('SELECT COUNT(*) AS installed, SUM(last_seen >= ?) AS online, SUM(last_seen >= ?) AS d1, SUM(last_seen >= ?) AS d7 FROM installs',
        now - ONLINE_S, now - 86400, now - 7 * 86400);
    const l = await one(`SELECT SUM(${LOCKED}) AS locked, SUM(${ACTIVE}) AS activated, SUM(NOT ${REGISTERED}) AS noVin FROM ${JOINED}`);
    return {
        now, onlineWindow: ONLINE_S,
        installed: t.installed || 0, online: t.online || 0, active24h: t.d1 || 0, active7d: t.d7 || 0, locked: l.locked || 0,
        activated: l.activated || 0, notActivated: (t.installed || 0) - (l.activated || 0), autoLock: await autoLock(db), fleetProtected: (await protectedAt(db)) > 0,
        needVin: await needVin(db), noVin: l.noVin || 0,       // noVin: the cars that setting locks
        byCountry: await all("SELECT country AS k, COUNT(*) AS n, SUM(last_seen >= ?) AS online FROM installs GROUP BY country ORDER BY n DESC, k LIMIT 30", now - ONLINE_S),
        byVersion: await all('SELECT ver AS k, COUNT(*) AS n FROM installs GROUP BY ver ORDER BY n DESC, k LIMIT 20'),
        byHmi: await all('SELECT hmi AS k, COUNT(*) AS n FROM installs GROUP BY hmi ORDER BY n DESC, k'),
        // 3.4.33: `id` here is only ever the 8-char prefix - the full install id never leaves the server (see test.mjs);
        // the dashboard's Lock/Unlock buttons send that same prefix back and the server matches it with LIKE.
        // 3.4.40: PRIVACY.md now says the chassis number (VIN) is kept alongside this install's record, so it's
        // joined in here too, same as the CSV export.
        recent: await all(`${CARS} ORDER BY i.last_seen DESC LIMIT 100`)
    };
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const now = Math.floor(Date.now() / 1000);
        if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/cluster' || url.pathname === '/apps')) {
            return new Response(url.pathname === '/cluster' ? CLUSTER_PAGE : url.pathname === '/apps' ? APPS_PAGE : DASHBOARD, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
                'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'" } });
        }
        if (url.pathname === '/api/cluster' ? request.method === 'GET' : (request.method === 'POST' && url.pathname.startsWith('/api/cluster/'))) {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            return clusterApi(env, url.pathname, request.method === 'POST' ? await body(request) : null, now);
        }
        if (url.pathname === '/api/apps' ? request.method === 'GET' : (request.method === 'POST' && url.pathname.startsWith('/api/apps/'))) {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            return appsApi(env, url.pathname, request.method === 'POST' ? await body(request) : null, now, { JOINED, LOCKED, ACTIVE }, today(now));
        }
        if (request.method === 'GET' && url.pathname === '/api/stats') {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            return json(await stats(env.DB, now));
        }
        if (request.method === 'GET' && url.pathname === '/api/export.csv') {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            return new Response(await exportCsv(env.DB), { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store',
                'content-disposition': 'attachment; filename="bcs-store-installs.csv"' } });
        }
        // 3.4.33: the remote lock, from the dashboard. `id` is always the 8-char prefix the dashboard shows (never
        // the full install id - see the note by ID_PREFIX above), matched with LIKE; a prefix matching more than one
        // install (practically never, at 32 bits of prefix) locks or unlocks all of them, which is harmless either way.
        if (request.method === 'POST' && (url.pathname === '/api/lock' || url.pathname === '/api/unlock')) {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            const b = await body(request);
            if (!b || !ID_PREFIX.test(b.id)) { return json({ error: 'bad request' }, 400); }
            const want = url.pathname === '/api/lock' ? 1 : 0;
            const r = await env.DB.prepare('UPDATE installs SET locked = ? WHERE id LIKE ?').bind(want, `${b.id}%`).run();
            return json({ ok: true, changed: (r.meta && r.meta.changes) || 0 });
        }
        if (request.method === 'POST' && (url.pathname === '/api/lock-all' || url.pathname === '/api/unlock-all')) {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            const want = url.pathname === '/api/lock-all' ? 1 : 0;
            const r = await env.DB.prepare('UPDATE installs SET locked = ?').bind(want).run();
            return json({ ok: true, changed: (r.meta && r.meta.changes) || 0 });
        }
        // 3.4.39: support looking up an install by the chassis number a customer gives them, without ever listing
        // VINs alongside the anonymous stats - see schema.sql and recordActivation() above. Only the 8-char prefix
        // comes back, the same amount /api/stats itself ever reveals of an install id.
        if (request.method === 'GET' && url.pathname === '/api/activation-lookup') {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            const vin = (url.searchParams.get('vin') || '').toUpperCase();
            if (!VIN.test(vin)) { return json({ error: 'bad request' }, 400); }
            const row = await env.DB.prepare(`SELECT install_id, at AS activated_at FROM registrations WHERE vin = ?1 AND active = 1
                UNION ALL SELECT install_id, activated_at FROM activations WHERE vin = ?1 LIMIT 1`).bind(vin).first();
            return json(row ? { found: true, id: row.install_id.slice(0, 8), activatedAt: iso(row.activated_at) } : { found: false });
        }
        // 3.5.11: POST, so that a chassis number is in no address or log
        if (request.method === 'POST' && url.pathname === '/api/search') {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            const b = await body(request);
            const found = await search(env.DB, b && b.q, now);
            return found ? json(found) : json({ error: 'Type at least 3 letters or digits.' }, 400);
        }
        // 3.4.59: activating a car by its car code and VIN, and the lock for the cars that are not activated
        if (url.pathname === '/api/season' && (request.method === 'GET' || request.method === 'POST')) {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            const b = request.method === 'POST' ? await body(request) : null;
            if (request.method === 'POST' && !b) { return json({ error: 'bad request' }, 400); }
            const r = await seasonApi(env, b);
            return r.status ? json({ error: r.error }, r.status) : json(r);
        }
        if (request.method === 'POST' && ['/api/activate', '/api/deactivate', '/api/lock-unregistered', '/api/auto-lock', '/api/need-vin', '/api/protect-existing'].includes(url.pathname)) {
            const auth = request.headers.get('authorization') || '';
            if (!env.DASH_TOKEN || !same(auth, `Bearer ${env.DASH_TOKEN}`)) { return json({ error: 'unauthorized' }, 401); }
            if (url.pathname === '/api/protect-existing') {
                const n = await protectExisting(env, now);
                return json({ ok: true, protected: n });
            }
            if (url.pathname === '/api/lock-unregistered') {
                // first the cars whose VIN was activated but that have not asked since
                const { results } = await env.DB.prepare(`SELECT i.id FROM ${JOINED} WHERE r.install_id IS NULL AND a.vin IS NOT NULL`).all();
                for (const r of results || []) { await activated(env, r.id, now); }
                const r = await env.DB.prepare('UPDATE installs SET locked = 1 WHERE locked = 0 AND id NOT IN (SELECT install_id FROM registrations WHERE active = 1)').run();
                return json({ ok: true, changed: (r.meta && r.meta.changes) || 0 });
            }
            const b = await body(request);
            if (url.pathname === '/api/need-vin') {
                if (!b || typeof b.on !== 'boolean') { return json({ error: 'bad request' }, 400); }
                await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('need_vin', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(b.on ? '1' : '0').run();
                return json({ ok: true, on: b.on });
            }
            if (url.pathname === '/api/auto-lock') {
                if (!b || typeof b.on !== 'boolean') { return json({ error: 'bad request' }, 400); }
                await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('auto_lock', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(b.on ? '1' : '0').run();
                return json({ ok: true, on: b.on });
            }
            const code = String((b && b.id) || '').toLowerCase();
            if (!ID_PREFIX.test(code)) { return json({ error: 'The car code is 8 characters, 0-9 and A-F.' }, 400); }
            const found = (await env.DB.prepare('SELECT id FROM installs WHERE id LIKE ?').bind(`${code}%`).all()).results || [];
            if (found.length > 1) { return json({ error: 'More than one car has this code.' }, 404); }
            if (!found.length) {
                if (url.pathname === '/api/deactivate') {
                    const gone = await env.DB.prepare('DELETE FROM settings WHERE k = ?').bind(earlyKey(code)).run();
                    return gone.meta && gone.meta.changes ? json({ ok: true }) : json({ error: 'No car with this code has checked in.' }, 404);
                }
                const early = String(b.vin || '').trim().toUpperCase();
                if (!VIN.test(early)) { return json({ error: 'The VIN is 17 characters, without I, O or Q.' }, 400); }
                const has = await env.DB.prepare('SELECT install_id FROM registrations WHERE vin = ? AND active = 1').bind(early).first();
                if (has && b.move !== true) { return json({ error: 'in use', other: has.install_id.slice(0, 8) }, 409); }
                await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(earlyKey(code), `${early} ${now}`).run();
                return json({ ok: true, waiting: true });
            }
            const id = found[0].id;
            const keep = (vin, active) => env.DB.prepare(`INSERT INTO registrations (install_id, vin, active, how, at) VALUES (?1, ?2, ?3, 'staff', ?4)
                ON CONFLICT(install_id) DO UPDATE SET vin = CASE WHEN ?2 != '' THEN ?2 ELSE registrations.vin END, active = ?3, how = 'staff', at = ?4`).bind(id, vin, active, now).run();
            if (url.pathname === '/api/deactivate') {
                const car = await env.DB.prepare('SELECT vin FROM activations WHERE install_id = ?').bind(id).first();
                const reg = await env.DB.prepare('SELECT vin FROM registrations WHERE install_id = ?').bind(id).first();
                await keep((reg && reg.vin) || (car && car.vin) || '', 0);
                await env.DB.prepare('UPDATE installs SET locked = 1 WHERE id = ?').bind(id).run();
                return json({ ok: true });
            }
            const vin = String(b.vin || '').trim().toUpperCase();
            if (!VIN.test(vin)) { return json({ error: 'The VIN is 17 characters, without I, O or Q.' }, 400); }
            const other = await env.DB.prepare('SELECT install_id FROM registrations WHERE vin = ? AND active = 1 AND install_id != ?').bind(vin, id).first();
            if (other && b.move !== true) { return json({ error: 'in use', other: other.install_id.slice(0, 8) }, 409); }
            await env.DB.prepare('UPDATE registrations SET active = 0 WHERE vin = ? AND install_id != ?').bind(vin, id).run();
            await keep(vin, 1);
            await env.DB.prepare('UPDATE installs SET locked = 0 WHERE id = ?').bind(id).run();
            return json({ ok: true });
        }
        if (request.method === 'POST' && url.pathname === '/v1/ping') {
            const b = await body(request);
            if (!b || b.v !== 1 || !UUID.test(b.id) || (b.ev !== 'open' && b.ev !== 'ping')) { return json({ error: 'bad request' }, 400); }
            await record(env, request, b.id, b.ver, b.hmi, now);
            return json({ ok: true });
        }
        const get = env.GET_RAW || ((u) => fetch(u, { cf: { cacheTtl: 300, cacheEverything: true } }));
        if (request.method === 'GET' && url.pathname === '/v1/feed.json') {
            const id = url.searchParams.get('id') || '';
            let locked = false;
            let active = false;
            let license = null;
            if (UUID.test(id)) {
                let fresh = false;
                try { fresh = !(await env.DB.prepare('SELECT 1 FROM installs WHERE id = ?').bind(id).first()); } catch (e) { fresh = false; }
                try { await record(env, request, id, url.searchParams.get('v'), url.searchParams.get('hmi'), now); } catch (e) { /* the feed answers anyway */ }
                const vin = url.searchParams.get('vin');
                if (vin) { await recordActivation(env, id, vin.toUpperCase(), now); }
                try {
                    // a VIN the BCS Installer activated counts from the first check-in that carries it
                    const ok = await activated(env, id, now);
                    // a brand-new install that BCS has not activated (installed from the GitHub source, not the BCS
                    // Installer) is locked on its very first check-in while auto-lock is on
                    // locked only once the fleet has been protected (see protectExisting): a brand-new install BCS has
                    // not activated, installed from the GitHub source rather than the BCS Installer
                    if (fresh && !ok && await autoLock(env.DB) && await protectedAt(env.DB)) {
                        await env.DB.prepare('UPDATE installs SET locked = 1 WHERE id = ?').bind(id).run();
                    }
                    const row = await env.DB.prepare(`SELECT ${LOCKED} AS locked, ${ACTIVE} AS active FROM ${JOINED} WHERE i.id = ?`).bind(id).first();
                    locked = !!(row && row.locked);
                    active = !!(row && row.active) && knowsActive(url.searchParams.get('v'));
                } catch (e) { locked = false; }
                const cl = url.searchParams.get('cl');
                try { await heard(env, id, request.cf, clean, url.searchParams.get('apps'), cl, now); } catch (e) { /* the tables not made yet, or not reachable: said again at the next check-in */ }
                try { await heardTheme(env, id, url.searchParams.get('ct'), now); } catch (e) { /* the same */ }
                if (cl) { try { license = await checkIn(env, id, cl, url.origin, now); } catch (e) { license = null; } }      // (the table not made yet: no word on it)
            }
            let news = null;
            try {
                const r = await get(`${RAW}news.json`);
                news = r.ok ? JSON.parse(await r.text()) : null;
            } catch (e) { news = null; }
            return new Response(JSON.stringify(feedCatalog(news, url.origin, locked, active, license, seasonParts(UUID.test(id) ? await seasonCountry(env, id, (request.cf || {}).country) : (request.cf || {}).country, url.searchParams.get('v'), url.origin))), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
        }
        const img = request.method === 'GET' && /^\/v1\/img\/([^/]+)$/.exec(url.pathname);
        if (img && IMG.test(img[1])) {
            try {
                const r = await get(`${RAW}${img[1]}`);
                if (r.ok) { return new Response(r.body, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600' } }); }
            } catch (e) { /* not found below */ }
            return json({ error: 'not found' }, 404);
        }
        if (request.method === 'POST' && url.pathname === '/v1/optout') {
            const b = await body(request);
            if (!b || !UUID.test(b.id)) { return json({ error: 'bad request' }, 400); }
            await env.DB.prepare('DELETE FROM installs WHERE id = ?').bind(b.id).run();
            for (const t of ['origins', 'app_installs', 'cluster_themes']) { try { await env.DB.prepare(`DELETE FROM ${t} WHERE install_id = ?`).bind(b.id).run(); } catch (e) { /* not made yet */ } }
            return json({ ok: true });
        }
        return json({ error: 'not found' }, 404);
    }
};
