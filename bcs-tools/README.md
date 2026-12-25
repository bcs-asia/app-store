# BCS's own head-unit tools

Updater, deploy tool, renderer, internet uplink, Python and app privacy for cars with BCS Store. They started as
[mgu-store](https://github.com/robertnisipeanu/mgu-store) by Robert Nisipeanu at commit b744890 (19 December 2026),
GPL-3.0-or-later; the licence, his notices and the source stay with every version. BCS's changes are in the CHANGELOGs.

- **The ids stay** (`mgu-updater`, `mgu-render`, ...): other people's apps ask for them by these names.
- **Updater 10.0.0**: BCS Store has the key; tools come from BCS's catalog (`builtin_url`); no usage statistics.
- **Deploy tool 10.0.0**: treats BCS Store as the Store.
- **Renderer 1.0.0 and Internet uplink 1.0.0**: built by BCS from this source, unchanged in what they do.
- **Python 1.0.3 and App privacy 1.8.1**: built by BCS from this source, the same bytes as his packages.
- **BCS Tools 1.0.0** (`native/bcs-tools`): BCS Store requires it, so a Store update brings it to every car. At the next
  start it puts BCS's updater and deploy tool in, also over the MGU Store's updater 0.8.89, which refuses BCS Store and
  would refuse BCS's updater from another source. A version that does not work goes back by itself; three tries at most.
- **Beside the MGU Store** (BCS Tools 1.1.0, BCS Store 3.6.0): its deploy tool from 0.8.51 and its tool `mgu-store-guard` keep every
  other Store's updater and deploy tool out while the MGU Store is installed. BCS respects that, and `BCS Updater` (`native/bcs-updater`)
  works beside its updater, under an id, folder and socket of its own. Until it runs, that updater serves BCS Store (from 0.8.96 on,
  `"mguStore": true`). Without the MGU Store BCS's `mgu-updater` goes in at the next start, and BCS Updater goes. After that BCS Store
  installs BCS's versions of the other tools the car has.
- His later versions do not reach a car any more. To take one in: merge his change here, raise the version, test.

Build: Actions -> Test build -> app `tools`. A test car takes the stick. Approved: the files of the release `bcs-tools`
here go as they are to the release `tools` of `bcs-asia/app-store`, where the updater reads them (`builtin_url`).

The published packages are in `release-assets/tools` of `bcs-asia/app-store`; its release workflow puts them on the release `tools`.

Nothing here is downloaded from the MGU Store at build time. BCS's apps are packed with `deploy/hu` of this folder too.
