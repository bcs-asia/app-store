'use strict';
/* bcs_look_store.js: the chosen theme outlasts the app manager's crash recovery, which empties the app's data folder
 * and later installs the app again. Throwaway folders only. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { LookStore, RAM_PREFIX, SIDE_NAME } = require('../src/bcs_look_store.js');
const look = require('../src/bcs_look.js');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };
const rm = (p) => {
    if (fs.existsSync(p)) {
        if (fs.statSync(p).isDirectory()) { fs.readdirSync(p).forEach((n) => rm(path.join(p, n))); fs.rmdirSync(p); } else { fs.unlinkSync(p); }
    }
};
const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } };

function car(side) {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-look-'));
    const home = path.join(top, 'oap_13001'), ram = path.join(top, 'ram');
    [home, path.join(home, 'data'), ram].concat((side || []).map((n) => path.join(home, n))).forEach((d) => fs.mkdirSync(d));
    const data = path.join(home, 'data');
    return { home, ram, data, file: path.join(data, 'look'), start: () => new LookStore({ dataDir: data, known: look.known, ram }) };
}
const empty = (dir) => fs.readdirSync(dir).forEach((n) => rm(path.join(dir, n)));

{   // nothing chosen: no look, and nothing is written
    const c = car();
    eq(c.start().load(), { id: '', from: '' });
    eq([fs.readdirSync(c.data), fs.readdirSync(c.ram)], [[], []], 'the default is never kept as a choice');
}
{   // a plain restart of the head unit: RAM is empty, data/look has it
    const c = car();
    eq(c.start().save('red'), { kept: true, error: '' });
    empty(c.ram);
    eq(c.start().load(), { id: 'red', from: 'data' });
}
{   // the app manager empties the data folder and starts the app again
    const c = car();
    c.start().save('red');
    empty(c.data);
    eq(c.start().load().id, 'red', 'from RAM');
    eq(read(c.file), 'red', 'and put back');
    empty(c.ram);
    eq(c.start().load(), { id: 'red', from: 'data' }, 'so it is there at the next start of the car');
}
{   // a car with a choice from before 3.4.55: the first start makes the copies
    const c = car();
    fs.writeFileSync(c.file, 'carbon\n');
    c.start().load();
    rm(c.data);
    eq(c.start().load().id, 'carbon');
    eq(read(c.file), 'carbon', 'a data folder that is gone is made again');
}
{   // installed again: a new home and a new uid; the earlier uid's RAM copy counts
    const c = car();
    fs.writeFileSync(path.join(c.ram, `${RAM_PREFIX}99999`), 'red');
    eq(c.start().load().id, 'red');
    fs.writeFileSync(path.join(c.ram, `${RAM_PREFIX}99999.new`), 'newyear');
    eq(c.start().load().id, 'red', 'a half-made file is not a copy');
}
{   // an earlier uid's copy that cannot be replaced does not beat a newer choice
    const c = car(), old = path.join(c.ram, `${RAM_PREFIX}99999`);
    fs.writeFileSync(old, 'newyear');
    fs.utimesSync(old, Date.now() / 1000 - 60, Date.now() / 1000 - 60);
    c.start().load();
    c.start().save('red');
    eq(c.start().load().id, 'red');
}
{   // emptied as the car goes off, no start after it: the copy beside the data folder
    ['share', 'kvs'].forEach((n) => {
        const c = car([n]);
        c.start().save('red');
        empty(c.data); empty(c.ram);
        eq(c.start().load(), { id: 'red', from: path.join(c.home, n, SIDE_NAME) });
        eq(read(c.file), 'red');
    });
}
{   // the choice changed: every copy follows
    const c = car(['share', 'kvs']);
    ['red', 'carbon', 'newyear'].forEach((id) => {
        c.start().save(id);
        eq([c.file, path.join(c.home, 'share', SIDE_NAME), path.join(c.home, 'kvs', SIDE_NAME)].map(read), [id, id, id]);
        eq(c.start().load().id, id);
    });
}
{   // a start with everything right writes nothing (flash wear)
    const c = car(['share']);
    c.start().save('red');
    const inode = () => [c.file, path.join(c.home, 'share', SIDE_NAME)].map((f) => fs.statSync(f).ino);
    const was = inode();
    c.start().load();
    eq(inode(), was);
}
{   // nonsense in a copy is passed over
    const c = car();
    fs.writeFileSync(path.join(c.ram, `${RAM_PREFIX}99999`), 'blue');
    fs.writeFileSync(c.file, 'red');
    eq(c.start().load(), { id: 'red', from: 'data' });
}
{   // Node 8 (iDrive 7): mkdirSync has no recursive option, so it throws on a folder that is there
    const c = car(), real = fs.mkdirSync;
    fs.mkdirSync = (p, mode) => real(p, typeof mode === 'object' ? undefined : mode);
    try {
        eq(c.start().save('red'), { kept: true, error: '' }, 'saved all the same');
    } finally { fs.mkdirSync = real; }
    eq(read(c.file), 'red');
}
{   // no lasting place: said, with the reason
    const c = car();
    rm(c.data);
    fs.writeFileSync(c.data, 'a file where the folder should be');
    const r = c.start().save('red');
    eq([r.kept, r.error.length > 0], [false, true]);
    eq(c.start().load().id, 'red', 'still right until the head unit goes off');
}
console.log(`look store: ${checks} checks pass`);
