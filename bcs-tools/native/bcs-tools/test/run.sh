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
sed -i 's/"version": "[^"]*"/"version": "9.9.9"/' "$O/bcs-tools/current/component.json"; run | grep -q "try 1"
grep -q '^store_app = bcs_store$' "$here/../mgu-updater/updater.conf"; cp "$here/../mgu-updater/updater.conf" "$O/mgu-updater/current/updater.conf"
[ -z "$(run)" ]
rm "$O/mgu-updater/current/updater.conf"; run | grep -q "nothing to do"
echo "switch: all passed"
