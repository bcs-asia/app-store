# BCS Store 3.4.29

- Fixes a bug in 3.4.26's activation check that could lock an existing, already-activated install out of the Store on its own update, with nothing wrong on that car. The grandfathering check now also recognises an upgrade from mgu-deploy's own install bookkeeping (its `versions/` folder), not only from files bcs_store itself may or may not have written along the way. No action needed on any car - this is the fix for the lockout some installs hit on 3.4.28.
- The BCS activation server is now deployed, so BCS Installer installs issue a real signed token again.
- The Store and Tools screens no longer show the updater's or GitHub's raw error text when an app, a source check, or a catalog check fails - just that it failed, with a Try again button. Support can still read the real error in the car's own logs.
- No other change from 3.4.28: same BCS Christmas photo backdrop, same replaceable-background feature.
