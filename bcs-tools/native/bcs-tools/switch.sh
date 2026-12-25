#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Puts BCS's updater and deploy tool on a head unit that has the MGU Store's: from mgu-updater 0.8.89 on, that one gives its
# key to the MGU Store only, and BCS Store is refused ("forbidden") to remove apps, change sources or restart the unit.
# BCS Store requires this tool, and installing needs no key, so a Store update brings it to any car.
# Run once at each start (bcs-tools.service). With BCS's updater in place it ends at once.
# The running updater sees the new version, starts it on trial, and goes back to the one before if it does not work.
OPT=${BCS_OPT:-/var/opt}
HERE=$(cd "$(dirname "$0")" && pwd)
STATE=$OPT/bcs-tools/state
conf=$OPT/mgu-updater/current/updater.conf
[ -f "$conf" ] || { echo "no updater here: nothing to do"; exit 0; }
grep -q '^store_app = bcs_store$' "$conf" && exit 0
# 1.0.2: beside the MGU Store its own updater stays. From 0.8.96 on that one gives BCS Store a key as well (package.json "mguStore"),
# and the MGU Store's deploy tool and guard keep any other out. Not a try: once that Store is gone, the next start puts BCS's in.
mgu_store() {
    for f in "$OPT/public/oap/oap_12201/data/apps/robertn_store.json" "${BCS_LIB:-/usr/lib}"/oap-mainapp*/preinstalled_apps/robertn_store@*.tgz; do
        [ -e "$f" ] && return 0
    done
    grep -q '"robertn_store": *{' "$OPT/mgu-deploy/state.json" 2>/dev/null
}
serves() {
    sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p' "$OPT/mgu-updater/current/component.json" 2>/dev/null | head -n 1 |
        awk -F. '{ ok = $1 > 0 || $2 > 8 || ($2 == 8 && $3 >= 96) } END { exit !ok }'
}
if mgu_store && serves; then echo "the MGU Store is here and its updater serves BCS Store: left as it is"; exit 0; fi
# one that went back to the version before is not tried for ever: three starts for each version of this package
v=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$HERE/component.json" | head -n 1)
mkdir -p "$STATE" || exit 1
[ -f "$STATE/tries" ] && read -r was n < "$STATE/tries"
[ "$was" = "$v" ] || n=0
[ "$n" -lt 3 ] || { echo "BCS's updater did not stay after 3 tries: left as it is"; exit 0; }
echo "$v $((n + 1))" > "$STATE/tries"
# 1.0.1: 5 s, not 60: until this is done the Store cannot reach BCS, and the customer waits in front of it. A deploy tool still busy
# with its own work of the start refuses: asked once more, as part of the same try
sleep "${BCS_WAIT:-5}"
echo "BCS's deploy tool and updater go in (try $((n + 1)))"
put() { /bin/sh "$OPT/mgu-deploy/mgu-deploy.sh" install --skip-older --artifact "$HERE/mgu-deploy.tgz" --artifact "$HERE/mgu-updater.tgz" --keep-safe-mode --yes; }
put && exit 0
echo "not in yet: once more"
sleep "${BCS_AGAIN:-45}"
put
