// node keygen.js : makes one RSA-2048 keypair for BCS Store activation tokens and prints what to do with each half.
// Run this once (or again, to rotate the key - see "Rotating the key" in README.md). Never commit the private key
// anywhere; never paste it into a chat, an issue, or a file that leaves your own machine other than into
// `wrangler secret put`.
import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});

console.log('=== PRIVATE KEY (this Worker only - pipe straight into wrangler secret put, do not save it to a file) ===\n');
console.log(privateKey);
console.log('=== PUBLIC KEY (paste into apps/bcs_store/src/bcs_activation.js, PUBLIC_KEY_PEM) ===\n');
console.log(publicKey);
console.log('Next: npx wrangler secret put ACTIVATION_PRIVATE_KEY, paste the PRIVATE KEY block above (BEGIN to END line), then Ctrl-D.');
