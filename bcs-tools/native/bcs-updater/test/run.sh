#!/bin/sh
# BCS Updater built from mgu-updater's source and run beside another updater (test/beside.js) on the head unit's Node 8, as root,
# in Docker. OTHER=<folder>: that updater's own mgu-updaterd, updater.conf, component.json and supervisor instead of the stand-in.
set -e
cd "$(dirname "$0")/.."
make -s -C ../mgu-updater target
sh build.sh
docker run --rm --platform linux/amd64 -v "$PWD/..:/w:ro" ${OTHER:+-v "$OTHER:/other:ro" -e OTHER=/other} -w /w/bcs-updater \
    "node:${MGU_TEST_NODE_VERSION:-8.16.2}-stretch" node test/beside.js
