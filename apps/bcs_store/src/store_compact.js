'use strict';
/**
 * The Store's screens (3.5, the owner's "Titanium" design), laid out for a box 632 or so high: iDrive 7's 1796 x 632 (or its app
 * area, 1790 x 638) at scale 1, and iDrive 8's 2880 x 764 as 2382 x 632 at scale 1.21 (store_frame.js placement), so both head units
 * show the same pages, iDrive 8 with more beside each other. src/store_ui.js gives the elements their values by name.
 *
 *   compact(w, h) -> { design: { w, h }, screens }
 *
 * Every element that takes a press stays inside the box with room for the focus ring (8 px out, 5 px wide).
 */

const { LOGO } = require('./bcs_brand.js');
const { BG } = require('./bcs_bg.js');

const M = 20;                 // the box's margin at the top
const RAIL = 196;             // the side menu's column
const TEXT = 'text';
const DIM = 'dim';
const AMBER = '#ffb020';
const BLUE = '#e4002b';

const el = (name, gpu, x, y, w, h, opts, onTap) => Object.assign({ name, rtype: 'gpu', gpu, x: Math.round(x), y: Math.round(y),
    w: Math.round(w), h: Math.round(h), opts }, onTap ? { onTap } : {});
const text = (name, x, y, w, h, t, size, font, color, extra) => el(name, 'text', x, y, w, h,
    Object.assign({ text: t, size, font: font || 'label', align: 'left', color: color || TEXT }, extra || {}));
const button = (name, x, y, w, h, t, style, size, extra) => el(name, 'vbutton', x, y, w, h,
    Object.assign({ text: t, vicon: '', style: style || 'outline', size }, extra || {}), `event:${name}`);

function compact(W, H) {
    const X = RAIL + 34;              // the content's left edge
    const R = W - 30;                 // its right edge
    const B = H - 22;                 // its bottom
    const CW = R - X;
    const nav = (sel) => el('nav', 'sideNav', 12, 76, RAIL - 24, H - 90, { items: '', sel, labelSize: 25, rail: { x: 0, y: 0, w: RAIL, h: H } });
    const logo = () => el('headerLogo', 'image', 26, 26, 136, 29, { src: LOGO, radius: 0 });
    // the look's backdrop photo sits behind every screen; store_frame.js swaps in the right one, and leaves it out for a look with none
    const photo = () => el('bgPhoto', 'image', RAIL, 0, W - RAIL, H, { src: BG, radius: 0, cover: true });
    const screen = (name, sel, components) => ({ kind: 'gpu', name, theme: 'm_titan', bg: 'theme',
        components: [photo(), nav(sel), logo()].concat(components) });
    // the header row: the title, then the status on its baseline (one right after the title moved right of a longer title)
    const HEAD = M + 64;
    const TOP = HEAD + 20;            // where a page's content starts
    const title = (t, x) => text('title', x === undefined ? X : x, 33, 640, 54, t, 42, 'wide');
    const status = (name, x, w, color) => text(name, x, 49, w, 30, '', 23, 'label', color || DIM);
    const after = (name, x, w, color) => text(name, x, 49, w, 30, '', 23, 'label', color || DIM, { after: 'title', shrink: 0.65 });
    const back = () => el('back', 'vbutton', X, M, 72, 64, { text: '', vicon: 'back', style: 'round', color: '#f4f7fb' }, 'event:back');
    const BTN_H = 76;
    const LIST = { rowH: 100, titleSize: 28, subSize: 23, ctlK: 0.85 };
    const list = (name, x, y, w, h, extra) => el(name, 'appList', x, y, w, h, Object.assign({ items: '' }, LIST, extra || {}));
    const PX = X + 92;                // a page's title, right of Back

    // the header's right end: the Wi-Fi state, then Search; Restart now or Leave safe mode takes Search's place while it shows
    const ONLINE_W = 170;
    const online = () => el('online', 'chips', R - ONLINE_W, M, ONLINE_W, 64, { items: '', align: 'right', plain: true });
    const hx = R - ONLINE_W - 14;
    const RW = 330;
    const SAFE_W = 470;
    const restartNow = (extra) => button('restartNow', hx - RW, M, RW, 64, 'Restart now', 'primary', 25,
        Object.assign({ vicon: 'refresh', color: BLUE, hidden: true, shift: { subtitle: [0, -(RW - 72)] } }, extra));
    const safeMode = () => button('safeModeOff', hx - SAFE_W, M, SAFE_W, 64, 'Leave safe mode', 'primary', 25,
        { vicon: 'unlock', color: BLUE, hidden: true, shift: { subtitle: [0, -(SAFE_W - 72)] } });

    // Home: the banner, the updates waiting and the latest news beside it, a row of apps under them
    const HERO_H = 316;
    const SIDE = 440;
    const HY = TOP + HERO_H + 20;
    const home = screen('home', 0, [
        title(''),
        after('subtitle', X + 100, hx - 72 - X - 130),
        restartNow(), safeMode(),
        button('search', hx - 72, M, 72, 64, '', 'round', 25, { vicon: 'search' }),
        el('greeting', 'image', hx - 72 - 24 - 190, M - 2, 190, 68, { src: '', radius: 0, hidden: true, shift: { subtitle: [0, -214] } }),      // Happy New Year's (store_frame.js)
        online(),
        el('hero', 'hero', X, TOP, CW - SIDE - 20, HERO_H, { title: '', tag: '', btn: '' }),
        el('homeUpdates', 'statTile', R - SIDE, TOP, SIDE, 134, { count: 0, title: '', sub: '' }),
        el('homeNews', 'newsTile', R - SIDE, TOP + 154, SIDE, HERO_H - 154, { src: '', title: '' }),
        el('homeApps', 'appGrid', X, HY, CW + 20, B - HY + 20, { items: '', cols: Math.floor((CW + 20) / 376), tileH: B - HY + 20, gap: 20, cardStyle: 'mini', bar: false, empty: '' })
    ]);

    // Apps: large cards, swiped sideways; the same header over a list for a search's finds
    const SEG_X = X + 170;
    const SEG_W = 210;
    const SEARCH_W = 260;
    const segs = (x) => [
        el('segBack', 'rect', x - 5, M, 2 * SEG_W + 16, 64, { color: 'seg', radius: 16 }),
        button('viewAll', x, M + 5, SEG_W, 54, '', 'seg', 24),
        button('viewInstalled', x + SEG_W + 6, M + 5, SEG_W, 54, '', 'seg', 24)];
    const appsHead = () => [title('Apps')].concat(segs(SEG_X), [
        text('subtitle', SEG_X + 2 * SEG_W + 34, 49, hx - SEARCH_W - SEG_X - 2 * SEG_W - 54, 30, '', 23, 'label', DIM, { shrink: 0.65 }),
        restartNow({ shift: { subtitle: [0, -(RW - SEARCH_W)] } }), safeMode(),
        button('search', hx - SEARCH_W, M, SEARCH_W, 64, '', 'outline', 25, { vicon: 'search' }),
        online()]);
    const rows = (y) => el('grid', 'appGrid', X, y === undefined ? TOP : y, CW + 16, H - 4 - (y === undefined ? TOP : y), { items: '', cols: Math.max(1, Math.floor(CW / 640)), tileH: 126, gap: 16,
        cardStyle: 'row', empty: '' });
    const store = screen('store', 1, appsHead().concat([
        el('grid', 'appGrid', X, TOP, CW + 20, B - TOP, { items: '', across: true, tileW: 490, tileMax: 560, gap: 20, cardStyle: 'poster', empty: '' })]));
    const found = screen('found', 1, appsHead().concat([rows()]));
    // Tools, and Installed with its Apps / Tools switch
    const tools = screen('tools', 2, [title(''), after('subtitle', X + 100, hx - X - 130), restartNow({ shift: { subtitle: [0, -RW] } }), online(), rows()]);
    const OWN_X = X + 260;
    const owned = screen('owned', 3, [title('Installed')].concat(segs(OWN_X), [
        text('subtitle', OWN_X + 2 * SEG_W + 34, 49, hx - OWN_X - 2 * SEG_W - 54, 30, '', 23, 'label', DIM, { shrink: 0.65 }),
        restartNow({ shift: { subtitle: [0, -RW] } }), online(), rows()]));
    const usb = screen('usb', 6, [back(), title('USB', PX), after('subtitle', PX + 100, R - PX - 130), rows()]);

    // Updates: how many wait, with Update all and Check for updates, and the ones that do beside it
    const UW = 440;
    const installed = screen('installed', 4, [
        title(''),
        after('subtitle', X + 100, hx - X - 130),
        restartNow({ shift: { subtitle: [0, -RW] } }),
        online(),
        el('updates', 'statTile', X, TOP, UW, B - TOP, { count: 0, title: '', sub: '', tall: true }),
        button('updateAll', X + 26, B - 26 - 68 - 14 - 84, UW - 52, 84, '', 'primary', 29, { vicon: 'arrowDown', color: BLUE }),
        button('checkUpdates', X + 26, B - 26 - 68, UW - 52, 68, 'Check for updates', 'outline', 25, { vicon: 'refresh' }),
        list('apps', X + UW + 20, TOP, CW - UW - 20, B - TOP, { rowH: 122, titleSize: 29, empty: '' })
    ]);
    const LIST_Y = TOP + 6;
    const SET_H = 72;
    const sources = screen('sources', 6, [
        back(),
        title('Sources', PX),
        after('subtitle', PX + 100, CW - 560),
        after('note', PX + 100, CW - 200, AMBER),
        list('repos', X, LIST_Y - 6, CW, B - SET_H - 16 - LIST_Y + 6),
        button('addRepo', X, B - SET_H, Math.min(CW, 620), SET_H, 'Add source', 'tinted', 25, { vicon: 'plus', color: BLUE }),
        button('refresh', X + Math.min(CW, 620) + 16, B - SET_H, Math.min(CW - 636, 460), SET_H, '', 'tinted', 25, { vicon: 'refresh', color: BLUE })
    ]);
    const TH = 176;                                 // the looks' strip
    const TX = X + 290;
    const PY = TOP + TH + 20;
    const settings = screen('settings', 6, [
        title('Settings'),
        after('subtitle', X + 100, hx - X - 130),
        after('note', X + 100, hx - X - 130, AMBER),
        online(),
        el('themePanel', 'rect', X, TOP, CW, TH, { color: 'surf2', radius: 22 }),
        text('themeTitle', X + 28, TOP + 42, TX - X - 44, 40, '', 31, 'wide'),
        text('themeNote', X + 28, TOP + 86, TX - X - 44, 64, '', 23, 'label', DIM, { wrap: true }),
        el('themes', 'appGrid', TX, TOP + 16, R - TX, TH - 16, { items: '', cols: 4, tileH: TH - 16, gap: 16, cardStyle: 'swatch', bar: false, empty: '' }),
        el('pages', 'appGrid', X, PY, CW + 16, B - PY + 16, { items: '', cols: 3, tileH: Math.floor((B - PY + 16) / 3), gap: 16, cardStyle: 'tile', bar: false, empty: '' })
    ]);
    const SYS_BACK = PX;
    const system = screen('system', 6, [
        back(),
        title('', SYS_BACK),
        after('note', SYS_BACK + 100, CW - 200, AMBER),
        text('unit', X, TOP, CW, 34, '', 26, 'bold'),
        text('versions', X, TOP + 38, CW, 32, '', 22, 'label', DIM),
        list('about', X, TOP + 82, CW, B - TOP - 82 - SET_H - 14, { rowH: 84, fit: true }),
        button('checkNow', X, B - SET_H, (CW - 16) / 2, SET_H, 'Check now', 'outline', 25, { vicon: 'refresh' }),
        button('restart', X + (CW + 16) / 2, B - SET_H, (CW - 16) / 2, SET_H, 'Restart head unit', 'outline', 25, { vicon: 'refresh' })
    ]);

    // a component's page: what it is on the left, the versions and the buttons in the panel on the right
    const PW = 470;
    const px = R - PW;
    const ix = X + 224;
    const AW = Math.min(640, Math.round(CW * 0.42));
    const ax = R - AW;
    const ip = X + 24;                              // the words stand on a panel: a photo look's backdrop is busy
    const lw = ax - 20 - 24 - ip;
    const AH = 270;
    const vy = TOP + AH + 20;                       // the versions' panel, under the picture
    const by = TOP + 324;                           // the buttons' row
    const app = screen('app', 1, [
        back(),
        text('name', PX, 33, R - PX - ONLINE_W - 20, 54, '', 42, 'wide'),
        online(),
        el('infoPanel', 'rect', X, TOP, ax - 20 - X, B - TOP, { color: 'surf', radius: 22 }),
        el('icon', 'appIcon', ip + 6, TOP + 30, 130, 130, { vicon: '', colors: '#3a4352,#232a35' }),
        text('author', ip + 172, TOP + 24, lw - 172, 32, '', 24, 'label', DIM),
        text('desc', ip + 172, TOP + 60, lw - 172, 190, '', 26, 'label', TEXT, { wrap: true }),
        el('facts', 'chips', ip, TOP + 262, lw, 46, { items: '' }),
        button('primary', ip, by, 460, 84, '', 'primary', 30, { vicon: 'arrowDown', color: BLUE }),
        button('secondary', ip + 476, by, Math.min(330, lw - 476), 84, '', 'outline', 28, { vicon: 'trash' }),
        el('progress', 'progress', ip, by, Math.min(600, lw), 92, { label: '', right: '', sub: '', value: 0, percent: false, size: 26, hidden: true }),
        text('problem', ip, by + 98, lw, 64, '', 24, 'label', AMBER, { wrap: true }),
        el('art', 'appArt', ax, TOP, AW, AH, {}),
        el('panel', 'rect', ax, vy, AW, B - vy, { color: 'surf', radius: 22 }),
        text('instLabel', ax + 28, vy + 18, 270, 28, '', 22, 'label', DIM),
        text('instValue', ax + 28, vy + 46, 270, 50, '', 38, 'num'),
        text('availLabel', ax + 318, vy + 18, AW - 340, 28, '', 22, 'label', DIM),
        text('availValue', ax + 318, vy + 46, AW - 340, 50, '', 38, 'num', BLUE),
        text('note1', ax + 28, vy + 106, AW - 56, 32, '', 24, 'label', DIM),
        text('note2', ax + 28, vy + 138, AW - 56, 32, '', 24, 'label', DIM),
        text('note3', ax + 28, vy + 170, AW - 56, 32, '', 24, 'label', AMBER)
    ]);

    // the confirm sheet over the page
    const SW = Math.min(1200, CW);
    const SH = 400;
    const sx = X + (CW - SW) / 2;
    const sy = (H - SH) / 2;
    const BW = (SW - 100) / 2;
    const confirm = screen('confirm', 1, [
        el('sheet', 'sheet', sx, sy, SW, SH, { radius: 24 }),
        el('icon', 'appIcon', sx + 40, sy + 36, 110, 110, { vicon: '', colors: '#3a4352,#232a35' }),
        text('title', sx + 176, sy + 44, SW - 216, 50, '', 38, 'wide'),
        el('online', 'chips', sx + SW - 340, sy + 44, 300, 48, { items: [], align: 'right' }),      // the lock popup's
        text('text', sx + 176, sy + 100, SW - 216, 66, '', 26, 'label', DIM, { wrap: true }),
        button('also', sx + 176, sy + 176, SW - 216, 76, '', 'outline', 28, { vicon: 'trash', hidden: true }),
        button('now', sx + 40, sy + SH - 138, BW, 90, '', 'primary', 31, { color: BLUE }),
        button('later', sx + 60 + BW, sy + SH - 138, BW, 90, 'Cancel', 'outline', 31),
        text('note', sx + 40, sy + SH - 40, SW - 80, 28, '', 21, 'label', DIM, { align: 'center' })
    ]);

    const QR_PW = 430;
    const qx = R - QR_PW;
    const sw = qx - ix - 24;
    const source = screen('source', 6, [
        back(),
        el('icon', 'appIcon', X + 92, M, 116, 116, { vicon: 'lock', kind: 'service', colors: '#3a4352,#232a35' }),
        text('name', ix, M, sw, 62, '', 53, 'bold'),
        text('state', ix, M + 66, sw, 32, '', 27, 'label', DIM),
        el('facts', 'chips', ix, M + 104, sw, 44, { items: [] }),
        text('desc', X, M + 166, qx - X - 24, B - BTN_H - 24 - M - 166, '', 26, 'label', AMBER, { wrap: true }),
        button('remove', X, B - BTN_H, 420, BTN_H, 'Remove', 'outline', 29, { vicon: 'trash' }),
        el('panel', 'rect', qx, M, QR_PW, H - 2 * M, { color: 'panelTop', radius: 20 }),
        text('appLabel', qx + 20, M + 14, QR_PW - 40, 34, '', 26, 'bold'),
        el('appQr', 'qr', qx + 30, M + 58, QR_PW - 60, QR_PW - 60, { text: '' }),
        text('appUrl', qx + 20, B - 40, QR_PW - 40, 26, '', 17, 'label', DIM)
    ]);

    const titleX = PX;
    const accounts = screen('accounts', 6, [
        back(),
        title('Accounts', titleX),
        after('status', titleX + 100, CW - 360),
        list('list', X, HEAD + 14, Math.min(1100, CW), B - BTN_H - 16 - HEAD - 14, { empty: 'None' }),
        button('signIn', X, B - BTN_H, 520, BTN_H, 'Sign in with GitHub', 'primary', 29, { vicon: 'plus', color: BLUE }),
        button('addToken', X + 544, B - BTN_H, 360, BTN_H, 'Add token', 'outline', 29, { vicon: 'plus' })
    ]);
    const pick = screen('pick', 6, [
        back(),
        // a repo's name takes what the status leaves
        text('title', titleX, 33, CW - 92 - 440, 54, '', 42, 'wide'),
        status('status', R - 420, 420),
        list('list', X, HEAD + 14, Math.min(1100, CW), B - BTN_H - 16 - HEAD - 14, { empty: '' }),
        button('signIn', X, B - BTN_H, 520, BTN_H, 'Sign in with GitHub', 'primary', 29, { vicon: 'plus', color: BLUE }),
        button('addToken', X + 544, B - BTN_H, 360, BTN_H, 'Add token', 'outline', 29, { vicon: 'plus' }),
        button('retry', X, B - BTN_H, 360, BTN_H, 'Try again', 'outline', 29, { vicon: 'refresh' })
    ]);
    const QR = Math.min(B - HEAD - 10, 520);
    const login = screen('login', 6, [
        back(),
        title('Sign in with GitHub', titleX),
        el('qr', 'qr', X, HEAD + 10, QR, QR, { text: '' }),
        text('code', X + QR + 40, HEAD + 36, CW - QR - 40, 94, '', 80, 'bold'),
        text('url', X + QR + 40, HEAD + 150, CW - QR - 40, 34, '', 27, 'label', DIM),
        text('status', X + QR + 40, HEAD + 200, CW - QR - 40, 34, '', 27, 'label', DIM),
        button('cancel', X + QR + 40, HEAD + 270, 360, BTN_H, 'Cancel', 'outline', 29)
    ]);
    const PQR = Math.min(B - M, 560);
    const phoneW = CW - PQR - 40;
    const phone = screen('phone', 6, [
        back(),
        title('Phone access', titleX),
        list('toggleRow', X, HEAD + 14, phoneW, LIST.rowH),
        text('url', X, HEAD + 124, phoneW, 130, '', 26, 'label', DIM, { wrap: true }),
        text('error', X, HEAD + 264, phoneW, 130, '', 26, 'label', AMBER, { wrap: true }),
        el('qr', 'qr', R - PQR, M, PQR, PQR, { text: '' })
    ]);
    // text typed on the drawn keyboard: the text box under the title, the keyboard below
    const FIELD_H = 64;
    const keysY = HEAD + 14 + FIELD_H + 16;
    const type = screen('type', 6, [
        back(),
        title('', titleX),
        el('field', 'field', X, HEAD + 14, CW, FIELD_H, { text: '', caret: true, focus: true, size: 30 }),
        el('keyboard', 'keyboard', X, keysY, CW, B - keysY, { shift: false })
    ]);
    // Wi-Fi: the networks on the left, the state and its buttons in the panel on the right
    const wbY = (k) => B - 14 - (3 - k) * BTN_H - (2 - k) * 12;      // the panel's k-th button slot (0, 1, 2; 2 is empty)
    const wifi = screen('wifi', 6, [
        back(),
        title('Wi-Fi', titleX),
        after('subtitle', titleX + 100, px - titleX - 194),
        list('allow5', X, HEAD + 14, px - X - 24, LIST.rowH),
        list('networks', X, HEAD + 14 + LIST.rowH + 8, px - X - 24, B - HEAD - 22 - LIST.rowH, { empty: '' }),
        el('panel', 'rect', px, M, PW, H - 2 * M, { color: 'panelTop', radius: 20 }),
        el('icon', 'appIcon', px + 20, M + 20, 96, 96, { vicon: 'wifi', kind: 'service', colors: '#7a808a,#3a3f47' }),
        text('state', px + 132, M + 30, PW - 152, 36, '', 28, 'bold'),
        text('info', px + 132, M + 72, PW - 152, 30, '', 23, 'label', DIM),
        text('note', px + 20, M + 132, PW - 40, wbY(0) - 12 - M - 132, '', 23, 'label', AMBER, { wrap: true }),
        button('power', px + 20, wbY(0), PW - 40, BTN_H, '', 'outline', 28, { vicon: 'wifi' }),
        button('scan', px + 20, wbY(1), PW - 40, BTN_H, '', 'outline', 28, { vicon: 'refresh' })
    ]);
    const prefer = screen('prefer', 6, [
        back(),
        title('Preferred connection', titleX),
        status('status', R - 420, 420),
        list('list', X, HEAD + 14, Math.min(1100, CW), 4 * LIST.rowH, { empty: '' }),
        list('usbPhone', X, HEAD + 14 + 4 * LIST.rowH + 8, Math.min(1100, CW), LIST.rowH, { empty: '' })
    ]);
    const GRID_Y = HEAD + 6;
    // Announcements: the photo (16:9) on the left, NEW, date, title and text on the right, the arrows below
    const PH = B - GRID_Y;
    const NW = Math.min(Math.floor(PH * 16 / 9), Math.floor(CW * 0.56));
    const NH = Math.floor(NW * 9 / 16);
    const NB = 64;
    // 3.4.52: the text's panel is the photo's other half: it starts at the photo's right edge, as high as the photo, square,
    // and lets 30 % of the backdrop through; the count and the arrows are on it too (they were hard to read on the backdrop)
    const npx = X + NW;
    const NPAD = 24;
    const tx = npx + NPAD;
    const tw = R - NPAD - tx;
    const ay = GRID_Y + NH - 14 - NB;                       // the arrows' row
    const news = screen('news', 5, [
        title('', X),
        el('newsPhoto', 'image', X, GRID_Y, NW, NH, { src: '', radius: 0 }),
        el('newsPanel', 'rect', npx, GRID_Y, R - npx, NH, { color: 'panelBottom', alpha: 0.7, radius: 0 }),
        text('newsNew', tx, GRID_Y + 18, 120, 32, '', 24, 'bold', BLUE),
        text('newsDate', tx, GRID_Y + 18, 300, 32, '', 24, 'label', TEXT, { after: 'newsNew' }),
        text('newsTitle', tx, GRID_Y + 58, tw, 92, '', 32, 'bold', TEXT, { wrap: true, fitMin: 26 }),
        text('newsBody', tx, GRID_Y + 162, tw, ay - 8 - (GRID_Y + 162), '', 25, 'label', TEXT, { wrap: true, below: 'newsTitle', gap: 12, fitMin: 19 }),
        text('status', tx, ay + 17, tw - 2 * NB - 16 - 24, 30, '', 25, 'label', TEXT, { align: 'right' }),
        el('prev', 'vbutton', R - NPAD - 2 * NB - 16, ay, NB, NB, { text: '', vicon: 'back', style: 'round', color: '#f4f7fb' }, 'event:prev'),
        el('next', 'vbutton', R - NPAD - NB, ay, NB, NB, { text: '', vicon: 'chevron', style: 'round', color: '#f4f7fb' }, 'event:next')
    ]);

    const proxyW = Math.min(1100, CW);
    const proxy = screen('proxy', 6, [
        back(),
        title('Proxy', titleX),
        list('rows', X, HEAD + 14, proxyW, 2 * LIST.rowH, { empty: '' }),
        text('error', X, HEAD + 14 + 2 * LIST.rowH + 20, proxyW, 130, '', 26, 'label', AMBER, { wrap: true })
    ]);
    return { design: { w: W, h: H }, screens: [home, store, found, tools, owned, app, confirm, installed, usb, settings, sources, system, source, accounts, pick, login, phone, type,
        wifi, prefer, proxy, news] };
}

module.exports = { compact };
