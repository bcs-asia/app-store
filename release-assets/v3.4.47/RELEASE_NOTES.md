# BCS Store 3.4.47

Fixes a packaging mistake in 3.4.46, which failed to install on real cars: the new src/bcs_fs.js (added for
3.4.46's theme-persistence fix) was left off the app's module list, so the shipped package didn't actually
contain it and crashed on load.

3.4.46's actual fix still applies here: a car's chosen theme no longer reverts to BCS White Christmas after the
car is switched off and on again, along with the same durability fix for the activation record, the remote-lock
cache and its one-time override marker, and the per-install analytics id.

Added a build-time check (tools/test_modules.js) that fails the build if a file like this is ever left out of
packaging again.
