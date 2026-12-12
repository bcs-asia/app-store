#!/usr/bin/env node
'use strict';
/* Manual/field activation-token injection (3.4.33), for a car the BCS Installer did not provision (or whose token
 * needs replacing) without reinstalling anything. Talks to the same tools/bcs_activation_server/ Worker the
 * Installer itself calls (README.md there has the full protocol) and writes the result the same way
 * src/bcs_activation.js's writeToken() does - nothing here ever decides whether the Store runs; that is
 * src/bcs_lock.js's job, controlled remotely from BCS Store Live, not by this token at all.
 *
 * Three modes, because the machine that can reach the activation server (a technician's laptop, online) is often not
 * the machine the token has to be written onto (the car, usually reached only over a private SSH/USB link):
 *
 *   node inject_token.js here    --vin WBA00000000000001 [--url URL] [--token TOKEN] [--data-dir DIR]
 *     Run ON the car itself (e.g. over the technician's SSH session into it, the same way the Installer's own
 *     provisioning step reaches the activation server). Computes this car's hwid locally, requests a token for
 *     it, and writes data/activation.json in one step.
 *
 *   node inject_token.js request --vin WBA00000000000001 --hwid <sha256> [--url URL] [--token TOKEN] [--out FILE]
 *     Run from anywhere with internet (does not need to be the car). Needs the car's hwid already in hand - get it
 *     by running `node -e "console.log(require('./src/bcs_activation.js').hwid())"` over SSH on the car first, or
 *     from the Installer's own log of it. Prints the signed envelope as JSON (or writes it to --out) for later
 *     transfer onto the car (scp, a USB stick) and a `write` there.
 *
 *   node inject_token.js write --file envelope.json [--data-dir DIR]
 *     Run ON the car. Writes an envelope obtained via `request` elsewhere (or --stdin to pipe it straight over SSH,
 *     e.g. `ssh root@car "node apps/bcs_store/tools/inject_token.js write --stdin" < envelope.json`).
 *
 * --url defaults to the ACTIVATION_URL environment variable, --token to INSTALLER_TOKEN - set those once in the
 * technician's shell profile instead of typing them (or your activation server's secret) on every command line.
 * --data-dir defaults to apps/bcs_store/data (this file's own ../data), matching src/store.js's DATA_DIR - the same
 * place the Installer itself writes activation.json, so leave it out unless this app is deployed somewhere else.
 */
const fs = require('fs');
const path = require('path');
const activation = require('../src/bcs_activation.js');
// kept as a module object (not destructured) so tests can swap out .request for a fake server - never a real network call in a test
const net = require('../src/bcs_net.js');

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;         // 17 chars, no I/O/Q - same check src/store.js uses before sending a VIN on
const HWID_RE = /^[0-9a-f]{64}$/;
const DEFAULT_DATA_DIR = path.join(__dirname, '..', 'data');

function parseArgs(argv) {
    const o = Object.create(null);
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a.startsWith('--')) {
            const name = a.slice(2);
            const next = argv[i + 1];
            if (next === undefined || next.startsWith('--')) {
                o[name] = true;          // a flag with no value (--stdin)
            } else {
                o[name] = next;
                i++;
            }
        }
    }
    return o;
}

function fail(msg) {
    process.stderr.write(`${msg}\n`);
    process.exitCode = 1;
}

function readStdin() {
    return new Promise((resolve, reject) => {
        const chunks = [];
        process.stdin.on('data', (c) => chunks.push(c));
        process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        process.stdin.on('error', reject);
    });
}

/* Calls the activation server's POST /v1/activate (tools/bcs_activation_server/README.md) and returns the signed
 * envelope { payload, signature }, or throws a plain Error with a message safe to print (no secrets in it). */
async function activate(url, token, vin, hwid) {
    if (!url) { throw new Error('no activation server URL given (--url, or the ACTIVATION_URL environment variable)'); }
    if (!token) { throw new Error('no installer token given (--token, or the INSTALLER_TOKEN environment variable)'); }
    const r = await net.request(url, { method: 'POST', body: JSON.stringify({ vin, hwid }),
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, timeoutMs: 15000, maxBytes: 4096 });
    let data;
    try { data = JSON.parse(r.body.toString('utf8')); } catch (e) { data = null; }
    if (r.status !== 200 || !data || typeof data.payload !== 'string' || typeof data.signature !== 'string') {
        const why = data && data.error ? data.error : `http ${r.status}`;
        throw new Error(`the activation server refused this request: ${why}`);
    }
    return { payload: data.payload, signature: data.signature };
}

async function cmdHere(o) {
    const vin = String(o.vin || '').toUpperCase();
    if (!VIN_RE.test(vin)) { return fail('--vin must be the car\'s 17-character chassis number (no I, O or Q)'); }
    const hwid = activation.hwid();
    if (!hwid) { return fail('could not read this car\'s /etc/machine-id - is this running on the car itself?'); }
    const url = o.url || process.env.ACTIVATION_URL;
    const token = o.token || process.env.INSTALLER_TOKEN;
    const dataDir = o['data-dir'] || DEFAULT_DATA_DIR;
    let envelope;
    try { envelope = await activate(url, token, vin, hwid); } catch (e) { return fail(e.message); }
    if (!activation.writeToken(dataDir, envelope)) {
        return fail('got a token back, but it did not verify for this car (wrong activation server, or a stale public key in src/bcs_activation.js) - nothing was written');
    }
    process.stdout.write(`Written: ${path.join(dataDir, activation.TOKEN_FILE)} (vin ${vin}, hwid ${hwid.slice(0, 12)}...)\n`);
}

async function cmdRequest(o) {
    const vin = String(o.vin || '').toUpperCase();
    if (!VIN_RE.test(vin)) { return fail('--vin must be the car\'s 17-character chassis number (no I, O or Q)'); }
    const hwid = String(o.hwid || '');
    if (!HWID_RE.test(hwid)) {
        return fail('--hwid must be the car\'s hashed hardware id (64 hex chars) - get it by running on the car:\n' +
            '  node -e "console.log(require(\'./src/bcs_activation.js\').hwid())"');
    }
    const url = o.url || process.env.ACTIVATION_URL;
    const token = o.token || process.env.INSTALLER_TOKEN;
    let envelope;
    try { envelope = await activate(url, token, vin, hwid); } catch (e) { return fail(e.message); }
    const text = `${JSON.stringify(envelope)}\n`;
    if (o.out) {
        fs.writeFileSync(o.out, text);
        process.stdout.write(`Written: ${o.out} - copy this onto the car and run:\n  node inject_token.js write --file ${path.basename(o.out)}\n`);
    } else {
        process.stdout.write(text);
    }
}

async function cmdWrite(o) {
    const dataDir = o['data-dir'] || DEFAULT_DATA_DIR;
    let raw;
    if (o.stdin) {
        raw = await readStdin();
    } else if (o.file) {
        try { raw = fs.readFileSync(o.file, 'utf8'); } catch (e) { return fail(`could not read ${o.file}: ${e.message}`); }
    } else {
        return fail('give --file <envelope.json>, or --stdin to pipe one in');
    }
    const envelope = activation.parseEnvelope(raw);
    if (!envelope) { return fail('that is not a valid activation envelope (expected JSON with payload and signature)'); }
    if (!activation.writeToken(dataDir, envelope)) {
        return fail('that token does not verify for this car (wrong car, or signed with a different key) - nothing was written');
    }
    process.stdout.write(`Written: ${path.join(dataDir, activation.TOKEN_FILE)}\n`);
}

async function main(argv) {
    const [cmd, ...rest] = argv || process.argv.slice(2);
    const o = parseArgs(rest);
    if (cmd === 'here') { return cmdHere(o); }
    if (cmd === 'request') { return cmdRequest(o); }
    if (cmd === 'write') { return cmdWrite(o); }
    process.stdout.write('Usage:\n' +
        '  node inject_token.js here    --vin <VIN> [--url URL] [--token TOKEN] [--data-dir DIR]   (run on the car)\n' +
        '  node inject_token.js request --vin <VIN> --hwid <sha256> [--url URL] [--token TOKEN] [--out FILE]\n' +
        '  node inject_token.js write   --file envelope.json [--data-dir DIR]   (run on the car; or --stdin)\n');
    process.exitCode = cmd ? 1 : 0;
}

if (require.main === module) {
    main().catch((e) => { fail(e && e.message ? e.message : String(e)); });
}

module.exports = { parseArgs, activate, main, VIN_RE, HWID_RE, DEFAULT_DATA_DIR };
