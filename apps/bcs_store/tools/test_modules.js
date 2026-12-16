'use strict';
/* mgu-app.json's "modules" list is what tools/build.js actually packages - a file left off it is simply missing
 * from the shipped app, even though every local test still passes (tests run against the source tree, not the
 * packaged bundle). This is exactly how 3.4.46 shipped broken: src/bcs_fs.js was required by four files but never
 * added to "modules", so the real car's copy had no bcs_fs.js to require and failed to load.
 *
 * This walks every require('./local-file') in the files mgu-app.json does package, and fails if the file it
 * points at (src/ or lib/, wherever the requiring file lives) isn't itself in "modules" - the one check that
 * would have caught 3.4.46's mistake before it shipped. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'mgu-app.json'), 'utf8'));
// a packaged app's own modules (lib/client.js included) all resolve each other by filename alone, not by the
// src/ vs lib/ split this repo keeps them in on disk - see tools/build.js's sync() of lib/client.js and
// lib/mgu_render_client.js, required elsewhere as plain './client.js'
const basenames = new Set(app.modules.map((m) => path.basename(m)));

let checks = 0;
const missing = [];

app.modules.filter((m) => m.endsWith('.js')).forEach((m) => {
    const file = path.join(ROOT, m);
    if (!fs.existsSync(file)) {
        missing.push(`${m} is listed in mgu-app.json but does not exist`);
        return;
    }
    const src = fs.readFileSync(file, 'utf8');
    const re = /require\(\s*['"]\.\/([\w.-]+\.js)['"]\s*\)/g;
    let hit;
    while ((hit = re.exec(src))) {
        checks += 1;
        if (!basenames.has(hit[1])) {
            missing.push(`${m} requires ./${hit[1]}, which is not in mgu-app.json's "modules"`);
        }
    }
});

assert.strictEqual(missing.length, 0, `module(s) required but not packaged:\n${missing.join('\n')}`);
assert.ok(checks > 20, 'the scan should have found a good number of local requires to check (something is wrong with the scan itself if not)');

console.log(`modules: ${checks} local requires all packaged (${app.modules.length} modules listed)`);
