'use strict';
/**
 * Offline check of the renderer screens: src/store_ui.js's values and
 * src/store_frame.js's frames for every screen of tools/fixture.js, in
 * iDrive 7's boxes (the compact layout) and iDrive 8's (the design, scaled):
 * drawn without an element error, inside the box, what can
 * be pressed in focus order with its press, the texts each state shows,
 * scrolling that follows the focus, touch hits, package pictures. Node 8+.
 *
 *   node tools/test_screens.js
 */
const assert = require('assert');
const path = require('path');
const { frame: frameOf, hit, placement } = require(path.join(__dirname, '..', 'src', 'store_frame.js'));
const frame = frameOf;
const fixture = require('./fixture.js');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };
const ok = (cond, msg) => { checks += 1; assert(cond, msg); };
const UNITS = { 'iDrive 7 embed': placement(1796, 632), 'iDrive 7 layer': placement(1790, 638), 'iDrive 8': placement(2880, 764) };
const ID7 = UNITS['iDrive 7 embed'];
const RING = 11;                // the focus ring's reach outside an item (8 out, 5 wide)

function screen(name, over, stOver) {
    const s = fixture.screens().find((x) => x[0] === name);
    const st = s[2] || stOver ? Object.assign(fixture.state(), s[2] || {}, stOver || {}) : undefined;
    const m = fixture.model(Object.assign({}, s[1], over || {}), st);
    const f = frame(m, { textScale: ID7.scale, focus: m.focus, scroll: {}, layout: ID7.layout });
    f.labels = f.items.map((i) => i.label);
    return f;
}
const own = (f) => f.labels.slice(0, -7);      // a page's items before its side menu
const text = (f, el) => (f.values[el] || {}).text;
/* Every app's tile as the pages show it, in the updater's order: Apps' two halves (or the tools). What Installed lists is on them too, with the same state (3.6.3). */
function tiles(over, st, tool) {
    const pages = tool ? [{ tab: 'tools' }] : [{ tab: 'store' }, { tab: 'store', view: 'community' }];
    const items = (p) => frame(fixture.model(Object.assign({}, over || {}, p), st), { textScale: 1, focus: -1, scroll: {} }).values.grid.items;
    const all = [].concat(...pages.map(items));
    if (!tool && !(st || {}).components) { items({ tab: 'owned' }).forEach((t) => eq((all.find((a) => a.id === t.id) || {}).sub, t.sub, `${t.id}: installed, and on Apps`)); }
    eq(all.map((t) => t.id).filter((id, i, a) => a.indexOf(id) !== i), [], 'no app in both halves of Apps');
    const at = (id) => (st || fixture.state()).components.findIndex((c) => c.id === id);
    return all.sort((a, b) => at(a.id) - at(b.id));
}

const I8 = UNITS['iDrive 8'];
ok(Math.abs(I8.scale - 764 / 632) < 1e-9 && I8.layout.design.w === 2382, 'iDrive 8: the same layout, wider, scaled to its box');
ok(I8.ox >= 0 && I8.ox + I8.layout.design.w * I8.scale <= 2880, 'and inside it');
[['iDrive 7 embed', 1796, 632], ['iDrive 7 layer', 1790, 638], ['iDrive 8', 2382, 632]].forEach(([unit, w, h]) => {
    const p = UNITS[unit];
    const vp = p.viewport;
    eq([unit === 'iDrive 8' ? 1 : p.scale, p.oy, vp, p.layout.design], [1, 0, { x: 0, y: 0, w, h }, { w, h }], `${unit}: its own layout for the box`);
    p.layout.screens.forEach((own) => own.components.forEach((c) => ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= vp.w && c.y + c.h <= vp.h + 1,
        `${unit} ${own.name}.${c.name} inside the box: ${JSON.stringify([c.x, c.y, c.w, c.h])}`)));
    // Apps: at least three large cards beside each other, whole
    const grid = p.layout.screens.find((s) => s.name === 'store').components.find((c) => c.name === 'grid');
    ok(Math.floor(grid.w / grid.opts.tileW) >= 3, `${unit}: three large cards`);
});
Object.keys(UNITS).forEach((unit) => fixture.screens().forEach(([name, over, stOver]) => {
    const p = UNITS[unit];
    const vp = p.viewport;
    const ring = RING;
    const st = stOver ? Object.assign(fixture.state(), stOver) : undefined;
    const m = fixture.model(over, st);
    const f = frame(m, { textScale: p.scale, focus: m.focus, scroll: {}, layout: p.layout });
    ok(!f.rec.errors, `${unit} ${name}: every element draws (${f.rec.errors})`);
    ok(f.items.length && f.items.every((it) => it.label && it.act), `${unit} ${name}: every item has a label and a press`);
    const out = f.items.filter((it) => !it.reveal && !(it.x - ring >= vp.x - 1 && it.x + it.w + ring <= vp.x + vp.w + 1 &&
        (!p.layout || (it.y - ring >= vp.y && it.y + it.h + ring <= vp.y + vp.h))));
    eq(out.map((it) => it.label), [], `${unit} ${name}: items and their focus ring in view`);
}));

// the Apps tab: the seven tabs, the two halves, and a large card per app, installed or not (3.6.3), with Install or Update where there is one
const NAV = ['Home', 'Apps', 'Tools', 'Installed', 'Updates', 'News', 'Settings'];
let f = screen('store', { view: 'community' });
eq(f.labels.slice(0, 10), NAV.concat(['Made by BCS', 'Community', 'Restart now']));
const cards = f.values.grid.items;
eq(cards.map((c) => c.id), ['doom', 'gauges', 'car_vitals', 'extended_dashboard', 'drive_recorder', 'vehicle_control'], 'every app, in the list\'s order: no tool, nothing for another head unit');
eq(cards.map((c) => c.btn || ''), ['', 'Update', 'Install', '', 'Install', 'Try again'], 'a button where there is something to do');
eq(f.labels.filter((l) => l === 'Install').length > 0, true, 'and it can be pressed');
ok(cards.every((c) => (!c.btn || (c.btnAct.do === 'install' && c.btnAct.id === c.id)) && c.kind === 'app' && c.src === ''), 'the button installs it; no source is named');
eq([f.values.viewAll.act, f.values.viewInstalled.act, f.values.viewAll.style, f.values.viewInstalled.style], [{ do: 'view', view: 'all' }, { do: 'view', view: 'community' }, 'seg', 'segOn'], 'the open half is lit');
f = screen('store');
eq(f.values.grid.items.map((t) => [t.id, t.sub, t.btn]), [['bcs_store', 'Installed', undefined]], 'BCS\'s half: its one app is installed, and stays');
{ const st = Object.assign(fixture.state(), { busy: null }); eq(frame(fixture.model({ tab: 'store', secret: false }, st), { textScale: 1, focus: 0, scroll: {} }).values.subtitle.text, 'Restart the head unit to finish setup', 'without the updater\'s key: what to do'); }
// Installed: every app on the car, or every tool; what waits comes first
f = screen('owned');
eq(f.labels.slice(0, 7), NAV);
eq([f.values.viewAll.text, f.values.viewInstalled.text], [`${f.values.grid.items.length} apps`, '4 tools'], 'how many of each');
ok(f.values.grid.items.some((t) => t.id === 'bcs_store') && f.values.grid.items.every((t) => t.kind === 'app'), 'the apps');
ok(screen('owned', { view: 'tools' }).values.grid.items.every((t) => t.kind === 'service'), 'the tools');
eq(f.items.find((i) => i.label === 'BCS STORE').act, { do: 'open', page: { name: 'app', id: 'bcs_store', source: 'bcs-asia', listed: 'bcs_store' } }, 'a row opens its page');
// Home: a banner, the updates, the news, a row of apps
f = screen('home');
eq(f.labels.slice(0, 7), NAV);
ok(f.values.hero.title && f.values.hero.act.page.name === 'app', 'the banner opens its app');
eq([f.values.homeUpdates.count, f.values.homeUpdates.act, f.values.homeNews.act], [3, { do: 'tab', tab: 'installed' }, { do: 'tab', tab: 'news' }], 'the updates and the news open their pages');
ok(f.values.homeApps.items.length >= 4 && f.values.homeApps.items.every((t) => !t.btn && t.act.do === 'open'), 'the row of apps opens theirs');
{   // BCS NAV is the banner, with its map, once it is listed
    const st = fixture.state();
    st.components.push(Object.assign({}, st.components.find((c) => c.id === 'bcs_store'), { id: 'bcs_nav', title: 'BCS NAV', installed: null, status: 'available' }));
    const g = frame(fixture.model({ tab: 'home' }, st), { textScale: 1, focus: 0, scroll: {} });
    eq([g.values.hero.title, g.values.hero.art, g.values.hero.act.page.id], ['BCS NAV', 'map', 'bcs_nav']);
    // BCS CLUSTER (FEATURED, src/bcs_config.js) takes the banner once it is listed, installed or not, its test build too; not on a head unit it is not for
    const nav = st.components[st.components.length - 1], hero = (over) => { const s2 = Object.assign({}, st, { components: st.components.concat(Object.assign({}, nav, { id: 'bcs_cluster_theme', title: 'BCS CLUSTER' }, over)) });
        const v = frame(fixture.model({ tab: 'home' }, s2), { textScale: 1, focus: 0, scroll: {} }).values; ok(v.homeApps.items.some((t) => t.id === 'bcs_nav') === (v.hero.act.page.id !== 'bcs_nav'), 'the other one is in the row'); return [v.hero.act.page.id, v.hero.art, v.hero.tag]; };
    const CL = 'Premium cluster themes, each with its own HUD';
    eq(hero({}), ['bcs_cluster_theme', '', CL]);
    eq(hero({ installed: '1.31.0', status: 'current' }), ['bcs_cluster_theme', '', CL]);
    eq(hero({ id: 'bcs_cluster_theme_dev' }), ['bcs_cluster_theme_dev', '', CL]);
    eq(hero({ compat: 'no' })[0], 'bcs_nav');
    {   // its page: BCS's own words, whole (the page has five lines)
        const s2 = Object.assign({}, st, { components: st.components.concat(Object.assign({}, nav, { id: 'bcs_cluster_theme', title: 'BCS CLUSTER', description: 'the package\'s' })) });
        const v = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'bcs_cluster_theme', source: nav.source, listed: 'bcs_cluster_theme' }] }, s2), { textScale: 1, focus: 0, scroll: {} }).values;
        ok(/^Transform your iDrive 7 cluster/.test(v.desc.text) && v.desc.text.length < 215, 'the words of its page');
    }
    {   // its picture is asked for with the page's others
        const s2 = Object.assign({}, st, { components: st.components.concat(Object.assign({}, nav, { id: 'bcs_cluster_theme', title: 'BCS CLUSTER', icon: '/tmp/cluster.png' })) });
        ok(frame(fixture.model({ tab: 'home' }, s2), { textScale: 1, focus: 0, scroll: {} }).icons.includes('/tmp/cluster.png'), 'the banner\'s picture is loaded');
    }
    eq(frame(fixture.model({ tab: 'store' }, st), { textScale: 1, focus: 0, scroll: {} }).values.grid.items.map((t) => t.id), ['bcs_nav', 'bcs_store'], 'and BCS\'s half of Apps offers it');
    // a search finds apps and tools, installed or not, as a list
    const q = frame(fixture.model({ tab: 'store', query: 'er' }, st), { textScale: 1, focus: 0, scroll: {} });
    eq(q.screen, 'found');
    ok(q.values.grid.items.some((t) => t.kind === 'service') && q.values.grid.items.some((t) => t.id === 'drive_recorder'), 'found among both');
}
// a copy of BCS Store listed by another source (the retired bcs-develop) is not offered
{
    const st = fixture.state();
    st.sources.push({ id: 'dev', type: 'github', label: 'bcs-develop/bcs-store', builtin: false, usb: false, channel: 'releases', status: 'ok', error: null, auth: null, checkedAt: 1, components: 1 });
    st.components.push(Object.assign({}, st.components.find((c) => c.id === 'bcs_store'), { source: 'dev', version: '2.1.8' }));
    const g = frame(fixture.model({ tab: 'owned' }, st), { textScale: 1, focus: 0, scroll: {} });
    eq(g.items.filter((i) => i.act && i.act.page && i.act.page.id === 'bcs_store').map((i) => i.act.page.source), ['bcs-asia'], 'BCS Store only from bcs-asia/app-store');
}
// 3.4.62: a copy beside an installed one has the row id bcs_store@<source> and is blocked: not shown. BCS STORE DEV, only from
// bcs-asia/developers, is an app beside BCS STORE
{
    const st = fixture.state();
    const src = (id, label) => ({ id, type: 'github', label, builtin: false, usb: false, channel: 'releases', status: 'ok', error: null, auth: null, checkedAt: 1, components: 1 });
    st.sources.push(src('dev', 'bcs-asia/developers'), src('x', 'someone/bcs-asia-developers'));
    const store = st.components.find((c) => c.id === 'bcs_store');
    st.components.push(Object.assign({}, store, { id: 'bcs_store@dev', listedId: 'bcs_store', source: 'dev', title: 'Store DEV', installed: null, status: 'available', blocked: 'bcs_store is already installed from bcs-asia/app-store' }));
    const dev = { id: 'bcs_store_dev', source: 'dev', title: 'BCS STORE DEV', installed: null, status: 'available', uninstallable: true };
    st.components.push(Object.assign({}, store, dev));
    st.components.push(Object.assign({}, store, dev, { id: 'bcs_store_dev@x', listedId: 'bcs_store_dev', source: 'x' }));
    eq(tiles({}, st).filter((c) => /^bcs_store/.test(c.id)).map((c) => [c.id, c.title]), [['bcs_store', 'BCS STORE'], ['bcs_store_dev', 'BCS STORE DEV']],
        'BCS STORE and BCS STORE DEV beside it, no other copy');
    const { removable, rowAction } = require(path.join(__dirname, '..', 'src', 'store_view.js'));
    const row = st.components.find((c) => c.id === 'bcs_store_dev');
    eq(rowAction(row, null), 'install', 'BCS STORE DEV can be installed');
    eq([removable(Object.assign({}, row, { installed: '3.4.62', status: 'installed' }), null), removable(store, null)], [true, false], 'and removed from BCS STORE, which itself stays');
}
// BCS's own apps (bcs-asia/bcs-apps, like bcs-asia/app-store) sort above everyone else, and never show up as a
// source in the Sources list - only the GitHub repos a customer added themselves do
{
    const st = fixture.state();
    st.sources.push({ id: 'bcs-apps', type: 'github', label: 'bcs-asia/bcs-apps', builtin: false, usb: false, channel: 'releases',
        status: 'ok', error: null, auth: null, checkedAt: 1, components: 1 });
    st.components.push(Object.assign({}, st.components.find((c) => c.id === 'bcs_store'),
        { id: 'bcs_youtube', title: 'YouTube', version: '1.0.3', installed: null, status: 'available', source: 'bcs-apps' }));
    const g = frame(fixture.model({ tab: 'store' }, st), { textScale: 1, focus: 0, scroll: {} });
    eq(g.values.grid.items.map((c) => c.id), ['bcs_youtube', 'bcs_store'], 'BCS YouTube is in BCS\'s half of Apps');
    const s = frame(fixture.model({ tab: 'sources' }, st), { textScale: 1, focus: 0, scroll: {} });
    const sLabels = s.items.map((i) => i.label);
    ok(sLabels.every((l) => l !== 'bcs-asia/app-store' && l !== 'bcs-asia/bcs-apps'), 'neither BCS source is listed on the Sources tab');
}
// 3.4.31: BCS YouTube as the Store now actually adds it, a direct release-asset URL (one per head unit) rather than a
// github/releases source - its https source is hidden and its apps pinned to the top the same way
{
    const st = fixture.state();
    st.sources.push({ id: 'bcs-apps-id7', type: 'https', label: 'https://github.com/bcs-asia/bcs-apps/releases/download/id7/catalog.json',
        builtin: false, usb: false, status: 'ok', error: null, auth: null, checkedAt: 1, components: 1 });
    st.components.push(Object.assign({}, st.components.find((c) => c.id === 'bcs_store'),
        { id: 'bcs_youtube', title: 'YouTube', version: '1.0.3', installed: null, status: 'available', source: 'bcs-apps-id7' }));
    const g = frame(fixture.model({ tab: 'store' }, st), { textScale: 1, focus: 0, scroll: {} });
    eq(g.values.grid.items.map((c) => c.id), ['bcs_youtube', 'bcs_store'], 'BCS YouTube is in BCS\'s half of Apps');
    const s = frame(fixture.model({ tab: 'sources' }, st), { textScale: 1, focus: 0, scroll: {} });
    ok(s.items.every((i) => i.label !== 'https://github.com/bcs-asia/bcs-apps/releases/download/id7/catalog.json'), 'the release-asset URL is not listed on the Sources tab either');
}
{
    // a USB stick marked as a copy of bcs-asia/app-store offers BCS Store in the USB tab (its row's source is the stick)
    const st = fixture.state();
    st.components = st.components.map((c) => (c.id === 'bcs_store' ? Object.assign({}, c, { source: 'usb:STICK', version: '9.9.9', status: 'update' }) : c));
    const g = frame(fixture.model({ tab: 'usb' }, st), { textScale: 1, focus: 0, scroll: {} });
    eq(g.items.filter((i) => i.act && i.act.page && i.act.page.id === 'bcs_store').length, 1, 'USB: BCS Store from a stick is listed');
}
{
    // the Apps list shows 12 cards at first; after the last one a ring, turning while more load; pressable; on both head units
    const st = fixture.state();
    const base = st.components.find((c) => c.id === 'car_vitals');
    for (let i = 0; i < 30; i++) st.components.push(Object.assign({}, base, { id: `bulk${i}`, title: `Bulk ${i}` }));
    [ID7, I8].forEach((p, k) => {
        const f = (over) => frame(fixture.model(Object.assign({ tab: 'store', view: 'community' }, over), st), { textScale: p.scale, focus: -1, scroll: {}, layout: p.layout });
        const g = f({});
        eq(g.values.grid.items.length, 12, `12 cards at first (layout ${k})`);
        eq([g.values.grid.more, g.values.grid.moreAct, g.values.grid.loading], [true, { do: 'load-more', kind: 'app' }, false], 'a ring follows, pressable');
        eq(g.items.some((i) => i.act && i.act.do === 'load-more'), true, 'it can be pressed');
        eq(g.regions.map((r) => [r.across, r.max > 0]), [[true, true]], 'and the cards scroll sideways');
        const g2 = f({ limit: { app: 24, tool: 12 }, more: { pending: 0, loading: true, spin: 135 } });
        eq([g2.values.grid.items.length, g2.values.grid.loading, g2.values.grid.spin], [24, true, 135], '24 after a page, the ring turning');
        eq(!!g2.rec && g2.rec.n > 0, true, 'drawn turning');
        const g3 = f({ limit: { app: 60, tool: 12 } });
        eq([g3.values.grid.items.length > 30, !!g3.values.grid.more], [true, false], 'all shown: no ring');
        eq(!!f({ tab: 'owned' }).values.grid.more, false, 'no ring on Installed');
    });
}
const subs = tiles().concat(tiles({}, undefined, true)).map((t) => t.sub);
f = screen('store');
['Downloading 42 %', 'Update a1b2c3d', 'Waiting', 'Restart pending', 'Failed', 'Installed', '2.1.0 · 402 KB']
    .forEach((s) => ok(subs.indexOf(s) >= 0, `a tile says ${s}`));
eq(f.values.nav.items.map((i) => i.badge), ['', '', '', '', '3', '', '1'], 'badges: updates, new on the stick (not one for another head unit)');
eq([f.values.online.items[0].text, f.values.online.items[0].bars], ['Strong', 4], 'online: strong, all bars without a signal reading');
eq(text(f, 'subtitle'), 'Downloading 42 % · DOOM');
ok(screen('store', { tab: 'tools' }).values.grid.items.every((t) => t.kind === 'service'), 'Tools shows only the tools');
eq(screen('store', { tab: 'tools' }).values.title.text, 'Tools');

// another Store is never offered, and not shown once it is installed (3.5.11)
{
    const stR = fixture.state();
    stR.components = stR.components.concat([{ id: 'robertn_store', kind: 'app', title: 'Store', installed: '0.9.40', version: '0.9.40', size: null, status: 'installed',
        source: 'mgu-store', build: null, optional: false, uninstallable: true, revision: null, mguHmi: ['ID7', 'ID8'], compat: 'yes', provides: null,
        service: null, pendingReboot: false, queued: false, error: null }]);
    const has = (over) => frame(fixture.model(over, stR), { textScale: 1, focus: -1, scroll: {} }).values.grid.items.some((t) => t.id === 'robertn_store');
    eq([has({ tab: 'store' }), has({ tab: 'store', view: 'community' }), has({ tab: 'store', query: 'store' }), has({ tab: 'owned' })], [false, false, false, false], 'nowhere');
}

// focus on a tile out of view scrolls it in; hit() takes only what is in view
const many = fixture.state();
const vit = many.components.find((c) => c.id === 'car_vitals');
many.components = [];
for (let i = 0; i < 44; i++) {
    many.components.push(Object.assign({}, vit, { id: `x${i}`, title: `Extra ${i}` }));
}
const wide = (over) => fixture.model(Object.assign({ tab: 'store', view: 'community', limit: { app: 60, tool: 12 } }, over), many);
const T = 10;                   // the first card: after the side menu, the two halves and Search; each card has its button after it
const scroll = {};
f = frame(wide(), { textScale: 1, focus: T + 40, scroll, layout: ID7.layout });
ok(scroll['store.grid'] > 0 && !f.items[T + 40].reveal, 'the focused card scrolled into view');
eq(hit(f.items, f.items[T + 40].x + 5, f.items[T + 40].y + 5), T + 40);
ok(f.items[T].reveal, 'the first cards out of view now');
eq(hit(f.items, f.items[T].x + 5, f.items[T].y + 5), -1, 'and not hit');

// a drag scrolls by the pixel, sideways: the cards stop part way, both part-shown cards draw and take a tap
f = frame(wide(), { textScale: 1, focus: -1, scroll: { 'store.grid': 0.5 }, layout: ID7.layout });
const g = f.regions.find((r) => r.key === 'store.grid');
eq([g.across, f.items[T].x], [true, g.x - g.step / 2], 'the first card half scrolled out');
eq(hit(f.items, g.x + 5, f.items[T].y + 5), T, 'its shown half takes a tap');
eq(hit(f.items, f.items[T].x + 5, f.items[T].y + 5), -1, 'its hidden half does not');
const low = f.items.findIndex((it) => it.box && it.x < g.x + g.w && it.x + it.w > g.x + g.w);
ok(low > T && f.items[low].reveal && hit(f.items, g.x + g.w - 2, f.items[low].y + 5) === low, 'the part-shown last card takes a tap');
// a list scrolls down: Tools with many rows
many.components.forEach((c) => { c.kind = 'tool'; });
f = frame(wide({ tab: 'tools', limit: { app: 12, tool: 60 } }), { textScale: 1, focus: -1, scroll: { 'tools.grid': 0.5 }, layout: ID7.layout });
const gt = f.regions.find((r) => r.key === 'tools.grid');
eq([gt.across, f.items[7].y], [false, gt.y - gt.step / 2], 'rows scroll down');

// a component's page: its install, update, or nothing; Remove
f = screen('app-update');
eq(own(f), ['Update to a1b2c3d', 'Remove', 'Back'], 'a page: its buttons, Back, the side menu');
eq(text(f, 'author'), 'by robertn · from cauliflower/idrive7-apps');
eq(f.items[1].act, { do: 'open', page: { name: 'confirm', kind: 'remove', id: 'gauges' } });
// a BCS app's own page never says where it comes from - the "from bcs-asia/..." text stays off this screen too,
// same as the Sources tab and search (store_ui.js's isBcsSource)
eq(text(frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'bcs_store' }] }), { textScale: 1, focus: 0, scroll: {} }), 'author'), '', 'BCS Store\'s own page names no source');
{
    const stYt = Object.assign(fixture.state(), {});
    stYt.sources.push({ id: 'bcs-apps', type: 'github', label: 'bcs-asia/bcs-apps', builtin: false, usb: false, channel: 'releases',
        status: 'ok', error: null, auth: null, checkedAt: 1, components: 1 });
    stYt.components.push(Object.assign({}, stYt.components.find((c) => c.id === 'bcs_store'),
        { id: 'bcs_youtube', title: 'YouTube', version: '1.0.3', installed: null, status: 'available', source: 'bcs-apps' }));
    eq(text(frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'bcs_youtube' }] }, stYt), { textScale: 1, focus: 0, scroll: {} }), 'author'),
        '', 'BCS YouTube\'s own page names no source either');
}
ok(/^Speed, revs/.test(text(f, 'desc')), 'the description');
eq(f.values.facts.items.map((c) => c.text), ['Version 1.2.0', 'Commit a1b2c3d', 'App', 'iDrive 7 and iDrive 8']);
// Undo update: on the page of a component the updater offers it for, then its confirm step
f = screen('tool-undo');
eq(own(f), ['Undo update', 'Remove', 'Back'], 'Undo update beside Remove');
eq(f.items[0].act, { do: 'open', page: { name: 'confirm', kind: 'undo', id: 'mgu-uplink' } });
f = screen('confirm-undo');
eq([text(f, 'title'), f.labels], ['Back to Network driver 0.3.2?', ['Cancel', 'Undo update']], 'its dialog');
eq(f.items[1].act, { do: 'undo', id: 'mgu-uplink' });
f = screen('app-incompatible');
eq(own(f), ['Back'], 'not for this unit: nothing to press');
eq([text(f, 'note1'), text(f, 'note2')], ['Not for this head unit', 'For iDrive 8']);
// an installed component whose new version is not for this unit: installed, no update offered, Remove stays
const st = Object.assign(fixture.state(), { busy: null });
st.components = [Object.assign({}, st.components[1], { compat: 'no', mguHmi: ['ID8'] })];
f = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }, st), { textScale: 1, focus: 0, scroll: {} });
eq([f.items.map((i) => i.label).slice(0, -7), text(f, 'note1')], [['Remove', 'Back'], 'Not for this head unit']);
f = frame(fixture.model({ tab: 'owned' }, st), { textScale: 1, focus: 0, scroll: {} });
eq([f.values.grid.items[0].sub, f.values.grid.items[0].badge, f.values.nav.items[4].badge], ['Not for this head unit', 'installed', ''],
    'says so, installed, not counted as an update');
// for another head unit only: listed while installed; unknown is listed
eq(tiles({}, st).map((t) => t.id), ['doom'], 'installed, listed');
const gone = Object.assign({}, st, { components: [Object.assign({}, st.components[0], { installed: null, status: 'available' }),
    Object.assign({}, st.components[0], { id: 'quake', title: 'Quake', compat: 'unknown', mguHmi: null })] });
eq(tiles({}, gone).map((t) => t.id), ['quake'], 'removed, no longer listed; unknown listed');
// its page, open while it is removed, stays on it
f = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }, gone), { textScale: 1, focus: 0, scroll: {} });
eq([text(f, 'name'), text(f, 'note1')], ['DOOM', 'Not for this head unit']);
// an app installed beside another source's app of its id shows the id it has; one built elsewhere cannot install
const two = Object.assign(fixture.state(), { busy: null });
two.components = [Object.assign({}, two.components[1], { id: 'doom2', listedId: 'doom', installAs: 'doom2', status: 'available', installed: null,
    error: null, source: 'idrive7-apps' }),
    Object.assign({}, two.components[1], { id: 'doom@iterio', listedId: 'doom', installAs: 'doom', status: 'available', installed: null, error: null,
        blocked: 'doom is already installed from robertnisipeanu/mgu-apps', source: 'iterio' })];
const page = (id) => {
    const p = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id }] }, two), { textScale: 1, focus: 0, scroll: {} });
    p.labels = p.items.map((i) => i.label);
    return p;
};
f = page('doom2');
ok(f.values.facts.items.some((c) => c.text === 'Id doom2') && own(f)[0] === 'Install', 'doom2: its id, and Install');
f = page('doom@iterio');
eq([own(f), text(f, 'note1')], [['Back'], 'doom is already installed from robertnisipeanu/mgu-apps'], 'blocked: why, nothing to press');
ok(!f.values.facts.items.some((c) => /^Id /.test(c.text)), 'blocked: no id of its own');
eq(tiles({}, two)[1].sub, 'Not installable');
// two sources' Doom: two tiles, each named with its source's author; a page follows its row when the install gives it another id
two.sources = [{ id: 'idrive7-apps', label: 'cauliflowermossgrape/idrive7-apps' }, { id: 'iterio', label: 'https://apps.example.org/index.json' }];
eq(tiles({}, two).map((t) => [t.title, t.src]),
    [['DOOM (cauliflowermossgrape)', ''], ['DOOM (apps.example.org)', '']]);
// two sources of the same repo name: each one's author
two.sources = [{ id: 'idrive7-apps', label: 'one/apps' }, { id: 'iterio', label: 'two/apps' }];
eq(tiles({}, two).map((t) => t.title), ['DOOM (one)', 'DOOM (two)']);
// one author's two repos' DOOM: owner/repo on those tiles and rows, the author alone on the rest; on a page, from owner/repo
const same = Object.assign({}, two, { sources: [{ id: 'idrive7-apps', label: 'acme/mgu-store' }, { id: 'iterio', label: 'acme/idrive-apps' }],
    components: two.components.map((c) => Object.assign({}, c, { blocked: null, installed: '1.0.0', status: 'installed' }))
        .concat([Object.assign({}, two.components[0], { id: 'quake', title: 'Quake', listedId: null, installAs: null, installed: '1.0.0', status: 'installed' })]) });
eq(tiles({}, same).map((t) => t.title),
    ['DOOM (acme/mgu-store)', 'DOOM (acme/idrive-apps)', 'Quake']);
// Updates lists only what has an update: nothing when all are installed and current, the three when each has one
{
    // the side menu's tabs: each one's touch area is its whole cell (3.4.4: 8 and 16 px of dead space made them hard to hit)
    const f = frame(fixture.model({ tab: 'installed' }, same), { textScale: 1, focus: -1, scroll: {} });
    const tabs = f.items.filter((it) => NAV.indexOf(it.label) >= 0);
    ok(tabs.length === 7, 'seven tabs');
    const gaps = tabs.slice(1).map((it, i) => it.y - (tabs[i].y + tabs[i].h));
    ok(gaps.every((g) => g <= 4.01), 'no dead space between the tabs');
}
{
    // Check for updates, under the Updates lists: pressable when idle, greyed and "Checking" while it runs, hidden when the updater is not there
    const b = (over) => frame(fixture.model(Object.assign({ tab: 'installed' }, over || {}), same), { textScale: 1, focus: -1, scroll: {} }).values.checkUpdates;
    eq([b().text, b().act, b().disabled], ['Check for updates', { do: 'check-updates' }, false], 'Updates: Check for updates');
    eq([b({ checking: true }).text, b({ checking: true }).disabled], ['Checking', true], 'greyed and Checking while it runs');
}
eq(frame(fixture.model({ tab: 'installed' }, same), { textScale: 1, focus: 0, scroll: {} }).values.apps.items.map((t) => t.sub), []);
eq(frame(fixture.model({ tab: 'installed' }, Object.assign({}, same, { components: same.components.map((c) => Object.assign({}, c, { status: 'update', version: '1.1.0' })) })),
    { textScale: 1, focus: 0, scroll: {} }).values.apps.items.length, 3);
eq(text(frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'quake' }] }, same), { textScale: 1, focus: 0, scroll: {} }), 'author'),
    'from acme/mgu-store');
// the fixture's tiles, rows and USB tiles: the author, a stick's label
ok(tiles().every((t) => t.src === ''), 'cards: no source line');
eq(screen('usb').values.grid.items.map((t) => t.id), ['drive_recorder', 'mgu-renderd'], 'USB: the stick\'s cards');
// the status line names the source of a row whose title another row has: downloading, and a failure
const sub = (st) => text(frame(fixture.model({}, st), { textScale: 1, focus: 0, scroll: {} }), 'subtitle');
two.sources = [{ id: 'idrive7-apps', label: 'cauliflowermossgrape/idrive7-apps' }, { id: 'iterio', label: 'someone/other-apps' }];
const dooms = (o) => Object.assign({}, two, { components: [Object.assign({}, two.components[0], o), Object.assign({}, two.components[1], { blocked: null })] });
eq(sub(Object.assign(dooms({}), { busy: { id: 'doom2', op: 'install', phase: 'download', progress: 42, total: 100 } })),
    'Downloading 42 % · DOOM (cauliflowermossgrape)');
// a component's own error never reaches this line, whatever it says - nor even that it failed; that shows on its own tile only
eq(sub(dooms({ error: 'the build failed (exit 3)' })), 'Up to date, checked 20:02');
// Remove? names which of two installed DOOMs; with one DOOM, its title alone
const confirmOf = (st) => text(frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom2' }, { name: 'confirm', kind: 'remove', id: 'doom2' }] }, st),
    { textScale: 1, focus: 0, scroll: {} }), 'title');
const both = dooms({ installed: '1.0.0', status: 'installed' });
both.components[1] = Object.assign({}, both.components[1], { installed: '1.0.1', status: 'installed' });
eq(confirmOf(both), 'Remove DOOM (cauliflowermossgrape) 1.0.0?');
eq(confirmOf(Object.assign({}, both, { components: [both.components[0]] })), 'Remove DOOM 1.0.0?');
// one DOOM listed: its title alone
eq(sub(Object.assign({}, dooms({}), { components: [dooms({}).components[0]], busy: { id: 'doom2', op: 'install', phase: 'download', progress: 42, total: 100 } })),
    'Downloading 42 % · DOOM');
const moved = Object.assign({}, two, { components: [Object.assign({}, two.components[1], { id: 'doom', listedId: null, blocked: null,
    status: 'installed', installed: two.components[1].version })] });
const followed = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom@iterio', source: 'iterio', listed: 'doom' }] }, moved),
    { textScale: 1, focus: 0, scroll: {} });
eq(text(followed, 'instValue'), two.components[1].version, 'the page shows the row it became');
f = screen('app-renderer');
eq(own(f), ['Install', 'Back'], 'a second renderer installs beside the first');
eq(f.items[0].act, { do: 'install', id: 'mgu-render' });
eq([text(f, 'note1'), f.values.facts.items.map((c) => c.text).pop()], ['', 'renderer']);
const broken = fixture.state();
broken.components = broken.components.map((c) => c.id === 'mgu-render' ? Object.assign({}, c, { installed: '0.1.0', status: 'installed',
    problem: 'In-page drawing unavailable: no identifier table in HmiMain3D' }) : c);
f = screen('app-renderer', {}, broken);
eq([text(f, 'problem'), text(f, 'note1')], ['In-page drawing unavailable: no identifier table in HmiMain3D', ''], 'an installed tool\'s problem');
// a refused Remove: who needs it, on that component's page only
f = screen('app-remove-refused');
eq([text(f, 'note1'), own(f)], ['Needed by Vehicle control', ['Undo update', 'Remove', 'Back']], 'a Remove refused for a dependent');
eq(text(screen('app-remove-refused', { stack: [{ name: 'main' }, { name: 'app', id: 'gauges' }] }), 'note1'), '', 'another component\'s page');
eq(text(screen('app-remove-refused', { removeNote: { id: 'mgu-uplink', error: 'the head unit is restarting', by: null } }), 'note1'),
    'the head unit is restarting', 'another refusal as the updater says it');
f = screen('app-downloading');
eq(own(f), ['Back'], 'nothing to press while it downloads');
eq([f.values.progress.label, f.values.progress.right, f.values.icon.progress], ['Downloading', '42 %', 0.42]);
// an app install queued for the next start (iDrive 8): Restart pending and Restart head unit, no Install or Update
const later = Object.assign(fixture.state(), { busy: null });
later.components = [Object.assign({}, later.components[3], { pendingReboot: true }), Object.assign({}, later.components[1], { pendingReboot: true })];
const laterOf = (over) => frame(fixture.model(over, later), { textScale: 1, focus: 0, scroll: {} });
f = laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'car_vitals' }] });
eq([f.items.map((i) => i.label).slice(0, -7), text(f, 'note1')], [['Restart head unit', 'Back'], 'Restart pending'], 'first install');
eq(laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }).items.map((i) => i.label).slice(0, -7),
    ['Restart head unit', 'Remove', 'Back'], 'update of an installed app');
f = laterOf({});
eq([tiles({}, later).map((t) => [t.id, t.sub, t.badge]), f.values.nav.items[4].badge],
    [[['car_vitals', 'Restart pending', ''], ['doom', 'Restart pending', 'installed']], ''], 'tiles; not counted as an update');
f = laterOf({ tab: 'installed' });
eq([f.values.apps.items.map((i) => [i.id, i.right, i.chipAct]), f.values.updateAll.hidden], [[['doom', 'chip:Restart pending', null]], true]);
// installed, and the deploy tool says it does not work until it is set up again: Not working, why on its page
const notWorking = Object.assign(fixture.state(), { busy: null });
notWorking.components = [Object.assign({}, notWorking.components[1], { status: 'installed', installed: '1.0.1', repair: 'installed under firmware old',
    problem: 'Not working: installed under firmware old' })];
eq(tiles({}, notWorking).map((t) => [t.id, t.sub, t.badge]), [['doom', 'Not working', 'installed']], 'a component that does not work');
f = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }, notWorking), { textScale: 1, focus: 0, scroll: {} });
eq(text(f, 'problem'), 'Not working: installed under firmware old', 'why it does not work, on its page');
// a tool whose install step waits after a firmware update: Needs setup, and Set up on its page, which asks the updater
const setup = Object.assign(fixture.state(), { busy: null });
setup.components = [Object.assign({}, setup.components[1], { kind: 'tool', status: 'installed', installed: '1.0.1', needsSetup: 'installed under firmware old' })];
f = frame(fixture.model({ tab: 'tools' }, setup), { textScale: 1, focus: 0, scroll: {} });
eq(f.values.grid.items.map((t) => [t.id, t.sub, t.badge]), [['doom', 'Needs setup', 'installed']], 'a tool that needs setup');
f = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }, setup), { textScale: 1, focus: 0, scroll: {} });
eq([f.items[0].label, JSON.stringify(f.items[0].act)], ['Set up', JSON.stringify({ do: 'setup', id: 'doom' })], 'Set up on its page');
setup.components[0].pendingReboot = true;
f = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }, setup), { textScale: 1, focus: 0, scroll: {} });
eq([text(f, 'note1'), f.items[0].label], ['Needs setup', 'Set up'], 'its page says Needs setup, also with a restart pending');
setup.components[0].error = 'setup failed: activate exited 3';
f = frame(fixture.model({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }, setup), { textScale: 1, focus: 0, scroll: {} });
eq([f.items[0].label, JSON.stringify(f.items[0].act)], ['Try again', JSON.stringify({ do: 'setup', id: 'doom' })], 'a failed Set up: Try again sets it up again');
// with the updater's nextStart: a queued first install has Remove (drops it), a queued removal none; a failed apply shows why
later.components = [Object.assign({}, later.components[0], { nextStart: 'install' }),
    Object.assign({}, later.components[1], { status: 'installed', installed: '1.0.1', nextStart: 'remove' })];
eq(laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'car_vitals' }] }).items.map((i) => i.label).slice(0, -7),
    ['Restart head unit', 'Remove', 'Back'], 'a queued first install can be removed');
eq(laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] }).items.map((i) => i.label).slice(0, -7),
    ['Restart head unit', 'Back'], 'a queued removal: not offered again');
eq(text(laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'car_vitals' }, { name: 'confirm', kind: 'remove', id: 'car_vitals' }] }), 'title'),
    'Remove M Vitals?');
later.components = [Object.assign({}, later.components[0], { pendingReboot: false, nextStart: null,
    error: 'the install at the start of the head unit failed: package checksum mismatch at /x' })];
f = laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'car_vitals' }] });
// a failed apply shows that it failed - never the updater's own raw error text
eq([f.items.map((i) => i.label).slice(0, -7), f.values.desc.lead],
    [['Try again', 'Back'], 'Failed']);
// BCS's own test car (the source bcs-asia/developers) shows the updater's reason
eq(text(f, 'problem'), '', 'a customer\'s car: no reason');
{
    const was = later.sources;
    later.sources = (was || []).concat({ id: 'dev', label: 'bcs-asia/developers', type: 'github', status: 'ok' });
    eq(text(laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'car_vitals' }] }), 'problem'), later.components[0].error, 'the test car: the reason');
    later.sources = was;
}
// with the updater's applyFailed: a failed first install also has Remove (clears it); a failed removal's Try again removes
later.components[0].applyFailed = 'install';
eq(laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'car_vitals' }] }).items.map((i) => i.label).slice(0, -7),
    ['Try again', 'Remove', 'Back'], 'a failed first install can be cleared');
later.components = [Object.assign({}, fixture.state().components[1], { status: 'installed', installed: '1.0.1', applyFailed: 'remove',
    error: 'the removal at the start of the head unit failed: x' })];
f = laterOf({ stack: [{ name: 'main' }, { name: 'app', id: 'doom' }] });
eq([f.items.map((i) => i.label).slice(0, -7), f.items[0].act], [['Try again', 'Back'], { do: 'open', page: { name: 'confirm', kind: 'remove', id: 'doom' } }],
    'a failed removal is tried again');

// an error of about 200 characters never reaches either unit's box, whole or cut: on a component's page above its
// description, on a source's page - just that it failed
const { Recorder } = require(path.join(__dirname, '..', 'src', 'kit_record.js'));
const LONG = fixture.LONG_ERROR;
Object.keys(UNITS).forEach((unit) => {
    const p = UNITS[unit];
    const shown = (name) => {
        const s = fixture.screens().find((x) => x[0] === name);
        const m = fixture.model(s[1], Object.assign(fixture.state(), s[2] || {}));
        const texts = [];
        const draw = Recorder.prototype.text;
        Recorder.prototype.text = function (str) { texts.push(str); return draw.apply(this, arguments); };
        try {
            return Object.assign(frame(m, { textScale: p.scale, focus: -1, scroll: {}, layout: p.layout }), { texts: texts.join(' ') });
        } finally {
            Recorder.prototype.text = draw;
        }
    };
    let e = shown('app-failed');
    ok(e.texts.indexOf(LONG) === -1 && e.texts.indexOf('Failed') >= 0, `${unit}: the page shows only that it failed (${e.texts})`);
    eq([text(e, 'note1'), e.items[0].label], ['', 'Try again'], `${unit}: not cut into the panel's notes`);
    e = shown('source-failed');
    ok(e.texts.indexOf(LONG) === -1, `${unit}: the source's raw error never reaches the screen (${e.texts})`);
});

// confirm steps: Cancel first
f = screen('confirm-remove');
eq(f.labels, ['Cancel', 'Remove']);
eq(text(f, 'title'), 'Remove Gauges 1.2.0?');
// an app with tools only it requires: they are listed, and Remove all takes the installed ones along
f = screen('confirm-remove-tools');
eq(f.labels, ['Cancel', 'Remove', 'Remove all']);
eq(text(f, 'text'), 'Tools only it uses: Display bridge 0.2.3, GPU renderer 1.1.0, Network driver 0.4.0');
eq([f.items[1].act, f.items[2].act], [{ do: 'remove', id: 'gauges' }, { do: 'remove', id: 'gauges', tools: ['display-bridge', 'mgu-renderd', 'mgu-uplink'] }]);
[['iDrive 7', ID7.layout], ['iDrive 8', I8.layout]].forEach(([unit, lay]) => {
    const cs = lay.screens.find((x) => x.name === 'confirm').components;
    const line = cs.find((c) => c.name === 'text');
    const also = cs.find((c) => c.name === 'also');
    ok(line.opts.wrap && line.h >= 2 * line.opts.size * 1.25 && also.y >= line.y + line.h, `${unit}: the confirm step's line wraps over two lines above Remove all`);
});
eq(screen('confirm-restart').items[1].act, { do: 'restart' });
f = screen('confirm-account');
eq(f.items[1].act, { do: 'account-remove', id: '3f9a01c2' });
eq(text(f, 'text'), 'robertn · Built-in source');

// Installed: Update all for what can update now; a row's chip updates it
f = screen('installed');
eq(f.labels[8], 'Update all (1)', 'DOOM downloads and Extended dashboard waits: one update left');
eq(f.items.find((i) => i.label === 'Update').act, { do: 'install', id: 'gauges' });
ok(f.labels.indexOf('Display bridge') >= 0 && f.labels.indexOf('M Vitals') < 0, 'installed ones only');
eq(f.values.apps.items.filter((i) => i.id === 'gauges' || i.id === 'bcs_store').map((i) => i.sub),
    ['1.2.0 → a1b2c3d · cauliflower'], 'a row names its source\'s author');
// Installed: what runs or waits first (downloading, an update, queued, failed, restart pending), each part in the catalog's order
// (one list: the tools among the apps, told apart here)
const toolIds = fixture.state().components.filter((c) => c.kind !== 'app').map((c) => c.id);
const ids = (g) => [false, true].map((t) => g.values.apps.items.map((i) => i.id).filter((id) => (toolIds.indexOf(id) >= 0) === t));
eq(ids(f), [['doom', 'gauges', 'extended_dashboard', 'vehicle_control'], ['display-bridge']], 'what runs or waits first (only those)');
const sorted = (fn, busy) => {
    const s = fixture.state();
    s.busy = busy === undefined ? s.busy : busy;
    s.components = s.components.map((c) => Object.assign({}, c, fn(c) || {}));
    return ids(frame(fixture.model({ tab: 'installed' }, s), { textScale: 1, focus: -1, scroll: {} }));
};
eq(sorted((c) => (c.id === 'doom' ? { status: 'installed', installed: '1.0.1' } : c.id === 'display-bridge' ? { pendingReboot: false } : null), null),
    [['gauges', 'extended_dashboard', 'vehicle_control'], []],
    'a finished update and a restart done: they leave the list');
eq(sorted((c) => (c.id === 'mgu-renderd' ? { status: 'update', version: '1.2.0' } : c.id === 'mgu-uplink' ? { queued: true } : null)),
    [['doom', 'gauges', 'extended_dashboard', 'vehicle_control'], ['mgu-uplink', 'mgu-renderd', 'display-bridge']],
    'tools: queued, an update and a restart pending first, in the catalog\'s order');
eq(sorted((c) => (c.id === 'mgu-updater' ? { nextStart: 'remove', pendingReboot: true } : c.id === 'mgu-renderd' ? { applyFailed: 'remove', error: 'x' }
    : null), { id: 'mgu-uplink', op: 'uninstall', phase: 'uninstall' })[1],
    ['mgu-updater', 'mgu-uplink', 'mgu-renderd', 'display-bridge'], 'a removal queued, running or failed first');
eq(sorted((c) => (c.id === 'mgu-renderd' ? { status: 'update', compat: 'no', pendingReboot: true } : c.id === 'mgu-uplink' ? { blocked: 'x', error: 'y' }
    : c.id === 'display-bridge' ? { pendingReboot: false } : null))[1],
    [], 'one shown as not for this unit or blocked: nothing to wait on');

// every card's words and button stay inside it, on both head units and in every look
{
    const { DRAW, gridView, cardBox } = require(path.join(__dirname, '..', 'src', 'am_store_widgets.js'));
    const look = require(path.join(__dirname, '..', 'src', 'bcs_look.js'));
    const { theme } = require(path.join(__dirname, '..', 'src', 'kit_themes.js'));
    const { cardButton } = require(path.join(__dirname, '..', 'src', 'bcs_ui.js'));
    look.list().forEach((l) => [ID7, I8].forEach((p) => [['store', { tab: 'store', view: 'community' }], ['tools', { tab: 'tools' }], ['owned', { tab: 'owned' }], ['home', { tab: 'home' }]].forEach(([name, over]) => {
        const def = p.layout.screens.find((x) => x.name === name).components.find((c) => c.gpu === 'appGrid');
        const items = frame(fixture.model(Object.assign({ look: l.id }, over)), { textScale: p.scale, focus: -1, scroll: {}, layout: p.layout }).values[def.name].items;
        look.use(l.id);
        const o = Object.assign({}, def.opts, { items }), b = { x: def.x, y: def.y, w: def.w, h: def.h }, v = gridView(b, o);
        items.slice(0, 3).forEach((it, k) => {
            const box = cardBox(v.across ? b : b, v, k), rec = new (require(path.join(__dirname, '..', 'src', 'kit_record.js')).Recorder)(p.layout.design.w, 632, { textScale: p.scale });
            const seen = [], draw = rec.text.bind(rec);
            rec.text = (str, x, y, size, c, opts) => { const w = draw(str, x, y, size, c, opts), a = (opts || {}).align; const x0 = a === 'right' ? x - w : a === 'center' ? x - w / 2 : x; seen.push([str, x0, x0 + w, y - size * 0.75, y + size * 0.2]); return w; };
            DRAW.appGrid(rec, theme(l.theme), b, Object.assign({}, o, { items: items.map((x, n) => (n === k ? x : Object.assign({}, x, { title: '', sub: '', tag: '', hmi: '', btn: '', letter: ' ' }))) }));
            const mine = seen.filter((t) => t[0].trim() && t[1] >= box.x - 1 && t[1] < box.x + box.w && t[3] >= box.y - 1 && t[3] < box.y + box.h);
            ok(mine.length >= 2 && mine.every((t) => t[2] <= box.x + box.w + 1 && t[4] <= box.y + box.h + 1), `${l.id} ${name} ${it.id}: its words inside the card ${JSON.stringify(mine)} ${JSON.stringify(box)}`);
            const q = cardButton(box, it, o.cardStyle);
            ok(!q || (q.x >= box.x && q.x + q.w <= box.x + box.w && q.y >= box.y && q.y + q.h <= box.y + box.h && q.h >= 60), `${l.id} ${name} ${it.id}: its button inside it, and big enough`);
        });
    })));
    look.use('red');
}

// USB: the stick's components
f = screen('usb');
eq(f.labels.slice(7), ['Back', 'Drive Recorder', 'Install', 'GPU renderer'], 'not the one for another head unit only');
eq(text(f, 'subtitle'), 'USB STICK · 2 packages');

// Sources: every source but BCS's own (never shown here, so its GitHub link stays off a customer's screen), Add source
f = screen('sources');
eq(f.labels.slice(7), ['Back', 'Built-in source', 'cauliflower/idrive7-apps', 'IterioDev/car-apps', 'USB STICK', 'Add source', 'Refresh']);
eq(text(f, 'subtitle'), '4 sources');
// a message stands where the number of sources does: alone
f = frame(fixture.model({ tab: 'sources', note: 'Remove failed: forbidden' }, fixture.state()), { textScale: 1, focus: 0, scroll: {} });
eq([text(f, 'note'), text(f, 'subtitle')], ['Remove failed: forbidden', '']);
// Settings: a row per page (Wi-Fi, Accounts, Phone access, Preferred connection, Proxy, System), none without its feature
f = screen('settings');
const rowIds = (g) => g.values.pages.items.map((i) => i.id);
const rowOf = (g, id) => g.values.pages.items.find((i) => i.id === id);
eq(rowIds(f), ['wifi', 'usb', 'phone', 'sources', 'system', 'accounts', 'prefer', 'proxy'], 'Settings: a tile per page');
eq(rowIds(screen('settings', {}, { uplink: null, web: null, proxy: null, tokens: null })), ['usb', 'sources', 'system'], 'only USB, Sources and System without the uplink, the phone page, the proxy and accounts');
f.values.pages.items.forEach((i) => eq(i.act.do, ['sources', 'usb'].indexOf(i.id) >= 0 ? 'tab' : 'open', `${i.id} opens its page`));
eq([rowOf(f, 'usb').sub, rowOf(screen('settings', {}, { sources: [] }), 'usb').sub], ['USB STICK', 'Plug in a stick to begin']);
// the looks: Titanium, Happy New Year (the default), Performance Red and Luxury Carbon; the one in use is marked, the others a tap away
const looks = (g) => g.values.themes.items.map((i) => [i.title, i.selected, i.act]);
eq(looks(f), [['Titanium', false, { do: 'look', id: 'titan' }], ['Happy New Year', true, null], ['Performance Red', false, { do: 'look', id: 'red' }], ['Luxury Carbon', false, { do: 'look', id: 'carbon' }]], 'White Christmas is the default');
eq(looks(screen('settings-titan')).filter((l) => l[1]).map((l) => l[0]), ['Titanium']);
eq(looks(screen('settings-red')).filter((l) => l[1]).map((l) => l[0]), ['Performance Red']);
// the look in use sets the screen's theme and the accent
{
    const look = require('../src/bcs_look.js');
    const stOf = (lk) => require('../src/store_frame.js').layoutOf(fixture.model({ tab: 'settings', stack: [{ name: 'main' }], look: lk }), { layout: ID7.layout, textScale: ID7.scale }).st;
    eq([stOf('newyear').theme, stOf('red').theme, stOf('carbon').theme], ['m_newyear', 'm_red', 'm_carbon'], 'each look has its screen theme');
    eq([stOf('carbon').components.length - stOf('titan').components.length, stOf('red').components.length - stOf('titan').components.length, stOf('titan').theme], [1, 1, 'm_titan'], 'a backdrop in the photo looks, none in Titanium'); look.use('carbon'); eq(look.accent('#e4002b'), '#d4b36a'); look.use('red');
    look.use('newyear'); eq(look.accent('#e4002b'), '#9cc8ff', 'Happy New Year uses ice blue'); look.use('xmas'); eq([look.known('xmas'), look.get().id], [false, 'newyear'], 'White Christmas is gone: a car that chose it gets Happy New Year'); look.use('blue'); eq(look.get().id, 'newyear', 'BCS Blue is gone: a car that chose it gets the default'); look.use('red'); eq(look.accent('#e4002b'), '#ff4560');
}
// Announcements: one at a time, NEW on the first showing, arrows only with more than one; Settings and its tab say what is new
f = screen('news');
eq([text(f, 'title'), text(f, 'status'), text(f, 'newsNew'), text(f, 'newsDate'), text(f, 'newsTitle')], ['Announcements', '1 of 3', 'NEW', '2026-11-19', 'New: Luxury Carbon theme']);
ok(/^data:image\/png/.test(f.values.newsPhoto.src) && !f.values.newsPhoto.hidden, 'the photo');
eq(f.labels.length, 9, 'a tab: the side menu and the two arrows, no Back');
eq(f.values.prev.act, { do: 'news', step: -1 }); eq(f.values.next.act, { do: 'news', step: 1 });
f = screen('news-plain');
eq([text(f, 'status'), text(f, 'newsNew'), f.values.prev.hidden, f.values.next.hidden], ['1 of 1', '', true, true], 'one announcement: no arrows, not new again');
f = screen('news-empty');
eq([text(f, 'status'), f.values.newsPhoto.hidden, text(f, 'newsTitle')], ['No announcements yet', true, ''], 'nothing yet');
f = screen('news-new');
eq(f.values.nav.items.map((n) => [n.id, n.label, n.badge]).slice(5), [['news', 'News', '2'], ['settings', 'Settings', '1']], 'the News tab counts what was not opened');
eq(screen('settings').values.nav.items[5].badge, '', 'no count when nothing is new');
eq(f.values.nav.items.map((n) => n.id), ['home', 'store', 'tools', 'owned', 'installed', 'news', 'settings'], 'Sources and USB are pages of Settings');
f = screen('sources');
eq([f.values.back.act, f.values.nav.sel], [{ do: 'tab', tab: 'settings' }, 6], 'Sources: Back to Settings, Settings stays lit');
// System: the unit, the versions, Check now, Restart head unit; who made this Store
f = screen('system');
eq(text(f, 'unit'), 'iDrive 7 · BMW MGU P18_23w44.2-1-3 mgu-high');
eq(text(f, 'versions'), 'Updater 0.4.0 · Store 0.7.0 · Renderer mgu-renderd 1.1.0');
eq(text(screen('system', {}, { allProviders: { renderer: [{ id: 'mgu-render', version: '0.2.0' }, { id: 'mgu-renderd', version: '1.1.2' }] } }),
    'versions'), 'Updater 0.4.0 · Store 0.7.0 · Renderer mgu-render 0.2.0, mgu-renderd 1.1.2', 'every installed renderer');
ok(f.labels.indexOf('Check now') >= 0, 'Check now');
ok(f.values.about.items.some((i) => /BCS Automotive Solutions/.test(i.title)) && f.values.about.items.some((i) => /GPL-3\.0/.test(i.title) && /bcs-asia\/app-store/.test(i.sub)) &&
    !/nisipeanu|mgu store/i.test(JSON.stringify(f.values)), 'BCS, the licence and where the source and credits are; no other Store');
const idle = { busy: null, components: fixture.state().components.map((c) => Object.assign({}, c, { queued: false })) };
ok(screen('system', {}, idle).labels.indexOf('Restart head unit') >= 0, 'Restart head unit with nothing installing');
ok(screen('system').labels.indexOf('Restart head unit') < 0, 'no restart while busy');
const refused = Object.assign({}, idle, { rebootError: 'too soon after start-up, possible in 3 min' });
eq(text(screen('system', {}, refused), 'note'), 'Restart failed: too soon after start-up, possible in 3 min', 'a refused restart beside Restart head unit');
// every Settings row and System entry is in view, on every unit
Object.keys(UNITS).forEach((u) => {
    const g = frame(fixture.model(fixture.screens().find((x) => x[0] === 'settings')[1]), { textScale: UNITS[u].scale, scroll: {}, layout: UNITS[u].layout });
    const rows = g.items.filter((it) => ['Wi-Fi', 'Accounts', 'Phone access', 'Preferred connection', 'Proxy', 'System'].indexOf(it.label) >= 0);
    eq(rows.length, 6, `${u}: six rows`);
    ok(rows.every((it) => !it.reveal && it.y >= it.box.y - 1 && it.y + it.h <= it.box.y + it.box.h + 1), `${u}: every row in view`);
});

// Restart now on Store and Installed: while a restart is pending and Restart head unit is offered, it opens that one's
// confirm step; on Installed it sits right of Update all, as wide and as high
const restartAct = { do: 'open', page: { name: 'confirm', kind: 'restart' } };
const shown = (g) => !g.values.restartNow.hidden;
f = screen('store-restart');
eq(f.labels[9], 'Restart now', 'Apps: Restart now before the cards');
eq([f.items[9].act, screen('system', {}, idle).items.find((it) => it.label === 'Restart head unit').act], [restartAct, restartAct],
    'Restart now opens the confirm step Restart head unit opens');
f = screen('installed-restart');
eq(f.labels.slice(7, 10), ['Restart now', 'Update all (3)', 'Check for updates'], 'Updates: Restart now, Update all, before the rows');
eq(f.items[7].act, restartAct);
eq(f.values.apps.items.filter((i) => toolIds.indexOf(i.id) >= 0).map((i) => i.right).filter((r) => /^chip:/.test(r)), ['chip:Restart pending', 'chip:Not working'],
    'Installed: a row restarting and one not working');
eq([shown(screen('installed')), shown(screen('store'))], [true, true], 'kept while an install runs');
const confirmRestart = (st) => frame(fixture.model({ stack: [{ name: 'main' }, { name: 'confirm', kind: 'restart' }] }, st),
    { textScale: 1, focus: 0, scroll: {} }).values.now.disabled;
eq([confirmRestart(idle), confirmRestart({})], [false, true], 'its confirm step\'s Restart: off while an install runs');
const restarted = Object.assign({}, idle, { components: idle.components.map((c) => Object.assign({}, c, { pendingReboot: false })) });
eq([shown(screen('store-restart', {}, restarted)), shown(screen('installed-restart', {}, restarted))], [false, false],
    'hidden with no restart pending');
eq(shown(screen('installed-restart', {}, { rebooting: true })), false, 'hidden while the unit restarts');
eq(shown(screen('installed-restart', {}, { rebooting: undefined })), false, 'hidden with an updater that cannot restart');
const otherUnit = Object.assign({}, restarted, { components: restarted.components.concat([Object.assign({}, idle.components[0],
    { id: 'gone', compat: 'no', installed: null, status: 'available', pendingReboot: true })]) });
eq(shown(screen('store-restart', {}, otherUnit)), false, 'a row the Store does not list counts for nothing');
// Installed's held rows keep Restart now as drawn
eq([shown(screen('installed-restart', { held: { apps: [], restart: false } })),
    shown(screen('installed-restart', { held: { apps: [], restart: true } }, restarted)),
    shown(screen('installed', { held: { apps: [], restart: true } }, { rebooting: true }))], [false, true, false],
'Installed\'s held rows: Restart now as drawn, while the unit is not restarting');
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
Object.keys(UNITS).forEach((unit) => {
    const p = UNITS[unit];
    const at = (name, stOver) => {
        const s = fixture.screens().find((x) => x[0] === name);
        const m = fixture.model(s[1], Object.assign(fixture.state(), s[2], stOver || {}));
        return frame(m, { textScale: p.scale, focus: -1, scroll: {}, layout: p.layout });
    };
    const item = (g, label) => g.items.find((it) => it.label === label);
    const both = at('installed-restart');
    const st = at('store-restart');
    [[both, 'Installed'], [st, 'Store']].forEach(([g, name]) => {
        const it = item(g, 'Restart now');
        eq(g.items.filter((o) => o !== it && !o.box && overlap(it, o)).map((o) => o.label), [], `${unit} ${name}: Restart now overlaps no other button`);
    });
});

// Leave safe mode on Store: in the deploy tool's safe mode while nothing installs, after the side menu, in Restart now's place
const SAFE = { safeMode: { at: '2026-11-09T10:00:00Z', reason: '4 starts' } };
f = screen('store-safe-mode');
eq([f.labels.slice(9, 10), f.items[9].act, text(screen('home', {}, Object.assign({}, idle, SAFE)), 'subtitle')], [['Leave safe mode'],
    { do: 'safe-mode-off' }, 'Safe mode'], 'Apps in safe mode: Leave safe mode; Home\'s status line says so');
ok(screen('home', {}, Object.assign({}, idle, SAFE)).labels.indexOf('Leave safe mode') >= 0, 'and Home has it too');
eq(f.labels.indexOf('Restart now'), -1, 'Restart now gives it its place');
eq(screen('store-safe-mode', {}, { busy: { id: 'doom', op: 'install', phase: 'download' } }).labels.indexOf('Leave safe mode'), -1,
    'hidden while an install runs');
eq(screen('store-safe-mode', { connected: false }).labels.indexOf('Leave safe mode'), -1, 'hidden without the updater');
eq(screen('store-restart').labels.indexOf('Leave safe mode'), -1, 'none out of safe mode');
eq(['installed', 'usb', 'sources', 'settings'].map((n) => screen(n, {}, SAFE).labels.indexOf('Leave safe mode')), [-1, -1, -1, -1], 'on Home and Apps only');
Object.keys(UNITS).forEach((unit) => {
    const p = UNITS[unit];
    const at = (name) => {
        const s = fixture.screens().find((x) => x[0] === name);
        const m = fixture.model(s[1], Object.assign(fixture.state(), s[2]));
        return frame(m, { textScale: p.scale, focus: -1, scroll: {}, layout: p.layout });
    };
    const g = at('store-safe-mode');
    const it = g.items[9];
    const now = at('store-restart').items.find((o) => o.label === 'Restart now');
    eq([it.label, it.x + it.w, it.y, it.h], ['Leave safe mode', now.x + now.w, now.y, now.h], `${unit} Store: Leave safe mode where Restart now is`);
    eq(g.items.filter((o) => o !== it && !o.box && overlap(it, o)).map((o) => o.label), [], `${unit} Store: Leave safe mode overlaps no other button`);
});

// a source: Remove; the GitHub App's install page while a sign-in does not reach it
f = screen('source');
eq(own(f), ['Remove', 'Back']);
eq([f.values.appQr.text, f.values.panel.hidden], ['', true], 'a source that reads needs no install page');
f = screen('source-install-app');
eq([f.values.appLabel.text, f.values.appQr.text], ['Install on GitHub', 'https://github.com/apps/mgu-store/installations/new']);
eq(screen('source-install-app', {}, { signinApp: null }).values.appQr.text, '', 'none without the App');
eq(screen('source-install-app', {}, { tokens: [] }).values.appQr.text, '', 'none before a sign-in');

// Accounts: Sign in with GitHub only with state.signin; Add token; Add token's status line
eq(own(screen('accounts')), ['robertn', '0badc0de', 'Sign in with GitHub', 'Add token', 'Back']);
eq(own(screen('accounts', {}, { signin: false })), ['robertn', '0badc0de', 'Add token', 'Back']);
eq(screen('accounts').items[3].act, { do: 'add-token' });
f = screen('accounts-token-refused');
eq([text(f, 'status'), f.values.status.color], ['Add token failed: GitHub does not accept this token', '#ffb020']);

// a repo being added: only what it has, then Back; Sign in and Add token while no account reaches it, Try again after a failure
f = screen('pick');
eq(own(f), ['Releases', 'main', 'develop', 'feature/gauges', 'redline', 'Back']);
eq([text(f, 'title'), text(f, 'status')], ['cauliflowermossgrape/idrive7-apps', '']);
eq(f.items[2].act, { do: 'pick', channel: 'branch:develop' });
f = screen('pick-private');
eq(own(f), ['Sign in with GitHub', 'Add token', 'Back']);
eq(text(f, 'status'), 'Not found or private');
eq(text(screen('pick-private', { accountsNote: { text: 'Checking token', error: false },
    pick: { repo: 'someone/private-apps', probe: { status: 'auth-needed' }, tokenNote: true } }), 'status'), 'Checking token',
'Add token pressed on the page: its status there');
eq(text(screen('pick-private', { accountsNote: { text: 'Added octo', error: false } }), 'status'), 'Not found or private',
    'an Add token from elsewhere: not');
eq(screen('pick-private').items[1].act, { do: 'pick-add-token' });
f = screen('pick-offline');
eq([own(f), text(f, 'status')], [['Try again', 'Back'], 'Offline']);
eq(f.items[0].act, { do: 'pick-retry' });
eq(text(screen('pick', { pick: { repo: 'o/r', probe: null } }), 'status'), 'Checking');

// the type page (iDrive 8's text entry): the text, the keyboard's keys in focus order, each pressing what it types
const { typeKey } = require(path.join(__dirname, '..', 'src', 'store_ui.js'));
f = screen('type');
eq([text(f, 'title'), text(f, 'field')], ['Add source', 'robertnisipeanu/mgu-store']);
eq(own(f).slice(0, 11), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'q']);
eq(own(f).slice(-8), ['https://', 'github.com/', '.com', '-', '_', ':', 'OK', 'Back'], 'App Manager 2\'s URL keys, OK, Back');
eq(f.items[0].act, { do: 'key', key: '1' });
ok(own(f).indexOf('#+=') < 0, 'the URL keys have no symbols page');
f = screen('type-token');
eq(text(f, 'field'), '········3c4d', 'a token: its last 4 characters');
ok(own(f).indexOf('Q') >= 0 && own(f).indexOf('q') < 0, 'Shift: capitals');
eq(own(screen('type-symbols')).slice(10, 20), ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'], 'the symbols page');
/* Presses keys by what they show on the page's frame in unit's box; true once its Enter key was pressed. */
function typeOn(unit, page, keys) {
    const p = UNITS[unit];
    let done = false;
    keys.forEach((label) => {
        const items = frame(fixture.model({ tab: 'settings', stack: [{ name: 'main' }, page] }),
            { textScale: p.scale, focus: -1, scroll: {}, layout: p.layout }).items;
        const k = items.find((i) => i.label === label);
        ok(k && k.act.do === 'key', `${unit}: a key ${label} (${items.map((i) => i.label)})`);
        done = typeKey(page, k.act.key) || done;
    });
    return done;
}
Object.keys(UNITS).forEach((unit) => {
    let page = { name: 'type', title: 'Add source', text: '' };
    ok(!typeOn(unit, page, ['github.com/', 'Shift', 'O', 'Shift', '/', 'r', '_', '1', 'Delete', '2']), `${unit}: not done while typing`);
    eq(page.text, 'github.com/O/r_2', `${unit}: URL keys, Shift, Delete`);
    ok(typeOn(unit, page, ['OK']) && page.text === 'github.com/O/r_2', `${unit}: OK gives the text`);
    page = { name: 'type', title: 'Password', text: '', layout: 'text', symbols: true, go: 'Connect' };
    typeOn(unit, page, ['Shift', 'W', 'Shift', 'i', '#+=', '-', '\\', '"', '`', 'abc', 'Space', 'x', 'Delete', '!']);
    eq(page.text, 'Wi-\\"` !', `${unit}: Shift, the symbols page and back, Space, Delete`);
    ok(typeOn(unit, page, ['Connect']), `${unit}: its Enter key says Connect`);
});
// the word keys with their symbols page type every printable ASCII character
const reach = new Set();
[{ shift: false }, { shift: true }, { sym: true }].forEach((o) => own(screen('type-text',
    { stack: [{ name: 'main' }, Object.assign({ name: 'type', layout: 'text', symbols: true, go: 'Connect' }, o)] }))
    .forEach((l) => reach.add(l === 'Space' ? ' ' : l)));
eq(Array.from({ length: 95 }, (x, i) => String.fromCharCode(32 + i)).filter((c) => !reach.has(c)), [], 'ASCII 32 to 126');
const capped = { name: 'type', text: '', max: 3 };
typeOn('iDrive 8', capped, ['a', 'b', 'c', 'd']);
eq(capped.text, 'abc', 'no more than max');
const near = { name: 'type', text: '', max: 10 };
typeOn('iDrive 8', near, ['a', 'github.com/', '.com', 'b']);
eq(near.text, 'a.comb', 'a key that would go past max types nothing');

// Wi-Fi (the uplink's, state.uplink.wifi): Settings' row with its state, only with the uplink's Wi-Fi
f = screen('settings');
eq([rowOf(f, 'wifi').title, rowOf(f, 'wifi').sub], ['Wi-Fi', 'Online · Mario iPhone']);
eq(f.items.find((i) => i.label === 'Wi-Fi').act, { do: 'open', page: { name: 'wifi' } });
ok(screen('settings', {}, { uplink: null }).labels.indexOf('Wi-Fi') < 0, 'no Wi-Fi without the uplink (an updater before 0.8.0)');
ok(screen('settings', {}, { uplink: { device: null, state: 'searching', error: null, preferred: '', wifi: null } }).labels.indexOf('Wi-Fi') < 0,
    'nor with an uplink without Wi-Fi (before 0.7.0, or not on auto)');
// Preferred connection: Settings' row with the group tried first, below Accounts, and only with Wi-Fi (an uplink that takes prefer)
eq([rowOf(f, 'prefer').title, rowOf(f, 'prefer').sub, f.items.find((i) => i.label === 'Preferred connection').act],
    ['Preferred connection', 'Wi-Fi', { do: 'open', page: { name: 'prefer' } }]);
eq(['', 'wifi', 'usb', 'phone'].map((p) => rowOf(screen('settings', {}, { uplink: Object.assign({}, fixture.state().uplink, { preferred: p }) }), 'prefer').sub), ['Automatic', 'Wi-Fi', 'USB', 'Phone']);
ok(['Preferred connection', 'Wi-Fi'].every((l) => screen('settings', {}, { uplink: { device: null, state: 'searching', error: null, preferred: '',
    wifi: null } }).labels.indexOf(l) < 0) && screen('settings', {}, { uplink: null }).labels.indexOf('Preferred connection') < 0,
'no Preferred connection without the uplink, or with one that has no Wi-Fi (before 0.7.0, or not on auto)');
const wifiSub = (w) => screen('settings', {}, { uplink: Object.assign({}, fixture.state().uplink, { wifi: Object.assign({}, fixture.state().uplink.wifi, w) }) })
    .values.pages.items.find((i) => i.id === 'wifi').sub;
eq([{ link: 'connected' }, { link: 'connecting', ssid: 'Cafe' }, { enabled: false, link: 'off', ssid: '' },
    { link: 'unavailable', ssid: '', error: 'wlan1 is in access point mode' },
    { link: 'failed', ssid: '', error: 'wpa_supplicant ended (exit status 1)' }, { link: 'idle', ssid: '', error: 'could not join Cafe' },
    { link: 'idle', ssid: '' }].map(wifiSub),
['Connected · Mario iPhone', 'Connecting · Cafe', 'Not used', 'Unavailable', 'Failed', 'Error', 'Not connected']);
// wireless CarPlay or Android Auto keeps the uplink from searching: said while not joined
eq([{ link: 'idle', ssid: '', paused: 'carplay' }, { link: 'scanning', ssid: '', paused: 'android-auto' },
    { link: 'online', paused: 'carplay' }, { enabled: false, link: 'off', ssid: '', paused: 'carplay' }, { link: 'idle', ssid: '', paused: 'other' }].map(wifiSub),
['Paused for wireless CarPlay', 'Paused for wireless Android Auto', 'Online · Mario iPhone', 'Not used', 'Not connected']);
eq(screen('settings-wifi-paused').values.pages.items.find((i) => i.id === 'wifi').sub, 'Paused for wireless CarPlay');
// the band of the access point joined (mgu-uplink 0.7.5's wifi.freq), only while joined and known
eq([{ freq: 5745 }, { link: 'connected', freq: 2437 }, { freq: 2484 }, { freq: 5180 }, { freq: 5825 }].map(wifiSub),
    ['Online · Mario iPhone · 5 GHz', 'Connected · Mario iPhone · 2.4 GHz', 'Online · Mario iPhone · 2.4 GHz', 'Online · Mario iPhone · 5 GHz',
        'Online · Mario iPhone · 5 GHz']);
eq([{}, { freq: undefined }, { freq: 0 }, { freq: null }, { freq: '5745' }, { freq: 60480 }, { freq: -1 }, { freq: NaN }].map(wifiSub),
    ['Online · Mario iPhone', 'Online · Mario iPhone', 'Online · Mario iPhone', 'Online · Mario iPhone', 'Online · Mario iPhone',
        'Online · Mario iPhone', 'Online · Mario iPhone', 'Online · Mario iPhone'], 'no band without a frequency it knows (an older uplink, a read that failed)');
eq([{ link: 'connecting', ssid: 'Cafe', freq: 5745 }, { link: 'idle', ssid: '', freq: 5745 }, { enabled: false, link: 'off', ssid: '', freq: 5745 },
    { link: 'unavailable', ssid: '', error: 'no Wi-Fi radio (wlan1)', freq: 2437 }, { link: 'idle', ssid: '', paused: 'carplay', freq: 2437 }].map(wifiSub),
['Connecting · Cafe', 'Not connected', 'Not used', 'Unavailable', 'Paused for wireless CarPlay'], 'nor while not joined');
eq(screen('settings', {}, { uplink: { device: { kind: 'usbecm', name: 'HUAWEI' }, state: 'online', error: null, preferred: 'usb', wifi: null } })
    .labels.indexOf('Wi-Fi'), -1, 'a USB uplink without Wi-Fi: no row');
eq(screen('settings', {}, { uplink: Object.assign({}, fixture.state().uplink, { device: { kind: 'usbecm', name: 'HUAWEI' },
    wifi: Object.assign({}, fixture.state().uplink.wifi, { link: 'connected', freq: 5745 }) }) }).values.pages.items.find((i) => i.id === 'wifi').sub,
'Connected · Mario iPhone · 5 GHz', 'joined while a USB stick is the uplink');
eq(screen('settings-wifi-band').values.pages.items.find((i) => i.id === 'wifi').sub, 'Online · Mario iPhone · 5 GHz');
eq(screen('wifi-band').values.networks.items.map((n) => n.sub).slice(0, 2), ['Online · Strong · 2.4 GHz', 'Secured · Strong'],
    'the page: on the joined network\'s row');
eq(screen('wifi').values.networks.items[0].sub, 'Online · Strong', 'the page without a frequency: as before');
f = screen('wifi-paused');
eq([text(f, 'subtitle'), text(f, 'state'), own(f).indexOf('Refresh network') >= 0], ['Paused for wireless Android Auto', 'Not connected', true],
    'paused: the page says so; Scan stays');
// the page: the network joined first, then the scan's, then saved ones out of range; a tap joins a saved or open one and asks a
// secured one's password; a saved one has Forget; Don't use Wi-Fi, Scan
f = screen('wifi');
eq(own(f), ['Allow 5 GHz', 'Forget', 'FRITZ!Box 7590 XY', 'Cafe Free WiFi', 'Telekom_FON', 'Forget', "Don't use Wi-Fi", 'Refresh network', 'Back']);
eq(f.values.networks.items.map((n) => n.sub), ['Online · Strong', 'Secured · Strong', 'Open · Good', 'Open · Weak', 'Saved · not in range']);
eq([text(f, 'subtitle'), text(f, 'state'), text(f, 'info')], ['5 networks', 'Online · Mario iPhone', 'IP 172.20.10.3 · -52 dBm']);
eq([f.items[0].act, f.values.allow5.items[0].right], [{ do: 'wifi-5ghz' }, 'toggle:off'], 'Allow 5 GHz: a switch, off');
eq(f.items.slice(1, 6).map((i) => i.act), [{ do: 'open', page: { name: 'confirm', kind: 'wifi-forget', ssid: 'Mario iPhone' } },
    { do: 'wifi-password', ssid: 'FRITZ!Box 7590 XY' }, { do: 'wifi-join', ssid: 'Cafe Free WiFi' }, { do: 'wifi-join', ssid: 'Telekom_FON' },
    { do: 'open', page: { name: 'confirm', kind: 'wifi-forget', ssid: 'Home' } }]);
eq(f.items.slice(6, 8).map((i) => i.act), [{ do: 'wifi-power' }, { do: 'wifi-scan' }]);
eq(screen('wifi', {}, { uplink: Object.assign({}, fixture.state().uplink, { wifi: Object.assign({}, fixture.state().uplink.wifi,
    { allow5ghz: true }) }) }).values.allow5.items[0].right, 'toggle:on');
eq(screen('wifi', {}, { uplink: Object.assign({}, fixture.state().uplink, { wifi: Object.assign({}, fixture.state().uplink.wifi,
    { allow5ghz: undefined }) }) }).values.allow5.items, [], 'no Allow 5 GHz with an uplink without it (before 0.7.6)');
// joined on 5 GHz to a network without 2.4 GHz: what to do, an iPhone's hotspot by its setting
eq(text(screen('wifi-5ghz-only'), 'note'), 'On the iPhone, turn on Maximize Compatibility');
eq(text(screen('wifi-5ghz-only-ap'), 'note'), 'This network is 5 GHz only: CarPlay audio may drop');
eq(text(screen('wifi'), 'note'), '');
f = screen('wifi-off');
eq([own(f), f.values.networks.empty, text(f, 'state')], [['Use Wi-Fi', 'Back'], 'Not used', 'Not used'],
    'not used: no networks, no Scan, no Allow 5 GHz');
// failed: the reason shown, no Scan
f = screen('wifi', {}, { uplink: Object.assign({}, fixture.state().uplink, { wifi: { enabled: true, link: 'failed', networks: [], saved: [],
    scanning: false, error: 'wpa_supplicant ended (exit status 1) (trying again in 30s)' } }) });
eq([text(f, 'state'), text(f, 'note'), f.values.scan.disabled], ['Failed', 'wpa_supplicant ended (exit status 1) (trying again in 30s)', true]);
// the uplink's state missing (it restarts): waiting, nothing to press but Back
f = screen('wifi', {}, { uplink: null });
eq([text(f, 'state'), f.values.networks.empty, own(f)], ['Waiting', 'Waiting', ['Back']]);
f = screen('wifi-failed');
eq([text(f, 'state'), text(f, 'note')], ['Error', 'could not join "FRITZ!Box 7590 XY" (wrong password, or out of range)']);
eq(f.items[1].act, { do: 'wifi-join', ssid: 'Mario iPhone' }, 'a saved network not joined: a tap joins it');
eq(text(screen('wifi', { uplinkNote: 'needs mgu-uplink 0.7.0 or newer, running' }), 'note'), 'needs mgu-uplink 0.7.0 or newer, running',
    'the updater\'s or uplink\'s refusal');
ok(own(screen('wifi', {}, { uplink: Object.assign({}, fixture.state().uplink, { wifi: Object.assign({}, fixture.state().uplink.wifi,
    { scanning: true }) }) })).indexOf('Refresh network') < 0, 'no Scan while it scans');
// the password: word keys and symbols, Connect only from 8 characters
f = screen('wifi-password');
eq([text(f, 'title'), text(f, 'field'), f.values.field.label], ['FRITZ!Box 7590 XY', '···', 'Password · at least 8 characters']);
ok(own(f).indexOf('Connect') >= 0 && own(f).indexOf('#+=') >= 0, 'word keys with the symbols page, Connect');
const pass = { name: 'type', title: 'FRITZ!Box 7590 XY', text: '', label: 'Password', layout: 'text', symbols: true, go: 'Connect', min: 8, max: 63 };
ok(!typeOn('iDrive 8', pass, ['s', 'e', 'c', 'r', 'e', 't', '1', 'Connect']), 'Connect does nothing under 8 characters');
ok(typeOn('iDrive 8', pass, ['#+=', '!', 'Connect']) && pass.text === 'secret1!', 'then gives the password');
// Forget asks first
f = screen('confirm-wifi-forget');
eq([f.labels, text(f, 'title'), text(f, 'text'), f.items[1].act], [['Cancel', 'Forget'], 'Forget network?', 'Home', { do: 'wifi-forget', ssid: 'Home' }]);
// the preferred connection: Automatic and the uplink's three groups; the preferred one marked, the others a tap away
f = screen('prefer');
eq(own(f), ['Automatic', 'USB', 'Phone', 'Phone over USB', 'Back']);
eq([text(f, 'status'), f.values.list.items[1].right, f.values.list.items[1].sub], ['Online through Wi-Fi', 'chip:Preferred', 'In use']);
eq([f.items[0].act, f.items[2].act], [{ do: 'uplink-prefer', kind: '' }, { do: 'uplink-prefer', kind: 'phone' }]);
f = screen('prefer', {}, { uplink: Object.assign({}, fixture.state().uplink, { device: { kind: 'iphone', name: 'iPhone' }, preferred: 'usb' }) });
eq([text(f, 'status'), f.values.list.items[3].sub, f.values.list.items[2].right], ['Online through Phone', 'In use', 'chip:Preferred']);
// Phone over USB: a switch below the groups, with an uplink and updater that report it (mgu-uplink 0.7.7, mgu-updater 0.8.32)
f = screen('prefer');
eq([f.values.usbPhone.items.map((i) => [i.title, i.right]), f.items[3].act], [[['Phone over USB', 'toggle:on']], { do: 'usb-phone' }]);
eq(screen('prefer', {}, { uplink: Object.assign({}, fixture.state().uplink, { usbPhone: false }) }).values.usbPhone.items[0].right, 'toggle:off');
eq(screen('prefer', {}, { uplink: Object.assign({}, fixture.state().uplink, { usbPhone: undefined }) }).values.usbPhone.items, [],
    'no Phone over USB with an uplink or updater without it');
eq(screen('prefer', {}, { uplink: null }).values.usbPhone.items, [], 'no Phone over USB while the uplink does not run');
eq(ID7.layout.screens.concat(I8.layout.screens)
    .filter((s) => s.name === 'prefer').map((s) => s.components.find((c) => c.name === 'usbPhone').opts.empty), ['', ''],
    'hidden, the row leaves no empty-list text');
// unavailable: the reason shown, no Scan
f = screen('wifi', {}, { uplink: Object.assign({}, fixture.state().uplink, { wifi: { enabled: true, link: 'unavailable', networks: [], saved: [],
    scanning: false, error: 'wlan1 is in access point mode' } }) });
eq([text(f, 'state'), text(f, 'note'), f.values.networks.empty, f.values.scan.disabled, text(f, 'subtitle')],
    ['Unavailable', 'wlan1 is in access point mode', 'Unavailable', true, '']);

// the proxy (an updater from 0.8.27): a row in Settings' access card; its page turns it on or off and sets its address
f = screen('settings');
eq(f.values.pages.items.map((i) => [i.title, i.sub]), [['Wi-Fi', 'Online · Mario iPhone'], ['Install from USB', 'USB STICK'], ['Phone access', 'Off'], ['Sources', '4 sources'], ['System', 'Store 0.7.0'],
    ['Accounts', '2 accounts'], ['Preferred connection', 'Wi-Fi'], ['Proxy', 'Off']]);
eq(f.items.find((i) => i.label === 'Proxy').act, { do: 'open', page: { name: 'proxy' } });
ok(screen('settings', {}, { proxy: undefined }).labels.indexOf('Proxy') < 0, 'no Proxy row with an updater before 0.8.27');
eq(screen('settings-proxy-on').values.pages.items.find((i) => i.id === 'proxy').sub, '192.168.8.1:7891');
eq([screen('proxy-error').values.pages, screen('settings', {}, { proxy: { on: true, kind: 'http', address: '10.0.0.1:3128', error: 'x' } })
    .values.pages.items.find((i) => i.id === 'proxy').sub], [undefined, 'Error']);
f = screen('proxy');
eq([own(f), f.values.rows.items.map((i) => [i.title, i.sub, i.right]), text(f, 'error')],
    [['Proxy', 'Address', 'Back'], [['Proxy', '', 'toggle:off'], ['Address', 'None', 'chevron']], '']);
eq(f.items.slice(0, 2).map((i) => i.act), [{ do: 'proxy-toggle' }, { do: 'proxy-edit' }]);
f = screen('proxy-on');
eq(f.values.rows.items.map((i) => [i.sub, i.right]), [['', 'toggle:on'], ['socks5://192.168.8.1:7891', 'chevron']]);
eq(text(screen('proxy-error'), 'error'), 'proxy 192.168.8.1:7890: connection refused (5 tries)');
eq(text(screen('proxy-on', { proxyNote: 'cannot save the proxy: EROFS' }), 'error'), 'cannot save the proxy: EROFS', 'a refused change');
f = screen('type-proxy');
eq([text(f, 'title'), text(f, 'field')], ['Proxy', 'socks5://192.168.8.1:7891']);

// sign-in, phone, no updater
f = screen('login');
eq([text(f, 'code'), text(f, 'status'), f.values.qr.text], ['WDJB-MJHT', 'Waiting for sign-in', 'https://github.com/login/device']);
eq(own(f), ['Cancel', 'Back']);
f = screen('phone');
eq(own(f), ['Phone access', 'Back']);
ok(/#t=6f1c/.test(f.values.qr.text), 'the access URL as QR code');
eq(screen('offline').values.grid.empty, 'Restart the head unit to finish setup');
eq(text(screen('offline', { tab: 'home' }), 'subtitle'), 'Restart the head unit to finish setup');

// package pictures: components[].icon is drawn from that file
f = screen('owned', {}, { components: [Object.assign(fixture.state().components[1], { icon: '/run/mgu-updater/icons/doom.png' })] });
eq([f.values.grid.items[0].icon, f.icons], ['key:/run/mgu-updater/icons/doom.png', ['/run/mgu-updater/icons/doom.png']]);

console.log(`screens: ${fixture.screens().length} screens in ${Object.keys(UNITS).length} boxes, ${checks} checks pass`);
