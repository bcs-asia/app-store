'use strict';
/**
 * BCS Store's looks, the choice in Settings > Theme. One layout for all (3.5, src/bcs_ui.js); each has its colours (ui):
 *
 *   titan  Titanium         graphite with light titanium buttons, no backdrop photo (the lightest to draw)
 *   newyear Happy New Year  the default: night blue, silver and the M4's red over Kuala Lumpur's fireworks (3.6.7, in White Christmas's place)
 *   red    Performance Red  black and red, the M4 GT3 backdrop
 *   carbon Luxury Carbon    black carbon fibre, gold buttons
 *
 * ui: surf and surf2 the cards' colours (see-through over a photo; *Solid the same, opaque), btn a quiet button, btn2 the open
 * one of two, p and pt a primary button's fill (top, bottom) and words, a the accent, scrim how much of the photo is darkened.
 * The layouts and the view-model name one accent, RED; the drawing maps it to the chosen look's (accent()). The choice is kept by
 * the Store (src/bcs_look_store.js) and reaches the drawing through the model's `look`.
 */
const kit = require('./kit_record.js');
const RED = '#e4002b';
const LOOKS = {
    titan: { id: 'titan', name: 'Titanium', theme: 'm_titan', accent: '#5aaeeb', photo: '',
        ui: { bg: '#0a0c0f', rail: '#101317', surf: '#14181d', surf2: '#171c22', surfSolid: '#14181d', surf2Solid: '#171c22', btn: '#262d36', btn2: '#2e3640',
            text: '#f3f5f7', soft: '#d3d9e0', dim: '#a3adb8', p: ['#eef1f5', '#d9dfe6'], pt: '#0e1115', a: '#5aaeeb', scrim: 0, swatch: '#0a0c0f' } },
    newyear: { id: 'newyear', name: 'Happy New Year', theme: 'm_newyear', accent: '#9cc8ff', photo: 'newyear',
        ui: { bg: '#030a20', rail: '#081a45', surf: '#07173ce0', surf2: '#0a1d49e6', surfSolid: '#07173c', surf2Solid: '#0a1d49', btn: '#1a3773', btn2: '#26498f',
            text: '#ffffff', soft: '#dfe8f8', dim: '#b3c3e2', p: ['#e8213a', '#ab0c22'], pt: '#ffffff', a: '#dfe7f2', scrim: 0.22, swatch: '#081a45' } },
    red: { id: 'red', name: 'Performance Red', theme: 'm_red', accent: '#ff4560', photo: 'red',
        ui: { bg: '#050506', rail: '#0c0c0d', surf: '#141416e6', surf2: '#19191ceb', surfSolid: '#141416', surf2Solid: '#19191c', btn: '#2a2a2f', btn2: '#35353b',
            text: '#ffffff', soft: '#dedee2', dim: '#a9abb3', p: ['#e4002b', '#c10024'], pt: '#ffffff', a: '#ff4560', scrim: 0.2, swatch: '#0c0c0d' } },
    carbon: { id: 'carbon', name: 'Luxury Carbon', theme: 'm_carbon', accent: '#d4b36a', photo: 'carbon',
        ui: { bg: '#050505', rail: '#0d0d0e', surf: '#151516e6', surf2: '#1a1a1beb', surfSolid: '#151516', surf2Solid: '#1a1a1b', btn: '#2b2a27', btn2: '#393630',
            text: '#f7f4ee', soft: '#e2ddd3', dim: '#b3ada1', p: ['#ecd39a', '#c19a52'], pt: '#17120a', a: '#d4b36a', scrim: 0.2, swatch: '#0d0d0e' } }
};
const ORDER = ['titan', 'newyear', 'red', 'carbon'];
const DEFAULT = 'newyear';     // a car that chose a look that is gone (White Christmas, BCS Blue) gets this one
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
