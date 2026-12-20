# What BCS_MGU_Installer_V6 needs to do (3.4.33)

**Since 3.4.59 activation matters again.** A car whose VIN was activated here counts as activated on BCS Store Live and is never
locked by "Lock all not activated" or "Lock new installs". A car the Installer did not activate can be locked, and is then
activated on the dashboard with its car code and VIN. So: a failed activation must be shown to the technician as a failure (the
Store itself is still installed). Nothing in the protocol below changed.

I don't have access to `BCS_MGU_Installer_V6`'s own source (you confirmed that earlier in this chat), so this is a
spec for whoever maintains it, not a diff. Nothing below is new protocol - it is exactly what
`tools/bcs_activation_server/README.md` already documents, restated as a checklist against the Installer's own
"Install / Update BCS Store" and "MGU enable" steps.

## 1. During "Install / Update BCS Store" (or a dedicated "Activate" step)

1. Prompt the technician for the car's VIN (17 characters, no I/O/Q - the same check the Store itself uses) if the
   Installer does not already collect it earlier in the enrollment flow.
2. Over the SSH session already open to the car, compute the hwid the same way the Store does:
   `sha256(trim(/etc/machine-id))`, hex digest. Do this **on the car**, over SSH, and keep only the hash - the raw
   `/etc/machine-id` should never leave that SSH session.
3. From the Installer's own machine (which has real internet access, unlike the car), `POST` to
   `ACTIVATION_URL` with `Authorization: Bearer <INSTALLER_TOKEN>` and body `{ "vin": "<VIN>", "hwid": "<hash>" }`.
4. On `200`, the body is `{ "payload": "...", "signature": "..." }` - write that JSON object, byte for byte, to the
   car's `data/activation.json` under `apps/bcs_store/` (`bcs_activation.js`'s `TOKEN_FILE`), `chmod 644`. On
   `401`/`400`, stop and show the technician the error - do not retry silently, and do not invent a token.
5. This step no longer gates anything else the Installer does. Earlier releases (3.4.26-3.4.31) had the Store refuse
   to run without a verifying token; that was removed in 3.4.31. A missing or failed activation step today only means
   BCS support will not have a VIN on file for that car yet - it does not need to block the rest of the install, and
   is safe to retry later (including with `tools/inject_token.js here`, from any machine that can still reach that
   car's SSH session).

## 2. What changed from the Installer's point of view since the version this was last wired up

- The token write is now purely informational (point 1 above) - it does not need to be retried obsessively or treated
  as install-critical. A failed activation no longer locks the car out of the Store.
- There is no more "grandfathering" concept to replicate. Older Installer logic that special-cased a car with
  existing BCS Store data but no token (to avoid locking it out) can be deleted - nothing in the Store checks for
  that anymore.
- A new, independent concept - the **remote lock** - exists now, but the Installer has no part in it. It is
  controlled entirely from the BCS Store Live dashboard (`analytics/worker`), keyed by the install's own anonymous
  statistics ID, and needs no VIN, no hwid and no Installer involvement at all.

## 3. Manual/field activation without running the full Installer

`apps/bcs_store/tools/inject_token.js` (new this release) does just the activation step above, standalone, for a
car the Installer never touched or whose token needs replacing. See its own header comment for the three ways to run
it (`here`, over an SSH session into the car with its own internet access; `request` + `write`, when only the
Installer's machine has internet and the result has to be carried onto the car separately). This is what to point a
support technician at if the Installer itself is not available or not worth re-running just to re-activate one car.

## 4. Nothing here affects the "MGU enable" / SSH-root-enrollment step

The `01_PRIVATE_KEY.pem` / SSH-enrollment issue raised earlier in this chat is a different step
(`ssh_enable.py`'s `do_enroll()`) and is unrelated to activation - nothing in 3.4.33 changes that flow.
