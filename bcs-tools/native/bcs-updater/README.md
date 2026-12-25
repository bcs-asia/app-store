# BCS Updater

BCS Store's own updater on a car where another Store stays with its updater. The MGU Store's `docs/PUBLISHING.md` ("Another Store") says
how: a Store that needs an updater of its own ships it under an id, folder and socket of its own. Nothing of the MGU Store, its updater,
deploy tool or guard is changed, replaced or got round.

It is `../mgu-updater`'s source linked under another id (`go/self.go`), with that updater's `updater.conf` and supervisor and every path of
its own (`build.sh`, which stops if one of `mgu-updater`'s is left). GPL-3.0-or-later, as that.

| | the car's updater | BCS Updater |
|---|---|---|
| folder, RAM | `/var/opt/mgu-updater`, `/run/mgu-updater` | `/var/opt/bcs-updater`, `/run/bcs-updater` |
| socket | `/dev/shm/mgu-updater/updater.sock` | `/dev/shm/bcs-updater/updater.sock` |
| service, log | `mgu-updater`, `/tmp/mgu-updater.log` | `bcs-updater`, `/tmp/bcs-updater.log` |
| key in BCS Store's data folder | `updater-secret` | `bcs-secret` |
| phone page | port 8470, `web-url` | port 8473, `bcs-web-url` |
| internet | `mgu-uplink/uids.d/mgu-updater` | `mgu-uplink/uids.d/bcs-updater` |
| user ids | its own | its own; never one the other has |

What it leaves to the car's updater (`beside` in `updater.conf`): apps MainApp lost, broken tools, IterioDev's App Manager, old app homes.
What it never lists, offers or installs (`kept_out`): `mgu-updater`, `mgu-deploy`, `mgu-store-guard`. The other tools come from the
catalog of the Store beside it, so the two never offer each other's versions.

Installs go through the car's one deploy tool, which has one lock: the two updaters wait for each other.

**Which car gets it.** `../bcs-tools/switch.sh` decides at each start; it is in no catalog. The MGU Store is there: BCS Updater goes in, and
starts in that same start when recmgr already knows its name (BCS Tools lists it, so that is from the first restart after BCS Tools). Its
sources, GitHub accounts, proxy and what each app came from are copied once from the car's updater. The MGU Store is gone: BCS's
`mgu-updater` goes in, and once that is kept BCS Updater is removed.

**A version that does not work** goes back by itself (the supervisor's trial, as `mgu-updater`'s). When BCS Updater is not there or does not
answer, BCS Store and BCS's apps use the car's updater (`bcs_link.js`, `store_lock.js`).

Known limits: its phone page opens over the car's hotspot only (the uplink lets in port 8470 alone). It stays when BCS Store is removed from
a car that keeps the MGU Store; `mgu-deploy.sh uninstall bcs-updater --yes` takes it off, and with BCS Tools still there it comes back.

Tests: `test/run.sh` (both updaters at once under their supervisors, on Node 8). `OTHER=<folder>` runs it beside another updater's own build.
