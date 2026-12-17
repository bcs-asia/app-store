'use strict';
/**
 * BCS Store's looks, the choice on Settings > Theme:
 *
 *   xmas  BCS Christmas    (3.4.25, replaces BCS Blue, the default) a midnight-blue winter night with gold: snowy mountains, string lights, dark glass cards with gold frames
 *   red   Performance Red  the black and red sport look: square cards with a red corner flag, a flat red tab, the M4 GT3 backdrop
 *   carbon Luxury Carbon   black carbon fibre with a light sweep, gold buttons and thin gold frames
 *
 * The layouts and the view-model name one accent, RED (the Performance Red's); the drawing maps it to the chosen
 * look's (accent()), and the widgets (src/am_store_widgets.js) draw each look's own style. The choice is kept by the
 * Store in data/look (src/store.js) and reaches the drawing through the model's `look`.
 */
const kit = require('./kit_record.js');
const RED = '#e4002b';
// 3.4.51: dropped `sharp: true` from all three - it forced kit_record.js's recorder to flatten every rounded-rect
// and image radius to 0 for whichever look is active, no matter what radius a draw call asked for. That made every
// card, header button and corner (Search, All apps/Installed, Install now, app cards, the Christmas card itself)
// render perfectly square in every theme, which is what was reported as "two boxes" rather than rounded. `sport`
// (the square-vs-round layout choices, e.g. Performance Red's corner flag) is unrelated and stays as it was.
const LOOKS = {
    xmas: { id: 'xmas', name: 'BCS White Christmas', theme: 'm_xmas', accent: '#e8c25a', sport: true, lux: true, photo: 'xmas' },
    carbon: { id: 'carbon', name: 'Luxury Carbon', theme: 'm_carbon', accent: '#d4b36a', sport: true, lux: true, photo: 'carbon' },
    red: { id: 'red', name: 'Performance Red', theme: 'm_red', accent: RED, sport: true, photo: 'red' }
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
