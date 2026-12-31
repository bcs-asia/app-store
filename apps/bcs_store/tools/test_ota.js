'use strict';
/* src/bcs_ota.js: BCS's own server beside GitHub, then in place of it. A made-up updater state; the real updater is in ota/test/e2e.js. */
const assert = require('assert');
const ota = require('../src/bcs_ota.js');

const URL = 'https://ota.test/catalog.json';
const ID = '0b0e7c52-4c3e-4f1d-9d38-0123456789ab';
let checks = 0;
const is = (a, b, why) => { checks += 1; assert.deepStrictEqual(a, b, why); };
const row = (id, version, installed, source, more) => Object.assign({ id, version, installed, source }, more);
const gh = { id: 'bcs-asia_app-store', type: 'github', label: 'bcs-asia/app-store', status: 'ok' };
const nav = { id: 's-1', type: 'https', label: 'https://github.com/x/nav/catalog.json', status: 'ok', codes: [] };
const other = { id: 'other', type: 'github', label: 'someone/apps', status: 'ok' };
const srv = (codes, status) => ({ id: 's-9', type: 'https', label: URL, status: status || 'ok', codes });
const code = (status, ok) => [{ id: 'aaaaaaaa', last4: '89ab', ok: ok !== false, status: status || 'Active' }];
const state = (sources, components, more) => Object.assign({ updater: { version: '10.0.2' }, sources, components: components || [] }, more);
const opts = (more) => Object.assign({ url: URL, moved: ['bcs-asia/app-store', nav.label], store: 'bcs_store', code: ID, link: 'mgu-updater', tried: {}, now: 1e6 }, more);
const store = row('bcs_store', '3.7.0', '3.7.0', gh.id);
const theirs = row('bcs_store@s-9', '3.7.0', null, 's-9', { listedId: 'bcs_store', blocked: 'x' });

// nothing while the car is not activated, the updater is busy or too old, or no server is set
is(ota.next(state([gh]), opts({ code: '' })), null);
is(ota.next(state([gh], [], { busy: { id: 'x' } }), opts()), null);
is(ota.next(state([gh], [], { updater: { version: '0.8.63' } }), opts()), null);
is(ota.next(state([gh]), opts({ url: '' })), null);
is(ota.next(state([gh], [], { updater: { version: '1.0.0' } }), opts({ link: 'bcs-updater' })).op, 'source-add', 'BCS Updater has its own numbers');
// 1: the source, once in ten minutes
const o = opts();
is(ota.next(state([gh]), o), { op: 'source-add', type: 'https', url: URL });
is(ota.next(state([gh]), o), null);
is(ota.next(state([gh]), Object.assign(o, { now: o.now + ota.AGAIN_MS })).op, 'source-add');
// 2: the code; an old id's refused code goes first
is(ota.next(state([gh, srv([])]), opts()), { op: 'code-add', source: 's-9', code: ID });
is(ota.next(state([gh, srv([{ id: 'bbbbbbbb', last4: '0000', ok: false }])]), opts()), { op: 'code-remove', source: 's-9', id: 'bbbbbbbb' });
is(ota.next(state([gh, srv(undefined)]), opts()), null, 'an updater without codes');
// 3: the move only when it is on, the server was just read, and it has everything
const move = code('Active, move');
is(ota.next(state([gh, srv(code())], [store, theirs]), opts()), null, 'not turned on');
is(ota.holds(state([gh, srv(code())], [store, theirs]), opts()), false);
is(ota.next(state([gh, srv(move)], [store, theirs]), opts()), { op: 'source-remove', id: gh.id });
is(ota.next(state([gh, srv(move, 'error')], [store, theirs]), opts()), null, 'not reachable');
is(ota.next(state([gh, srv(move, 'checking')], [store, theirs]), opts()), null);
is(ota.next(state([gh, srv(code('Not activated', false))], [store, theirs]), opts()), null);
is(ota.next(state([gh, srv(move)], [store]), opts()), null, 'the server does not have it');
is(ota.next(state([gh, srv(move)], [store, Object.assign({}, theirs, { version: '3.6.9' })]), opts()), null, 'the server is behind the car');
is(ota.next(state([gh, srv(move)], [store, theirs, row('new_app', '1.0.0', null, gh.id)]), opts()), null, 'an app would leave the list');
is(ota.missing(state([], [store, row('new_app', '1.0.0', null, gh.id)]), gh, srv(move)), ['bcs_store', 'new_app']);
is(ota.next(state([other, srv(move)], [row('x', '1.0.0', '1.0.0', 'other')]), opts()), null, 'someone else\'s source is never touched');
is(ota.next(state([Object.assign({ builtin: true }, gh), srv(move)], [theirs]), opts()), null, 'the built-in one neither');
// each source on its own: the Store's goes, BCS NAV's stays until the server has it
is(ota.next(state([nav, gh, srv(move)], [store, theirs, row('bcs_nav', '1.8.45', '1.8.45', 's-1')]), opts()).id, gh.id);
// a Store that came from the server has moved, whatever the switch says; one still on GitHub goes back when it is off
is(ota.holds(state([srv(code())], [row('bcs_store', '3.7.0', '3.7.0', 's-9')]), opts()), true);
is(ota.holds(state([srv(code())], [Object.assign({}, theirs, { installed: null })]), opts()), false);
is(ota.holds(state([srv(code())]), opts({ always: true })), true, 'Store Lite');
// 3.7.1, the way back of a car that has moved: everything it has belongs to the server
const T0 = Date.UTC(2027, 0, 1), H = 3600 * 1000;
const mineAll = [row('bcs_store', '3.7.1', '3.7.1', 's-9'), row('bcs_nav', '1.8.45', '1.8.45', 's-9')];
const ghRow = (id, v, src) => row(`${id}@${src}`, v, null, src, { listedId: id, blocked: 'x' });
const at = (now, more) => opts(Object.assign({ now }, more));
is(ota.holds(state([srv(code('Active, back'))], mineAll), opts()), false, 'told to go back: it no longer holds');
is(ota.holds(state([srv(code('Active, back'))], mineAll), opts({ always: true })), true, 'Store Lite has nowhere to go back to');
is(ota.watch(state([srv(code('Active, back'))], mineAll), at(T0), null), { back: T0, down: 0 });
is(ota.watch(state([srv(move)], mineAll), at(T0), null), { back: 0, down: 0 });
is(ota.next(state([srv(move)], mineAll), opts({ back: true })), null, 'GitHub is not there yet: the server stays');
is(ota.next(state([srv(move), gh, nav], mineAll.concat(ghRow('bcs_store', '3.7.1', gh.id))), opts({ back: true })), null, 'GitHub lacks BCS NAV');
is(ota.next(state([srv(move), gh, nav], mineAll.concat(ghRow('bcs_store', '3.7.0', gh.id), ghRow('bcs_nav', '1.8.45', nav.id))), opts({ back: true })), null, 'GitHub is behind the car');
is(ota.next(state([srv(move), Object.assign({}, gh, { status: 'error' }), nav], mineAll.concat(ghRow('bcs_store', '3.7.1', gh.id), ghRow('bcs_nav', '1.8.45', nav.id))), opts({ back: true })), null, 'GitHub cannot be read');
is(ota.next(state([srv(move), gh, nav], mineAll.concat(ghRow('bcs_store', '3.7.1', gh.id), ghRow('bcs_nav', '1.8.46', nav.id))), opts({ back: true })), { op: 'source-remove', id: 's-9' });
is(ota.next(state([gh, nav]), opts({ back: true })), null, 'and is not added again');
// by itself: two days unreadable while others are read
const dead = state([srv(move, 'error'), other], mineAll);
is(ota.watch(state([srv(move, 'error')], mineAll), at(T0), null), { back: 0, down: 0 }, 'nothing else could be read: that is the car\'s internet');
is(ota.watch(state([srv(move, 'offline'), other], mineAll), at(T0), null), { back: 0, down: 0 });
is(ota.watch(dead, at(T0), null), { back: 0, down: T0 });
is(ota.watch(dead, at(T0 + 47 * H), { back: 0, down: T0 }), { back: 0, down: T0 });
is(ota.watch(dead, at(T0 + 48 * H), { back: 0, down: T0 }), { back: T0 + 48 * H, down: T0 });
is(ota.watch(state([srv(move), other], mineAll), at(T0 + 47 * H), { back: 0, down: T0 }), { back: 0, down: 0 }, 'it answered in between');
is(ota.watch(dead, at(1000), null), { back: 0, down: 0 }, 'a clock that is not set counts for nothing');
is(ota.watch(state([gh]), at(T0 + 24 * H), { back: T0, down: 0 }), { back: T0, down: 0 });
is(ota.watch(state([gh]), at(T0 + 7 * 24 * H), { back: T0, down: 0 }), { back: 0, down: 0 }, 'after a week the server is tried again');
is(ota.isMoved('BCS-Asia/App-Store', opts().moved), true);
console.log(`ota: ${checks} checks pass`);
