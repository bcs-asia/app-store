'use strict';
/* src/bcs_link.js with real sockets and the real client: which updater the Store talks to, and whose key it reads. */
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const Module = require('module');

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'link-'));
Object.assign(process.env, { BCS_LINK_SHM: T, BCS_LINK_LOOK_MS: '60', BCS_LINK_GRACE_MS: '500', BCS_LINK_SILENT_MS: '300', BCS_LINK_LATER_MS: '700' });
// a packaged app's modules find each other by file name alone
const load = Module._load;
Module._load = (req, ...a) => load(req === './client.js' ? path.join(__dirname, '..', 'lib', 'client.js') : req, ...a);
const { UpdaterLink, here, OWN, CAR } = require('../src/bcs_link.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* An updater's socket: says its name in the state, or nothing (mute). */
function updater(place, mute) {
    const dir = path.dirname(place.socket), conns = new Set();
    if (!fs.existsSync(dir)) { fs.mkdirSync(dir); }
    try { fs.unlinkSync(place.socket); } catch (e) { /* none */ }
    const srv = net.createServer((s) => {
        conns.add(s); s.on('error', () => {}); s.on('close', () => conns.delete(s));
        if (!mute) { s.write(`${JSON.stringify({ type: 'state', name: place.name })}\n`); }
    });
    srv.listen(place.socket);
    return { srv, stop: () => new Promise((r) => { srv.close(() => r()); conns.forEach((s) => s.destroy()); }) };
}
let last = null, moved = [];
const on = (name, ms) => { const end = Date.now() + (ms || 3000); const f = () => (last === name ? Promise.resolve() : Date.now() > end ? Promise.reject(new Error(`not on ${name}, but ${last}`)) : sleep(20).then(f)); return f(); };

(async () => {
    assert.deepStrictEqual([CAR.socket.replace(T, ''), CAR.secret, CAR.webUrl], ['/mgu-updater/updater.sock', 'updater-secret', 'web-url'], 'the car\'s updater, as before 3.6.0');
    assert.ok(OWN.secret !== CAR.secret && OWN.webUrl !== CAR.webUrl && OWN.socket !== CAR.socket);
    const link = new UpdaterLink({ reconnectMs: 30 });
    link.on('state', (m) => { last = m.name; });
    link.on('down', () => { last = null; });
    link.on('moved', (p) => moved.push(p.name));
    // no BCS Updater on the car: the car's, for good
    let car = updater(CAR);
    link.connect();
    await on('mgu-updater');
    assert.strictEqual(here(), CAR);
    // it goes in while the Store runs
    let own = updater(OWN);
    await on('bcs-updater');
    assert.strictEqual(here().secret, 'bcs-secret');
    assert.deepStrictEqual(moved, ['bcs-updater']);
    // it updates itself: away for a moment, its socket gone; the Store waits for it
    await own.stop(); await sleep(200);
    assert.strictEqual(here(), OWN, 'waits');
    own = updater(OWN);
    await on('bcs-updater');
    assert.deepStrictEqual(moved, ['bcs-updater'], 'never went to the other');
    // it goes for good, its socket file left behind: the car's updater again
    await own.stop();
    fs.writeFileSync(OWN.socket, '');
    await on('mgu-updater');
    assert.strictEqual(here().secret, 'updater-secret');
    fs.unlinkSync(OWN.socket);
    // one that takes connections and says nothing: left again, not flapped to
    own = updater(OWN, true); moved = [];
    await sleep(1000); await on('mgu-updater');
    const n = moved.length;
    assert.ok(n <= 4, `moved ${moved.join()}`);
    await own.stop(); own = updater(OWN);
    await on('bcs-updater');
    // the car's updater away as well changes nothing for BCS Updater
    await car.stop(); await sleep(150);
    assert.strictEqual(last, 'bcs-updater');
    link.close(); await own.stop();
    // a start with both there: BCS Updater at once
    car = updater(CAR); own = updater(OWN); last = null; moved = [];
    const again = new UpdaterLink({ reconnectMs: 30 });
    again.on('state', (m) => { last = last || m.name; });
    again.connect();
    await on('bcs-updater');
    again.close(); await own.stop(); await car.stop();
    fs.rmdirSync(path.dirname(OWN.socket)); fs.rmdirSync(path.dirname(CAR.socket)); fs.rmdirSync(T);
    console.log('test_link: ok');
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
