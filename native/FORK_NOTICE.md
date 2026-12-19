# BCS fork of the MGU head-unit tools

The `native/` and `deploy/` trees in this repository are a fork of the native
head-unit tools from **robertnisipeanu/mgu-store**:

- `native/mgu-updater`, `native/mgu-render`, `native/mgu-python`,
  `native/mgu-uplink`, `native/app-privacy`
- `deploy/` (mgu-deploy)

## Why

BCS Automotive Solutions runs these tools on customer cars through BCS Store.
This fork lets BCS host and build the tools itself for long-term stability,
instead of depending on another project's release channel.

## Upstream

- Project: https://github.com/robertnisipeanu/mgu-store
- Forked from commit: `b744890f90ada37226336b132d726242be85c177` (2026-12-18)
- Versions at fork point: mgu-updater 0.8.89, mgu-deploy 0.8.47

## Licence

Copyright (C) 2026 Robert Nisipeanu and IterioDev, and contributors.
Licensed **GPL-3.0-or-later** — see `../LICENSE` and `../THIRD_PARTY_NOTICES.md`.

This fork stays under GPL-3.0-or-later. Upstream copyright notices in each file
are kept. As required by the GPL, any file BCS changes will carry a notice that
BCS changed it and the date. **As of this commit no source files have been
modified** — this is a faithful copy of the upstream tools, uploaded as our base.
BCS's own changes will land in later commits, each marked.

## Status

Base only. Nothing here is built, released, or shipped to any car yet. The tools
customer cars currently run still come from upstream; this fork is not wired into
any catalog or OTA feed. Bringing it into use will be done in stages, tested on a
bench and on a test car first — the updater last, because a broken updater can
only be recovered over USB, not over the air.
