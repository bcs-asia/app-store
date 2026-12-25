#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# BCS Updater from mgu-updater's source (../mgu-updater): the same code linked as `bcs-updater` (go/self.go), and its
# supervisor and updater.conf with every path of the tool's own. Fails when a place of mgu-updater's is left in them.
set -e
cd "$(dirname "$0")"
from=../mgu-updater out=build
v=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' component.json | head -n 1)
rm -rf "$out"; mkdir -p "$out"
make -s -C "$from" own SELF=bcs-updater VERSION="$v" OUT="$PWD/$out/mgu-updaterd" ${TAGS:+TAGS="$TAGS"}
own() { sed -E -e 's/mgu-updater([^d]|$)/bcs-updater\1/g' -e 's/MGU_UPDATER_DIR/BCS_UPDATER_DIR/g' "$1"; }
own "$from/bin/mgu-updater" > "$out/bcs-updater"
own "$from/updater.conf" > "$out/updater.conf"
while IFS= read -r l; do
    case $l in ''|'#'*) continue ;; esac
    k=${l%% =*}
    [ "$(grep -c "^$k =" "$out/updater.conf")" = 1 ] || { echo "build.sh: no single line for $k in updater.conf" >&2; exit 1; }
    awk -v k="$k" -v l="$l" 'index($0, k " =") == 1 { print l; next } { print }' "$out/updater.conf" > "$out/c" && mv "$out/c" "$out/updater.conf"
done < beside.conf
cat beside_only.conf >> "$out/updater.conf"
if grep -vE '^(beside|kept_out) =|^ *#' "$out/updater.conf" | grep -n 'mgu-updater'; then echo "build.sh: mgu-updater's own place in updater.conf" >&2; exit 1; fi
if grep -nE 'mgu-updater([^d]|$)' "$out/bcs-updater"; then echo "build.sh: mgu-updater's own place in the supervisor" >&2; exit 1; fi
