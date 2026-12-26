'use strict';
/**
 * BCS Store 3.5's own look of the drawn screens ("Titanium", the owner's approved design): the side menu, buttons, and the cards
 * of every page, in the colours of the look in use (src/bcs_look.js `ui`). Flat rectangles, lines and small pictures only: no
 * blur, no animation, nothing that keeps the renderer busy while the page stands still.
 *
 * Same signature as the other widgets: (cv, t, b, o), b the element's box. Layouts that take a press are functions of their own
 * (cardButton, heroButton), used by the drawing and by store_frame.js alike.
 */
const { withAlpha } = require('./kit_canvas.js');
const { vicon } = require('./kit_vicons.js');
const W = require('./am_widgets.js');
const look = require('./bcs_look.js');
const XMAS = require('./bcs_xmas_assets.js');

const R = 22;                                   // a card's corner
const STRIPES = ['#2c7fc4', '#0b4a7e', '#d94a2b'];     // the BCS logo's
const ui = () => look.get().ui;
const col = (t, c, d) => (c ? t[c] || c : d);
const mid = (cv, s, x, cy, size, c, opts) => cv.text(String(s), x, cy + size * 0.36, size, c, opts);
/* One line of text cut to w; returns its width. */
function line(cv, s, x, y, w, size, c, font, align) {
    return cv.text(W.fit(cv, String(s || ''), w, size, font), x, y, size, c, { font, align });
}
const card = (cv, b, r, c) => cv.roundRect(b.x, b.y, b.w, b.h, r === undefined ? R : r, c || ui().surf);

/* A primary button: the look's own two-tone fill. */
function primary(cv, b, text, size, o) {
    const u = ui(), off = o && o.off, r = Math.min(14, b.h / 2);
    cv.card(b.x, b.y, b.w, b.h, r, off ? [[0, u.btn], [1, u.btn]] : [[0, u.p[0]], [1, u.p[1]]]);
    label(cv, b, text, size, off ? u.dim : u.pt, o && o.icon);
}
function quiet(cv, b, text, size, o) {
    const u = ui();
    cv.roundRect(b.x, b.y, b.w, b.h, Math.min(14, b.h / 2), u.btn);
    label(cv, b, text, size, o && o.off ? u.dim : (o && o.color) || u.text, o && o.icon);
}
/* A button's words, with its icon before them, in the middle of the box. */
function label(cv, b, text, size, c, icon) {
    const is = icon ? Math.round(Math.min(b.h * 0.42, size * 1.25)) : 0, pad = Math.min(24, b.w * 0.09);
    const room = b.w - 2 * pad - (is ? is + 14 : 0), s = W.shrink(cv, String(text || ''), room, size, 'bold', 0.62), str = W.fit(cv, String(text || ''), room, s, 'bold');
    const tw = cv.textWidth(str, s, { font: 'bold' }), w = tw + (is ? is + (tw ? 14 : 0) : 0), x = b.x + (b.w - w) / 2;
    if (is) vicon(cv, icon, x, b.y + (b.h - is) / 2, is, c);
    if (str) mid(cv, str, x + w - tw, b.y + b.h / 2, s, c, { font: 'bold' });
}

/* ---- the side menu ---- */

const NAV_ICON = { grid: 'apps', check: 'download', display: 'news', gear: 'sliders' };
/** items: { label, vicon, badge }; o.sel the open one; o.rail the whole column it stands on (the logo's place with it). */
function nav(cv, t, b, o, items) {
    const u = ui(), ih = b.h / Math.max(1, items.length), rail = o.rail || b, ls = o.labelSize || 25, xmas = look.get().id === 'xmas';
    if (xmas) {         // White Christmas: midnight blue, a light edge, snow settled at the bottom
        cv.gradientRect(rail.x, rail.y, rail.w, rail.h, [[0, '#1b3655'], [0.3, '#0f2440'], [0.85, '#0b1b33'], [1, '#29486b']]);
        cv.fillRect(rail.x + rail.w - 2, rail.y, 2, rail.h, withAlpha('#9fd0f5', 0.5));
    } else {
        cv.fillRect(rail.x, rail.y, rail.w, rail.h, u.rail);
    }
    items.forEach((it, i) => {
        const on = i === (o.sel | 0), y = b.y + i * ih, cy = y + ih / 2, g = Math.round(Math.min(34, ih * 0.46)), c = on ? u.text : u.dim;
        if (on) {       // the open page: a slanted bar at the edge, the logo's angle
            const h = Math.min(44, ih * 0.62), y0 = cy - h / 2;
            cv.quad([[rail.x, y0], [rail.x + 16, y0], [rail.x + 6, y0 + h], [rail.x, y0 + h]], u.a);
        }
        const x = rail.x + 24;
        vicon(cv, NAV_ICON[it.vicon] || it.vicon, x, cy - g / 2, g, c);
        const tx = x + g + 14, room = rail.x + rail.w - tx - 8, s = W.shrink(cv, String(it.label), room, ls, 'bold', 0.55);
        mid(cv, W.fit(cv, String(it.label), room, s, 'bold'), tx, cy, s, c, { font: 'bold' });
        if (it.badge && String(it.badge) !== '0') {
            const rr = 13, bx = x + g - 2, by = cy - g / 2 + 1;
            cv.circle(bx, by, rr, t.upd || u.a);
            cv.text(String(it.badge), bx, by + 7, 18, '#160a04', { align: 'center', font: 'bold' });
        }
    });
}

/* ---- buttons ---- */

function button(cv, t, b, o) {
    const size = o.size || Math.round(b.h * 0.34), u = ui(), off = !!o.disabled;
    if (o.style === 'round') {
        const g = Math.min(b.w, b.h) * 0.5;
        cv.roundRect(b.x, b.y, b.w, b.h, 14, u.btn);
        vicon(cv, o.vicon, b.x + (b.w - g) / 2, b.y + (b.h - g) / 2, g, off ? u.dim : u.text);
    } else if (o.style === 'seg' || o.style === 'segOn') {      // one of two: the open one lit
        if (o.style === 'segOn') cv.roundRect(b.x, b.y, b.w, b.h, 14, u.btn2);
        label(cv, b, o.text, size, o.style === 'segOn' ? u.text : u.dim, o.vicon);
    } else if (o.style === 'primary') {
        primary(cv, b, o.text, size, { off, icon: o.vicon });
    } else {
        quiet(cv, b, o.text, size, { off, icon: o.vicon });
    }
}

/* ---- cards ---- */

/* The slanted planes behind an app's picture. */
function planes(cv, x, y, w, h, tint) {
    cv.fillRect(x, y, w, h, tint);
    const s = h * 0.7;          // how far a plane leans
    [[0.5, 0.05], [0.7, 0.08], [0.9, 0.11]].forEach(([k, a]) => {
        const x0 = x + w * k, x1 = Math.min(x + w, x0 + w * 0.18);
        cv.quad([[x0, y], [x1, y], [Math.max(x, x1 - s), y + h], [Math.max(x, x0 - s), y + h]], withAlpha('#ffffff', a));
    });
}
/* A card's rounded top, cut out of a picture drawn square: the corners painted over in the page's colour do not work over a
 * photo, so the top is a rounded card with its lower corners squared. */
function top(cv, b, h, tint) {
    cv.roundRect(b.x, b.y, b.w, Math.min(b.h, h + R), R, tint);
    const s = h * 0.7, x0 = b.x + R, w = b.w - 2 * R;
    [[0.42, 0.05], [0.62, 0.08], [0.82, 0.11]].forEach(([k, a]) => {
        const xa = x0 + w * k, xb = xa + w * 0.18;
        cv.quad([[xa, b.y], [xb, b.y], [xb - s, b.y + h], [xa - s, b.y + h]], withAlpha('#ffffff', a));
    });
}

/* White Christmas: string lights along a card's top edge, a gift in its corner (BCS's own artwork). */
function festive(cv, b, gift) {
    const lights = W.picture(XMAS.LIGHTS), h = 22;
    if (lights) {
        const w = h * lights.w / lights.h, n = Math.max(1, Math.floor((b.w - 24) / (w - 6)));
        for (let i = 0; i < n; i++) cv.image(lights, b.x + 12 + i * (w - 6), b.y + 2, w, h, 0);
    }
    const g = gift && W.picture(XMAS.GIFT);
    if (g) cv.image(g, b.x + b.w - gift * g.w / g.h - 22, b.y + 150, gift * g.w / g.h, gift, 0);
}

/* A card says the state in words: no badge on its picture as well. */
const plain = (a) => Object.assign({}, a, { badge: '' });

/** Where a card's button is: style poster, row or mini (none). */
function cardButton(c, a, style) {
    if (!a || !a.btn) return null;
    if (style === 'poster') { const w = Math.min(210, c.w * 0.46); return { x: c.x + c.w - w - 24, y: c.y + c.h - 72 - 24, w, h: 72 }; }
    if (style === 'row') { const h = Math.min(72, c.h - 28), w = 180; return { x: c.x + c.w - w - 20, y: c.y + (c.h - h) / 2, w, h }; }
    return null;
}

/* An app offered: its picture on its own colour, name, a line about it, what it runs on, and Install. */
function poster(cv, t, c, a, icon) {
    a = plain(a);
    const u = ui(), th = Math.round(c.h * 0.48), is = Math.round(th * 0.6), q = cardButton(c, a, 'poster');
    card(cv, c);
    top(cv, c, th, a.tint || '#34424f');
    cv.fillRect(c.x, c.y + th, c.w, R, u.surfSolid);
    icon(cv, t, a, c.x + 30, c.y + th - is - 26, is, a.tint);
    if (look.get().id === 'xmas') festive(cv, c, 46);
    const x = c.x + 30, w = c.w - 60, ns = W.shrink(cv, a.title, w, 34, 'wide', 0.75);
    line(cv, a.title, x, c.y + th + 52, w, ns, u.text, 'wide');
    const rows = Math.max(1, Math.floor((c.h - th - 62 - 108) / 31));
    W.wrap(cv, a.tag || '', x, c.y + th + 62, w, 24, u.dim, rows, 'label');
    const lw = (q ? q.x : c.x + c.w) - x - 16, foot = a.idle ? a.hmi : a.sub;
    line(cv, foot, x, c.y + c.h - 52, lw, W.shrink(cv, foot, lw, 23, undefined, 0.65), a.idle ? u.dim : col(t, a.subColor, u.dim));
    if (q) primary(cv, q, a.btn, 27);
}

/* An app or tool as a row: name, a line, and Install, Update or its state with an arrow to its page. */
function row(cv, t, c, a, icon) {
    a = plain(a);
    const u = ui(), s = Math.round(Math.min(76, c.h - 28)), q = cardButton(c, a, 'row'), cy = c.y + c.h / 2;
    card(cv, c);
    icon(cv, t, a, c.x + 20, cy - s / 2, s);
    const x = c.x + 20 + s + 24;
    let end = q ? q.x - 18 : c.x + c.w - 24;
    if (q) primary(cv, q, a.btn, 26);
    else {
        W.chevron(cv, end - 8, cy, 22, 'right', 3.5, u.dim);
        end -= 36;
        const sw = Math.min(300, c.w * 0.4), ss = W.shrink(cv, String(a.sub || ''), sw, 24, 'label', 0.7), st = W.fit(cv, String(a.sub || ''), sw, ss);
        end -= cv.text(st, end, cy + 9, ss, col(t, a.subColor, u.dim), { align: 'right' }) + 20;
    }
    const w = end - x, sub = q && !a.idle ? a.sub : a.tag;
    if (!sub) { mid(cv, W.fit(cv, a.title, w, 29, 'bold'), x, cy, 29, u.text, { font: 'bold' }); return; }
    line(cv, a.title, x, cy - 3, w, 29, u.text, 'bold');
    line(cv, sub, x, cy + 30, w, W.shrink(cv, sub, w, 23, 'label', 0.7), q && !a.idle ? col(t, a.subColor, u.dim) : u.dim);
}

/* Home's small card: picture, name, state. */
function mini(cv, t, c, a, icon) {
    a = plain(a);
    const u = ui(), s = Math.round(Math.min(92, c.h * 0.62)), cy = c.y + c.h / 2, x = c.x + 22 + s + 20, w = c.x + c.w - x - 14;
    card(cv, c);
    icon(cv, t, a, c.x + 22, cy - s / 2, s);
    line(cv, a.title, x, cy - 2, w, W.shrink(cv, a.title, w, 28, 'bold', 0.8), u.text, 'bold');
    const sub = a.idle ? a.hmi : a.sub;
    line(cv, sub, x, cy + 31, w, W.shrink(cv, sub, w, 23, 'label', 0.8), a.idle ? u.dim : col(t, a.subColor, u.dim));
}

/* A Settings page's tile. */
function tile(cv, t, c, a) {
    const u = ui(), g = Math.round(Math.min(44, c.h * 0.46)), cy = c.y + c.h / 2, x = c.x + 26 + g + 24, w = c.x + c.w - x - 14;
    card(cv, c);
    vicon(cv, a.vicon, c.x + 26, cy - g / 2, g, a.iconColor === 'warn' ? t.warn : u.a);
    line(cv, a.title, x, a.sub ? cy - 4 : cy + 10, w, W.shrink(cv, a.title, w, 27, 'bold', 0.8), u.text, 'bold');
    if (a.sub) line(cv, a.sub, x, cy + 27, w, W.shrink(cv, a.sub, w, 22, 'label', 0.85), col(t, a.subColor, u.dim));
}

/* Settings: a look to choose. */
function swatch(cv, t, c, a) {
    const l = look.LOOKS[a.id].ui, u = ui(), h = Math.round(c.h * 0.46), x = c.x + 22, y = c.y + (c.h - h) / 2;
    card(cv, c, 16, l.swatch);
    cv.strokeRoundRect(c.x, c.y, c.w, c.h, 16, a.selected ? 4 : 1.5, a.selected ? l.a : withAlpha('#ffffff', 0.16));
    cv.quad([[x + h * 0.6, y], [x + h * 1.05, y], [x + h * 0.45, y + h], [x, y + h]], l.p[0]);
    const tx = x + h * 1.05 + 20, w = c.x + c.w - tx - 14, words = a.title.split(' '), two = words.length > 1;
    const s = Math.min(25, ...(two ? [words[0], words.slice(1).join(' ')] : words).map((p) => W.shrink(cv, p, w, 25, 'bold', 0.7)));
    if (two) {
        line(cv, words[0], tx, c.y + c.h / 2 - 5, w, s, u.text, 'bold');
        line(cv, words.slice(1).join(' '), tx, c.y + c.h / 2 + s, w, s, u.text, 'bold');
    } else mid(cv, W.fit(cv, a.title, w, s, 'bold'), tx, c.y + c.h / 2, s, u.text, { font: 'bold' });
}
const CARDS = { poster, row, mini, tile, swatch };

/* ---- Home ---- */

/* The map behind BCS NAV: roads, water and a lit route, in a box 640 x 316 at (x, y), wider to the left. */
function map(cv, x0, y0, wide, h) {
    const k = h / 316, P = (x, y) => [x0 + x * k, y0 + y * k], left = -wide / k;
    const road = (pts, w, c) => { const q = pts.map((p) => P(p[0], p[1])); cv.polyline(q, w * k, c); q.slice(1, -1).forEach((p) => cv.circle(p[0], p[1], w * k / 2, c)); };
    cv.fillRect(x0 - wide, y0, wide + 640 * k, h, '#0e2523');
    // water along the bottom, a park at the top right
    const shore = [[left, 268], [left * 0.6, 236], [left * 0.3, 262], [-20, 250], [90, 230], [180, 246], [260, 236], [360, 230], [420, 262], [470, 316]].map((p) => P(p[0], p[1]));
    cv.fillUnder(shore, y0 + h, '#0b3a4c');
    cv.quad([P(470, 0), P(640, 0), P(640, 86), P(536, 120)], '#174034');
    cv.quad([P(250, 40), P(342, 18), P(368, 92), P(280, 122)], '#15332f');
    cv.quad([P(96, 108), P(192, 74), P(214, 144), P(120, 166)], '#15332f');
    for (let x = 60; x > left + 80; x -= 165) road([[x, 0], [x + 72, 316]], 6, '#28504a');
    [[190, 266], [330, 392], [600, 542]].forEach((p) => road([[p[0], 0], [p[1], 316]], 6, '#28504a'));
    road([[left, 68 + (-left) * 0.09], [640, 11]], 6, '#28504a');
    road([[left, 174 + (-left) * 0.076], [640, 127]], 6, '#28504a');
    road([[left, 96], [left * 0.5, 120], [-10, 128], [80, 113], [170, 124], [270, 126], [366, 116], [450, 90], [540, 72], [640, 72]], 14, '#3e6f67');
    road([[451, 0], [447, 80], [456, 160], [474, 240], [500, 316]], 14, '#3e6f67');
    const route = [[350, 316], [338, 214], [342, 193], [364, 178], [436, 164], [452, 154], [458, 132], [456, 100], [462, 83], [480, 74], [584, 62]];
    road(route, 23, '#0a1b19'); road(route, 13, '#5cf0b4');
    const d = P(584, 62); cv.circle(d[0], d[1], 15 * k, '#f3f5f7'); cv.circle(d[0], d[1], 6 * k, '#0e2523');
    // the car's arrow
    cv.quad([P(343, 220), P(371, 288), P(341, 273), P(341, 273)], '#ffffff');
    cv.quad([P(343, 220), P(341, 273), P(315, 291), P(315, 291)], '#ffffff');
}

/** The banner's button. */
const heroButton = (b) => ({ x: b.x + 34, y: b.y + b.h - 28 - 72, w: Math.min(230, b.w * 0.3), h: 72 });
/** o: { title, tag, btn, app (the icon's fields), art: 'map' | '' }. The picture's edge has the logo's slant and stripes. */
function hero(cv, t, b, o, icon) {
    const u = ui(), aw = Math.max(Math.min(640, b.w * 0.6), b.w - 620), lean = b.h * 0.65, ax = b.x + b.w - aw, a = o.app || {};
    cv.clip(b.x, b.y, b.w, b.h);
    if (o.art === 'map') map(cv, b.x + b.w - 640 * b.h / 316, b.y, aw - 640 * b.h / 316 + 1, b.h);
    else {
        planes(cv, ax, b.y, aw, b.h, a.tint || '#24303b');
        const s = b.h * 0.56; icon(cv, t, a, b.x + b.w - aw * 0.42 - s / 2, b.y + (b.h - s) / 2, s, a.tint);
    }
    // the words' half over it, with the slant
    const c = u.surf2Solid;
    cv.fillRect(b.x, b.y, ax - b.x, b.h, c);
    cv.quad([[ax - 1, b.y], [ax + lean, b.y], [ax, b.y + b.h], [ax - 1, b.y + b.h]], c);
    STRIPES.forEach((s, i) => { const x = ax + lean + i * 18; cv.quad([[x, b.y], [x + 14, b.y], [x + 14 - lean, b.y + b.h], [x - lean, b.y + b.h]], s); });
    cv.noclip();
    corners(cv, t, b);
    const s = 84, w = ax + lean * 0.62 - b.x - 34 - s - 22;
    icon(cv, t, a, b.x + 34, b.y + 28, s, c);
    const ns = W.shrink(cv, String(o.title || ''), w, 46, 'wide', 0.6);
    mid(cv, W.fit(cv, String(o.title || ''), w, ns, 'wide'), b.x + 34 + s + 22, b.y + 28 + s / 2, ns, u.text, { font: 'wide' });
    W.wrap(cv, o.tag || '', b.x + 34, b.y + 126, ax + lean * 0.3 - b.x - 34, 26, u.soft, o.btn ? 2 : 5, 'label');
    if (o.btn) primary(cv, heroButton(b), o.btn, 27);
}
/* Rounded corners over a square picture: the page's colour outside the corner (only where the page is one colour). */
function corners(cv, t, b) {
    if (look.get().photo) return;
    const n = 5, bg = look.get().ui.bg;
    [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]].forEach(([x, y, dx, dy]) => {
        for (let i = 0; i < n; i++) {
            const p = (j) => { const a = j * Math.PI / 2 / n; return [x + dx * R * (1 - Math.sin(a)), y + dy * R * (1 - Math.cos(a))]; };
            const q = p(i), r = p(i + 1);
            cv.quad([[x, y], q, r, r], bg);
        }
    });
}

/* Home: how many updates wait; Updates: the same, with its button under it (o.tall). o: { count, title, sub, accent }. */
function stat(cv, t, b, o) {
    const u = ui(), c = o.count > 0 ? t.upd : u.dim, n = String(o.count | 0);
    card(cv, b, R, u.surf2);
    if (o.tall) {
        cv.text(n, b.x + 30, b.y + 128, 130, c, { font: 'digits' });
        const w = b.w - 60, s = W.shrink(cv, o.title, w, 33, 'wide', 0.7);
        line(cv, o.title, b.x + 30, b.y + 186, w, s, u.text, 'wide');
        W.wrap(cv, o.sub || '', b.x + 30, b.y + 198, w, 24, u.dim, 3, 'label');
        return;
    }
    const nw = cv.text(n, b.x + 28, b.y + b.h / 2 + 27, 76, c, { font: 'digits' }), x = b.x + 28 + nw + 24, w = b.x + b.w - 54 - x;
    line(cv, o.title, x, b.y + b.h / 2 - 4, w, W.shrink(cv, o.title, w, 28, 'bold', 0.7), u.text, 'bold');
    line(cv, o.sub, x, b.y + b.h / 2 + 29, w, W.shrink(cv, o.sub, w, 23, 'label', 0.8), u.dim);
    W.chevron(cv, b.x + b.w - 34, b.y + b.h / 2, 24, 'right', 3.5, u.dim);
}

/* Home: the latest announcement, its photo cut to the tile, its title on it. o: { src, title, fresh }. */
function newsTile(cv, t, b, o) {
    const u = ui(), img = o.src ? W.picture(o.src) : null;
    card(cv, b, R, u.surf2);
    if (img) {
        const h = b.w * img.h / img.w;              // the photo's width fills the tile; its lower middle shows
        cv.clip(b.x, b.y, b.w, b.h);
        cv.image(img, b.x, b.y - Math.max(0, h - b.h) * 0.72, b.w, Math.max(h, b.h), 0);
        cv.noclip();
        cv.fillRect(b.x, b.y + b.h - 54, b.w, 54, withAlpha('#080a0d', 0.86));
        corners(cv, t, b);
    }
    const y = img ? b.y + b.h - 27 : b.y + b.h / 2, x = b.x + 24;
    let tx = x;
    if (o.fresh) { cv.circle(x + 7, y, 7, t.upd); tx += 26; }
    mid(cv, W.fit(cv, o.title || '', b.x + b.w - 20 - tx, 24, 'bold'), tx, y, 24, u.text, { font: 'bold' });
}

/* An app's page: its picture on its own colour. */
function art(cv, t, b, o, icon) {
    if (o.art === 'map') {
        cv.clip(b.x, b.y, b.w, b.h);
        map(cv, b.x + b.w - 640 * b.h / 316, b.y, Math.max(0, b.w - 640 * b.h / 316) + 1, b.h);
        cv.noclip();
        corners(cv, t, b);
        return;
    }
    top(cv, b, b.h - R, o.tint || '#34424f');
    const s = Math.round(b.h * 0.56);
    icon(cv, t, Object.assign({}, o, { badge: '' }), b.x + (b.w - s) / 2, b.y + (b.h - s) / 2, s, o.tint);
}

module.exports = { nav, button, CARDS, cardButton, hero, heroButton, stat, newsTile, art, ui };
