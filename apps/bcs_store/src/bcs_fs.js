'use strict';
/**
 * writeFileDurable: like fs.writeFileSync, but makes sure the write actually reaches flash before returning, instead
 * of leaving it in the OS's page cache where an abrupt power-off (the head unit going off, not a clean shutdown)
 * can lose it. Without this, data/look, data/install-id and the other small state files the Store keeps can look
 * saved for the rest of that drive and then quietly revert to their old value after the next time the car is
 * started - a saved setting (BCS Store's theme, its activation record, its lock state, its one-time stats markers)
 * that was never actually written out.
 *
 * fsync's both the file (the data) and its parent directory (the directory entry that points at it) - both can be
 * lost separately on an unclean power-off. Best-effort: a filesystem that does not support fsync on a directory
 * (rare, but some embedded/overlay filesystems) still gets the file's own fsync, which is the part that matters
 * most; any failure here is swallowed the same way the Store already swallows other write-side disk errors.
 */
const fs = require('fs');
const path = require('path');

function fsyncPath(p) {
    let fd;
    try {
        fd = fs.openSync(p, 'r');
        fs.fsyncSync(fd);
    } catch (e) {
        // best-effort: a filesystem without directory fsync, or a path that vanished, shouldn't throw
    } finally {
        if (fd !== undefined) {
            try { fs.closeSync(fd); } catch (e) { /* already closed or gone */ }
        }
    }
}

function writeFileDurable(file, data) {
    fs.writeFileSync(file, data);
    fsyncPath(file);
    fsyncPath(path.dirname(file));
}

module.exports = { writeFileDurable };
