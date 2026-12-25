# BCS Store 3.6.0

- New: BCS Updater. On a car where another Store stays, BCS Store now has an updater of its own beside that Store's. It comes with
  this update and works from the next start of the head unit. Until then, and whenever BCS Updater does not answer, the Store uses the
  car's updater as 3.5.11 did.
- The other Store, its updater, deploy tool and tools are not touched, and both Stores can install, update and remove apps.
- BCS Updater takes over the car's sources, GitHub accounts and proxy setting once, at its first start.
- A car without another Store is as before: BCS's own updater is the car's, and BCS Updater is not installed there.
