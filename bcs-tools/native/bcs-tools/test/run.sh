#!/bin/sh
# switch.sh: what it does on a car without another Store (BCS's mgu-updater goes in), beside the MGU Store (BCS Updater goes in
# beside its updater, which stays), when that Store goes, and when a new one does not stay.
set -e
here=$(cd "$(dirname "$0")/.." && pwd); O=$(mktemp -d); trap 'rm -rf "$O"' EXIT
U=$O/mgu-updater; B=$O/bcs-updater; S=$O/bcs-tools/state; L=$O/recmgr.conf
mkdir -p "$O/bcs-tools/current" "$U/current" "$O/mgu-deploy"
cp "$here/switch.sh" "$here/component.json" "$O/bcs-tools/current"
cp "$here/../bcs-updater/component.json" "$O/bcs-tools/current/bcs-updater.json"
new=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$here/../bcs-updater/component.json" | head -n 1)
fail() { echo "FAILED: $*"; exit 1; }
# the stand-in deploy tool: says what it is asked, and lays or removes BCS Updater
cat > "$O/mgu-deploy/mgu-deploy.sh" <<X
#!/bin/sh
echo "deploy \$*"
[ -e "$O/refuse" ] && exit 2
case "\$*" in
    *bcs-updater.tgz*) mkdir -p "$B/current"; cp "$O/bcs-tools/current/bcs-updater.json" "$B/current/component.json" ;;
    "uninstall bcs-updater --yes") rm -rf "$B" ;;
    *mgu-updater.tgz*) [ -e "$O/lays" ] && echo 'store_app = bcs_store' > "$U/current/updater.conf" ;;
esac
exit 0
X
ok=$(cat "$O/mgu-deploy/mgu-deploy.sh")
printf '#!/bin/sh\ncase $1 in is-active) cat "%s/active" 2>/dev/null || echo inactive ;; start) echo active > "%s/active"; echo "systemctl $*" ;; esac\n' "$O" "$O" > "$O/systemctl"; chmod +x "$O/systemctl"
echo boot-1 > "$O/boot"; export BCS_LIB="$O/lib" BCS_WAIT=0 BCS_AGAIN=0 BCS_FOLLOW=0 BCS_POLL=0 BCS_RECMGR="$L" BCS_SYSTEMCTL="$O/systemctl" BCS_BOOT="$O/boot"
run() { BCS_OPT=$O sh "$O/bcs-tools/current/switch.sh"; }
says() { out=$(run) || true; echo "$out" | grep -q -- "$1"; }      # all of it read first: a closed pipe would stop the script half way
his() { echo 'store_app = robertn_store' > "$U/current/updater.conf"; }
is() { printf '{\n  "id": "mgu-updater",\n  "version": "%s"\n}\n' "$1" > "$U/current/component.json"; }

# ---- no other Store: as before 1.1.0
his; is 0.8.97
for i in 1 2 3; do says "deploy install .*mgu-deploy.tgz .*mgu-updater.tgz --keep-safe-mode --yes" || fail "try $i"; done
says "left as it is" || fail "a fourth try"
[ ! -e "$B" ] || fail "BCS Updater on a car without another Store"
# a deploy tool that is busy at the start: asked once more, in the same try; one that keeps failing fails the unit
rm -f "$S/tries"
printf '#!/bin/sh\necho "deploy $*"\n[ -e "%s/second" ] || { : > "%s/second"; exit 1; }\n' "$O" "$O" > "$O/mgu-deploy/mgu-deploy.sh"
[ "$(run | grep -c '^deploy install')" = 2 ]; grep -q ' 1$' "$S/tries"
printf '#!/bin/sh\nexit 1\n' > "$O/mgu-deploy/mgu-deploy.sh"
if run >/dev/null; then fail "a failed install passed"; fi
printf '%s\n' "$ok" > "$O/mgu-deploy/mgu-deploy.sh"
sed -i 's/"version": "[^"]*"/"version": "9.9.9"/' "$O/bcs-tools/current/component.json"; says "go in"; grep -q '^9.9.9 1$' "$S/tries"
grep -q '^store_app = bcs_store$' "$here/../mgu-updater/updater.conf"; cp "$here/../mgu-updater/updater.conf" "$U/current/updater.conf"
[ -z "$(run)" ] || fail "BCS's updater is there: nothing to do"
rm "$U/current/updater.conf"; says "nothing to do"

# ---- beside the MGU Store: its updater stays whatever its version, BCS Updater goes in, with what that updater knows
his; rm -rf "$S"
reg=$O/public/oap/oap_12201/data/apps; mkdir -p "$reg" "$U/state" "$U/credentials"; : > "$reg/robertn_store.json"
echo '{"sources":[]}' > "$U/sources.json"; echo '{"bcs_nav":{"source":"s"}}' > "$U/state/origins.json"; echo '{}' > "$U/state/uids.json"
echo '{"a":"b"}' > "$U/state/aliases.json"; echo tok > "$U/credentials/token-1"; chmod 600 "$U/credentials/token-1"
printf 'socket = /else/where\nproxy = http://10.0.0.1:3128\n' > "$U/updater.local.conf"
# the list was written in this start (bcs-tools itself just went in): not started before the next one
printf '[Whitelist]\nbcs-updater\n' > "$L"; printf '{"boot":"boot-1","text":"[Whitelist]\\nmgu-updater\\n"}\n' > "$O/mgu-deploy/recmgr-at-boot.json"
out=$(run); echo "$out" | grep -q "^deploy install --skip-older --artifact .*bcs-updater.tgz --keep-safe-mode --yes" || fail "$out"
echo "$out" | grep -q "mgu-updater.tgz\|mgu-deploy.tgz" && fail "the MGU Store's updater was touched"
echo "$out" | grep -q "next start" || fail "started before recmgr knows it"
[ ! -e "$O/active" ]; cmp -s "$U/sources.json" "$B/sources.json"; cmp -s "$U/state/origins.json" "$B/state/origins.json"; cmp -s "$U/state/aliases.json" "$B/state/aliases.json"
[ "$(cat "$B/updater.local.conf")" = "proxy = http://10.0.0.1:3128" ] || fail "local settings: $(cat "$B/updater.local.conf")"
[ "$(stat -c %a "$B/credentials/token-1") $(stat -c %a "$B/updater.local.conf")" = "600 600" ]; [ ! -e "$B/state/uids.json" ] || fail "uids copied"
# the next start: it is there, and is started only when the start did not do it; and nothing is installed again
echo boot-2 > "$O/boot"; says "^systemctl start bcs-updater.service --no-block" || fail "not started"
[ -z "$(run)" ] || fail "a start with nothing to do"; [ ! -e "$S/beside" ]
# a new version of it: installed, what it knows kept; the running one takes it on trial by itself
echo '{"sources":["own"]}' > "$B/sources.json"; sed -i "s/\"version\": \"$new\"/\"version\": \"$new\"0/; s/\"\\(.*\\)\"0/\"\\10\"/" "$O/bcs-tools/current/bcs-updater.json"
out=$(run); echo "$out" | grep -q "^deploy install" || fail "no update: $out"; echo "$out" | grep -q "^systemctl" && fail "restarted by hand"
grep -q own "$B/sources.json" || fail "seeded twice"; run >/dev/null
# known at once (recmgr had it at this start): installed and started in the same start
rm -rf "$B" "$O/active"; out=$(run); echo "$out" | grep -q "^systemctl start" || fail "one start is enough: $out"
# one that does not go in: three starts, then left
rm -rf "$B" "$O/active" "$S"; : > "$O/refuse"
for i in 1 2 3; do if run >/dev/null; then fail "refused, but passed"; fi; done
says "after 3 tries" || fail "a fourth try"; rm "$O/refuse"; rm -rf "$S"
for v in 0.8.53 0.8.89 0.8.96 0.8.97 1.0.0; do is $v; rm -rf "$B"; says "^deploy install .*bcs-updater.tgz" || fail "$v"; rm -rf "$S"; done
# how the MGU Store is found: iDrive 7's registry, the deploy tool's record, iDrive 8's package
rm "$reg/robertn_store.json"; rm -rf "$B"
printf '{ "apps": { "robertn_store": { "version": "0.9.64" } } }\n' > "$O/mgu-deploy/state.json"; says "goes in beside it"; rm "$O/mgu-deploy/state.json"; rm -rf "$B"
mkdir -p "$O/lib/oap-mainapp-21/preinstalled_apps"; : > "$O/lib/oap-mainapp-21/preinstalled_apps/robertn_store@0.9.64.tgz"; says "goes in beside it"

# ---- the MGU Store goes: BCS's mgu-updater goes in, and then BCS Updater goes
rm -r "$O/lib"; [ -e "$B/current" ]; : > "$O/lays"
out=$(run); echo "$out" | grep -q "^deploy install .*mgu-updater.tgz"; echo "$out" | grep -q "^deploy uninstall bcs-updater --yes" || fail "$out"; [ ! -e "$B" ]
[ -z "$(run)" ] || fail "nothing left to do"
# not before BCS's mgu-updater is kept: still on trial, or gone back to the other
mkdir -p "$B/current"; : > "$U/trial"; says "stays until it is"; [ -e "$B/current" ]; rm "$U/trial"; says "uninstall bcs-updater"; [ ! -e "$B" ]
his; rm -rf "$S" "$O/lays"; mkdir -p "$B/current"; says "stays until it is"; [ -e "$B/current" ] || fail "gone too early"
echo "switch: all passed"
