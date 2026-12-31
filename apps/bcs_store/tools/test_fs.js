'use strict';
/* bcs_fs.js's writeFileDurable: a plain write plus fsync, so a saved setting actually reaches flash instead of
 * looking saved only until the next abrupt power-off. No I/O beyond a throwaway temp folder. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeFileDurable } = require('../src/bcs_fs.js');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };

function tmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-fs-test-'));
}

// --- writes the data, same as a plain writeFileSync would ---
(() => {
    const dir = tmpDir();
    const file = path.join(dir, 'look');
    writeFileDurable(file, 'red');
    eq(fs.readFileSync(file, 'utf8'), 'red', 'the data is there, readable right away');
})();

// --- overwrites an existing file cleanly ---
(() => {
    const dir = tmpDir();
    const file = path.join(dir, 'look');
    writeFileDurable(file, 'newyear');
    writeFileDurable(file, 'carbon');
    eq(fs.readFileSync(file, 'utf8'), 'carbon', 'a second write replaces the first, not appends to it');
})();

// --- a directory that cannot be fsync'd (already removed) still throws from the write itself, not silently ---
(() => {
    const dir = tmpDir();
    const file = path.join(dir, 'missing-dir', 'look');
    assert.throws(() => writeFileDurable(file, 'red'), 'a write to a directory that was never created still fails, same as writeFileSync would');
    checks += 1;
})();

console.log(`fs: ${checks} checks pass`);
