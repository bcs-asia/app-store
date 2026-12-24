'use strict';
/**
 * Where the theme chosen in Settings > Theme is kept (3.4.55).
 *
 * Until 3.4.54 it was only in the app's data folder (data/look), and on iDrive 7's Node 8 the write itself was stopped
 * by an option of mkdirSync that Node 8 does not have (save(), below). Besides, BMW's app manager deletes that whole folder when it
 * has had to restart the app a second time since its own start (killed for memory or CPU, no heartbeat, a crash) and
 * at a later step installs the app again, so the choice was gone and the Store came up in its default look, White
 * Christmas. No flush to flash (src/bcs_fs.js) helps against that. The choice is therefore kept in:
 *
 *   1. RAM, outside the app's own folders: the delete and the start after it are in the same run of the head unit, so
 *      this copy is there when the Store starts again, and puts the others back;
 *   2. data/look, as before;
 *   3. the app home's share and kvs folders, where the head unit has them, for a delete with no start after it (as the
 *      head unit goes off).
 *
 * The first copy that names a known look counts. RAM comes first: it is written with every choice, so within a run it
 * is never older than the others. A copy that is already right is not written again (flash wear).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeFileDurable } = require('./bcs_fs.js');

const RAM_PREFIX = `${require('./bcs_id.js').ID}_look_`;       // + the app's uid: another uid's file cannot be replaced there
const SIDE_FOLDERS = ['share', 'kvs'];
const SIDE_NAME = 'bcs_store_look';

const uid = () => (typeof process.getuid === 'function' ? process.getuid() : 'x');
const ramDir = () => (fs.existsSync('/dev/shm') ? '/dev/shm' : os.tmpdir());

function isDir(p) {
    try { return fs.statSync(p).isDirectory(); } catch (e) { return false; }
}

class LookStore {
    /* dataDir: the app's data folder; known(id): whether a look has that id; ram: the folder in RAM (tests). */
    constructor(opts) {
        this.dataDir = opts.dataDir;
        this.known = opts.known;
        this.ram = opts.ram || ramDir();
    }

    _read(file) {
        try {
            const id = fs.readFileSync(file, 'utf8').trim();
            return this.known(id) ? id : '';
        } catch (e) {
            return '';
        }
    }

    _dataFile() { return path.join(this.dataDir, 'look'); }

    _ramFile() { return path.join(this.ram, RAM_PREFIX + uid()); }

    /* The RAM copies, this uid's and an earlier one's (the app installed again gets a new uid), the newest first. */
    _ramFiles() {
        try {
            return fs.readdirSync(this.ram).filter((n) => n.indexOf(RAM_PREFIX) === 0 && /^(\d+|x)$/.test(n.slice(RAM_PREFIX.length)))
                .map((n) => {
                    const file = path.join(this.ram, n);
                    try { return { file, at: fs.statSync(file).mtime.getTime() }; } catch (e) { return { file, at: 0 }; }
                })
                .sort((a, b) => b.at - a.at).map((f) => f.file);
        } catch (e) {
            return [];
        }
    }

    _sideFiles() {
        const home = path.dirname(this.dataDir);
        return SIDE_FOLDERS.map((n) => path.join(home, n)).filter(isDir).map((d) => path.join(d, SIDE_NAME));
    }

    /* At start: { id, from }. id is '' when no look was ever chosen; from is 'data' when the app's own file had it, else
     * the copy that did. The copies that are missing or differ are written again. */
    load() {
        const own = this._read(this._dataFile());
        const all = this._ramFiles().concat(this._dataFile(), this._sideFiles());
        const file = all.find((f) => this._read(f));
        if (!file) {
            return { id: '', from: '' };
        }
        const id = this._read(file);
        this.save(id);
        return { id, from: own === id ? 'data' : file };
    }

    /* Keeps id in every place. { kept, error }: kept is false when no place that outlasts the head unit going off took
     * it, and error says why data/look did not. */
    save(id) {
        let kept = false;
        let error = '';
        try {
            if (this._read(this._dataFile()) !== id) {
                // not { recursive: true }: iDrive 7's Node 8 does not know it, so it throws EEXIST on a folder that is
                // there, and until 3.4.54 that stopped the choice from being written at all
                if (!isDir(this.dataDir)) {
                    fs.mkdirSync(this.dataDir);
                }
                writeFileDurable(this._dataFile(), id);
            }
            if (this._read(this._dataFile()) !== id) {
                throw new Error('not there after it was written');
            }
            kept = true;
        } catch (e) {
            error = e.code || e.message;
        }
        this._sideFiles().forEach((file) => {
            try {
                if (this._read(file) !== id) {
                    writeFileDurable(file, id);
                }
                kept = kept || this._read(file) === id;
            } catch (e) { /* a folder this head unit does not let the app write to */ }
        });
        try {
            if (this._ramFiles()[0] !== this._ramFile() || this._read(this._ramFile()) !== id) {
                const tmp = `${this._ramFile()}.new`;
                try { fs.unlinkSync(tmp); } catch (e) { /* none */ }
                fs.writeFileSync(tmp, id, { flag: 'wx' });
                fs.renameSync(tmp, this._ramFile());
            }
        } catch (e) { /* no folder in RAM */ }
        return { kept, error };
    }
}

module.exports = { LookStore, RAM_PREFIX, SIDE_NAME };
