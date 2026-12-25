'use strict';
/* Which updater BCS Store talks to (3.6.0).
 *
 * BCS Updater (bcs-asia/app-store bcs-tools/native/bcs-updater) works on a car where another Store keeps its own updater, under a
 * folder, socket and files of its own. When it is there the Store uses it; else the car's updater, as before: BCS's own mgu-updater, or
 * another Store's that serves BCS Store too. A BCS Updater that is gone or does not answer is left for the car's updater, and looked at
 * again later, so the Store works whichever of the two does.
 *
 * Each updater writes its key and its phone page's address under names of its own in this app's data folder: here() names those of
 * the updater in use, never the other's (a key is only good for the updater that wrote it).
 *
 *   const link = new UpdaterLink({ reconnectMs }); link.on('moved', (place) => ...);  // and all that UpdaterClient has
 *   here().secret, here().webUrl                                                       // file names in the data folder */
const fs = require('fs');
const net = require('net');
const { UpdaterClient } = require('./client.js');

const SHM = process.env.BCS_LINK_SHM || '/dev/shm';        // (the env is for tests only)
const OWN = { name: 'bcs-updater', socket: `${SHM}/bcs-updater/updater.sock`, secret: 'bcs-secret', webUrl: 'bcs-web-url' };
const CAR = { name: 'mgu-updater', socket: `${SHM}/mgu-updater/updater.sock`, secret: 'updater-secret', webUrl: 'web-url' };
const ms = (name, def) => (process.env[name] !== undefined ? Number(process.env[name]) : def);
const LOOK_MS = ms('BCS_LINK_LOOK_MS', 15000);       // with the car's updater: how often BCS Updater is looked for
const GRACE_MS = ms('BCS_LINK_GRACE_MS', 30000);     // one that answered before is away this long while it updates itself
const SILENT_MS = ms('BCS_LINK_SILENT_MS', 20000);   // connected, but no state: not one to wait for
const LATER_MS = ms('BCS_LINK_LATER_MS', 60000);     // one that failed is tried again after this

let place = CAR;
const here = () => place;

class UpdaterLink extends UpdaterClient {
    constructor(opts) {
        super(CAR.socket, opts);
        this._notBefore = 0;        // BCS Updater failed: not tried before then
        this._answered = false;     // it has given a state since it was last chosen
        this._away = 0;             // since when it has been unreachable
        this._look = null;
        this._silent = null;
        this.on('connect', () => this._connectedTo());
        this.on('state', () => {
            if (place === OWN) {
                clearTimeout(this._silent);
                this._answered = true;
                this._away = 0;
            }
        });
        this.on('down', () => this._lost());
    }

    connect() {
        if (this.closed || this.sock) {
            return;
        }
        const next = Date.now() >= this._notBefore && fs.existsSync(OWN.socket) ? OWN : place === OWN && this._away ? OWN : CAR;
        if (next !== place) {
            place = next;
            this._answered = false;
            this._away = 0;
            this.path = place.socket;
            this.emit('moved', place);
        }
        this.path = place.socket;
        super.connect();
    }

    _connectedTo() {
        clearTimeout(this._silent);
        clearInterval(this._look);
        const sock = this.sock;
        if (place === OWN) {
            this._silent = setTimeout(() => {
                if (this.sock === sock && sock) {
                    this._answered = false;
                    sock.destroy();
                }
            }, SILENT_MS);
        } else {
            this._look = setInterval(() => this._probe(), LOOK_MS);
        }
        [this._silent, this._look].forEach((t) => { if (t && t.unref) { t.unref(); } });
    }

    _lost() {
        clearTimeout(this._silent);
        clearInterval(this._look);
        if (place !== OWN) {
            return;
        }
        const now = Date.now();
        this._away = this._away || now;
        if (!this._answered || now - this._away >= GRACE_MS) {
            this._away = 0;
            this._answered = false;
            this._notBefore = now + LATER_MS;
        }
    }

    /* On the car's updater, and BCS Updater's socket is there: the Store goes over only once it takes a connection. */
    _probe() {
        if (this.closed || this._probing || place === OWN || Date.now() < this._notBefore || !fs.existsSync(OWN.socket)) {
            return;
        }
        const s = this._probing = net.connect(OWN.socket);
        const end = (yes) => {
            if (this._probing !== s) {
                return;
            }
            this._probing = null;
            s.destroy();
            if (yes && this.sock) {
                this.sock.destroy();        // connect() chooses again
            } else if (!yes) {
                this._notBefore = Date.now() + LATER_MS;
            }
        };
        s.on('connect', () => end(true));
        s.on('error', () => end(false));
    }

    close() {
        clearTimeout(this._silent);
        clearInterval(this._look);
        super.close();
    }
}

module.exports = { UpdaterLink, here, OWN, CAR };
