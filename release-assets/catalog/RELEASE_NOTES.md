# BCS Store 3.4.61

- Fixed: a new install (for example from the MGU Store) opened unlocked, with a ring that never stopped and none of BCS's
  apps. A new Store now starts with the "not activated" popup and its car code, and stays so until BCS has answered. Before
  the first restart the popup says to restart the head unit: BCS's updater goes in then. A Store that was already on the car
  is not locked by this update, and a car with BCS's activation token is not held.
- Changed: a new install asks BCS first, before it adds the other sources.
- Changed: while the updater gives the Store no key, Apps says "Restart the head unit to finish setup".
