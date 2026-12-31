/* 3.6.8: the New Year picture of the country a car is online from. The country is Cloudflare's for this very request (what the check-in records);
 * the car is told of its own picture only, as components of its feed whose icons are the picture's parts (public/season, served as static files):
 * the updater fetches them and the Store puts them together (apps/bcs_store/src/bcs_season.js). A country without a picture gets none, and
 * the Store shows its own (Kuala Lumpur). Only to Stores that know it: an older one would show the parts in News. */
import { PICS } from './season_pics.js';

const NO_SHA = '0'.repeat(64);
export const SEASON_FROM = '3.6.8';
const knows = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v || '')); return !!m && (m[1] * 1e6 + m[2] * 1e3 + Number(m[3])) >= 3006008; };

export function seasonParts(country, ver, origin) {
    const cc = String(country || '').toUpperCase();
    if (!knows(ver) || !Object.prototype.hasOwnProperty.call(PICS, cc)) { return []; }
    const p = PICS[cc], n = p.sha.length, c = cc.toLowerCase();
    return p.sha.map((sha, i) => {
        const id = `bcs-season-${c}-${i + 1}of${n}`;
        return { id, kind: 'app', title: `Season picture ${cc} ${i + 1}/${n}`, description: 'A picture for the BCS Store', version: p.v, author: '1970-01-01', optional: true, mguHmi: ['ID7', 'ID8'],
            icon: `${origin}/season/${c}-${i + 1}.png`, iconSha256: sha, artifact: { name: `${id}@${p.v}.tgz`, size: 1, sha256: NO_SHA, url: `${origin}/v1/none.tgz` } };
    });
}

/* One car shown another country's picture, to try it (settings 'season:<car code>'), set on the All apps page. */
const KEY = (code) => `season:${code}`;
export async function seasonCountry(env, id, country) {
    try { const r = await env.DB.prepare('SELECT v FROM settings WHERE k = ?').bind(KEY(id.slice(0, 8))).first(); return (r && r.v) || country; } catch (e) { return country; }
}
export async function seasonApi(env, b) {      // b: { id: car code, country: a code, '' = the car's own again }; none: only the list
    const db = env.DB;
    if (b) {
        const code = String(b.id || '').trim().toLowerCase(), cc = String(b.country || '').toUpperCase();
        if (!/^[0-9a-f]{8}$/.test(code)) { return { error: 'The car code is 8 characters, 0-9 and A-F.', status: 400 }; }
        if (cc && !Object.prototype.hasOwnProperty.call(PICS, cc)) { return { error: 'There is no picture for this country.', status: 400 }; }
        if (cc && !(await db.prepare('SELECT 1 FROM installs WHERE id LIKE ?').bind(`${code}%`).first())) { return { error: 'No car has this code.', status: 404 }; }
        if (cc) { await db.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(KEY(code), cc).run(); } else { await db.prepare('DELETE FROM settings WHERE k = ?').bind(KEY(code)).run(); }
    }
    const rows = (await db.prepare("SELECT k, v FROM settings WHERE k LIKE 'season:%' ORDER BY k").all()).results || [];
    return { from: SEASON_FROM, countries: Object.keys(PICS), tests: rows.map((r) => ({ id: r.k.slice(7), country: r.v })) };
}
