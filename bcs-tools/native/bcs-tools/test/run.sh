#!/bin/sh
# switch.sh: what it does on a car with the MGU Store's updater, with BCS's, and when the new one does not stay.
set -e
here=$(cd "$(dirname "$0")/.." && pwd); O=$(mktemp -d); trap 'rm -rf "$O"' EXIT
mkdir -p "$O/bcs-tools/current" "$O/mgu-updater/current" "$O/mgu-deploy"
cp "$here/switch.sh" "$here/component.json" "$O/bcs-tools/current"
printf '#!/bin/sh\necho "deploy $*"\n' > "$O/mgu-deploy/mgu-deploy.sh"
run() { BCS_OPT=$O BCS_WAIT=0 sh "$O/bcs-tools/current/switch.sh"; }
echo 'store_app = robertn_store' > "$O/mgu-updater/current/updater.conf"
for i in 1 2 3; do run | grep -q "deploy install .*mgu-deploy.tgz .*mgu-updater.tgz --keep-safe-mode --yes"; done
run | grep -q "left as it is"
# a deploy tool that is busy at the start: asked once more, in the same try; one that keeps failing fails the unit
ok=$(cat "$O/mgu-deploy/mgu-deploy.sh"); rm -f "$O/bcs-tools/state/tries"
printf '#!/bin/sh\necho "deploy $*"\n[ -e "%s/second" ] || { : > "%s/second"; exit 1; }\n' "$O" "$O" > "$O/mgu-deploy/mgu-deploy.sh"
[ "$(BCS_AGAIN=0 run | grep -c '^deploy install')" = 2 ]; grep -q ' 1$' "$O/bcs-tools/state/tries"
printf '#!/bin/sh\nexit 1\n' > "$O/mgu-deploy/mgu-deploy.sh"
if BCS_AGAIN=0 run >/dev/null; then exit 1; fi
printf '%s\n' "$ok" > "$O/mgu-deploy/mgu-deploy.sh"
sed -i 's/"version": "[^"]*"/"version": "9.9.9"/' "$O/bcs-tools/current/component.json"; run | grep -q "try 1"
grep -q '^store_app = bcs_store$' "$here/../mgu-updater/updater.conf"; cp "$here/../mgu-updater/updater.conf" "$O/mgu-updater/current/updater.conf"
[ -z "$(run)" ]
rm "$O/mgu-updater/current/updater.conf"; run | grep -q "nothing to do"
# beside the MGU Store: an updater that serves BCS Store stays, and it is not a try; an older one, or no MGU Store, is replaced
echo 'store_app = robertn_store' > "$O/mgu-updater/current/updater.conf"; rm -rf "$O/bcs-tools/state"; export BCS_LIB="$O/lib"
is() { printf '{\n  "id": "mgu-updater",\n  "version": "%s"\n}\n' "$1" > "$O/mgu-updater/current/component.json"; }
stays() { run | grep -q "serves BCS Store"; [ ! -e "$O/bcs-tools/state/tries" ]; }
goes() { run | grep -q "^deploy install"; rm -rf "$O/bcs-tools/state"; }
is 0.8.97; goes
reg=$O/public/oap/oap_12201/data/apps; mkdir -p "$reg"; : > "$reg/robertn_store.json"
for v in 0.8.96 0.8.97 0.8.100 0.9.0 1.0.0; do is $v; stays; done
for v in 0.8.9 0.8.88 0.8.95 0.7.99; do is $v; goes; done
is 0.8.97; rm "$reg/robertn_store.json"; goes
printf '{ "apps": { "robertn_store": { "version": "0.9.64" } } }\n' > "$O/mgu-deploy/state.json"; stays; rm "$O/mgu-deploy/state.json"
mkdir -p "$O/lib/oap-mainapp-21/preinstalled_apps"; : > "$O/lib/oap-mainapp-21/preinstalled_apps/robertn_store@0.9.64.tgz"; stays
echo "switch: all passed"
