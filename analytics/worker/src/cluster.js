/* BCS Cluster's license (3.6.1). The Store adds &cl=<BCS Cluster's version> to its check-in when that app is on the car; the answer then has one component more,
 * "bcs-lic-cluster-on-20270626" (or "-off-"), which BCS Cluster reads from the updater's state (apps/bcs_cluster_theme/license.js). The six months count from the first
 * check-in with BCS Cluster. They belong to the car: a new install id with a chassis number that is known goes on where the old one was.
 *   GET  /cluster              the page      GET /api/cluster   its numbers, its themes (the most used first) and the latest 200 cars
 *   POST /api/cluster/search   { q }         by car code or any part of the chassis number
 *   POST /api/cluster/renew    { id, from?, ends? } a year on from the last day (over already: from today), or to the day given (YYYY-MM-DD); on again too.
 *                              from: the last day the page showed; 409 when it is another by now, so one press never adds two years
 *   POST /api/cluster/on|off   { id }        id: the car code or the whole chassis number */
import { themes } from './apps.js';
const MONTHS = 6;                 // the trial, from the first check-in
const RENEW = 12;                 // each renewal
const VER = /^\d{1,3}(\.\d{1,3}){1,3}$/;
const VIN = /^[A-HJ-NPR-Z0-9]{17}$/;
const NO_SHA = '0'.repeat(64);
const ZONE = 8 * 3600;             // Malaysia, Singapore
const DAY = 86400;

const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
export const today = (now) => ymd(new Date((now + ZONE) * 1000));
const dateOf = (s) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
/* so many months on; a day that month does not have: its last */
export function monthsOn(s, n) {
    const d = dateOf(s), y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
    return ymd(new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))));
}
const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/* A check-in with BCS Cluster: its license as a component of the feed, or null. */
export async function checkIn(env, id, ver, origin, now) {
    if (!VER.test(ver)) { return null; }
    const car = await env.DB.prepare("SELECT COALESCE((SELECT NULLIF(vin, '') FROM registrations WHERE install_id = ?1), (SELECT vin FROM activations WHERE install_id = ?1), '') AS vin").bind(id).first();
    const vin = (car && car.vin) || '';
    let row = await env.DB.prepare('SELECT * FROM clusters WHERE install_id = ?').bind(id).first();
    if (!row) {
        const same = vin ? await env.DB.prepare('SELECT * FROM clusters WHERE vin = ? ORDER BY last_seen DESC LIMIT 1').bind(vin).first() : null;
        row = same || { first_seen: now, starts: today(now), ends: monthsOn(today(now), MONTHS), off: 0 };
        await env.DB.prepare('INSERT OR IGNORE INTO clusters (install_id, vin, ver, first_seen, last_seen, starts, ends, off) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .bind(id, vin, ver, row.first_seen, now, row.starts, row.ends, row.off).run();
        if (same) { await env.DB.prepare('DELETE FROM clusters WHERE vin = ? AND install_id != ?').bind(vin, id).run(); }
    } else {
        // the chassis number came later, and that car had a license already: the older one counts
        const same = vin && row.vin !== vin ? await env.DB.prepare('SELECT * FROM clusters WHERE vin = ? AND install_id != ? ORDER BY last_seen DESC LIMIT 1').bind(vin, id).first() : null;
        if (same) {
            row = same;
            await env.DB.prepare('DELETE FROM clusters WHERE vin = ? AND install_id != ?').bind(vin, id).run();
        }
        await env.DB.prepare("UPDATE clusters SET ver = ?2, last_seen = ?3, vin = CASE WHEN ?4 != '' THEN ?4 ELSE vin END, first_seen = ?5, starts = ?6, ends = ?7, off = ?8 WHERE install_id = ?1")
            .bind(id, ver, now, vin, row.first_seen, row.starts, row.ends, row.off).run();
    }
    const name = `bcs-lic-cluster-${row.off ? 'off' : 'on'}-${row.ends}`;
    return { id: name, kind: 'app', title: 'BCS Cluster license', description: 'Read by BCS Cluster', version: '1.0.0', author: '1970-01-01', optional: true, mguHmi: ['ID7', 'ID8'],
        artifact: { name: `${name}@1.0.0.tgz`, size: 1, sha256: NO_SHA, url: `${origin}/v1/none.tgz` } };
}

const CARS = `SELECT substr(c.install_id, 1, 8) AS id, c.vin, c.ver, c.first_seen AS firstSeen, c.last_seen AS lastSeen, c.starts, c.ends, c.off, COALESCE(NULLIF(o.city, ''), CASE WHEN o.install_id IS NULL THEN i.city END, '') AS city, COALESCE(NULLIF(o.country, ''), i.country, '') AS country
    FROM clusters c LEFT JOIN installs i ON i.id = c.install_id LEFT JOIN origins o ON o.install_id = c.install_id`;
/* the day a renewal would bring, and whether these are still the first six months */
const renewed = (ends, t) => monthsOn(ends > t ? ends : t, RENEW);
const told = (r, t) => Object.assign(r, { next: renewed(r.ends, t), trial: r.ends === monthsOn(r.starts, MONTHS) });

async function list(db, now) {
    const t = today(now), soon = today(now + 30 * DAY);
    const n = await db.prepare(`SELECT COUNT(*) AS installed, SUM(off = 0 AND ends >= ?1) AS active, SUM(off = 0 AND ends >= ?1 AND ends <= ?2) AS soon, SUM(off = 0 AND ends < ?1) AS expired, SUM(off = 1) AS off FROM clusters`).bind(t, soon).first();
    // the ones that need BCS first: over, then those that end soonest
    const cars = (await db.prepare(`${CARS} ORDER BY c.off ASC, c.ends ASC, c.last_seen DESC LIMIT 200`).all()).results || [];
    return { now, today: t, installed: n.installed || 0, active: n.active || 0, soon: n.soon || 0, expired: n.expired || 0, off: n.off || 0, themes: await themes(db, now), cars: cars.map((r) => told(r, t)) };
}

async function search(db, text, now) {
    const t = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
    if (t.length < 3) { return null; }
    const code = /^[0-9A-F]{3,8}$/.test(t) ? `${t.toLowerCase()}%` : '';
    const { results } = await db.prepare(`${CARS} WHERE (?1 != '' AND c.install_id LIKE ?1) OR c.vin LIKE ?2 ORDER BY c.last_seen DESC LIMIT 50`).bind(code, `%${t}%`).all();
    return { now, today: today(now), cars: (results || []).map((r) => told(r, today(now))) };
}

/* GET /api/cluster and POST /api/cluster/...; the caller has checked the token. b: the request's body */
export async function api(env, path, b, now) {
    if (path === '/api/cluster') { return json(await list(env.DB, now)); }
    if (path === '/api/cluster/search') {
        const found = await search(env.DB, b && b.q, now);
        return found ? json(found) : json({ error: 'Type at least 3 letters or digits.' }, 400);
    }
    const what = (/^\/api\/cluster\/(renew|on|off)$/.exec(path) || [])[1];
    if (!what) { return json({ error: 'not found' }, 404); }
    const key = String((b && b.id) || '').trim();
    const byCode = /^[0-9a-f]{8}$/i.test(key), byVin = VIN.test(key.toUpperCase());
    if (!byCode && !byVin) { return json({ error: 'Give the car code (8 characters) or the whole chassis number (17).' }, 400); }
    const rows = (await env.DB.prepare(byCode ? 'SELECT * FROM clusters WHERE install_id LIKE ?' : 'SELECT * FROM clusters WHERE vin = ?').bind(byCode ? `${key.toLowerCase()}%` : key.toUpperCase()).all()).results || [];
    if (rows.length !== 1) { return json({ error: rows.length ? 'More than one car fits.' : 'No car with BCS Cluster fits. It may not have checked in yet.' }, 404); }
    const r = rows[0];
    let ends = r.ends, off = what === 'off' ? 1 : 0;
    if (what === 'renew') {
        if (b.from !== undefined && String(b.from) !== r.ends) { return json({ error: 'This license has changed since the page was loaded. Nothing was renewed: look at its new last day first.' }, 409); }
        if (b.ends !== undefined) {
            const day = String(b.ends).replace(/-/g, '');
            if (!/^20\d{6}$/.test(day) || ymd(dateOf(day)) !== day) { return json({ error: 'The day is written YYYY-MM-DD.' }, 400); }
            ends = day;
        } else { ends = renewed(r.ends, today(now)); }
    }
    await env.DB.prepare('UPDATE clusters SET ends = ?, off = ? WHERE install_id = ?').bind(ends, off, r.install_id).run();
    return json({ ok: true, id: r.install_id.slice(0, 8), ends, off });
}
