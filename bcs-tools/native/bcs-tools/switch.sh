#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Gives BCS Store an updater of BCS's own. Run once at each start (bcs-tools.service); it ends at once when that is in place.
#   No other Store on the car: BCS's mgu-updater and deploy tool, in place of the ones that came with another Store.
#   The MGU Store on the car:  its updater, deploy tool and guard stay as they are, and BCS Updater (bcs-updater) works beside
#                              them, under its own id, folder and socket (its docs/PUBLISHING.md, "Another Store").
# Never both of BCS's for longer than the change from one to the other takes.
# BCS Store requires this tool, and installing needs no key, so a Store update brings it to any car. The updater that runs sees
# a new version of itself, starts it on trial, and goes back to the one before if it does not work.
OPT=${BCS_OPT:-/var/opt}
HERE=$(cd "$(dirname "$0")" && pwd)
STATE=$OPT/bcs-tools/state
RECMGR=${BCS_RECMGR:-/etc/recmgr-restartlist.conf}
SYSTEMCTL=${BCS_SYSTEMCTL:-systemctl}
UPD=$OPT/mgu-updater OWN=$OPT/bcs-updater
conf=$UPD/current/updater.conf
[ -f "$conf" ] || { echo "no updater here: nothing to do"; exit 0; }
version() { sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$1" 2>/dev/null | head -n 1; }
deploy() { /bin/sh "$OPT/mgu-deploy/mgu-deploy.sh" "$@"; }
ours() { grep -q '^store_app = bcs_store$' "$conf"; }
mgu_store() {
    for f in "$OPT/public/oap/oap_12201/data/apps/robertn_store.json" "${BCS_LIB:-/usr/lib}"/oap-mainapp*/preinstalled_apps/robertn_store@*.tgz; do
        [ -e "$f" ] && return 0
    done
    grep -q '"robertn_store": *{' "$OPT/mgu-deploy/state.json" 2>/dev/null
}
# one that does not stay is not tried for ever: three starts for each version of this package
may_try() {
    v=$(version "$HERE/component.json")
    was='' n=0
    mkdir -p "$STATE" || exit 1
    [ -f "$STATE/$1" ] && read -r was n < "$STATE/$1"
    [ "$was" = "$v" ] || n=0
    [ "$n" -lt 3 ] || return 1
    echo "$v $((n + 1))" > "$STATE/$1"
}
# 1.0.1: 5 s, not 60: until this is done the Store cannot reach BCS, and the customer waits in front of it. A deploy tool still
# busy with its own work of the start refuses: asked once more, as part of the same try
put() {
    sleep "${BCS_WAIT:-5}"
    deploy install --skip-older "$@" --keep-safe-mode --yes && return 0
    echo "not in yet: once more"
    sleep "${BCS_AGAIN:-45}"
    deploy install --skip-older "$@" --keep-safe-mode --yes
}

# BCS Updater starts with what the updater beside it knows, so the sources, the GitHub accounts and what each app came from are
# there at once. Read once, before its first start; from then on each keeps its own. Of the local settings only the proxy.
seed() {
    [ -e "$OWN/sources.json" ] && return 0
    mkdir -p "$OWN/state" && chmod 755 "$OWN" "$OWN/state" || return 0
    for f in state/origins.json state/aliases.json; do
        [ -f "$UPD/$f" ] && cp -p "$UPD/$f" "$OWN/$f"
    done
    if [ -d "$UPD/credentials" ] && [ ! -e "$OWN/credentials" ]; then cp -Rp "$UPD/credentials" "$OWN/credentials"; fi
    if [ ! -e "$OWN/updater.local.conf" ] && grep -q '^ *proxy *=' "$UPD/updater.local.conf" 2>/dev/null; then
        (umask 077 && grep '^ *proxy *=' "$UPD/updater.local.conf" > "$OWN/updater.local.conf")
    fi
    # last: it says that the seeding is done
    [ -f "$UPD/sources.json" ] && cp -p "$UPD/sources.json" "$OWN/sources.json.new" && mv "$OWN/sources.json.new" "$OWN/sources.json"
    return 0
}

# recmgr restarts the head unit when a service it does not know stops, and it reads its list at boot. This package lists
# bcs-updater there (component.json "recmgr"), so from the start after its install on the service may be started at once.
# The deploy tool's copy of the list as it was at this boot counts, when it made one.
known() {
    [ -e "$RECMGR" ] || return 0
    at=$OPT/mgu-deploy/recmgr-at-boot.json boot=$(cat "${BCS_BOOT:-/proc/sys/kernel/random/boot_id}" 2>/dev/null)
    if [ -n "$boot" ] && grep -q "\"boot\": *\"$boot\"" "$at" 2>/dev/null; then grep -q 'bcs-updater' "$at"; else [ "$listed" = 1 ]; fi
}
runs() { [ "$("$SYSTEMCTL" is-active bcs-updater.service 2>/dev/null)" = active ]; }
start_own() {
    runs && return 0
    if known; then
        "$SYSTEMCTL" reset-failed bcs-updater.service 2>/dev/null
        "$SYSTEMCTL" start bcs-updater.service --no-block && echo "BCS Updater started"
    else
        echo "BCS Updater starts with the head unit's next start"
    fi
}

if mgu_store && ! ours; then
    listed=0; grep -q '^ *bcs-updater' "$RECMGR" 2>/dev/null && listed=1      # before anything here writes the list
    want=$(version "$HERE/bcs-updater.json") have=$(version "$OWN/current/component.json")
    if [ -n "$have" ] && [ "$have" = "$want" ]; then rm -f "$STATE/beside"; start_own; exit 0; fi
    may_try beside || { echo "BCS Updater did not go in after 3 tries: the MGU Store's updater serves BCS Store"; exit 0; }
    echo "the MGU Store is here: its updater stays, and BCS Updater $want goes in beside it"
    seed
    put --artifact "$HERE/bcs-updater.tgz" || exit 1
    start_own
    exit 0
fi

# no other Store, or BCS's updater already there: BCS Updater is not needed. It goes once BCS's mgu-updater runs and is kept.
own_goes() {
    [ -e "$OWN/current" ] || return 0
    i=0
    while [ -e "$UPD/trial" ] && [ "$i" -lt 60 ]; do sleep "${BCS_POLL:-10}"; i=$((i + 1)); done
    if ours && [ ! -e "$UPD/trial" ]; then
        echo "BCS's mgu-updater is in place: BCS Updater goes"
        deploy uninstall bcs-updater --yes && rm -rf "${OWN:?}"
    else
        echo "BCS's mgu-updater is not kept yet: BCS Updater stays until it is"
    fi
}
if ours; then own_goes; exit 0; fi
may_try tries || { echo "BCS's updater did not stay after 3 tries: left as it is"; exit 0; }
echo "BCS's deploy tool and updater go in"
put --artifact "$HERE/mgu-deploy.tgz" --artifact "$HERE/mgu-updater.tgz" || exit 1
[ -e "$OWN/current" ] || exit 0
sleep "${BCS_FOLLOW:-60}"       # the updater that runs looks every 15 s for a new version of itself, and then puts it on trial
own_goes
