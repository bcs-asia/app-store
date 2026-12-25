'use strict';
/* node -r ./tools/node8_fs.js <test>: mkdirSync as the head unit's Node 8 has it, where { recursive: true } is not known and a folder that
 * is there throws. With it missing from the tests, the lock was never saved on a car until 3.5.4 while every test passed. */
const fs = require('fs');
const real = fs.mkdirSync;
fs.mkdirSync = (p, mode) => real.call(fs, p, mode !== null && typeof mode === 'object' ? undefined : mode);
