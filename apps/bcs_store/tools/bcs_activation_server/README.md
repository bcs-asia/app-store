# BCS Store activation server

A small Cloudflare Worker (free tier), with the same shape as [analytics/worker](../../../../analytics/worker) (bcs-stats). It
signs the token the BCS Installer writes onto a car during Install / Update BCS Store, so the Store app itself refuses to
run unless a valid one is there for that exact car (`apps/bcs_store/src/bcs_activation.js`). That is the one thing that
stops a copy of BCS Store (installed by adding `bcs-asia/app-store` as a source in a different store app, for example)
from doing anything once it is on a head unit: there is no token, so it shows a lock screen instead of the ordinary
Store, and this Worker is the only thing that can produce a token that verifies.

```
POST /v1/activate
Authorization: Bearer <INSTALLER_TOKEN>
{ "vin": "WBA00000000000001", "hwid": "<sha256 of the car's /etc/machine-id>" }

200 { "payload": "<base64>", "signature": "<base64>" }     - write this JSON object as-is to the car's data/activation.json
401 { "error": "unauthorized" }                            - missing or wrong INSTALLER_TOKEN
400 { "error": "..." }                                     - vin or hwid did not pass validation
```

`hwid` is never the raw `/etc/machine-id` - the Installer hashes it (sha256) before it ever leaves the car's SSH session,
the same way `bcs_activation.js` hashes it on the car side to compare. `vin` is carried in the token for your own records;
the Store does not check it (a VIN is printed on the car and in its glovebox, so it is not something to rely on as a
secret - the hwid is what binds the token to one physical head unit).

## Deploy (about ten minutes, needs a free Cloudflare account and Node)

```
cd apps/bcs_store/tools/bcs_activation_server
npm install
npx wrangler login
npx wrangler d1 create bcs-activation          # copy the database_id it prints into wrangler.toml
npx wrangler d1 execute bcs-activation --remote --file=schema.sql
node keygen.js                                  # prints a PRIVATE KEY block and a PUBLIC KEY block - keep this terminal private
```

Then, from that same `node keygen.js` output:

```
npx wrangler secret put ACTIVATION_PRIVATE_KEY   # paste the PRIVATE KEY block (BEGIN...END, one blank line after), Ctrl-D
npx wrangler secret put INSTALLER_TOKEN          # any long random string - this is the password the Installer sends
npx wrangler deploy                              # prints https://bcs-activation.<your-account>.workers.dev
```

Paste the **PUBLIC KEY** block from `keygen.js`'s output into `apps/bcs_store/src/bcs_activation.js`
(`PUBLIC_KEY_PEM`, replacing the placeholder key already there) and release the Store again - every car's token is
checked against whatever key is baked into the Store it is running, so the public key in the app and the private key
in this Worker must always be the same pair.

Then tell the Installer (`BCS_MGU_Installer_v3.py`) two things, near its other constants:
- `ACTIVATION_URL = 'https://bcs-activation.<your-account>.workers.dev/v1/activate'`
- `INSTALLER_TOKEN = '<the same string you gave wrangler secret put>'`

## The key pair 3.4.26 ships with

`PUBLIC_KEY_PEM` in `bcs_activation.js` right now is one real RSA-2048 keypair's public half, generated for this
release. Its private half was sent to you as a separate file alongside this release (`bcs_activation_private.pem`
caption on the file message) - not committed to this repository, not pasted into any chat message or file that stays
in this session once it ends. Feed that file straight into `wrangler secret put ACTIVATION_PRIVATE_KEY` (below) and
nowhere else; delete your local copy of it once it is in Cloudflare's secret store if you want one less copy of it
lying around. If you would rather start from a key nobody but you has ever generated, run `node keygen.js` yourself,
put its public half in `bcs_activation.js` in place of what is there now, release the Store again, and use its
private half instead - either is a normal RSA-2048 keypair, there is nothing special about the one already in the
repo besides being first.

## Rotating the key

Run `node keygen.js` again, `wrangler secret put ACTIVATION_PRIVATE_KEY` with the new private half, and ship a Store
release with the new public half in `bcs_activation.js`. Every token already written onto a car was signed with the
old key and will then fail to verify - which is exactly the grandfathering case `bcs_activation.js` already handles
(a car with no valid token, but data on disk from an earlier version, is treated as already legitimate the first time
the new version runs), so existing cars keep working and only brand-new installs need a fresh Installer run. Rotate
only if you believe `ACTIVATION_PRIVATE_KEY` leaked; otherwise there is no reason to.

## INSTALLER_TOKEN is a speed bump, not a lock

It lives inside `BCS_MGU_Installer_v3.py`, which anyone with the installer zip can read or decompile, so a
determined person can find it. What it actually buys you: anonymous traffic on the open internet cannot mint tokens
for free, and every token this Worker signs is logged (`activations` table: hwid, vin, when, a shortened IP, country) so
you have a record of what was issued and can tell if the token leaked and is being reused to mass-activate cars that
never went through your installer. The real backstop is `ACTIVATION_PRIVATE_KEY`, which never leaves this Worker -
whoever has `INSTALLER_TOKEN` can ask for a token for one car at a time, but cannot make this Worker sign anything
except what `/v1/activate` constructs.

## Tests

`npm test` runs the Worker against a real SQLite database (Node 22) and checks the signature it produces verifies
with plain Node `crypto.createVerify('RSA-SHA256')` - the same call `bcs_activation.js` makes on the car.
