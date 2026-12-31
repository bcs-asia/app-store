/* Every BCS app on every car (3.6.5). The Store adds &apps=bcs_nav:1.8.41,bcs_youtube:1.0.23 to its check-in (or "none" once the last one is gone).
 * An older Store says only BCS Cluster's version (&cl=): that counts for BCS Cluster and says nothing about the others.
 * 3.6.6: &ct=<theme> is the theme BCS Cluster shows; the latest one is kept a car.
 *   GET  /apps            the page
 *   GET  /api/apps        the numbers: each app's cars, versions and countries; BCS Cluster's themes, the most used first
 *   POST /api/apps/cars   { app?, country?, q? }   up to 200 cars, the latest first; country: where the car was first heard from ('-': not known) */
const APP = /^bcs_[a-z0-9_]{1,30}$/;
const VER = /^\d{1,3}(\.\d{1,3}){1,3}$/;
const STORE = 'bcs_store', CLUSTER = 'bcs_cluster_theme';
export const TITLES = { bcs_store: 'BCS Store', bcs_nav: 'BCS NAV', bcs_cluster_theme: 'BCS Cluster', bcs_youtube: 'BCS TUBE', bcs_engine: 'BCS Engine', bcs_sound: 'BCS Sound', bcs_browser: 'BCS Browser' };
const SHOWN = [STORE, CLUSTER, 'bcs_nav', 'bcs_youtube'];      // released: listed with no car too; any other app shows once a car has it
const SAME = { bcs_youtube8: 'bcs_youtube' };      // iDrive 8's own id for the same app
export const REPORTS_FROM = '3.6.5', THEMES_FROM = '3.6.6';
const THEME = /^[a-z0-9_]{1,24}$/;
/* BCS Cluster's themes: listed with no car too; one not in here shows once a car has it */
export const THEMES = { msport: 'M Sport', mroad: 'M Road', black_unit_01: 'Black Unit 01', pocket_racer: 'Pocket Racer 1989', anya: 'Pink Racer Anya', id7_m: 'ID7 M', neon_coast: 'Neon Coast', eve: 'Blue Racer Eve' };
const themeTitle = (id) => (Object.prototype.hasOwnProperty.call(THEMES, id) ? THEMES[id] : id.replace(/_/g, ' '));
const LIMIT = 200, WEEK = 7 * 86400;

const num = (v) => String(v || '').split('.').reduce((n, p, i) => n + (Number(p) || 0) * Math.pow(1000, 3 - i), 0);
const newer = (a, b) => num(a) - num(b);
const title = (id) => TITLES[id] || `BCS ${id.slice(4).replace(/_/g, ' ')}`;

/* What a check-in says: { list: [[id, version]], whole }, or null: nothing. whole: every app is in it, so one that is not has gone. */
export function said(apps, cl) {
    if (apps === 'none') { return { list: [], whole: true }; }
    const list = [];
    for (const x of String(apps || '').slice(0, 700).split(',').slice(0, 20)) {
        const [as, ver, more] = x.split(':'), id = SAME[as] || as;
        if (more === undefined && APP.test(id) && VER.test(ver || '') && id !== STORE && !/_dev$/.test(id) && !list.some((y) => y[0] === id)) { list.push([id, ver]); }
    }
    if (list.length) { return { list, whole: true }; }
    return VER.test(String(cl || '')) ? { list: [[CLUSTER, cl]], whole: false } : null;
}

/* The theme a check-in names, after heard(): with BCS Cluster on the car only, and one row a car. */
export async function heardTheme(env, id, theme, now) {
    const db = env.DB;
    if (THEME.test(String(theme || ''))) {
        await db.prepare(`INSERT INTO cluster_themes (install_id, theme, since) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM app_installs WHERE install_id = ?1 AND app = '${CLUSTER}')
            ON CONFLICT(install_id) DO UPDATE SET theme = ?2, since = ?3 WHERE cluster_themes.theme != ?2`).bind(id, theme, now).run();
    }
}

/* After the check-in is recorded. Writes only what changed. */
export async function heard(env, id, cf, clean, apps, cl, now) {
    const db = env.DB;
    if (cf && cf.country) {
        await db.prepare('INSERT OR IGNORE INTO origins (install_id, country, region, city, at) VALUES (?, ?, ?, ?, ?)')
            .bind(id, clean(cf.country, 2), clean(cf.region, 60), clean(cf.city, 60), now).run();
    }
    const s = said(apps, cl);
    if (!s) { return; }
    const have = (await db.prepare('SELECT app, ver FROM app_installs WHERE install_id = ?').bind(id).all()).results || [];
    for (const [app, ver] of s.list) {
        if (!have.some((h) => h.app === app && h.ver === ver)) {
            await db.prepare('INSERT INTO app_installs (install_id, app, ver, first_seen) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(install_id, app) DO UPDATE SET ver = ?3').bind(id, app, ver, now).run();
        }
    }
    if (s.whole) {
        for (const h of have) {
            if (!s.list.some((x) => x[0] === h.app)) { await db.prepare('DELETE FROM app_installs WHERE install_id = ? AND app = ?').bind(id, h.app).run(); }
        }
    }
    // the same car under an earlier install id (the Store's data was wiped): counted once
    await db.prepare(`DELETE FROM app_installs WHERE install_id != ?1 AND install_id IN
        (SELECT o.install_id FROM activations o JOIN activations m ON m.vin = o.vin WHERE m.install_id = ?1)`).bind(id).run();
}

const HOME = "COALESCE(NULLIF(o.country, ''), i.country)";
const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function numbers(db, now) {
    const all = async (sql, ...a) => (await db.prepare(sql).bind(...a).all()).results || [];
    const FROM = 'FROM app_installs x JOIN installs i ON i.id = x.install_id LEFT JOIN origins o ON o.install_id = i.id';
    const rows = (await all(`SELECT '${STORE}' AS app, ver, COUNT(*) AS n, SUM(last_seen >= ?) AS week FROM installs GROUP BY ver`, now - WEEK))
        .concat(await all(`SELECT x.app, x.ver, COUNT(*) AS n, SUM(i.last_seen >= ?) AS week ${FROM} GROUP BY x.app, x.ver`, now - WEEK));
    const places = (await all(`SELECT '${STORE}' AS app, ${HOME} AS k, COUNT(*) AS n FROM installs i LEFT JOIN origins o ON o.install_id = i.id GROUP BY k`))
        .concat(await all(`SELECT x.app, ${HOME} AS k, COUNT(*) AS n ${FROM} GROUP BY x.app, k`));
    const ids = SHOWN.concat(rows.map((r) => r.app)).filter((a, i, l) => l.indexOf(a) === i);
    const apps = ids.map((id) => {
        const own = rows.filter((r) => r.app === id).sort((a, b) => newer(b.ver, a.ver));
        return { id, title: title(id), cars: own.reduce((n, r) => n + r.n, 0), week: own.reduce((n, r) => n + (r.week || 0), 0), versions: own.map((r) => ({ v: r.ver, n: r.n })), license: id === CLUSTER ? 'own' : 'store' };
    });
    const countries = {};
    places.forEach((p) => { (countries[p.k || ''] = countries[p.k || ''] || {})[p.app] = p.n; });
    const store = apps[0];
    return { now, from: REPORTS_FROM, cars: store.cars, reporting: store.versions.filter((v) => newer(v.v, REPORTS_FROM) >= 0).reduce((n, v) => n + v.n, 0), apps,
        countries: Object.keys(countries).map((k) => ({ k, n: countries[k] })).sort((a, b) => (b.n[STORE] || 0) - (a.n[STORE] || 0) || (a.k < b.k ? -1 : 1)) };
}

/* How many cars show each theme, the most used first. Only cars that still have BCS Cluster count. */
async function themes(db, now) {
    try {
        const rows = (await db.prepare(`SELECT t.theme AS id, COUNT(*) AS n, SUM(i.last_seen >= ?) AS week FROM cluster_themes t JOIN installs i ON i.id = t.install_id
            JOIN app_installs x ON x.install_id = t.install_id AND x.app = '${CLUSTER}' GROUP BY t.theme`).bind(now - WEEK).all()).results || [];
        const list = Object.keys(THEMES).filter((id) => !rows.some((r) => r.id === id)).map((id) => ({ id, n: 0, week: 0 })).concat(rows).map((r) => ({ id: r.id, title: themeTitle(r.id), cars: r.n, week: r.week || 0 }));
        return { from: THEMES_FROM, cars: rows.reduce((n, r) => n + r.n, 0), list: list.sort((a, b) => b.cars - a.cars || b.week - a.week || (a.title < b.title ? -1 : 1)) };
    } catch (e) { return null; }      // (schema.sql not run yet: the rest of the page works)
}

async function cars(db, b, now, sql, today) {
    const app = APP.test(String(b.app || '')) && b.app !== STORE ? b.app : '';
    const country = b.country === '-' || /^[A-Z0-9]{2}$/.test(String(b.country || '')) ? b.country : '';
    const q = String(b.q || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
    if (q && q.length < 3) { return null; }
    const code = /^[0-9A-F]{3,8}$/.test(q) ? `${q.toLowerCase()}%` : '';
    const rows = (await db.prepare(`SELECT substr(i.id, 1, 8) AS id, COALESCE(NULLIF(r.vin, ''), a.vin, '') AS vin, i.ver, i.hmi, i.last_seen AS lastSeen, i.first_seen AS firstSeen,
            ${HOME} AS country, COALESCE(NULLIF(o.city, ''), CASE WHEN o.install_id IS NULL THEN i.city ELSE '' END) AS city, i.country AS nowIn, ${sql.LOCKED} AS locked, ${sql.ACTIVE} AS activated,
            (SELECT group_concat(x.app || ':' || x.ver) FROM app_installs x WHERE x.install_id = i.id) AS apps, c.ends, c.off
        FROM ${sql.JOINED} LEFT JOIN origins o ON o.install_id = i.id LEFT JOIN clusters c ON c.install_id = i.id
        WHERE (?1 = '' OR EXISTS (SELECT 1 FROM app_installs x WHERE x.install_id = i.id AND x.app = ?1))
          AND (?2 = '' OR ${HOME} = CASE WHEN ?2 = '-' THEN '' ELSE ?2 END)
          AND (?3 = '' OR (?4 != '' AND i.id LIKE ?4) OR r.vin LIKE ?5 OR a.vin LIKE ?5)
        ORDER BY i.last_seen DESC LIMIT ${LIMIT + 1}`).bind(app, country, q, code, `%${q}%`).all()).results || [];
    return { now, today, more: rows.length > LIMIT, cars: rows.slice(0, LIMIT).map((r) => Object.assign(r, { reports: newer(r.ver, REPORTS_FROM) >= 0,
        apps: (r.apps ? r.apps.split(',') : []).map((x) => { const [id, v] = x.split(':'); return { id, title: title(id), v }; }).sort((x, y) => (x.title < y.title ? -1 : 1)) })) };
}

/* the caller has checked the token; sql: the dashboard's own words for locked and activated */
export async function api(env, path, b, now, sql, today) {
    try {
        if (path === '/api/apps') { return json(Object.assign(await numbers(env.DB, now), { themes: await themes(env.DB, now) })); }
        if (path === '/api/apps/cars') { const d = await cars(env.DB, b || {}, now, sql, today); return d ? json(d) : json({ error: 'Type at least 3 letters or digits.' }, 400); }
    } catch (e) {
        if (/no such table/i.test(String(e && e.message))) { return json({ error: 'The database is not up to date: run schema.sql, then load this page again.' }, 503); }
        throw e;
    }
    return json({ error: 'not found' }, 404);
}
