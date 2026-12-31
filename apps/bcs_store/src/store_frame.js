'use strict';
/**
 * One frame of the Store's renderer screens: the page on top's screen
 * (src/store_compact.js) with its values (src/store_ui.js), drawn by am_gpu.js
 * in design pixels, and what on it can be pressed, in focus order, with
 * where it is: the controller's proxies (src/store_drawn.js), touch and the
 * focus ring use the same list. No I/O (tools/test_screens.js).
 *
 *   frame(model, { textScale, focus, scroll, layout }) -> { screen, rec, items, regions, icons }
 *   layoutOf(model, frame()'s options) -> its items, regions and icons, without drawing (a focus out of view
 *   scrolls as in frame())
 *   dragOf(model, { textScale, scroll, layout }, key) -> what a drag of grid or list key draws (store_drawn.js)
 *   dragFrame(drag, baseLayer, rowsLayer, from, top, textScale) -> one frame of that drag
 *   toward(items, i, dir) -> the item the controller's tilt dir ('N', 'E', 'S', 'W') moves the focus to from item i
 *
 * layout: placement()'s; iDrive 7's when null.
 *
 * items: { x, y, w, h, r, label, act, reveal?, box? }; an item of a grid or
 * list carries box: its grid's or list's box, which bounds where it takes a
 * touch, and while not wholly in view reveal { key, top }: the scroll that
 * shows it.
 * regions: the scrolling grids and lists, { key, x, y, w, h, step, max }.
 * scroll ({ key: rows scrolled, fractional }) is kept by the caller and
 * follows the focus.
 */
const { record } = require('./am_gpu.js');
const { Recorder } = require('./kit_record.js');
const { withAlpha } = require('./kit_canvas.js');
const look = require('./bcs_look.js');
const { BG, CARBON } = require('./bcs_bg.js');
const { PHOTO, WORD } = require('./bcs_newyear_assets.js');
const customBg = require('./bcs_custom_bg.js');
const season = require('./bcs_season.js');
const { view, icons } = require('./store_ui.js');
const { tabCells } = require('./am_widgets.js');
const { gridView, listView, navItems, rightBoxes, keyBoxes, shown, cardBox } = require('./am_store_widgets.js');
const { cardButton } = require('./bcs_ui.js');
const { compact } = require('./store_compact.js');
const { t } = require('./i18n.js');

const COMPACT_H = 700;                    // a box lower than this (iDrive 7) is laid out at scale 1
const DESIGN_H = 632;                     // a higher one (iDrive 8) as this high, scaled up
/* The layout when a caller gives none (tests, sizes alone): iDrive 7's. */
let baseLayout = null;
const base = () => baseLayout || (baseLayout = compact(1796, 632));
// a rectangle's colour by the look's name for it (src/bcs_look.js ui)
const SURFACES = { surf: () => look.get().ui.surf, surf2: () => look.get().ui.surf2, seg: () => look.get().ui.surfSolid, panelTop: () => look.get().ui.surf2 };
const FOCUS = '#ffffff';
const EPS = 1e-6;                         // rows: a scrolled row this close to the edge counts as shown
const SIZES = ['rowH', 'tileH', 'size'];  // a layout's own sizes: kept over the values' (made for the design)
const { wrapLines } = require('./am_widgets.js');
const measure = new Recorder(1, 1);       // text widths, as drawn
const WORDS = ['text', 'title', 'label', 'empty', 'items'];   // a layout's own words, in the display language
const AFTER_GAP = 24;                     // a text placed after another (opts.after): the room between them

/* The layout for box w x h and its placement: the scale and offset (device = logical * scale + o) and the part of the layout it
 * shows (viewport, logical px). One layout for both head units (src/store_compact.js): iDrive 7's box at scale 1, iDrive 8's
 * higher one as DESIGN_H high and as wide as that leaves, scaled up. */
function placement(w, h) {
    if (h < COMPACT_H) {
        return { scale: 1, ox: 0, oy: 0, viewport: { x: 0, y: 0, w, h }, layout: compact(w, h) };
    }
    const scale = h / DESIGN_H;
    const lw = Math.floor(w / scale);
    return { scale, ox: Math.round((w - lw * scale) / 2), oy: 0, viewport: { x: 0, y: 0, w: lw, h: DESIGN_H }, layout: compact(lw, DESIGN_H) };
}

/* The components in focus order: on a tab its side menu first; on a page
 * its own items, then Back, then the side menu; a confirm step only its
 * buttons, Cancel first, and the BCS logo and the picture where they take taps (the lock screen: iDrive 8's
 * box starts below the logo). */
function ordered(st, page) {
    const cs = st.components;
    if (st.name === 'confirm') {
        return ['later', 'now', 'also', 'headerLogo', 'icon'].map((n) => cs.find((c) => c.name === n)).filter(Boolean);
    }
    if (!page) {
        return cs;
    }
    const by = (n) => cs.filter((c) => c.name === n);
    return cs.filter((c) => c.name !== 'nav' && c.name !== 'back').concat(by('back'), by('nav'));
}

function itemsOf(st, page) {
    const items = [];
    const regions = [];
    // the lock popup's taps (3.5.10): the picture and the words beside it, and room around the logo, 29 px high on iDrive 7
    const roomy = (it, c) => (!it.act || it.act.do !== 'logo-tap' ? it : c.name === 'icon'
        ? Object.assign(it, { x: it.x - 36, y: it.y - 32, w: it.w + 560, h: it.h + 58 }) : Object.assign(it, { x: it.x - 12, y: it.y - 12, w: it.w + 24, h: it.h + 44 }));
    ordered(st, page).forEach((c) => {
        const o = c.opts || {};
        const b = { x: c.x, y: c.y, w: c.w, h: c.h };
        if (o.hidden) {
            return;
        }
        if (c.gpu === 'sideNav') {
            const list = navItems(o);
            const ih = b.h / Math.max(1, list.length);
            // the whole cell of each tab is the button (a 2 px margin for the focus ring): the side menu was hard to hit with 8 and 16 px of dead space around it
            list.forEach((it, i) => items.push({ x: b.x + 2, y: b.y + i * ih + 2, w: b.w - 4, h: ih - 4, r: 16, label: it.label, act: it.act }));
        } else if (c.gpu === 'vbutton') {
            if (o.act && !o.disabled) {
                const round = o.style === 'round';
                items.push({ x: b.x, y: b.y, w: b.w, h: b.h, r: round ? b.w / 2 : Math.min(18, b.h / 2), label: o.text || 'Back', act: o.act });
            }
        } else if (c.gpu === 'tabs') {
            const t = tabCells(b, o);
            String(o.items).split(',').forEach((label, i) => items.push({ x: b.x + i * (t.cw + t.gap), y: b.y, w: t.cw, h: b.h, r: 14,
                label: label.trim(), act: (o.acts || [])[i] }));
        } else if (c.gpu === 'appGrid') {
            const g = gridView(b, o);
            const key = `${st.name}.${c.name}`;
            regions.push({ key, x: b.x, y: b.y, w: b.w, h: b.h, step: g.step, max: g.max, across: g.across });
            g.all.forEach((it, k) => {
                const row = Math.floor(k / g.cols);
                const cb = cardBox(b, g, k);
                const item = Object.assign({}, cb, { r: o.cardStyle === 'swatch' ? 16 : 22, label: it.title, act: it.act, box: b });
                if (row < g.top || row + 1 > g.top + g.shown + EPS) {
                    item.reveal = { key, top: row < g.top ? row : row + 1 - g.shown };
                }
                items.push(item);
                // the card's Install now / Update now button: its own item, after the card so a press on it wins
                const q = it.btn && it.btnAct ? cardButton(cb, it, o.cardStyle) : null;
                if (q) {
                    items.push({ x: q.x, y: q.y, w: q.w, h: q.h, r: 14, label: it.btn, act: it.btnAct, box: b, reveal: item.reveal });
                }
            });
            // the footer row (o.more): pressing it, or the controller on it, loads the next tiles like a scroll to the end
            if (o.more && o.moreAct) {
                const fr = g.rows - 1;
                const item = g.across ? Object.assign(cardBox(b, g, fr), { r: 22, label: 'More', act: o.moreAct, box: b })
                    : { x: b.x, y: b.y + (fr - g.top) * g.th, w: b.w - g.gap, h: g.th - g.gap, r: 22, label: 'More', act: o.moreAct, box: b };
                if (fr < g.top || fr + 1 > g.top + g.shown + EPS) {
                    item.reveal = { key, top: fr < g.top ? fr : fr + 1 - g.shown };
                }
                items.push(item);
            }
        } else if (c.gpu === 'appList') {
            const v = listView(b, o);
            const key = `${st.name}.${c.name}`;
            const gap = v.gap;
            regions.push({ key, x: b.x, y: b.y, w: b.w, h: b.h, step: v.rh, max: v.max });
            v.all.forEach((it, k) => {
                const y = b.y + (k - v.top) * v.rh;
                const out = k < v.top || k + 1 > v.top + v.n + EPS;
                const reveal = out ? { key, top: k < v.top ? k : k + 1 - v.n } : undefined;
                items.push({ x: b.x, y, w: b.w, h: v.rh - gap, r: 22, label: it.title, act: it.act, reveal, box: b, list: key });
                if (it.chipAct) {
                    const chip = rightBoxes({ x: b.x, y, w: b.w, h: v.rh - gap }, it, measure, o.ctlK).find((rb) => rb.kind === 'chip');
                    if (chip) {
                        const ch = 72 * (o.ctlK || 1);
                        items.push({ x: chip.x, y: y + (v.rh - gap - ch) / 2, w: chip.w - 12, h: ch, r: ch / 2, label: chip.arg, act: it.chipAct, reveal, box: b,
                            list: key });
                    }
                }
            });
        } else if (c.gpu === 'keyboard') {
            // each key presses what it types now (Shift: capitals, the symbols page: its symbols)
            keyBoxes(b, o).forEach((k) => {
                const key = shown(k, o);
                items.push({ x: k.x, y: k.y, w: k.w, h: k.h, r: 18, label: key, act: { do: 'key', key } });
            });
        } else if (c.gpu === 'hero') {
            if (o.act && o.btn) {           // the whole banner is the button
                items.push({ x: b.x, y: b.y, w: b.w, h: b.h, r: 22, label: o.btn, act: o.act });
            }
        } else if (c.gpu === 'statTile' || c.gpu === 'newsTile') {
            items.push({ x: b.x, y: b.y, w: b.w, h: b.h, r: 22, label: o.title || c.name, act: o.act });
        } else if ((c.gpu === 'image' || c.gpu === 'appIcon') && o.act) {
            // the lock screen's BCS logo and lock picture (store_ui.js lockedView): the backdoor's taps (bcs_lock.js)
            items.push(roomy({ x: b.x, y: b.y, w: b.w, h: b.h, r: 0, label: 'BCS', act: o.act }, c));
        }
    });
    return { items: items.filter((it) => it.act), regions };
}

/* A layout's options with its words in the display language. */
function translated(opts) {
    const out = Object.assign({}, opts);
    WORDS.filter((k) => typeof out[k] === 'string' && out[k]).forEach((k) => { out[k] = t(out[k]); });
    return out;
}

/* The screen object am_gpu.js draws: the layout's components with the
 * values over their own options (a layout's own SIZES kept) and the kept
 * scroll. A text with opts.after starts at least AFTER_GAP right of the
 * end of that one's text, one with opts.below under that text's last line. A shown component with opts.shift ({ name: [dx,
 * dw] }) moves those components right by dx and widens them by dw. */
function screenOf(v, scroll, layout) {
    const def = (layout || base()).screens.find((s) => s.name === v.screen);
    const components = [];
    def.components.filter((c) => c.name !== 'bgPhoto' || look.get().photo).forEach((c) => {
        const opts = look.paint(Object.assign(translated(c.opts), v.values[c.name] || {}));
        if (c.name === 'bgPhoto') {
            const key = look.get().photo || 'red';
            const embedded = key === 'newyear' ? season.get() || PHOTO : key === 'carbon' ? CARBON : BG;
            opts.src = customBg.get(key, embedded);        // a live override file for this look, else its own picture
            opts.scrim = look.get().ui.scrim;              // darkened, so the words on it read
            opts.scrimColor = look.get().ui.bg;
        }
        if (c.name === 'greeting' && look.get().id === 'newyear') {        // the season's words in Home's header, while no button needs the room
            const taken = ['restartNow', 'safeModeOff'].some((n) => v.values[n] && !v.values[n].hidden);
            opts.src = WORD;
            opts.hidden = taken;
        }
        SIZES.filter((k) => c.opts[k] !== undefined).forEach((k) => { opts[k] = c.opts[k]; });
        if (c.gpu === 'rect' && SURFACES[opts.color]) {
            opts.color = SURFACES[opts.color]();
        }
        if (c.gpu === 'appGrid' || c.gpu === 'appList') {
            opts.top = scroll[`${def.name}.${c.name}`] || 0;
        }
        components.push(Object.assign({}, c, { opts }));
        if (c.name === 'bgPhoto') {
            // An admin's own override photo rarely comes pre-faded like the built-in backdrops do, so lay a dark
            // rect over it (same box) when bcs_custom_bg.js says this look's photo wants one - none for the three
            // built-in looks, which already keep their own text readable (src/bcs_custom_bg.js).
            const strength = customBg.overlay(look.get().photo || 'red');
            if (strength > 0) {
                const alpha = Math.max(0, Math.min(255, Math.round(strength * 255))).toString(16).padStart(2, '0');
                components.push({ name: 'bgOverlay', rtype: 'gpu', gpu: 'rect', x: c.x, y: c.y, w: c.w, h: c.h,
                    opts: { color: `#000000${alpha}`, radius: 0 } });
            }
        }
    });
    const shift = Object.assign({}, ...components.filter((c) => c.opts.shift && !c.opts.hidden).map((c) => c.opts.shift));
    const placed = components.map((c) => (!shift[c.name] ? c
        : Object.assign({}, c, { x: c.x + shift[c.name][0], w: c.w + shift[c.name][1] })));
    return { kind: 'gpu', name: def.name, theme: look.get().theme, bg: 'theme',
        components: placed.map((c) => {
            const over = c.opts.below && placed.find((o) => o.name === c.opts.below);
            if (over) {         // starts under that text's last line as wrapped, and keeps its own bottom
                const rows = Math.min(Math.floor(over.h / (over.opts.size * 1.25)), wrapLines(measure, over.opts.text, over.w, over.opts.size, over.opts.font));
                const y = Math.round(over.y + rows * over.opts.size * 1.25 + (c.opts.gap || 0));
                return Object.assign({}, c, { y, h: Math.max(0, c.y + c.h - y) });
            }
            const a = c.opts.after && placed.find((o) => o.name === c.opts.after);
            const end = a && a.opts.text ? a.x + measure.textWidth(a.opts.text, a.opts.size, { font: a.opts.font }) + AFTER_GAP : 0;
            return end > c.x ? Object.assign({}, c, { x: Math.round(end), w: Math.max(0, c.w - Math.round(end - c.x)) }) : c;
        }) };
}

/* record()'s options for a layout (null: the iDrive 8 design). */
const recordOpts = (layout, textScale) => {
    const d = (layout || base()).design;
    return { textScale: textScale || 1, design: d, area: { x: 0, y: 0, w: d.w, h: d.h } };
};

/* A drag of grid or list key, so a drag frame moves its rows without the
 * frame built again: rec, the frame as it is without the grid's or list's
 * rows (what is behind them shows between them); box, step (a row's
 * height), rows (their count), shown (rows the box holds), max (the
 * largest scroll); bar, the grid's scroll bar colour (null: a list, no
 * bar); and draw(from, n): rows from..from+n drawn from 0, 0, n * step
 * high. null when key is not on the screen or has nothing to scroll. */
function dragOf(m, opts, key) {
    const o = opts || {};
    const layout = o.layout || null;
    const st = screenOf(view(m), o.scroll || {}, layout);
    const c = st.components.find((x) => `${st.name}.${x.name}` === key);
    if (!c || (c.gpu !== 'appGrid' && c.gpu !== 'appList') || c.opts.hidden) {
        return null;
    }
    const b = { x: c.x, y: c.y, w: c.w, h: c.h };
    const grid = c.gpu === 'appGrid';
    const g = grid ? gridView(b, c.opts) : listView(b, c.opts);
    if (g.max <= 0) {
        return null;
    }
    const step = grid ? g.step : g.rh;
    const across = !!g.across;
    const ro = recordOpts(layout, o.textScale);
    const without = Object.assign({}, st, { components: st.components.map((x) => (x === c
        ? Object.assign({}, c, { opts: Object.assign({}, c.opts, { hidden: true }) }) : x)) });
    const draw = (from, n) => record({ kind: 'gpu', name: st.name, theme: st.theme, bg: 'none',
        components: [Object.assign({}, c, { x: 0, y: 0, [across ? 'w' : 'h']: n * step,
            opts: Object.assign({}, c.opts, { top: from, bar: false }, across ? { tileW: step, fixed: true } : {}) })] },
    Object.assign({}, ro, { design: { w: across ? n * step : b.w, h: across ? b.h : n * step }, area: { x: 0, y: 0, w: across ? n * step : b.w, h: across ? b.h : n * step } }));
    return { rec: record(without, ro), box: b, step, across, rows: grid ? g.rows : g.all.length, shown: grid ? g.shown : g.n, max: g.max,
        bar: grid && !across && c.opts.bar !== false ? withAlpha(look.get().ui.text, 0.25) : null, draw };
}

/* A frame of a drag (dragOf's d): baseLayer, the layer of d.rec, and
 * rowsLayer, the layer of d.draw(from, n), drawn with the rows at scroll
 * top (rows) in the box, and the grid's scroll bar. */
function dragFrame(d, baseLayer, rowsLayer, from, top, textScale) {
    const b = d.box;
    const r = new Recorder(d.rec.w, d.rec.h, { textScale: textScale || 1 });
    r.clear([0, 0, 0, 0]);
    r.blit(baseLayer, 0, 0);
    r.clip(b.x, b.y, b.w, b.h);
    if (d.across) {
        r.blit(rowsLayer, b.x + (from - top) * d.step, b.y);
    } else {
        r.blit(rowsLayer, b.x, b.y + (from - top) * d.step);
    }
    r.noclip();
    if (d.bar && d.max > 0) {
        const h = b.h * d.shown / d.rows;
        r.roundRect(b.x + b.w - 6, b.y + (b.h - h) * top / d.max, 6, h, 3, d.bar);
    }
    return r;
}

/* frame() without the drawing: what can be pressed and where, the scrolling
 * regions and the pictures. */
function layoutOf(m, opts) {
    const o = opts || {};
    const scroll = o.scroll || {};
    const v = view(m);
    const page = m.stack.length > 1;
    const layout = o.layout || null;
    let st = screenOf(v, scroll, layout);
    let laid = itemsOf(st, page);
    const it = laid.items[o.focus];
    if (it && it.reveal) {
        scroll[it.reveal.key] = it.reveal.top;
        st = screenOf(v, scroll, layout);
        laid = itemsOf(st, page);
    }
    return { st, screen: v.screen, items: laid.items, regions: laid.regions, icons: icons(v), values: v.values };
}

function frame(m, opts) {
    const o = opts || {};
    const l = layoutOf(m, o);
    const rec = record(l.st, recordOpts(o.layout || null, o.textScale));
    const f = l.items[o.focus];
    if (f && !f.reveal) {
        rec.strokeRoundRect(f.x - 8, f.y - 8, f.w + 16, f.h + 16, f.r + 8, 5, FOCUS);   // (square in Performance Red: the recorder)
    }
    return { screen: l.screen, rec, items: l.items, regions: l.regions, icons: l.icons, values: l.values };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/* The item under (x, y) (design px), or -1: a scrolled one where its grid or
 * list shows it. */
function hit(items, x, y) {
    for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if ((!it.box || inside(it.box, x, y)) && inside(it, x, y)) {
            return i;
        }
    }
    return -1;
}

/* The item a tilt of the controller moves the focus to from items[i], of those ahead that way: one in line (sharing
 * some of items[i]'s span across the tilt) first, the nearest ahead and of those the nearest to the side; else one at
 * most as far off to the side as ahead, the nearest with the distance to the side counting double. null when none
 * is. Items out of view count where a scroll puts them. */
function toward(items, i, dir) {
    const cur = items[i];
    if (!cur) {
        return null;
    }
    const across = dir === 'E' || dir === 'W';
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    let best = null;
    let score = Infinity;
    items.forEach((it, k) => {
        const dx = it.x + it.w / 2 - cx;
        const dy = it.y + it.h / 2 - cy;
        const ahead = dir === 'E' ? dx : dir === 'W' ? -dx : dir === 'S' ? dy : -dy;
        const side = across ? Math.abs(dy) : Math.abs(dx);
        const inLine = across ? it.y < cur.y + cur.h && cur.y < it.y + it.h : it.x < cur.x + cur.w && cur.x < it.x + it.w;
        const s = inLine ? ahead * 1e4 + side : 1e12 + ahead + 2 * side;
        if (k !== i && ahead > 4 && (inLine || side <= ahead) && s < score) {
            score = s;
            best = k;
        }
    });
    return best;
}

module.exports = { frame, layoutOf, dragOf, dragFrame, hit, placement, toward };
