'use strict';
/* Offline check of tools/inject_token.js's three modes (here/request/write) against a fake activation server (no real
 * network - src/bcs_net.js's request() is monkey-patched, the same module-cache trick test_store.js uses for
 * src/bcs_activation.js). Uses a throwaway test RSA keypair, exactly like tools/test_activation.js. Node 8+. */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

let checks = 0;
const eq = (got, want, msg) => { checks += 1; assert.deepStrictEqual(got, want, msg); };
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };

const net = require(path.join(__dirname, '..', 'src', 'bcs_net.js'));
const activation = require(path.join(__dirname, '..', 'src', 'bcs_activation.js'));
const injector = require('./inject_token.js');

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });

function sign(payloadObj) {
    const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(payload);
    signer.end();
    return { payload: payload.toString('base64'), signature: signer.sign(privateKey).toString('base64') };
}

function tmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'bcs-inject-test-'));
}

const realHwid = activation.hwid();
const VIN = 'WBA00000000000001';

function capture() {
    const chunks = [];
    const orig = { out: process.stdout.write, err: process.stderr.write };
    process.stdout.write = (s) => { chunks.push(s); return true; };
    process.stderr.write = (s) => { chunks.push(s); return true; };
    return { text: () => chunks.join(''), restore: () => { process.stdout.write = orig.out; process.stderr.write = orig.err; } };
}

async function run() {
    // --- parseArgs ---
    eq(Object.assign({}, injector.parseArgs(['--vin', 'WBA1', '--hwid', 'abc', '--stdin'])), { vin: 'WBA1', hwid: 'abc', stdin: true },
        'flags with a value take it; a trailing flag with none is a boolean');

    // --- activate(): a correctly-signed server reply is returned as-is ---
    {
        const calls = [];
        net.request = async (url, opts) => {
            calls.push([url, opts.method, JSON.parse(opts.body), opts.headers.authorization]);
            return { status: 200, body: Buffer.from(JSON.stringify(sign({ product: 'BCS_STORE', hwid: realHwid, vin: VIN, issued: 1700000000 }))) };
        };
        const envelope = await injector.activate('https://act.example/v1/activate', 'secret-tok', VIN, realHwid);
        ok(envelope && typeof envelope.payload === 'string' && typeof envelope.signature === 'string', 'a 200 reply gives back an envelope');
        eq(calls.length, 1, 'exactly one request');
        eq(calls[0], ['https://act.example/v1/activate', 'POST', { vin: VIN, hwid: realHwid }, 'Bearer secret-tok'],
            'the right URL, method, body and bearer token');
    }
    // --- activate(): the server's own error is surfaced, never swallowed ---
    {
        net.request = async () => ({ status: 401, body: Buffer.from(JSON.stringify({ error: 'unauthorized' })) });
        await assert.rejects(injector.activate('https://act.example/v1/activate', 'wrong', VIN, realHwid), /unauthorized/); checks += 1;
        net.request = async () => ({ status: 400, body: Buffer.from(JSON.stringify({ error: 'bad vin' })) });
        await assert.rejects(injector.activate('https://act.example/v1/activate', 't', VIN, realHwid), /bad vin/); checks += 1;
        net.request = async () => { throw new Error('timeout'); };
        await assert.rejects(injector.activate('https://act.example/v1/activate', 't', VIN, realHwid), /timeout/); checks += 1;
    }
    // --- activate(): missing url/token are caught before any request is made ---
    {
        let called = false;
        net.request = async () => { called = true; return { status: 200, body: Buffer.from('{}') }; };
        await assert.rejects(injector.activate('', 't', VIN, realHwid), /no activation server URL/); checks += 1;
        await assert.rejects(injector.activate('https://act.example', '', VIN, realHwid), /no installer token/); checks += 1;
        eq(called, false, 'no request is sent when the URL or token is missing');
    }

    // --- write: a well-formed envelope is handed straight to activation.writeToken(dataDir, envelope) - the actual
    // signature check (and the 644 file it writes) is bcs_activation.js's own job, already fully covered by
    // tools/test_activation.js with its own throwaway keypair; writeToken is stubbed here only to check inject_token.js's
    // own plumbing (which file it reads, which dataDir it passes, what it prints) without needing the real private key,
    // which never exists outside tools/bcs_activation_server/ ---
    {
        const dir = tmpDir();
        const envelope = { payload: 'p', signature: 's' };
        const file = path.join(dir, 'envelope.json');
        fs.writeFileSync(file, JSON.stringify(envelope));
        const calls = [];
        const writeTokenWas = activation.writeToken;
        activation.writeToken = (d, e) => { calls.push([d, e]); return true; };
        const cap = capture();
        await injector.main(['write', '--file', file, '--data-dir', dir]);
        cap.restore();
        activation.writeToken = writeTokenWas;
        eq(calls, [[dir, envelope]], 'write: the parsed envelope and dataDir reach activation.writeToken unchanged');
        eq(cap.text().indexOf('Written:'), 0, 'write: says so on success');
    }
    // --- write: an envelope signed for a different car is rejected, nothing written ---
    {
        const dir = tmpDir();
        const envelope = sign({ product: 'BCS_STORE', hwid: 'not-this-car', vin: VIN, issued: 1700000000 });
        const file = path.join(dir, 'envelope.json');
        fs.writeFileSync(file, JSON.stringify(envelope));
        const cap = capture();
        await injector.main(['write', '--file', file, '--data-dir', dir]);
        cap.restore();
        eq(fs.existsSync(path.join(dir, 'activation.json')), false, 'write: a token for another car writes nothing');
        ok(/does not verify/.test(cap.text()), 'write: says why');
    }
    // --- write: garbage input is rejected cleanly, not thrown ---
    {
        const dir = tmpDir();
        const file = path.join(dir, 'garbage.json');
        fs.writeFileSync(file, 'not json');
        const cap = capture();
        await injector.main(['write', '--file', file, '--data-dir', dir]);
        cap.restore();
        ok(/not a valid activation envelope/.test(cap.text()), 'write: garbage is rejected, not thrown');
    }
    // --- write: no --file and no --stdin: a clear message, nothing thrown ---
    {
        const cap = capture();
        await injector.main(['write', '--data-dir', tmpDir()]);
        cap.restore();
        ok(/--file.*--stdin/.test(cap.text()), 'write: asks for --file or --stdin when given neither');
    }
    // --- write --stdin: piped in, reaches activation.writeToken the same way --file does ---
    {
        const dir = tmpDir();
        const envelope = { payload: 'p2', signature: 's2' };
        const calls = [];
        const writeTokenWas = activation.writeToken;
        activation.writeToken = (d, e) => { calls.push([d, e]); return true; };
        const cap = capture();
        const p = injector.main(['write', '--stdin', '--data-dir', dir]);
        process.nextTick(() => { process.stdin.emit('data', Buffer.from(JSON.stringify(envelope))); process.stdin.emit('end'); });
        await p;
        cap.restore();
        activation.writeToken = writeTokenWas;
        eq(calls, [[dir, envelope]], 'write --stdin: the piped envelope reaches activation.writeToken, same as --file');
    }

    // --- here: a bad VIN is rejected before any network call ---
    {
        net.request = async () => { throw new Error('should not be called'); };
        const cap = capture();
        await injector.main(['here', '--vin', 'too-short']);
        cap.restore();
        ok(/chassis number/.test(cap.text()), 'here: a bad VIN is rejected before any request');
    }
    // --- here: the whole round trip - this machine's real hwid goes out, the server's envelope comes back, and
    // (stubbing writeToken for the same reason as the `write` test above) it reaches activation.writeToken unchanged ---
    {
        const dir = tmpDir();
        const serverEnvelope = sign({ product: 'BCS_STORE', hwid: realHwid, vin: VIN, issued: 1700000000 });
        net.request = async (url, opts) => {
            const b = JSON.parse(opts.body);
            eq(b.hwid, realHwid, 'here: this machine\'s own hwid is sent, never a placeholder');
            return { status: 200, body: Buffer.from(JSON.stringify(serverEnvelope)) };
        };
        const calls = [];
        const writeTokenWas = activation.writeToken;
        activation.writeToken = (d, e) => { calls.push([d, e]); return true; };
        const cap = capture();
        await injector.main(['here', '--vin', VIN, '--url', 'https://act.example', '--token', 'tok', '--data-dir', dir]);
        cap.restore();
        activation.writeToken = writeTokenWas;
        eq(calls, [[dir, serverEnvelope]], 'here: the server\'s envelope and dataDir reach activation.writeToken unchanged');
        ok(/Written:/.test(cap.text()), 'here: says so');
    }
    // --- here: no URL/token (and the activation server unreachable): a clear message, nothing written ---
    {
        const dir = tmpDir();
        const cap = capture();
        await injector.main(['here', '--vin', VIN, '--data-dir', dir]);
        cap.restore();
        eq(fs.existsSync(path.join(dir, 'activation.json')), false, 'here: nothing written when the server cannot be reached');
        ok(/ACTIVATION_URL|INSTALLER_TOKEN/.test(cap.text()), 'here: explains what is missing');
    }
    // --- request: prints an envelope to --out, never writes activation.json itself (that is `write`'s job, on the car) ---
    {
        const dir = tmpDir();
        const out = path.join(dir, 'envelope.json');
        net.request = async (url, opts) => {
            const b = JSON.parse(opts.body);
            return { status: 200, body: Buffer.from(JSON.stringify(sign({ product: 'BCS_STORE', hwid: b.hwid, vin: b.vin, issued: 1700000000 }))) };
        };
        const cap = capture();
        await injector.main(['request', '--vin', VIN, '--hwid', 'a'.repeat(64), '--url', 'https://act.example', '--token', 'tok', '--out', out]);
        cap.restore();
        const envelope = JSON.parse(fs.readFileSync(out, 'utf8'));
        ok(typeof envelope.payload === 'string' && typeof envelope.signature === 'string', 'request --out: a plain envelope file, ready to transfer to the car');
        eq(fs.existsSync(path.join(dir, 'activation.json')), false, 'request: never writes activation.json itself');
    }
    // --- request: a bad --hwid is rejected before any request ---
    {
        net.request = async () => { throw new Error('should not be called'); };
        const cap = capture();
        await injector.main(['request', '--vin', VIN, '--hwid', 'nope']);
        cap.restore();
        ok(/hashed hardware id/.test(cap.text()), 'request: a bad hwid is rejected before any request');
    }
    // --- no command: usage, exit 0; an unknown command: usage, exit 1 ---
    {
        const cap = capture();
        process.exitCode = undefined;
        await injector.main([]);
        const noneCode = process.exitCode;
        process.exitCode = undefined;
        await injector.main(['bogus']);
        const bogusCode = process.exitCode;
        cap.restore();
        eq([noneCode, bogusCode], [0, 1], 'no command exits clean; an unknown one is an error');
        eq((cap.text().match(/Usage:/g) || []).length, 2, 'usage is printed both times');
    }

    // every fail() path exercised above (bad vin, garbage envelope, an unreachable server, ...) is this test file
    // deliberately checking inject_token.js's own error handling, not a failure of this test file itself - each left
    // process.exitCode set to 1 along the way (fail()'s own doing), so it is cleared here rather than carried into
    // this process's real exit status, which should reflect whether the checks above passed, not what the CLI under
    // test happened to set last.
    process.exitCode = 0;
    console.log(`inject_token: ${checks} checks pass`);
}

run().catch((e) => { console.error(e); process.exitCode = 1; });
