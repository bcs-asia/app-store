'use strict';
/**
 * BCS Store's looks, the choice on Settings > Theme:
 *
 *   xmas  BCS Christmas    (3.4.25, replaces BCS Blue, the default; 3.4.39 gives it its own holly-green accent, see
 *                          below) a midnight-blue winter night with gold: snowy mountains, string lights, dark
 *                          glass cards with gold frames
 *   red   Performance Red  the black and red sport look: square cards with a red corner flag, a flat red tab, the M4 GT3 backdrop
 *   carbon Luxury Carbon   black carbon fibre with a light sweep, gold buttons and thin gold frames
 *
 * The layouts and the view-model name one accent, RED (the Performance Red's); the drawing maps it to the chosen
 * look's (accent()), and the widgets (src/am_store_widgets.js) draw each look's own style. The choice is kept by the
 * Store in data/look (src/store.js) and reaches the drawing through the model's `look`.
 *
 * 3.4.39: BCS Christmas used to share Performance Red's exact accent (RED, #e4002b) - its own cards, frame lines,
 * tags and nav highlight all drew in the very same red as the Performance Red look, so next to the different
 * backdrop photo they were otherwise hard to tell apart at a glance. It now has its own accent, a holly green
 * (XMAS_GREEN below), distinct from both Performance Red (red) and Luxury Carbon (gold) - accent() and paint()
 * below still repaint every layout's shared RED literal to whichever look is in use, so this one line is enough to
 * carry the new colour through every card, frame line, tag and badge the Christmas look draws.
 */
const kit = require('./kit_record.js');
const RED = '#e4002b';
const XMAS_GREEN = '#1f8a4c';
const LOOKS = {
    xmas: { id: 'xmas', name: 'BCS Christmas', theme: 'm_xmas', accent: XMAS_GREEN, sport: true, sharp: true, lux: true, photo: 'xmas' },
    carbon: { id: 'carbon', name: 'Luxury Carbon', theme: 'm_carbon', accent: '#d4b36a', sport: true, sharp: true, lux: true, photo: 'carbon' },
    red: { id: 'red', name: 'Performance Red', theme: 'm_red', accent: RED, sport: true, sharp: true, photo: 'red' }
};
const ORDER = ['xmas', 'red', 'carbon'];
const DEFAULT = 'xmas';        // a car that chose BCS Blue before 3.4.25 has no such look now and gets this one
let current = LOOKS[DEFAULT];

const known = (id) => Object.prototype.hasOwnProperty.call(LOOKS, id);
/* The look in use for the drawing (set by the view of each frame). */
function use(id) { current = LOOKS[known(id) ? id : DEFAULT]; kit.setSharp(!!current.sharp); return current; }
const get = () => current;
const list = () => ORDER.map((id) => LOOKS[id]);
/* The layout's accent in the look in use: any other colour stays as it is. */
const accent = (c) => (c === RED ? current.accent : c);
/* Deep copy of options with the accent mapped (a no-op for the red look). */
function paint(v) {
    if (current.accent === RED) return v;
    if (typeof v === 'string') return v === RED ? current.accent : v;
    if (Array.isArray(v)) return v.map(paint);
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k] = paint(v[k]); }); return o; }
    return v;
}

module.exports = { RED, LOOKS, DEFAULT, known, use, get, list, accent, paint };
