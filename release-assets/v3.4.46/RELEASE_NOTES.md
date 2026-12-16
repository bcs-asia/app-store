# BCS Store 3.4.46

Fixed: a car's chosen theme (Settings > Theme) could silently revert to BCS White Christmas after the car was
switched off and on again. The setting was written to disk but never flushed to flash, so an abrupt power-off
(the head unit going off, not a clean shutdown) could lose it and fall back to the old value.

The same fix (write, then flush to flash before returning) now covers every small state file the Store keeps
that matters if lost: the theme choice, the activation record, the remote-lock cache and its one-time override
marker, and the per-install analytics id.

No visual changes in this release.
