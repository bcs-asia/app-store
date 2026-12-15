'use strict';
// src/bcs_takeover.js: installing BCS NAV removes the other map-on-cluster apps and their tools first.
const assert = require('assert');
const { plan } = require('../src/bcs_takeover.js');
const c = (id, o) => Object.assign({ id: id, installed: '1.0.0' }, o || {});
const comps = [
    c('robertn_waze_cluster', { requiredAlone: ['waze-on-cluster', 'cluster-render'] }), c('waze-on-cluster'), c('cluster-render'),
    c('carplay_map_toggle', { requiredAlone: ['carplay-map'] }), c('carplay-map'),
    c('vlad-carplay-mirror'), c('bcs_youtube'), { id: 'bcs_nav', status: 'available' },
];
assert.deepStrictEqual(plan(comps, 'bcs_nav'), [
    { op: 'uninstall', id: 'robertn_waze_cluster', tools: ['waze-on-cluster', 'cluster-render'] },
    { op: 'uninstall', id: 'carplay_map_toggle', tools: ['carplay-map'] },
    { op: 'uninstall', id: 'vlad-carplay-mirror' },
], 'each app with its own tools, then a tool left on its own');
assert.deepStrictEqual(plan([c('cluster-render'), c('waze-on-cluster', { nextStart: 'remove' })], 'bcs-nav-map'), [{ op: 'uninstall', id: 'cluster-render' }],
    'its tools too; one already going is left alone');
assert.deepStrictEqual(plan(comps, 'bcs_youtube'), [], 'another app: nothing removed');
assert.deepStrictEqual(plan([{ id: 'robertn_waze_cluster', status: 'available' }], 'bcs_nav'), [], 'not installed: nothing');
console.log('ok   takeover: BCS NAV removes the other map-on-cluster apps and their tools first');
