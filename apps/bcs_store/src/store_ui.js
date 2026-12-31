'use strict';
const { t: tr, text: textOf } = require('./i18n.js');
const look = require('./bcs_look.js');
/**
 * What the renderer screens (src/store_compact.js) show, from mgu-updater's
 * state: view(model) -> { screen, values: { element: opts } } for the page on
 * top. No I/O, so tools/test_screens.js checks every page offline. Based on
 * IterioDev's App Manager 2 view (mgu-app-store apps/oap-appmanager/
 * javascript/store_ui.js), fed from the
 * updater's components, sources, accounts, sign-in and phone page.
 *
 * model: { st (the updater's state or null), connected, secret (whether the
 * updater secret is there), version (this Store's), stack (pages; the first
 * { name: 'main' }), tab (home, store = Apps, tools, owned = Installed, installed = Updates, usb, sources,
 * settings), filter (all, app, tool; the Apps and Tools tabs set it themselves), note (the Sources status line), login ({ waiting, refusal }),
 * webText (the web-url file), accountsNote ({ text, error }: the Accounts
 * status line), pick (the GitHub repo being added: { repo, probe (the
 * updater's answer, null while it looks), tokenNote (Add token's status
 * belongs on its page) }, or null), uplinkNote (the uplink's refusal of the
 * last Wi-Fi or preferred-connection request), removeNote (the updater's
 * refusal of the last Remove: { id, error, by }, on that component's page), held (the Installed lists'
 * rows to keep in this order: { apps, services } ids, and restart: whether
 * its Restart now shows; or null) }.
 *
 * What a press does rides on the values as `act`: on a button's opts, on
 * each nav, grid and list item, on each filter cell (acts). The acts:
 * { do: 'tab', tab }, { do: 'filter', filter }, { do: 'view', view: 'all' | 'community' (Apps) | 'tools' (Installed) }, { do: 'search' }, { do: 'search-clear' }, { do: 'open', page },
 * { do: 'back' }, { do: 'check' }, { do: 'check-updates' }, { do: 'install', id }, { do: 'update-all' },
 * { do: 'remove', id, tools? }, { do: 'restart' }, { do: 'safe-mode-off' },
 * { do: 'source-remove', id }, { do: 'account-remove', id }, { do: 'add-source' },
 * { do: 'add-token' }, { do: 'sign-in' }, { do: 'sign-in-cancel' }, { do: 'phone' },
 * { do: 'pick', channel }, { do: 'pick-retry' }, { do: 'pick-add-token' }, { do: 'key', key } (typeKey),
 * { do: 'wifi-power' }, { do: 'wifi-5ghz' }, { do: 'wifi-scan' }, { do: 'wifi-join', ssid }, { do: 'wifi-password', ssid },
 * { do: 'wifi-forget', ssid }, { do: 'uplink-prefer', kind }, { do: 'usb-phone' }, { do: 'proxy-toggle' }, { do: 'proxy-edit' },
 * { do: 'look', id } (Settings: a look of src/bcs_look.js).
 *
 * The type page ({ name: 'type', title, text, shift, sym, layout, symbols,
 * go, secret, max, min, label }) is text typed on the drawn keyboard: layout 'url'
 * (URLs and tokens, the default) or 'text' (words; with symbols its '#+='
 * page has every printable ASCII symbol), go the Enter key's text, secret
 * shows only the last 4 characters ('password': none), max the length (300), min the length
 * its Enter key takes, label the text box's caption.
 *
 * The Wi-Fi page (wifi) and the preferred connection (prefer) show the
 * uplink's state (state.uplink: mgu-uplink 0.7.0's status.json through the
 * updater) and are there only with its Wi-Fi.
 *
 * The proxy (state.proxy: { on, kind, address, error }, an updater from
 * 0.8.27) is a row in Settings and its page (proxy): on or off, and its
 * address; model.proxyNote is the refusal of the last change.
 */
const { PHASE, percent, rowAction, statusLine, sourceLabel, sourceState, sourceActions, sourceChannel, sourceAccount,
    tokenLabel, tokenState, tokenSources, accountsState, loginStatus, loginCode, phoneState, phoneAddress, hmiNames,
    notForUnit, removable, requiredAlone, undoable, setupable, pickOptions, probeStatus, removeRefusal, sourceNames, listed, startPending } = require('./store_view.js');

const GREEN = '#27e1c1';
const BLUE = '#e4002b';
const AMBER = '#ffb020';
const RED = '#ff5a5f';
const TEAL = '#a5edff';
const DIM = 'dim';
const PALETTE = [['#159dff', '#114c90'], ['#ff4b55', '#a8101c'], ['#ffc24d', '#c77700'], ['#5fb4ff', '#1f5fd0'],
    ['#b48cff', '#6a3fd0'], ['#36e0c0', '#118c78'], ['#5be38e', '#1f9a52'], ['#ff8a4c', '#c4501a']];
// BCS Store's own words (Tools, Updates, System, Install now, Update now, No WiFi, ...) are English; the rest of the labels keep the
// upstream translations (locales/).
// Sources is a page of Settings now (its own tab id keeps its pages together; the nav highlights Settings there)
// (installed is Updates and owned is Installed: the ids are older than the names; USB, like Sources, opens from Settings)
const TABS = ['home', 'store', 'tools', 'owned', 'installed', 'news', 'settings'];
const UPD = 'upd';              // an update's colour, the look's own (src/kit_themes.js)
const FILTERS = ['all', 'app', 'tool'];

const size = (b) => (!b ? '' : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
function colors(id) {           // a steady colour per component for its letter tile
    let h = 0;
    for (const ch of String(id)) {
        h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    }
    return PALETTE[h % PALETTE.length].join(',');
}
const plural = (n, word) => tr(`{0} ${word}${n === 1 ? '' : 's'}`, n);
// BCS's own sources (never shown in the Sources list: their GitHub links stay off the screen); bcs_store itself is
// always treated as ours even from a source row that isn't one of these (compsOf's own() below handles that case).
// bcs-asia/bcs-apps is matched as a bare repo name too, even though 3.4.31 no longer adds it that way: a car updating from
// 3.4.30-3.4.31 can still have that leftover github source until store.js's retirement cleanup removes it.
const { FEATURED, OTA_URL } = require('./bcs_config.js');
const isOta = (src) => !!OTA_URL && !!src && String(src.label || '') === OTA_URL;     // 3.7.0: BCS's own server
const BCS_OWN_SOURCE = /^bcs-asia\/(app-store|bcs-apps)$/i;
// 3.4.31: BCS YouTube (bcs-asia/bcs-apps) is added as a direct release-asset URL, one per head unit, so it is matched by
// its URL (any head unit's tag) too - see store.js's BCS_SOURCES.
const BCS_OWN_URL = /^https:\/\/github\.com\/bcs-asia\/bcs-apps\/releases\/download\//i;
const isBcsSource = (src) => !!src && (BCS_OWN_SOURCE.test(String(src.label || src.repo || '')) || BCS_OWN_URL.test(String(src.label || '')) || isOta(src));
// 3.4.62: BCS STORE DEV, the test build that installs beside BCS STORE as an app of its own. Only BCS's own test source has it
// (bcs-asia/developers; on BCS's test car, never on a customer's), and only from there is it offered.
const WHICH = require('./bcs_id.js');
const DEV_ID = 'bcs_store_dev';
const isDevSource = (src) => !!src && /^bcs-asia\/developers$/i.test(String(src.label || src.repo || ''));
const isTool = (c) => c.kind !== 'app';
/* The version a row would install: a branch's new commit, else its version. */
const target = (c) => (c.revision && c.version === c.installed ? c.revision : c.version);

const rawComps = (m) => (m.connected && m.st && Array.isArray(m.st.components) ? m.st.components : []);
/* The components the Store lists (store_view.js listed). */
function compsOf(m) {
    // BCS Store is offered only from the BCS-Asia repository, not from another source's copy of it (the retired bcs-develop), or from a USB
    // stick (a stick marked as a copy of the BCS-Asia repository is that repository's row, with the stick as its source)
    const own = (c) => {
        // (another source's copy beside an installed one has the row id bcs_store@<source>, and bcs_store as listedId)
        const id = c.listedId || c.id;
        if (id !== 'bcs_store' && id !== DEV_ID) {
            return true;
        }
        const src = (sources(m) || []).find((x) => x.id === c.source);
        if (id === DEV_ID) {
            return !!c.installed || isDevSource(src) || isOta(src);
        }
        return !src || !!src.usb || isBcsSource(src);
    };
    return rawComps(m).filter(listed).filter(own);
}
// one model is read many times while a screen is built (a row's title, the status line, the tiles): the list is made once per model
const compsMemo = new WeakMap();
function comps(m) {
    let list = m && typeof m === 'object' ? compsMemo.get(m) : null;
    if (!list) {
        list = compsOf(m);
        if (m && typeof m === 'object') {
            compsMemo.set(m, list);
        }
    }
    return list;
}
/* Its title, with its source's name where another listed row has the same title (two sources' DOOM). */
const namerMemo = new WeakMap();
function namerOf(m) {
    let f = namerMemo.get(m);
    if (!f) {
        const rows = comps(m);
        const name = sourceNames(rows, sources(m));
        const inList = new Set(rows);
        const count = new Map();
        rows.forEach((o) => count.set(o.title, (count.get(o.title) || 0) + 1));
        f = (c) => {
            const n = name(c);
            const same = count.get(c.title) || 0;
            return n && (inList.has(c) ? same > 1 : same > 0) ? `${c.title} (${n})` : c.title;
        };
        namerMemo.set(m, f);
    }
    return f;
}
function named(m, c) {
    if (c.id === 'bcs_store') {
        return 'BCS STORE';     // never with its source's name behind it
    }
    if (c.id === DEV_ID) {
        return 'BCS STORE DEV';
    }
    return namerOf(m)(c);
}
/* A component's page: its row, else (its row's id changed with an install)
 * the row of the same source and listed id, else (its source turned to a
 * stick copying it, or back) the row of its id. */
const pageOf = (c) => ({ name: 'app', id: c.id, source: c.source, listed: c.listedId || c.id });
function rowOf(m, page) {
    // a stick that copies a source offers its rows in turn with it
    const usb = (id) => (sources(m) || []).some((s) => s.id === id && s.usb);
    // a component removed on its page stays there, though no longer listed
    const all = comps(m).concat(rawComps(m).filter((c) => !listed(c)));
    return all.find((c) => c.id === page.id && (!page.source || c.source === page.source)) ||
        all.find((c) => page.source && c.source === page.source && (c.listedId || c.id) === page.listed) ||
        all.find((c) => c.id === page.id && (usb(c.source) || usb(page.source))) || null;
}
function sources(m) {
    return m.connected && m.st && Array.isArray(m.st.sources) ? m.st.sources : null;
}
/* Why a component failed, in the updater's own words: only on BCS's own test car (it reads bcs-asia/developers); a
 * customer's car says only that it failed. */
function failure(m, c, mine) {
    return c.error && !mine && (sources(m) || []).some((s) => /^bcs-asia\/developers$/i.test(String(s.label || s.repo || '')))
        ? String(c.error).replace(/\s+/g, ' ').slice(0, 160) : '';
}
// What the Sources screen shows: every source but BCS's own (added or kept working the same, just never listed
// or counted there, so their GitHub links stay off a screen a customer can open).
function visibleSources(m) {
    const srcs = sources(m);
    return srcs ? srcs.filter((s) => !isBcsSource(s)) : srcs;
}
function tokens(m) {
    return m.connected && m.st && Array.isArray(m.st.tokens) ? m.st.tokens : null;
}
function find(list, id) {
    return (list || []).find((x) => x.id === id) || null;
}
const busyOf = (m) => (m.connected && m.st ? m.st.busy : null);

/* Restart head unit is offered while nothing installs or waits, the updater
 * is there and not restarting the unit (one before 0.1.4 reports no
 * rebooting). */
function canRestart(m) {
    const st = m.st;
    return !!(m.connected && st && !st.busy && st.rebooting === false && !comps(m).some((c) => c.queued));
}

/* Restart now on Store and Installed while a listed component waits for a
 * restart (an installed tool, or an iDrive 8 app change queued for the next
 * start) and the updater can restart the unit: it opens Restart head unit's
 * confirm step. It stays while an install runs, so the rows after it keep
 * their place (the focus is their index). keep: shown or not as drawn
 * (Installed's held rows). */
function restartNow(m, keep) {
    return m.connected && m.st && m.st.rebooting === false && (typeof keep === 'boolean' ? keep : comps(m).some((c) => c.pendingReboot))
        ? button(tr("Restart now"), { do: 'open', page: { name: 'confirm', kind: 'restart' } }, { vicon: 'refresh', style: 'primary', color: BLUE })
        : hidden;
}

/* Leave safe mode on Store while the deploy tool's safe mode keeps our
 * tools off and nothing installs (the widget start screen's rule); Restart
 * now gives it its place meanwhile. */
function safeModeOff(m) {
    return m.connected && m.st && m.st.safeMode && !m.st.busy
        ? button(tr("Leave safe mode"), { do: 'safe-mode-off' }, { vicon: 'unlock', style: 'primary', color: BLUE })
        : hidden;
}

/* Why the last restart failed or was refused, beside Restart head unit. */
function restartFailed(m) {
    if (m.setupNote) {
        return m.setupNote;
    }
    const st = m.connected ? m.st : null;
    return st && st.rebootError && !st.busy ? tr("Restart failed: {0}", st.rebootError) : null;
}

/* The icon fields of a component: its picture (components[].icon, a file
 * the Store reads), else a letter tile; tools round. */
function iconOf(c) {
    return { icon: c.icon ? `key:${c.icon}` : '', vicon: '', letter: String(c.title || c.id || '?')[0], kind: isTool(c) ? 'service' : 'app',
        colors: colors(c.id), tint: tintOf(c.id), badge: '', progress: -1 };
}
/* The colour an app's picture stands on: BCS's apps have their own, others a steady quiet one. A test build has its app's. */
const TINTS = { bcs_nav: '#0c3b2b', bcs_youtube: '#4a0d14', bcs_store: '#0b2d55', bcs_sound: '#3a3f78', bcs_browser: '#14597a', bcs_cluster_theme: '#7a2a1c' };
const QUIET = ['#3a3f78', '#14597a', '#6b3526', '#4b515a', '#2f4a48', '#54482a', '#4a3354', '#2c4660'];
const baseId = (id) => String(id || '').replace(/_dev$/, '').replace(/8$/, '');
function tintOf(id) {
    let h = 0;
    for (const ch of String(id)) {
        h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    }
    return TINTS[baseId(id)] || QUIET[h % QUIET.length];
}
/* One line about it: BCS's own words for its apps, else the first sentence of the description. */
const LINES = { bcs_nav: 'Phone maps on the cluster and HUD', bcs_youtube: 'YouTube for your BMW screen', bcs_cluster_theme: 'Premium cluster themes, each with its own HUD', bcs_store: 'This Store' };
/* What its page says about it, where BCS has better words than the package's description (which other Stores show): the page has five lines, about 200 letters. */
const ABOUT = { bcs_cluster_theme: 'Transform your iDrive 7 cluster with premium themes, each with its own animations and matching HUD gauges. '
    + 'BCS NAV map, music, tyres and G-force on the BC button. Six-month licence included. Not a BMW product.' };
function lineOf(c) {
    return LINES[baseId(c.id)] || String(c.description || '').split(/\.\s|\n/)[0].replace(/\.$/, '').slice(0, 120);
}

/* A tile's second line, its colour, badge and progress. */
function tileState(c, busy) {
    if (busy && busy.id === c.id) {
        const p = busy.phase === 'download' ? percent(busy) : -1;
        return { sub: p >= 0 ? tr("Downloading {0} %", p) : tr(PHASE[busy.phase] || 'Installing'), subColor: BLUE, badge: '',
            progress: p >= 0 ? p / 100 : 1 };
    }
    if (c.queued) {
        return { sub: tr("Waiting"), subColor: AMBER, badge: 'queued', progress: -1 };
    }
    if (notForUnit(c)) {
        return { sub: tr("Not for this head unit"), subColor: AMBER, badge: c.installed ? 'installed' : '', progress: -1 };
    }
    if (c.blocked) {
        return c.installed ? { sub: tr("Installed"), subColor: GREEN, badge: 'installed', progress: -1 }
            : { sub: tr("Not installable"), subColor: AMBER, badge: '', progress: -1 };
    }
    if (c.error) {
        return { sub: tr("Failed"), subColor: RED, badge: '', progress: -1 };
    }
    if (startPending(c)) {
        return { sub: tr("Restart pending"), subColor: AMBER, badge: c.installed ? 'installed' : '', progress: -1 };
    }
    if (c.status === 'update') {
        return { sub: tr("Update {0}", target(c)), subColor: UPD, badge: 'update', progress: -1 };
    }
    if (c.installed && c.repair) {
        return { sub: tr("Not working"), subColor: AMBER, badge: 'installed', progress: -1 };
    }
    if (setupable(c, busy)) {
        return { sub: tr("Needs setup"), subColor: AMBER, badge: 'installed', progress: -1 };
    }
    if (c.status === 'available') {
        return { sub: [c.version, size(c.size)].filter(Boolean).join(' · '), subColor: DIM, badge: '', progress: -1 };
    }
    if (c.pendingReboot) {
        return { sub: tr("Restart pending"), subColor: AMBER, badge: 'installed', progress: -1 };
    }
    return { sub: tr("Installed"), subColor: GREEN, badge: 'installed', progress: -1 };
}

/* Whether something runs or waits on the component, as tileState tells it:
 * its install or removal, a queued one, a failure, a restart pending, an
 * update, or its setup. */
function pending(c, busy) {
    if ((busy && busy.id === c.id) || c.queued) {
        return true;
    }
    return !notForUnit(c) && !c.blocked && !!(c.error || startPending(c) || c.status === 'update' || c.pendingReboot || setupable(c, busy));
}

/* A card: no source line (two sources' DOOM tell themselves apart in the title, as the status line does). */
function tile(m, c, busy) {
    const t = Object.assign(iconOf(c), { id: c.id, title: named(m, c), src: '', act: { do: 'open', page: pageOf(c) } }, tileState(c, busy));
    // Install now / Update now on the card, where the component can be installed or updated (the Updates list's press)
    if (rowAction(c, busy) === 'install') {
        t.btn = c.error ? tr("Try again") : c.status === 'update' ? tr("Update") : tr("Install");
        t.btnAct = { do: 'install', id: c.id };
    }
    // the head units it supports (none stated: both); shown in the state's place while there is no state to tell (idle)
    t.hmi = hmiNames(c.mguHmi && c.mguHmi.length ? c.mguHmi : ['ID7', 'ID8']);
    t.tag = lineOf(c);
    t.idle = c.status === 'available' && t.sub === [c.version, size(c.size)].filter(Boolean).join(' · ');
    return t;
}

function nav(m, sel) {
    const updates = comps(m).filter((c) => c.status === 'update' && !notForUnit(c) && !c.blocked && !startPending(c)).length;
    const usbIds = (sources(m) || []).filter((s) => s.usb).map((s) => s.id);
    const usbNew = comps(m).filter((c) => usbIds.indexOf(c.source) >= 0 && (c.status === 'available' || c.status === 'update') &&
        !notForUnit(c) && !c.blocked && !startPending(c)).length;
    const fresh = m.news ? m.news.unseen : 0;       // announcements not opened yet
    return { sel, items: [['Home', 'home', ''], [tr("Apps"), 'grid', ''], ["Tools", 'wrench', ''], [tr("Installed"), 'done', ''],
        ["Updates", 'check', updates || ''], ['News', 'display', fresh || ''], [tr("Settings"), 'gear', usbNew || '']]
        .map(([label, vicon, badge], i) => ({ id: TABS[i], label, vicon, badge: String(badge), act: { do: 'tab', tab: TABS[i] } })) };
}

const hidden = { hidden: true };
const button = (text, act, extra) => Object.assign({ hidden: false, disabled: false, text, act, vicon: '' }, extra);

/* ---- the tabs ---- */

/* The Wi-Fi chip at the top right: the signal-strength icon with how strong it is while online (bars by the uplink's signal,
 * dBm; all four when it reports none), "No WiFi" with empty bars otherwise. Never a "Checking". */
function wifiChip(m) {
    if (!(m.connected && m.st && m.st.online)) {
        return [{ text: "No WiFi", color: AMBER, bars: 0 }];     // (the header draws it as an icon and the word)
    }
    const w = wifiOf(m);
    const dbm = w && typeof w.signal === 'number' ? w.signal : null;
    const bars = dbm === null ? 4 : dbm >= -55 ? 4 : dbm >= -65 ? 3 : dbm >= -75 ? 2 : 1;
    return [{ text: bars >= 3 ? tr("Strong") : bars === 2 ? tr("Good") : tr("Weak"), color: bars >= 3 ? GREEN : bars === 2 ? BLUE : AMBER, bars }];
}

const PAGE = 12;       // tiles shown at first, and added each time the list is scrolled to its end

/* The Apps tab (kind 'app') and the Tools tab (kind 'tool'): the cards of one kind, BCS Store first, then BCS's own apps. */
/* The search (m.query, typed on the speller / drawn keyboard): every word of it is in the app's name, its description or its source
 * (owner/repo). Returns the kind of the match - 'name', 'description' or 'source' - or '' for none. */
function searchMatch(m, c, terms, byId) {
    const lower = (v) => String(v || '').toLowerCase();
    const s = byId.get(c.source);
    const name = lower(`${c.title} ${c.id}`);
    const desc = lower(`${c.description} ${textOf(c, 'description')} ${textOf(c, 'title')}`);
    // a BCS source's own label/repo never matches here, so a search can't surface its hidden GitHub link as "found in: source"
    const src = lower(s && !isBcsSource(s) ? `${sourceLabel(s)} ${s.repo || ''} ${s.label || ''}` : '');
    const has = (hay) => terms.every((t) => hay.indexOf(t) >= 0);
    if (has(name)) {
        return 'name';
    }
    if (has(desc)) {
        return 'description';
    }
    if (has(src)) {
        return 'source';
    }
    // the words spread over the three ("waze hud jus"): the name or the source, whichever carries the first word
    return has(`${name} ${desc} ${src}`) ? (src.indexOf(terms[0]) >= 0 && name.indexOf(terms[0]) < 0 ? 'source' : 'name') : '';
}

/* BCS's own components: from a BCS source, the test car's (bcs-asia/developers) with them. */
function ownRows(m) {
    const ids = new Set((sources(m) || []).filter((s) => isBcsSource(s) || /^bcs-asia\/developers$/i.test(String(s.label || s.repo || ''))).map((s) => s.id));
    return (c) => c.id === 'bcs_store' || c.id === 'bcs_store_dev' || ids.has(c.source);
}
/* The Apps page's cards: every app, installed or not, each with its state; BCS's own or the community's (3.6.3: until then an installed one left the page). */
function offered(m, community) {
    const own = ownRows(m);
    return comps(m).filter((c) => !isTool(c) && own(c) === !community);
}
/* BCS STORE DEV only: why the test source's apps are not there ('' when they are). */
function devTrouble(m) {
    if (!WHICH.DEV || !m.connected || !sources(m)) {
        return '';
    }
    const src = sources(m).find(isDevSource);
    if (!src) {
        return 'DEV source missing: add bcs-asia/developers in Settings';
    }
    return src.status === 'error' || src.status === 'auth-needed' ? 'DEV source not read: check its token in Settings' : '';
}
/* The status line (or the running install) beside a page's title. */
function headLine(m) {
    const busy = busyOf(m);
    const row_ = busy && find(comps(m), busy.id);
    if (row_) {
        return { text: `${busy.phase === 'download' ? tr("Downloading {0} %", percent(busy)) : tr(PHASE[busy.phase] || 'Installing')} · ${named(m, row_)}`, color: BLUE };
    }
    // the status line names a row as the tiles tell it apart
    const st = m.st && Object.assign({}, m.st, { components: m.st.components.map((c) => (listed(c) ? Object.assign({}, c, { title: named(m, c) }) : c)) });
    return { text: m.connected ? statusLine(st, true, m.secret) : statusLine(null, false, m.secret), color: DIM };
}
const restarts = (m) => ({ safeModeOff: safeModeOff(m), restartNow: safeModeOff(m).hidden ? restartNow(m) : hidden });
const isUpdate = (c) => c.status === 'update' && !notForUnit(c) && !c.blocked && !startPending(c);
/* A page's half of two (viewAll, viewInstalled: the switch's two buttons). */
const half = (text, view, on) => button(text, { do: 'view', view }, { style: on ? 'segOn' : 'seg' });

/* Home: a banner for one of BCS's apps, the updates that wait, the latest news, and a row of apps. */
function homeView(m) {
    const busy = busyOf(m);
    const own = ownRows(m);
    const apps = comps(m).filter((c) => !isTool(c) && baseId(c.id) !== 'bcs_store');
    // the banner: the first of FEATURED (bcs_config.js) that is offered here, else the first of BCS's apps not installed yet, else its first
    const mine = apps.filter(own);
    const star = FEATURED.map((id) => mine.find((c) => baseId(c.id) === id && !notForUnit(c))).find(Boolean) || mine.find((c) => !c.installed && !notForUnit(c)) || mine[0] || apps[0] || comps(m).find((c) => !isTool(c)) || null;
    const due = comps(m).filter(isUpdate);
    const crowded = !safeModeOff(m).hidden || !restartNow(m).hidden;
    const it = m.news && m.news.latest;
    const rest = apps.filter((c) => c !== star).sort((a, b) => (own(b) ? 1 : 0) - (own(a) ? 1 : 0));
    return Object.assign({
        title: { text: 'Home' },
        subtitle: headLine(m),
        online: { items: wifiChip(m) },
        search: m.connected && !crowded ? button('', { do: 'search' }, { vicon: 'search', style: 'round' }) : hidden,
        hero: star ? { app: Object.assign(iconOf(star), { title: star.title }), title: named(m, star), art: baseId(star.id) === 'bcs_nav' ? 'map' : '',
            tag: baseId(star.id) === 'bcs_nav' ? "Your phone's map on the cluster and head-up display." : lineOf(star), btn: 'View app', act: { do: 'open', page: pageOf(star) } }
            : { app: { letter: 'B', kind: 'app', colors: '#2c7fc4,#0b4a7e', tint: '#0b2d55' }, title: 'BCS Store', tag: headLine(m).text, btn: '', act: null },
        homeUpdates: { count: due.length, title: due.length ? (due.length === 1 ? 'Update ready' : 'Updates ready') : 'All up to date',
            sub: due.length ? due.map((c) => named(m, c)).join(', ') : 'Nothing to install', act: { do: 'tab', tab: 'installed' } },
        homeNews: { src: it ? it.src || '' : '', title: it ? it.title : 'News', fresh: !!(m.news && m.news.unseen), act: { do: 'tab', tab: 'news' } },
        homeApps: { items: rest.slice(0, 6).map((c) => Object.assign(tile(m, c, busy), { btn: '', btnAct: null })), empty: '' }
    }, restarts(m));
}

const terms_ = (m) => !!(m.connected && String(m.query || '').trim());

/* The Apps tab (kind 'app'): every app, as large cards, BCS's or the community's; a search's finds, of every kind, as a
 * list. The Tools tab (kind 'tool'): every head-unit tool. */
function storeView(m, kind) {
    const busy = busyOf(m);
    const tool = kind === 'tool';
    const community = !tool && m.view === 'community';
    const own = ownRows(m);
    // the Store's own card comes last on Apps: the apps people came for are on the first screen (a search finds it first)
    const rank = (c) => (baseId(c.id) === 'bcs_store' ? (terms_(m) ? 0 : 3) : own(c) ? (WHICH.DEV && /_dev$/.test(c.id) ? 0.5 : 1) : 2);
    const trouble = tool || terms_(m) ? '' : devTrouble(m);
    const query = !tool && m.connected ? String(m.query || '').trim() : '';
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const full = (terms.length ? comps(m) : tool ? comps(m).filter(isTool) : offered(m, community)).slice().sort((a, b) => rank(a) - rank(b));
    // the list shows its first PAGE tiles; the rest, and the sources still to load, come as it is scrolled to its end (a ring after the last)
    const limit = Math.max(PAGE, (m.limit && m.limit[tool ? 'tool' : 'app']) | 0);
    // a search shows every match (no paging, no ring); each row says where it matched when that is not its name
    const how = new Map();
    let list = full.slice(0, limit);
    if (terms.length) {
        const byId = new Map((sources(m) || []).map((s) => [s.id, s]));
        list = full.filter((c) => { const k = searchMatch(m, c, terms, byId); if (k) { how.set(c, k); } return !!k; });
    }
    // sources still to load are the community's (BCS's come first): the ring is on its page and on Tools
    const more = !terms.length && m.connected && (full.length > list.length || ((tool || community) && !!(m.more && (m.more.pending > 0 || m.more.loading))));
    const crowded = !safeModeOff(m).hidden || !restartNow(m).hidden;
    const v = Object.assign({
        title: { text: tool ? "Tools" : tr("Apps") },
        // (Leave safe mode's button takes its place on Apps, whose header has the two halves too; it is on Home)
        subtitle: terms.length ? { text: tr("{0} found", list.length), color: DIM } : !tool && (!m.connected || !safeModeOff(m).hidden) ? { text: '' } : trouble ? { text: trouble, color: AMBER } : headLine(m),
        online: { items: wifiChip(m) },
        grid: { items: list.map((c) => { const t = tile(m, c, busy); const k = how.get(c); if (k === 'description') { t.tag = `${tr("Description")} · ${t.tag}`; } else if (k === 'source') { t.tag = sourceLabel((sources(m) || []).find((x) => x.id === c.source) || {}); } return t; }),
            more, moreAct: more ? { do: 'load-more', kind } : null, loading: more && !!(m.more && m.more.loading), spin: m.more ? m.more.spin | 0 : 0,
            empty: !m.connected ? (tool ? '' : headLine(m).text) : terms.length || tool || community ? tr("Nothing here")
                // without the updater's key BCS's apps cannot be listed: what to do
                : m.secret === false ? tr("Restart the head unit to finish setup") : tr("Nothing here") }
    }, restarts(m));
    if (!tool) {
        // Search types the words (the speller / drawn keyboard); with a search on, its button shows the words and clears them
        v.search = m.connected && !crowded ? (terms.length ? button(query.length > 14 ? query.slice(0, 13) + '…' : query, { do: 'search-clear' }, { vicon: 'close', style: 'primary', color: BLUE })
            : button(tr("Search"), { do: 'search' }, { vicon: 'search', style: 'outline', color: BLUE })) : hidden;
        v.viewAll = m.connected ? half('Made by BCS', 'all', !community && !terms.length) : hidden;
        v.viewInstalled = m.connected ? half('Community', 'community', community && !terms.length) : hidden;
        v.segBack = { hidden: !m.connected };
        v.found = terms.length > 0;
    }
    return v;
}

/* The Installed tab: everything on the car, its apps or its tools; what something runs or waits on comes first. */
function ownedView(m) {
    const busy = busyOf(m);
    // another Store on the car is not shown (3.5.11), as it is not offered
    const all = rawComps(m).filter((c) => c.installed && c.id !== 'robertn_store' && (c.id !== 'bcs_store' || comps(m).indexOf(c) >= 0) && !notListedCopy(m, c));
    const tools = m.view === 'tools';
    const mine = all.filter((c) => isTool(c) === tools);
    const list = mine.filter((c) => pending(c, busy)).concat(mine.filter((c) => !pending(c, busy)));
    const count = (t) => all.filter((c) => isTool(c) === t).length;
    return {
        title: { text: tr("Installed") },
        subtitle: headLine(m),
        online: { items: wifiChip(m) },
        restartNow: restartNow(m),
        viewAll: m.connected ? half(plural(count(false), 'app'), 'all', !tools) : hidden,
        viewInstalled: m.connected ? half(plural(count(true), 'tool'), 'tools', tools) : hidden,
        segBack: { hidden: !m.connected },
        grid: { items: list.map((c) => { const t = tile(m, c, busy); t.tag = c.status === 'update' ? `${c.installed} → ${target(c)}` : tr("Version {0}", c.installed); t.idle = true; return t; }),
            empty: !m.connected ? '' : tools ? 'No tools installed' : tr("No apps installed") }
    };
}
/* A second row of an installed component (another source lists it too) that the Store does not list. */
const notListedCopy = (m, c) => comps(m).indexOf(c) < 0 && rawComps(m).some((o) => o !== c && o.id === c.id && comps(m).indexOf(o) >= 0);

function installedView(m) {
    const busy = busyOf(m);
    // the ones something runs or waits on first, each part in the catalog's order; the rows held (m.held) where they were drawn
    const installed = comps(m).filter((c) => c.installed);
    const all = installed.filter((c) => pending(c, busy)).concat(installed.filter((c) => !pending(c, busy)));
    const keep = (list, ids) => (!ids ? list : list.filter((c) => ids.indexOf(c.id) >= 0).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        .concat(list.filter((c) => ids.indexOf(c.id) < 0)));
    // only what has an update (or something running on it), not everything installed
    const due = (c) => (c.status === 'update' && !notForUnit(c) && !c.blocked) || (c.installed && c.repair) || pending(c, busy);
    const rows = keep(all.filter(due), m.held && m.held.apps);
    const updates = all.filter((c) => c.status === 'update' && rowAction(c, busy) === 'install');
    const name = sourceNames(all, sources(m));
    const own = ownRows(m);
    const item = (c) => {
        const s = tileState(c, busy);
        const up = c.status === 'update' && s.badge === 'update';
        const open = { do: 'open', page: pageOf(c) };
        return Object.assign(iconOf(c), { id: c.id, title: named(m, c), act: open,
            sub: [up ? `${c.installed} → ${target(c)}` : `${c.installed}${isTool(c) ? tr(' · tool') : ''}`, own(c) ? '' : name(c)].filter(Boolean).join(' · '), subColor: DIM,
            right: up ? 'chip:' + tr('Update') : s.sub !== tr("Installed") ? `chip:${s.sub}` : 'chevron', chipColor: up ? 'text' : s.subColor,
            chipAct: up ? { do: 'install', id: c.id } : null });
    };
    return {
        title: { text: "Updates" },
        subtitle: headLine(m),
        online: { items: wifiChip(m) },
        updates: { count: updates.length, title: updates.length ? (updates.length === 1 ? 'Update ready' : 'Updates ready') : 'All up to date', tall: true,
            sub: updates.length ? 'Stay online until they finish.' : 'New versions appear here by themselves.', act: null },
        updateAll: updates.length ? button(tr("Update all ({0})", updates.length), { do: 'update-all' }, { vicon: 'arrowDown', style: 'primary', color: BLUE }) : hidden,
        // one press asks the updater to check every source (updates and the announcements together); greyed while it runs
        checkUpdates: m.connected ? button(m.checking ? tr("Checking") : tr("Check for updates"), { do: 'check-updates' }, { vicon: 'refresh', style: 'outline', color: BLUE, disabled: !!m.checking }) : hidden,
        apps: { items: rows.map(item), empty: '' },
        restartNow: restartNow(m, m.held ? m.held.restart : undefined)
    };
}

function usbView(m) {
    const busy = busyOf(m);
    const usb = (sources(m) || []).filter((s) => s.usb);
    const ids = usb.map((s) => s.id);
    const list = comps(m).filter((c) => ids.indexOf(c.source) >= 0);
    const name = sourceNames(list, sources(m));
    return {
        title: { text: 'USB' },
        back: button('', { do: 'tab', tab: 'settings' }, { vicon: 'back', style: 'round', color: '#f4f7fb' }),
        subtitle: { text: usb.length ? `${usb.map(sourceLabel).join(', ')} · ${plural(list.length, 'package')}` : '' },
        grid: { items: list.map((c) => tile(m, c, busy)), empty: usb.length ? tr("Nothing here") : tr("No USB stick") }
    };
}

function sourceRow(s) {
    const status = sourceState(s);
    const bad = [tr("Sign in"), tr("Error"), tr("Offline")].indexOf(status) >= 0;
    const line = [sourceChannel(s), sourceAccount(s), typeof s.components === 'number' ? plural(s.components, 'component') : '']
        .filter(Boolean).join(' · ');
    return { id: s.id, title: sourceLabel(s), sub: bad || status === tr("Checking") ? status : line || status,
        subColor: bad ? AMBER : status === tr("Checking") ? BLUE : DIM, plain: true,
        vicon: bad ? 'warning' : s.usb ? 'usb' : s.auth ? 'lock' : 'unlock', iconColor: bad ? AMBER : GREEN,
        right: 'chevron', act: { do: 'open', page: { name: 'source', id: s.id } } };
}

/* The Sources tab: every source but BCS's own, and Add source. */
function sourcesView(m) {
    const srcs = visibleSources(m);
    const note = m.note || restartFailed(m) || '';
    return {
        note: { text: note },
        subtitle: { text: srcs && !note ? plural(srcs.length, 'source') : '' },      // the note stands in the same place
        repos: srcs ? { items: srcs.map(sourceRow), empty: tr("None") } : { items: [], empty: '' },
        back: button('', { do: 'tab', tab: 'settings' }, { vicon: 'back', style: 'round', color: '#f4f7fb' }),
        addRepo: srcs ? button(tr("Add source"), { do: 'add-source' }, { vicon: 'plus', style: 'tinted', color: BLUE }) : hidden,
        refresh: m.connected ? button(m.st && m.st.catalog && m.st.catalog.checking ? "Refreshing" : "Refresh", { do: 'check' }, { vicon: 'refresh', style: 'tinted', color: BLUE }) : hidden
    };
}

/* The Settings tab: the looks to choose from, and a tile per page. */
function settingsView(m) {
    const st = m.st;
    const toks = tokens(m);
    const web = m.connected && st && st.web && typeof st.web === 'object' ? st.web : null;
    const rows = [];
    const row = (id, title, sub, vicon, extra) => rows.push(Object.assign({ id, title, sub, vicon, act: { do: 'open', page: { name: id } } }, extra || {}));
    const w = wifiOf(m);
    if (w) {
        const s = wifiState(w);
        row('wifi', 'Wi-Fi', pausedLine(w) || [s[0], bandOf(w)].filter(Boolean).join(' · '), 'wifi', { subColor: pausedLine(w) || s[1] !== AMBER ? DIM : AMBER });
    }
    const usb = (sources(m) || []).filter((s) => s.usb);
    if (m.connected) {
        row('usb', 'Install from USB', usb.length ? usb.map(sourceLabel).join(', ') : 'Plug in a stick to begin', 'usb', { act: { do: 'tab', tab: 'usb' }, subColor: usb.length ? UPD : DIM });
    }
    if (web) {
        row('phone', tr("Phone access"), phoneState(web), 'phone');
    }
    const srcs = visibleSources(m);
    if (srcs) {
        row('sources', tr("Sources"), plural(srcs.length, 'source'), 'box', { act: { do: 'tab', tab: 'sources' } });
    }
    if (canRestart(m)) {
        row('restart', tr("Restart head unit"), 'Finishes tool installs', 'power', { act: { do: 'open', page: { name: 'confirm', kind: 'restart' } } });
    }
    row('system', "System", m.version ? tr("Store {0}", m.version) : '', 'info');
    if (toks) {
        row('accounts', tr("Accounts"), accountsState(toks), 'lock');
    }
    if (w) {
        row('prefer', tr("Preferred connection"), groupLabel(m.st.uplink.preferred || ''), 'route');
    }
    const px = proxyOf(m);
    if (px) {
        row('proxy', tr("Proxy"), !px.on ? tr("Off") : px.error ? tr("Error") : px.address, 'route', { subColor: px.error ? AMBER : DIM });
    }
    const now = look.known(m.look) ? m.look : look.DEFAULT;
    return {
        note: { text: m.note || (restartFailed(m) || '') },
        subtitle: { text: '' },
        online: { items: wifiChip(m) },
        themeTitle: { text: 'Theme' },
        themeNote: m.lookNote ? { text: `Theme not saved (${m.lookNote})`, color: AMBER } : { text: 'Changes the whole Store at once.', color: DIM },
        themes: { items: look.list().map((l) => ({ id: l.id, title: l.name, selected: l.id === now, act: l.id === now ? null : { do: 'look', id: l.id } })) },
        pages: { items: rows }
    };
}

/* The System page: the head unit, the versions, Check now and Restart head unit, and who made this Store. */
function systemView(m) {
    const st = m.st;
    const unit = st && st.unit;
    const renderers = st && st.allProviders && Array.isArray(st.allProviders.renderer) ? st.allProviders.renderer : [];
    const info = (id, title, sub, vicon) => ({ id, title, sub, plain: true, vicon, iconColor: BLUE });
    return {
        note: { text: m.note || (restartFailed(m) || '') },
        unit: { text: unit && unit.hmi ? [hmiNames([unit.hmi]), unit.firmware].filter(Boolean).join(' · ') : '' },
        versions: { text: [st && st.updater ? tr("Updater {0}", st.updater.version) : '', m.version ? tr("Store {0}", m.version) : '',
            renderers.length ? tr("Renderer {0}", renderers.map((r) => `${r.id} ${r.version}`).join(', ')) : ''].filter(Boolean).join(' · ') },
        checkNow: m.connected ? button(st.catalog && st.catalog.checking ? tr("Checking") : tr("Check now"), { do: 'check' },
            { vicon: 'refresh', style: 'outline', size: 26 }) : hidden,
        restart: canRestart(m) ? button(tr("Restart head unit"), { do: 'open', page: { name: 'confirm', kind: 'restart' } },
            { vicon: 'refresh', style: 'outline', size: 26 }) : hidden,
        about: { items: [
            info('bcs', 'BCS Automotive Solutions', 'BMW coding, OEM retrofits, performance tuning and upgrades', 'check'),
            info('insta', 'Instagram: @bcs_bmwcoding', 'instagram.com/bcs_bmwcoding', 'phone'),
            // the authors of what this Store is built on are named in the package's LICENSES.txt and in that repository (GPL: they stay there)
            info('credit', 'Open source, GPL-3.0-or-later', 'Source, licences and credits: github.com/bcs-asia/app-store', 'lock')] }
    };
}

/* ---- pages ---- */

function appView(m, page) {
    const c = rowOf(m, page);
    if (!c) {
        return { name: { text: tr("Not listed") }, author: { text: '' }, facts: { items: [] }, desc: { text: '' }, icon: { letter: '?' }, art: hidden, instLabel: { text: '' }, online: { items: wifiChip(m) },
            instValue: { text: '' }, availLabel: { text: '' }, availValue: { text: '' }, problem: { text: '' }, note1: { text: '' }, note2: { text: '' },
            note3: { text: '' }, progress: hidden, primary: hidden, secondary: hidden };
    }
    const busy = busyOf(m);
    const s = tileState(c, busy);
    const mine = busy && busy.id === c.id;
    const src = find(sources(m), c.source);
    // a BCS source's own GitHub link stays off this screen too, same as the Sources tab and search (isBcsSource,
    // above); when the updater's state does not even carry the source any more (src null), the raw c.source id or
    // URL is checked the same way, so a stale/renamed state can not leak it through the fallback below either
    const bcsSrc = isBcsSource(src) || isBcsSource({ label: c.source });
    const avail = (c.status === 'update' || c.status === 'available') && !(c.blocked && c.installed);
    const v = {
        icon: Object.assign(iconOf(c), { badge: mine ? '' : s.badge, progress: s.progress }),
        art: Object.assign(iconOf(c), { art: baseId(c.id) === 'bcs_nav' ? 'map' : '' }),
        online: { items: wifiChip(m) },
        name: { text: named(m, c) },
        author: { text: [c.author && tr("by {0}", c.author), c.source && !bcsSrc && tr("from {0}", src ? sourceLabel(src) : c.source)].filter(Boolean).join(' · ') },
        facts: { items: [{ text: tr("Version {0}", c.version) }, c.revision && { text: tr("Commit {0}", c.revision) }, c.size && { text: size(c.size) },
            // installed under another id than its source's
            c.listedId && !c.blocked && (c.installAs || c.id) !== c.listedId && { text: `Id ${c.installAs || c.id}` },
            { text: isTool(c) ? tr("Tool") : tr("App"), color: isTool(c) ? TEAL : BLUE }, c.mguHmi && c.mguHmi.length && { text: hmiNames(c.mguHmi) },
            c.provides && { text: c.provides }].filter(Boolean) },
        // a failure, above the description - never the updater's own raw error text (tr("Failed") is already translated:
        // tileState's own failed tiles use the same word)
        desc: { text: ABOUT[baseId(c.id)] || c.description || '', lead: c.error && !mine ? tr("Failed") : '', leadColor: RED },
        // what an installed tool says is wrong (the updater's problem: mgu-render's page template)
        problem: { text: c.problem || failure(m, c, mine) },
        instLabel: { text: tr("Installed") },
        instValue: { text: c.installed || '–' },
        availLabel: { text: avail ? tr("Available") : '' },
        availValue: { text: avail ? target(c) : '', color: notForUnit(c) ? AMBER : c.status === 'update' ? UPD : 'text' }
    };
    const notes = [];
    if (notForUnit(c)) {
        notes.push([tr("Not for this head unit"), AMBER]);
        if (c.mguHmi && c.mguHmi.length) {
            notes.push([tr("For {0}", hmiNames(c.mguHmi)), AMBER]);
        }
    }
    if (c.blocked) {
        notes.push([c.blocked, AMBER]);
    }
    if (setupable(c, busy)) {
        notes.push([tr("Needs setup"), AMBER]);
    } else if (c.pendingReboot) {
        notes.push([tr("Restart pending"), AMBER]);
        const failed = restartFailed(m);
        if (failed) {
            notes.push([failed, AMBER]);
        }
    }
    if (m.removeNote && m.removeNote.id === c.id && c.installed) {
        notes.push([removeRefusal(m.removeNote, rawComps(m)), AMBER]);
    }
    if (m.storeGoes && c.id === 'bcs_store') {
        notes.unshift(['Removed about 2 minutes after the next restart', AMBER]);
    }
    ['note1', 'note2', 'note3'].forEach((k, i) => {
        v[k] = notes[i] ? { text: String(notes[i][0]).slice(0, 80), color: notes[i][1] } : { text: '' };
    });
    v.progress = mine ? { hidden: false, label: tr(PHASE[busy.phase] || 'Installing'), value: busy.phase === 'download' ? percent(busy) : 100,
        right: busy.phase === 'download' ? `${percent(busy)} %` : '',
        sub: busy.phase === 'download' && busy.total ? tr("{0} of {1}", size(busy.progress), size(busy.total)) : '' }
        : c.queued ? { hidden: false, label: tr("Waiting"), value: 0, right: '', sub: '' } : hidden;
    const action = rowAction(c, busy);
    const retryRemove = action === 'remove' && !!c.error;
    if (retryRemove) {
        v.primary = button(tr("Try again"), { do: 'open', page: { name: 'confirm', kind: 'remove', id: c.id } },
            { vicon: 'refresh', style: 'primary', color: BLUE });
    } else if (action === 'install') {
        v.primary = button(c.error ? tr("Try again") : c.status === 'update' ? tr("Update to {0}", target(c)) : tr("Install"), { do: 'install', id: c.id },
            { vicon: c.error ? 'refresh' : 'arrowDown', style: 'primary', color: BLUE });
    } else if (action === 'setup') {
        v.primary = button(c.error ? tr("Try again") : tr("Set up"), { do: 'setup', id: c.id }, { vicon: 'refresh', style: 'primary', color: BLUE });
    } else if (c.pendingReboot && canRestart(m)) {
        v.primary = button(tr("Restart head unit"), { do: 'open', page: { name: 'confirm', kind: 'restart' } },
            { vicon: 'refresh', style: 'primary', color: BLUE });
    } else if (undoable(c, busy)) {
        v.primary = button(tr("Undo update"), { do: 'open', page: { name: 'confirm', kind: 'undo', id: c.id } },
            { vicon: 'back', style: 'outline' });
    } else {
        v.primary = hidden;
    }
    if (m.storeGoes && c.id === 'bcs_store') {      // only in BCS STORE DEV
        v.primary = canRestart(m) ? button(tr("Restart head unit"), { do: 'open', page: { name: 'confirm', kind: 'restart' } }, { vicon: 'refresh', style: 'primary', color: BLUE }) : hidden;
        v.secondary = button('Keep it', { do: 'store-keep' }, { vicon: 'back', style: 'outline' });
        return v;
    }
    v.secondary = removable(c, busy) && !retryRemove ? button(tr("Remove"), { do: 'open', page: { name: 'confirm', kind: 'remove', id: c.id } },
        { vicon: 'trash', style: 'outline' }) : hidden;
    return v;
}

function confirmView(m, page) {
    const all = comps(m);
    const c = find(all, page.id);
    const icon = c ? iconOf(c) : { vicon: { restart: 'refresh', 'account-remove': 'lock', 'wifi-forget': 'wifi' }[page.kind] || 'warning',
        kind: 'service', colors: '#3a4352,#232a35' };
    let title = '';
    let line = '';
    let now = null;
    let also = hidden;
    if (page.kind === 'remove') {
        title = c ? tr("Remove {0} {1}?", named(m, c), c.installed || '').replace(' ?', '?') : tr("Remove?");
        now = button(tr("Remove"), { do: 'remove', id: page.id }, { vicon: 'trash', style: 'primary', color: RED });
        const tools = c && c.id !== 'bcs_store' ? requiredAlone(all, c) : [];
        if (c && c.id === 'bcs_store') {
            line = 'It goes about 2 minutes after the next restart. BCS STORE DEV stays, and can install it again from Apps.';
        }
        if (tools.length) {
            line = tr("Tools only it uses: {0}", tools.map((t) => `${named(m, t)} ${t.installed}`).join(', '));
            also = button(tr("Remove all"), { do: 'remove', id: page.id, tools: tools.map((t) => t.id) }, { vicon: 'trash', style: 'outline' });
        }
    } else if (page.kind === 'undo') {
        title = c ? tr("Back to {0} {1}?", named(m, c), c.previous || '').replace(' ?', '?') : tr("Undo update");
        now = button(tr("Undo update"), { do: 'undo', id: page.id }, { vicon: 'back', style: 'primary', color: BLUE });
    } else if (page.kind === 'restart') {
        title = tr("Restart head unit?");
        // as Restart head unit, while the updater takes a restart
        now = button(tr("Restart"), { do: 'restart' }, { vicon: 'refresh', style: 'primary', color: BLUE, disabled: !canRestart(m) });
    } else if (page.kind === 'source-remove') {
        // a BCS source is never listed to remove from the Sources tab in the first place (sources(m) already drops
        // it), but this confirm screen is reached by a page id alone, so it's guarded again here too - belt and
        // braces, since the point is that a BCS link never reaches text on this screen, reachable or not
        const s = find(sources(m), page.id);
        title = tr("Remove source?");
        line = s && !isBcsSource(s) ? sourceLabel(s) : page.id;
        now = button(tr("Remove"), { do: 'source-remove', id: page.id }, { vicon: 'trash', style: 'primary', color: RED });
    } else if (page.kind === 'account-remove') {
        const t = find(tokens(m), page.id);
        title = tr("Remove account?");
        line = t ? [tokenLabel(t), tokenSources(t, sources(m))].filter(Boolean).join(' · ') : page.id;
        now = button(tr("Remove"), { do: 'account-remove', id: page.id }, { vicon: 'trash', style: 'primary', color: RED });
    } else if (page.kind === 'wifi-forget') {
        title = tr("Forget network?");
        line = page.ssid;
        now = button(tr("Forget"), { do: 'wifi-forget', ssid: page.ssid }, { vicon: 'trash', style: 'primary', color: RED });
    }
    return { icon, title: { text: title }, text: { text: line }, now, also, later: button(tr("Cancel"), { do: 'back' }, { vicon: 'back', style: 'outline' }),
        note: { text: '' } };
}

function sourceView(m, id) {
    const s = find(sources(m), id);
    if (!s || isBcsSource(s)) {
        return { name: { text: tr("Not listed") }, state: { text: '' }, facts: { items: [] }, desc: { text: '' }, appLabel: { text: '' },
            appQr: { text: '' }, appUrl: { text: '' }, remove: hidden };
    }
    const r = sourceRow(s);
    const app = m.st && m.st.signinApp;
    const signedIn = (tokens(m) || []).some((t) => !t.rejected);
    const installUrl = s.status === 'auth-needed' && app && app.installUrl && signedIn ? String(app.installUrl) : '';
    return {
        icon: { vicon: r.vicon, kind: 'service', colors: r.vicon === 'warning' ? '#ffc04d,#c98a12' : '#3a4352,#232a35' },
        name: { text: sourceLabel(s) },
        state: { text: sourceState(s), color: r.subColor },
        facts: { items: [sourceChannel(s) && { text: sourceChannel(s) }, sourceAccount(s) && { text: sourceAccount(s) },
            typeof s.components === 'number' && { text: plural(s.components, 'component') }].filter(Boolean) },
        // never the updater's own raw error text - sourceState(s) above already says "Error" when there is one
        desc: { text: s.error ? tr("Failed") : '' },
        panel: { hidden: !installUrl },
        appLabel: { text: installUrl ? tr("Install on GitHub") : '' },
        appQr: { text: installUrl },
        appUrl: { text: installUrl },
        remove: sourceActions(s).remove ? button(tr("Remove"), { do: 'open', page: { name: 'confirm', kind: 'source-remove', id: s.id } },
            { vicon: 'trash', style: 'outline' }) : hidden
    };
}

function accountsView(m) {
    const toks = tokens(m) || [];
    const note = m.accountsNote || { text: '', error: false };
    return {
        status: { text: note.text, color: note.error ? AMBER : DIM },
        list: { items: toks.map((t) => ({ id: t.id, title: tokenLabel(t), sub: tokenState(t), subColor: t.rejected ? RED : DIM,
            letter: tokenLabel(t)[0], colors: colors(t.id), kind: 'service', right: 'chevron',
            act: { do: 'open', page: { name: 'confirm', kind: 'account-remove', id: t.id } } })), empty: tr("None") },
        // Sign in with GitHub only with the updater's GitHub App (state.signin)
        signIn: m.st && m.st.signin === true ? button(tr("Sign in with GitHub"), { do: 'sign-in' }, { vicon: 'plus', style: 'primary', color: BLUE }) : hidden,
        addToken: m.connected && m.st ? button(tr("Add token"), { do: 'add-token' }, { vicon: 'plus', style: 'outline' }) : hidden
    };
}

/* A GitHub repo being added: what it can be added on; while no token
 * reaches it, Sign in with GitHub and Add token (whose status shows here). */
function pickView(m) {
    const pick = m.pick || { repo: '', probe: null };
    const probe = pick.probe;
    const auth = !!probe && probe.status === 'auth-needed';
    const note = m.accountsNote || { text: '', error: false };
    const status = auth && pick.tokenNote && note.text ? note.text : probeStatus(probe);
    const failed = !!probe && probe.status !== 'ok' && !auth;
    return {
        title: { text: (probe && probe.name) || pick.repo },
        status: { text: status, color: !probe ? BLUE : probe.status === 'ok' && !status ? DIM : AMBER },
        list: { items: pickOptions(probe).map((o) => ({ id: o.channel, title: o.label, sub: o.sub, plain: true,
            vicon: o.channel === 'releases' ? 'arrowDown' : o.channel === 'tags' ? 'clock' : 'route', iconColor: 'text',
            right: 'chevron', act: { do: 'pick', channel: o.channel } })), empty: '' },
        signIn: auth && m.st && m.st.signin === true ? button(tr("Sign in with GitHub"), { do: 'sign-in' }, { vicon: 'plus', style: 'primary', color: BLUE }) : hidden,
        addToken: auth && m.connected ? button(tr("Add token"), { do: 'pick-add-token' }, { vicon: 'plus', style: 'outline' }) : hidden,
        retry: failed ? button(tr("Try again"), { do: 'pick-retry' }, { vicon: 'refresh', style: 'outline' }) : hidden
    };
}

function loginView(m) {
    const reported = m.connected && m.st ? m.st.login : null;
    const login = m.login && m.login.waiting ? null : reported;
    const code = loginCode(login);
    const status = loginStatus(login, m.login && m.login.refusal);
    return {
        qr: { text: code ? login.url : '' },
        code: { text: code },
        url: { text: code ? login.url : '' },
        status: { text: status, color: (m.login && m.login.refusal) || (login && login.status !== 'pending' && login.status !== 'done') ? AMBER : DIM },
        cancel: button(tr("Cancel"), { do: 'sign-in-cancel' }, { style: 'outline' })
    };
}

const masked = (t, kind) => (kind === 'password' ? '·'.repeat(Math.min(24, t.length))
    : t.length <= 4 ? t : '·'.repeat(Math.min(24, t.length - 4)) + t.slice(-4));

function typeView(m, page) {
    const text = page.text || '';
    const short = page.min && text.length < page.min ? tr(" · at least {0} characters", page.min) : '';
    return {
        title: { text: page.title || '' },
        field: { text: page.secret ? masked(text, page.secret) : text, label: page.label ? page.label + short : '' },
        keyboard: { layout: page.layout || 'url', shift: !!page.shift, symbols: !!page.symbols, sym: !!page.sym, go: page.go || 'OK' }
    };
}

/* A key pressed on the type page: its text, Shift and the symbols page
 * follow it; true for the Enter key once the text has min characters. */
function typeKey(page, key) {
    if (key === (page.go || 'OK')) {
        return (page.text || '').length >= (page.min || 0);
    }
    if (key === 'Shift') {
        page.shift = !page.shift;
    } else if (key === '#+=' || key === 'abc') {
        page.sym = key === '#+=';
    } else if (key === 'Delete') {
        page.text = (page.text || '').slice(0, -1);
    } else {
        // a key that would go past max types nothing (the URL keys type several characters)
        const text = page.text || '', add = key === 'Space' ? ' ' : key;
        if (text.length + add.length <= (page.max || 300)) {
            page.text = text + add;
        }
    }
    return false;
}

function phoneView(m) {
    const web = m.connected && m.st && m.st.web && typeof m.st.web === 'object' ? m.st.web : null;
    const address = web ? phoneAddress(web, m.webText) : { qr: '', text: '' };
    return {
        toggleRow: { items: web ? [{ id: 'phone', title: tr("Phone access"), sub: phoneState(web), plain: true, vicon: 'phone', iconColor: 'text',
            right: `toggle:${web.enabled ? 'on' : 'off'}`, act: { do: 'phone' } }] : [] },
        url: { text: address.text },
        error: { text: web && web.error ? String(web.error) : '' },
        qr: { text: address.qr }
    };
}

/* The updater's proxy setting, null with an updater before 0.8.27. */
function proxyOf(m) {
    const p = m.connected && m.st && m.st.proxy;
    return p && typeof p === 'object' ? p : null;
}

function proxyView(m) {
    const p = proxyOf(m) || { on: false };
    return {
        rows: { items: [
            { id: 'proxy', title: tr("Proxy"), sub: '', plain: true, vicon: 'route', iconColor: 'text',
                right: `toggle:${p.on ? 'on' : 'off'}`, act: { do: 'proxy-toggle' } },
            { id: 'address', title: tr("Address"), sub: p.on && p.address ? `${p.kind}://${p.address}` : tr("None"), plain: true,
                vicon: 'wrench', iconColor: 'text', right: 'chevron', act: { do: 'proxy-edit' } }], empty: '' },
        error: { text: String(m.proxyNote || p.error || '').slice(0, 200) }
    };
}

/* ---- the uplink: Wi-Fi and the preferred connection (state.uplink, mgu-uplink 0.7.0's status.json) ---- */

/* The uplink's Wi-Fi (status.json's wifi), null without it (an uplink before
 * 0.7.0, or not on auto): the Wi-Fi row, its pages and the preferred
 * connection show only with it. */
function wifiOf(m) {
    const u = m.connected && m.st && m.st.uplink;
    return u && u.wifi && typeof u.wifi === 'object' ? u.wifi : null;
}
/* Its state line: [text, colour]. */
function wifiState(w) {
    const at = w.ssid ? ` · ${w.ssid}` : '';
    if (w.link === 'unavailable') {
        return [tr("Unavailable"), DIM];
    }
    if (w.link === 'failed') {
        return [tr("Failed"), AMBER];
    }
    if (w.error && ['online', 'connected', 'connecting'].indexOf(w.link) < 0) {
        return [tr("Error"), AMBER];
    }
    return { online: [tr("Online{0}", at), GREEN], connected: [tr("Connected{0}", at), BLUE], connecting: [tr("Connecting{0}", at), BLUE],
        off: [tr("Not used"), DIM] }[w.link] || [tr("Not connected"), DIM];
}
const PROJECTION = { carplay: 'CarPlay', 'android-auto': 'Android Auto' };
/* While wireless CarPlay or Android Auto keeps the uplink from searching for
 * its networks by itself (mgu-uplink 0.7.5's wifi.paused) and Wi-Fi is not
 * joined: that line; '' otherwise. */
function pausedLine(w) {
    const name = w.enabled && PROJECTION[w.paused];
    return name && ['online', 'connected', 'connecting'].indexOf(w.link) < 0 ? tr("Paused for wireless {0}", name) : '';
}
/* The band of the access point joined (mgu-uplink 0.7.5's wifi.freq, MHz)
 * while Wi-Fi is joined; '' without it. */
function bandOf(w) {
    const f = w.freq;
    if (['online', 'connected'].indexOf(w.link) < 0 || typeof f !== 'number') {
        return '';
    }
    return f >= 2400 && f < 2500 ? tr("2.4 GHz") : f >= 4900 && f < 5900 ? tr("5 GHz") : '';
}
/* Joined on 5 GHz to a network not seen on 2.4 GHz, with Allow 5 GHz off
 * (mgu-uplink 0.7.6's wifi.fiveOnly): what to do about it; '' otherwise. */
function bandNote(w) {
    if (!w.fiveOnly || ['online', 'connected'].indexOf(w.link) < 0) {
        return '';
    }
    return /iphone/i.test(w.ssid || '') ? tr("On the iPhone, turn on Maximize Compatibility") : tr("This network is 5 GHz only: CarPlay audio may drop");
}
const strength = (dbm) => (typeof dbm !== 'number' ? null : dbm >= -60 ? [tr("Strong"), GREEN] : dbm >= -72 ? [tr("Good"), BLUE] : [tr("Weak"), AMBER]);
const scanningOf = (w) => !!(w.scanning || w.link === 'scanning');

/* The networks while Wi-Fi is on: the one joined first, then the latest
 * scan's (strongest first), then saved ones out of range. */
function wifiNets(w) {
    if (!w.enabled) {
        return [];
    }
    const scan = (Array.isArray(w.networks) ? w.networks : []).filter((n) => n && n.ssid);
    const away = (Array.isArray(w.saved) ? w.saved : []).filter((s) => !scan.some((n) => n.ssid === s)).map((ssid) => ({ ssid, saved: true, away: true }));
    return scan.filter((n) => n.current).concat(scan.filter((n) => !n.current), away);
}

/* A network's row: a tap joins a saved or open one, or asks a secured one's
 * password; a saved one has Forget. */
function netRow(w, n) {
    const q = strength(n.signal);
    const joined = n.current && (w.link === 'connected' || w.link === 'online');
    const status = n.away ? tr("Saved · not in range") : n.current ? { online: tr("Online"), connected: tr("Connected"), connecting: tr("Connecting") }[w.link] || tr("Saved")
        : n.saved ? tr("Saved") : n.secure ? tr("Secured") : tr("Open");
    const act = n.away || joined ? null : n.saved || !n.secure ? { do: 'wifi-join', ssid: n.ssid } : { do: 'wifi-password', ssid: n.ssid };
    return { id: n.ssid, title: n.ssid, sub: [status, q && q[0], joined && bandOf(w)].filter(Boolean).join(' · '), subColor: n.current ? GREEN : DIM, plain: true,
        vicon: n.secure && !n.saved ? 'lock' : 'wifi', iconColor: q ? q[1] : DIM, act,
        right: n.saved ? 'chip:' + tr('Forget') : act ? 'chevron' : '', chipColor: DIM,
        chipAct: n.saved ? { do: 'open', page: { name: 'confirm', kind: 'wifi-forget', ssid: n.ssid } } : null };
}

/* The preferred connection's choices (mgu-uplink's groups, in its order) and the device kinds each covers. */
const GROUPS = [['', 'Automatic', []], ['wifi', 'Wi-Fi', ['wifi']], ['usb', 'USB', ['usb', 'usbecm']], ['phone', 'Phone', ['rndis', 'ncm', 'iphone']]];
const groupLabel = (g) => tr((GROUPS.find((x) => x[0] === g) || [g, g])[1]);
const groupOf = (kind) => (GROUPS.find((x) => x[2].indexOf(kind) >= 0) || [kind])[0];
// the Wi-Fi page's picture in its state's colour, grey otherwise
const LIT = { [GREEN]: '#5be38e,#1f9a52', [BLUE]: '#5fb4ff,#1f5fd0', [AMBER]: '#ffc04d,#c98a12' };

function wifiView(m) {
    // without the uplink's state (it restarts) the page waits, its controls off
    const waiting = !wifiOf(m);
    const w = wifiOf(m) || { enabled: false, link: 'off' };
    const s = waiting ? [tr("Waiting"), DIM] : wifiState(w);
    const nets = wifiNets(w);
    const scanning = scanningOf(w);
    const dbm = typeof w.signal === 'number' ? `${w.signal} dBm` : '';
    return {
        subtitle: { text: !w.enabled || w.link === 'unavailable' || w.link === 'failed' ? '' : scanning ? tr("Scanning")
            : pausedLine(w) || plural(nets.length, 'network') },
        networks: { items: nets.map((n) => netRow(w, n)),
            empty: waiting ? tr("Waiting") : !w.enabled ? tr("Not used") : w.link === 'unavailable' ? tr("Unavailable") : scanning ? tr("Scanning") : tr("No networks") },
        icon: { vicon: 'wifi', kind: 'service', colors: LIT[s[1]] || '#7a808a,#3a3f47' },
        state: { text: s[0], color: s[1] },
        info: { text: [w.ip && `IP ${w.ip}`, dbm].filter(Boolean).join(' · ') },
        note: { text: String(m.uplinkNote || w.error || bandNote(w)).slice(0, 160) },
        // Allow 5 GHz, with an uplink that has it (mgu-uplink 0.7.6's wifi.allow5ghz)
        allow5: { items: !waiting && w.enabled && typeof w.allow5ghz === 'boolean' ? [{ id: 'allow5', title: tr("Allow 5 GHz"), sub: tr("May cause CarPlay issues"), subColor: DIM, plain: true,
            vicon: 'wifi', iconColor: 'text', right: `toggle:${w.allow5ghz ? 'on' : 'off'}`, act: { do: 'wifi-5ghz' } }] : [] },
        power: w.enabled ? button(tr("Don't use Wi-Fi"), { do: 'wifi-power' }, { vicon: 'wifi', style: 'outline' })
            : button(tr("Use Wi-Fi"), { do: 'wifi-power' }, { vicon: 'wifi', style: 'primary', color: GREEN, disabled: waiting }),
        scan: button(scanning ? "Refreshing" : "Refresh network", { do: 'wifi-scan' }, { vicon: 'refresh', style: 'outline',
            disabled: !w.enabled || scanning || w.link === 'unavailable' || w.link === 'failed' })
    };
}

/* The connection the uplink tries first; the others follow as fallbacks. */
function preferView(m) {
    const u = (m.connected && m.st && m.st.uplink) || {};
    const preferred = u.preferred || '';
    const using = u.device && groupOf(u.device.kind);
    return {
        status: { text: m.uplinkNote || (using ? tr("{0} through {1}", u.state === 'online' ? tr("Online") : tr("Connecting"), groupLabel(using)) : tr("Offline")),
            color: m.uplinkNote ? AMBER : DIM },
        list: { items: GROUPS.map(([group, label]) => ({ id: group || 'auto', title: tr(label), sub: group && group === using ? tr("In use") : '', plain: true,
            vicon: { '': 'route', usb: 'usb', wifi: 'wifi' }[group] || 'phone', iconColor: 'text',
            right: group === preferred ? 'chip:' + tr('Preferred') : '', chipColor: GREEN,
            act: group === preferred ? null : { do: 'uplink-prefer', kind: group } })), empty: '' },
        // Phone over USB, with an uplink that has it (mgu-uplink 0.7.7's usbPhone)
        usbPhone: { items: typeof u.usbPhone === 'boolean' ? [{ id: 'usbPhone', title: tr("Phone over USB"), plain: true,
            vicon: 'usb', iconColor: 'text', right: `toggle:${u.usbPhone ? 'on' : 'off'}`, act: { do: 'usb-phone' } }] : [] }
    };
}

/* Announcements (the News tab): one at a time, its photo on the left; the arrows step through them. */
function newsView(m) {
    const n = m.news || { count: 0, index: 0, item: null };
    const it = n.item;
    const many = n.count > 1;
    return {
        title: { text: 'Announcements' },
        status: { text: n.count ? `${n.index + 1} of ${n.count}` : (n.busy ? 'Checking...' : (n.error ? 'Could not load announcements' : 'No announcements yet')), color: 'text' },
        newsPhoto: it ? { src: it.src || '', radius: 0, hidden: false } : { src: '', hidden: true },
        newsNew: { text: it && it.fresh ? 'NEW' : '' },
        newsDate: { text: it ? it.date : '' },
        newsTitle: { text: it ? it.title : '' },
        newsBody: { text: it ? it.text : '' },
        prev: many ? button('', { do: 'news', step: -1 }, { vicon: 'back', style: 'round', color: '#f4f7fb' }) : hidden,
        next: many ? button('', { do: 'news', step: 1 }, { vicon: 'chevron', style: 'round', color: '#f4f7fb' }) : hidden
    };
}

/* The lock screen (src/bcs_lock.js): the confirm sheet, over every tab and page, while BCS has remotely locked this
 * install. Check again asks BCS (a car just activated unlocks with the answer); the car code is how BCS finds
 * this car on its dashboard. The answer needs internet: the popup has the Wi-Fi chip, and opens the Wi-Fi page (with the
 * uplink's Wi-Fi), the only page a locked Store shows (lockedPage). The backdoor (TAPS_NEEDED taps) is on the BCS logo, and on the lock
 * picture, as iDrive 8 shows no logo. */
const lockedPage = (page) => !!page && (page.name === 'wifi' || (page.name === 'confirm' && page.kind === 'wifi-forget') ||
    (page.name === 'type' && page.wifi === true));      // the Wi-Fi page, and what it opens: Forget, a network's password
const LOCKED_TEXT = 'This Store is not activated, please contact your installer or BCS Team for the unlock';
// 3.5.8: no car code before BCS-stats has answered for it; what to do about that instead
const UNSEEN_SETUP = 'No car code yet. Restart the head unit and leave the car on for 3 minutes, then the code shows here';
const UNSEEN_WORKING = 'Setting up BCS. Leave the car on, your car code shows here in about 3 minutes';
const UNSEEN_OFFLINE = 'No car code yet: BCS cannot see this car. Connect it to Wi-Fi or a phone hotspot';
const UNSEEN_ASKING = 'Contacting BCS for your car code. If it does not show in a minute, press Check again';
function lockedView(m) {
    const online = !!(m.connected && m.st && m.st.online);
    // no key from the updater yet (installed from the MGU Store): BCS's updater goes in at the next start, and until then
    // the Store can neither ask BCS nor change the Wi-Fi
    const setup = m.secret === false;
    const wifi = !setup && !!wifiOf(m);
    const self = online ? comps(m).find((c) => c.id === WHICH.ID) : null;
    const busy = m.st && m.st.busy;
    const updating = !!(self && busy && busy.id === self.id);
    const update = !!self && !!self.installed && (updating || (self.status === 'update' && rowAction(self, busy) === 'install'));
    return {
        online: { items: wifiChip(m) },
        icon: { vicon: 'lock', kind: 'service', colors: '#3a4352,#232a35', act: { do: 'logo-tap' } },
        title: { text: 'Store locked' },
        text: { text: m.carCode ? LOCKED_TEXT : setup ? (m.setup === 'working' ? UNSEEN_WORKING : UNSEEN_SETUP) : online ? UNSEEN_ASKING : UNSEEN_OFFLINE },
        // online: the restart (3.5.7), for what an activation in BCS-stats brings; the updater takes it only from a Store with its key
        also: update ? button(updating ? 'Updating BCS Store...' : `Update BCS Store to ${self.version}`, { do: 'install', id: self.id }, { vicon: 'download', style: 'outline', disabled: updating || !!busy })
            : !setup && online && canRestart(m) ? button(tr("Restart head unit"), { do: 'restart' }, { vicon: 'refresh', style: 'outline' }) : wifi ? button(online ? 'Wi-Fi settings' : 'Connect to Wi-Fi', { do: 'open', page: { name: 'wifi' } }, { vicon: 'wifi', style: 'outline' }) : hidden,
        now: button(m.checking ? 'Checking...' : 'Check again', { do: 'check-updates' }, { vicon: 'refresh', style: 'primary', color: BLUE,
            disabled: !m.connected || !!m.checking }),
        later: button(m.carCode ? `Car code: ${m.carCode}` : '', null, { vicon: '', style: 'outline', hidden: !m.carCode }),
        note: { text: m.tapsLeft ? `${m.tapsLeft} more taps to open` : !m.carCode ? '' : setup ? 'Restart the head unit to finish setup, then press Check again' : online ? '' : wifi ? 'No internet: connect to Wi-Fi, then press Check again'
            : 'No internet: connect the car to Wi-Fi or a phone hotspot, then press Check again' },
        headerLogo: { act: { do: 'logo-tap' } }
    };
}

/* BCS has just activated this car (3.5.7): the restart that finishes it, at once or later. */
function activatedView(m) {
    return {
        online: { items: wifiChip(m) },
        icon: { vicon: 'done', kind: 'service', colors: '#1f7a4d,#0f4a2d' },
        title: { text: 'Store activated' },
        text: { text: 'Restart the head unit to finish.' },
        also: hidden,
        now: button(tr("Restart now"), { do: 'restart' }, { vicon: 'refresh', style: 'primary', color: BLUE, disabled: !canRestart(m) }),
        later: button('Later', { do: 'activated-later' }, { vicon: '', style: 'outline' }),
        note: { text: '' }
    };
}

/* The screen and its values for the page on top. */
function view(m) {
    look.use(m.look);
    const tabSel = m.tab === 'sources' || m.tab === 'usb' ? TABS.indexOf('settings') : Math.max(0, TABS.indexOf(m.tab));
    const page = m.stack[m.stack.length - 1] || { name: 'main' };
    if (m.locked && !lockedPage(page)) {
        const values = lockedView(m);
        values.nav = nav(m, tabSel);        // seen behind the sheet, not pressable (store_frame.js ordered())
        return { screen: 'confirm', values };
    }
    if (m.activated && !m.locked) {
        const values = activatedView(m);
        values.nav = nav(m, tabSel);
        return { screen: 'confirm', values };
    }
    let screen = page.name === 'main' ? m.tab : page.name;
    let values;
    switch (screen) {
    case 'home': values = homeView(m); break;
    case 'store': values = storeView(m, 'app'); screen = values.found ? 'found' : 'store'; delete values.found; break;
    case 'tools': values = storeView(m, 'tool'); break;
    case 'owned': values = ownedView(m); break;
    case 'installed': values = installedView(m); break;
    case 'usb': values = usbView(m); break;
    case 'sources': values = sourcesView(m); break;
    case 'settings': values = settingsView(m); break;
    case 'system': values = systemView(m); break;
    case 'app': values = appView(m, page); break;
    case 'confirm': values = confirmView(m, page); break;
    case 'source': values = sourceView(m, page.id); break;
    case 'accounts': values = accountsView(m); break;
    case 'pick': values = pickView(m); break;
    case 'login': values = loginView(m); break;
    case 'phone': values = phoneView(m); break;
    case 'type': values = typeView(m, page); break;
    case 'wifi': values = wifiView(m); break;
    case 'prefer': values = preferView(m); break;
    case 'proxy': values = proxyView(m); break;
    case 'news': values = newsView(m); break;
    default: screen = 'home'; values = homeView(m);
    }
    values.nav = nav(m, tabSel);
    if (m.locked) {         // the Wi-Fi page of a locked Store: Back is the only way out of it
        values.nav.items = values.nav.items.map((it) => Object.assign({}, it, { act: null }));
    }
    if (values.back === undefined) {
        values.back = { act: { do: 'back' } };
    }
    return { screen, values };
}

/* The picture files a view shows (components[].icon). */
function icons(v) {
    const out = [];
    const add = (x) => {
        if (x && /^key:/.test(x.icon || '')) {
            out.push(x.icon.slice(4));
        }
    };
    Object.keys(v.values).forEach((k) => {
        const o = v.values[k];
        add(o);
        add(o && o.app);        // Home's banner
        (o && Array.isArray(o.items) ? o.items : []).forEach(add);
    });
    return out.filter((f, i) => out.indexOf(f) === i);
}

/* How many tiles the open list of a kind has before paging (store.js: whether there are more to show). */
function listLength(m, kind) {
    return kind === 'tool' ? comps(m).filter(isTool).length : offered(m, m.view === 'community').length;
}

module.exports = { LOCKED_TEXT, lockedPage, PAGE, listLength, view, icons, typeKey, wifiOf, proxyOf, TABS, FILTERS, canRestart, isBcsSource };
