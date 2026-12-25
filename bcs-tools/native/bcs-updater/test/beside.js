// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * BCS Updater and another Store's mgu-updater on one made-up head unit, both under their real supervisors, as root, on the
 * unit's Node 8 (test/run.sh). OTHER: a folder with that updater's mgu-updaterd, updater.conf, component.json and supervisor;
 * without it BCS's own mgu-updater stands in for it, serving another Store. The deploy tool is mgu-updater's stand-in
 * (../mgu-updater/test/fake_deploy.js), one log for both, each line with who asked.
 */
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const cp = require('child_process');

const HERE = path.join(__dirname, '..');
const MGU = path.join(HERE, '..', 'mgu-updater');
const FAKE = path.join(MGU, 'test', 'fake_deploy.js');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'beside-'));
fs.chmodSync(T, 0o755);
const p = (...a) => path.join(T, ...a);
let failures = 0, passes = 0;
function ok(name, cond, detail) {
    if (cond) { passes += 1; console.log(`PASS ${name}`); } else { failures += 1; console.log(`FAIL ${name}${detail === undefined ? '' : `: ${detail}`}`); }
}
const mkdirp = (d) => { if (!fs.existsSync(d)) { mkdirp(path.dirname(d)); fs.mkdirSync(d); } };
const write = (f, s, mode) => { mkdirp(path.dirname(f)); fs.writeFileSync(f, s); if (mode) { fs.chmodSync(f, mode); } };
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };
const json = (f) => JSON.parse(read(f) || 'null');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const LOG = p('deploy.log');
const all = [];
const asked = (who) => (read(LOG) || '').split('\n').filter((l) => l.indexOf(`${who} `) === 0 && !/ (status|sdk-donor)/.test(l));

function app(id, uid, pkg) {
    write(p('oap/oap_12201/data/apps', `${id}.json`), JSON.stringify({ userId: uid }));
    write(p('oap', `oap_${uid}`, 'source', 'package.json'), JSON.stringify(Object.assign({ name: id, mguLocalOnly: true }, pkg)));
    mkdirp(p('oap', `oap_${uid}`, 'data'));
    fs.chownSync(p('oap', `oap_${uid}`, 'data'), uid, uid);
    fs.chmodSync(p('oap', `oap_${uid}`, 'data'), 0o700);
}
function tool(id, version, extra) {
    const v = p('opt', id, 'versions', version);
    write(path.join(v, 'component.json'), JSON.stringify(Object.assign({ id, kind: 'tool', version, files: [] }, extra)));
    fs.symlinkSync(`versions/${version}`, p('opt', id, 'current'));
    return v;
}
function pack(dir, id, version, extra) {
    const src = p('src', `${id}@${version}`), name = `${id}@${version}.tgz`;
    const isTool = !!(extra && extra.kind);
    write(path.join(src, isTool ? 'component.json' : 'package.json'), JSON.stringify(Object.assign({ version }, isTool ? { id, files: [] } : { name: id }, extra)));
    mkdirp(path.join(src, 'files'));
    mkdirp(p(dir));
    cp.execFileSync('tar', ['-czf', p(dir, name), '-C', src, isTool ? 'component.json' : 'package.json', 'files']);
    const b = fs.readFileSync(p(dir, name));
    return { id, kind: isTool ? 'tool' : 'app', title: id, version, artifact: { name, size: b.length, sha256: sha(b) } };
}
const publish = (dir, list) => write(p(dir, 'catalog.json'), JSON.stringify({ schema: 1, commit: 'test', components: list }));

/* The updater `id` installed from folder `from`, with every place of its own under T as its updater.conf names it. */
function updater(id, from, version, env) {
    const v = tool(id, version, json(path.join(from, 'component.json')));
    ['mgu-updaterd', 'updater.conf', id].forEach((f) => cp.execFileSync('cp', [path.join(from, f), v]));
    write(path.join(v, 'component.json'), JSON.stringify(Object.assign(json(path.join(from, 'component.json')), { version })));
    ['mgu-updaterd', id].forEach((f) => fs.chmodSync(path.join(v, f), 0o755));
    write(p('bin', `deploy-${id}`), `#!/bin/sh\necho "${id} $*" >> "${LOG}"\nexec ${process.execPath} ${FAKE} "$@"\n`, 0o755);
    const conf = fs.readFileSync(path.join(v, 'updater.conf'), 'utf8');
    const own = conf.split('\n').filter((l) => /^[a-z_]+ = \/(var\/opt|run|dev\/shm|tmp)\//.test(l) && l.indexOf(`/${id}`) > 0)
        .map((l) => l.replace(/= \/(var\/opt|run|dev\/shm|tmp)\//, (m, d) => `= ${p(path.basename(d))}/`));
    write(p(`${id}.conf`), own.concat([`tool_root = ${p('opt')}`, `oap_root = ${p('oap')}`, `etc_dir = ${p('etc')}`, `mainapp_config = ${p('mainapp/base.json')}`,
        `mounts = ${p('none')}`, `lease = ${p('none')}`, `uplink_status = ${p('none')}`, `deploy = ${p('bin', `deploy-${id}`)}`, 'socket_group = staff',
        `privacy_tool = ${p('none')}`, 'first_check_s = 0', 'usb_poll_s = 1', 'default_sources ='].filter((l) => !/^local_conf/.test(l))).join('\n'));
    mkdirp(p('tmp')); mkdirp(p('shm'));
    const out = fs.openSync(p(`${id}.log`), 'a');
    const run = () => cp.spawn('sh', [p('opt', id, 'current', id)], { detached: true, stdio: ['ignore', out, out],
        env: Object.assign({}, process.env, { MGU_UPDATER_DIR: p('opt', id), BCS_UPDATER_DIR: p('opt', id), MGU_UPDATER_CONF: p(`${id}.conf`), NODE: process.execPath, TRIAL_S: '20',
            TOOL_ROOT: p('opt'), OAP_ROOT: p('oap'), FAKE_DEPLOY_LOG: p('fake.log') }, env) });
    return { id, conf, sock: p('shm', id, 'updater.sock'), run, proc: null };
}

function talk(u, req, want, ms) {
    return new Promise((resolve, reject) => {
        const s = net.connect(u.sock);
        let buf = '';
        const t = setTimeout(() => { s.destroy(); reject(new Error(`${u.id}: ${want ? 'the state did not come' : 'no answer'} (${JSON.stringify(req)})`)); }, ms || 20000);
        s.setEncoding('utf8');
        s.on('error', (e) => { clearTimeout(t); reject(e); });
        s.on('connect', () => { if (req) { s.write(`${JSON.stringify(Object.assign({ rid: 1 }, req))}\n`); } });
        s.on('data', (d) => {
            buf += d;
            for (let nl; (nl = buf.indexOf('\n')) >= 0;) {
                const m = JSON.parse(buf.slice(0, nl));
                buf = buf.slice(nl + 1);
                if (want ? m.type === 'state' && want(m) : m.rid === 1) { clearTimeout(t); s.destroy(); resolve(m); return; }
            }
        });
    });
}
const state = (u, want, ms) => talk(u, null, want || (() => true), ms);
const row = (st, id) => st.components.find((c) => c.id === id);
function until(f, ms) {
    const end = Date.now() + (ms || 20000);
    const again = () => { let v; try { v = f(); } catch (e) { v = null; } return v ? Promise.resolve(v) : Date.now() > end ? Promise.resolve(null) : sleep(100).then(again); };
    return again();
}
function rss(u) {
    const all = {};
    fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n)).forEach((n) => { try { all[n] = Number(/^PPid:\s+(\d+)/m.exec(read(`/proc/${n}/status`))[1]); } catch (e) { /* gone */ } });
    const under = (pid) => [pid].concat(...Object.keys(all).filter((k) => all[k] === pid).map((k) => under(Number(k))));
    return under(u.proc.pid).reduce((s, pid) => s + Number((/^VmRSS:\s+(\d+)/m.exec(read(`/proc/${pid}/status`) || '') || [0, 0])[1]), 0);
}

function main() {
    // the head unit: MainApp's ranges, the uplink, both Stores, an app and a tool from before
    write(p('etc/passwd'), 'root:x:0:0::/root:/bin/sh\n');
    write(p('etc/group'), 'root:x:0:\nstaff:x:12202:\n');
    write(p('mainapp/base.json'), JSON.stringify({ usableUidsAndGids: { min: 12203, max: 12450 }, mainAppUids: [12201] }));
    app('bcs_store', 12210, { version: '3.6.0', mguStore: true });
    app('robertn_store', 12211, { version: '0.9.64' });
    app('old_app', 12212, { version: '1.0.0' });
    tool('mgu-uplink', '0.5.3'); tool('mgu-deploy', '0.8.53'); tool('mgu-store-guard', '1.0.0'); tool('sick-tool', '1.0.0'); tool('mgu-python', '1.0.4');
    // one catalog both read as a source: a new app, an update of the one there, and what BCS Updater must keep its hands off
    const list = [pack('cat', 'new_app', '1.0.0'), pack('cat', 'old_app', '1.1.0'), pack('cat', 'mgu-updater', '99.0.0', { kind: 'tool' }),
        pack('cat', 'mgu-deploy', '99.0.0', { kind: 'tool' }), pack('cat', 'mgu-store-guard', '99.0.0', { kind: 'tool' })];
    publish('cat', list);
    const sources = JSON.stringify({ schema: 1, sources: [{ id: 'mgu-store', type: 'file', path: p('empty'), builtin: true }, { id: 'cat', type: 'file', path: p('cat') }] });
    publish('empty', []);
    // a tool the deploy tool says is broken, and an app MainApp lost: the car's repairs
    write(p('fake.log.stale'), JSON.stringify({ 'sick-tool': { why: 'its unit is missing', kept: true } }));
    const other = process.env.OTHER || p('other');
    if (!process.env.OTHER) {
        write(p('other/component.json'), JSON.stringify(Object.assign(json(path.join(MGU, 'component.json')), {})));
        write(p('other/updater.conf'), read(path.join(MGU, 'updater.conf')).replace(/^store_app = .*$/m, 'store_app = robertn_store').replace(/^builtin_url = .*$/m, 'builtin_url ='));
        cp.execFileSync('cp', [path.join(MGU, 'build/target/mgu-updaterd'), path.join(MGU, 'bin/mgu-updater'), p('other')]);
    }
    write(p('mine/component.json'), read(path.join(HERE, 'component.json')));
    ['mgu-updaterd', 'updater.conf', 'bcs-updater'].forEach((f) => cp.execFileSync('cp', [path.join(HERE, 'build', f), p('mine')]));
    const his = updater('mgu-updater', other, '0.8.97'), mine = updater('bcs-updater', p('mine'), '1.0.0');
    [his, mine].forEach((u) => write(p('opt', u.id, 'sources.json'), sources, 0o600));
    all.push(his, mine);
    // every place the shipped conf names is the tool's own
    const places = (u) => u.conf.split('\n').filter((l) => /^(local_conf|sources|credentials_dir|state_dir|scratch_dir|log_file|saved_logs|socket|web_secret|web_port) =/.test(l)).map((l) => l.split(' = ')[1]);
    ok('conf: no place is both updaters\'', places(mine).length === 10 && places(mine).every((x) => places(his).indexOf(x) < 0), places(mine).join(' '));
    ok('conf: a phone page port of its own, not BCS TUBE\'s either', ['8470', '8471', '8472'].indexOf((/^web_port = (\d+)$/m.exec(mine.conf) || [])[1]) < 0);
    his.proc = his.run();
    const served = !!process.env.OTHER;      // Robert's 0.8.96 and later give a Store that says "mguStore" its key too
    const key = p('oap/oap_12210/data/updater-secret'), bcsKey = p('oap/oap_12210/data/bcs-secret'), robKey = p('oap/oap_12211/data/updater-secret');
    let hisKeys;
    return until(() => read(robKey) && (!served || read(key))).then((r) => {
        ok('the other updater runs, its Store has its key', !!r, read(p('mgu-updater.log')));
        hisKeys = [read(key), read(robKey)];
        return state(his, (st) => !st.catalog.checking && row(st, 'new_app'));
    }).then(() => { mine.proc = mine.run(); return until(() => read(bcsKey)); }).then(() => state(mine, (st) => !st.catalog.checking && st.unit && row(st, 'new_app'), 30000)).then((st) => {
        ok('BCS Updater runs beside it and answers on its own socket', st.updater.version === '1.0.0');
        ok('BCS Store has a key of BCS Updater\'s own, and the other Store none', !!read(bcsKey) && read(bcsKey) !== read(key) && !fs.existsSync(p('oap/oap_12211/data/bcs-secret')));
        ok('rows: the other updater, deploy tool and guard are shown as installed and never offered',
            ['mgu-updater', 'mgu-deploy'].every((id) => { const c = row(st, id); return c && c.installed && c.status !== 'update' && c.uninstallable === false; }) &&
            !st.components.some((c) => /^99\./.test(c.version)), JSON.stringify(st.components.map((c) => [c.id, c.version, c.status])));
        ok('rows: an app the other updater installed, without an origin here, finds its update', row(st, 'old_app').status === 'update' && row(st, 'old_app').source === 'cat', JSON.stringify(row(st, 'old_app')));
        ok('the built-in source is the Store\'s whose tools the car has', st.sources[0].builtin && st.sources[0].label === 'robertnisipeanu/mgu-store', JSON.stringify(st.sources[0]));
        const a = json(p('opt/mgu-updater/state/uids.json')), b = json(p('opt/bcs-updater/state/uids.json'));
        const ids = (o) => ['build', 'fetch', 'web'].map((r) => o[r]);
        ok('uids: three of its own, none the other\'s', ids(b).every((x) => x > 0 && Object.keys(a).every((k) => a[k] !== x)) && new Set(ids(b)).size === 3, JSON.stringify([a, b]));
        ok('uplink: a drop-in each, with its own fetch uid', read(p('opt/mgu-uplink/uids.d/mgu-updater')) === `${a.fetch}\n` && read(p('opt/mgu-uplink/uids.d/bcs-updater')) === `${b.fetch}\n`);
        return until(() => asked('mgu-updater').some((l) => /relay sick-tool/.test(l)));
    }).then((r) => {
        ok('the other updater repairs the broken tool', !!r, read(LOG));
        write(p('fake.log.stale'), JSON.stringify({ 'sick-tool': { why: 'broken again', kept: true } }));
        return talk(mine, { op: 'check' }).then(() => sleep(3000)).then(() => state(mine, (st) => !st.catalog.checking));
    }).then((st) => {
        ok('BCS Updater sees it and leaves it alone', row(st, 'sick-tool').repair === 'broken again' && asked('bcs-updater').length === 0, asked('bcs-updater').join('; '));
        // what must be refused: the other's tools, by name and from a listing; its key; an old app home
        return Promise.all([talk(mine, { op: 'install', id: 'mgu-updater' }), talk(mine, { op: 'install', id: 'mgu-updater@cat' }), talk(mine, { op: 'uninstall', id: 'mgu-updater', secret: read(bcsKey) }),
            talk(mine, { op: 'uninstall', id: 'old_app', secret: read(robKey) }), talk(mine, { op: 'home-list', secret: read(bcsKey) })]);
    }).then((r) => {
        ok('refused: the other updater installed or removed, its key, an app home released', r.every((m) => m.type === 'error') && asked('bcs-updater').length === 0,
            JSON.stringify(r.map((m) => [m.type, m.error])) + asked('bcs-updater').join('; '));
        return talk(mine, { op: 'install', id: 'new_app' }).then(() => state(mine, (st) => row(st, 'new_app').installed === '1.0.0' && !st.busy));
    }).then(() => state(his, (st) => row(st, 'new_app').installed === '1.0.0')).then((st) => {
        ok('an app BCS Updater installs: the other sees it installed, without a deed of its own', !asked('mgu-updater').some((l) => /install|new_app/.test(l)), asked('mgu-updater').join('; '));
        return talk(his, { op: 'install', id: 'old_app' }).then(() => state(mine, (s) => row(s, 'old_app').installed === '1.1.0' && row(s, 'old_app').status === 'installed'));
    }).then(() => {
        ok('an app the other updates: BCS Updater sees it up to date', true);
        return talk(mine, { op: 'uninstall', id: 'new_app', secret: read(bcsKey) }).then(() => state(mine, (st) => !row(st, 'new_app').installed && !st.busy))
            .then(() => state(his, (st) => !row(st, 'new_app').installed));
    }).then(() => {
        ok('an app removed with BCS Updater\'s key is gone for both', asked('bcs-updater').join('; ').indexOf('uninstall new_app --yes') > 0);
        const mark = read(bcsKey);
        return sleep(served ? 33000 : 3000).then(() => {       // both look at their keys every 15 s
            ok('the keys stay as each wrote them, over two rounds of both', read(bcsKey) === mark && read(key) === hisKeys[0] && read(robKey) === hisKeys[1]);
            console.log(`memory now: the other ${Math.round(rss(his) / 1024)} MB, BCS Updater ${Math.round(rss(mine) / 1024)} MB`);
        });
    }).then(() => {
        // a new version of BCS Updater put in by BCS Tools (the deploy tool, not itself): taken on trial by the running one
        const next = (v, daemon) => {
            const dir = p('opt/bcs-updater/versions', v);
            cp.execFileSync('cp', ['-a', p('opt/bcs-updater/versions/1.0.0'), dir]);
            write(path.join(dir, 'component.json'), JSON.stringify(Object.assign(json(path.join(dir, 'component.json')), { version: v })));
            if (daemon) { fs.unlinkSync(path.join(dir, 'mgu-updaterd')); write(path.join(dir, 'mgu-updaterd'), daemon, 0o755); }
            fs.symlinkSync(`versions/${v}`, p('opt/bcs-updater/new')); fs.renameSync(p('opt/bcs-updater/new'), p('opt/bcs-updater/current'));
        };
        next('1.0.1', '#!/bin/sh\nexit 1\n');
        return until(() => fs.readlinkSync(p('opt/bcs-updater/current')) === 'versions/1.0.0', 40000).then((r) => {
            ok('a version that does not come up goes back by itself', !!r && !fs.existsSync(p('opt/bcs-updater/versions/1.0.1')), read(p('bcs-updater.log')));
            return state(mine, (st) => st.updater.version === '1.0.0');
        }).then(() => { next('1.0.2'); return until(() => /running 1\.0\.2: update committed/.test(read(p('bcs-updater.log'))), 40000); }).then((r) => {
            ok('one that works is kept', !!r && fs.readlinkSync(p('opt/bcs-updater/current')) === 'versions/1.0.2' && !fs.existsSync(p('opt/bcs-updater/trial')), read(p('bcs-updater.log')));
            return state(mine, (st) => st.updater.version === '1.0.2');
        });
    }).then(() => state(his)).then((st) => {
        ok('the other updater ran through all of it', st.updater.version === '0.8.97' && (read(p('mgu-updater.log')).match(/running 0\.8\.97/g) || []).length === 1);
        process.kill(-mine.proc.pid, 'SIGKILL');
        return talk(his, { op: 'check' });
    }).then((m) => {
        ok('without BCS Updater the other serves as before', m.type === 'state');
    });
}

main().catch((e) => { ok('the test runs to its end', false, `${e.message}\n${(read(p('bcs-updater.log')) || '').slice(-3000)}`); }).then(() => {
    console.log(`beside: ${passes} passed, ${failures} failed`);
    all.forEach((u) => { try { process.kill(-u.proc.pid, 'SIGKILL'); } catch (e) { /* gone */ } });
    if (process.env.KEEP) { console.log(T); process.exit(failures ? 1 : 0); }
    setTimeout(() => {
        ['mgu-updater', 'bcs-updater'].forEach((id) => cp.spawnSync('umount', [p('run', id, 'scratch')]));      // each daemon's RAM folder
        cp.spawnSync('rm', ['-rf', T]);
        process.exit(failures ? 1 : 0);
    }, 300);
});
