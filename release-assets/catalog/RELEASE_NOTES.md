# BCS Store 3.4.38

- BCS White Christmas: its own ice-blue accent (not Performance Red's exact red), frosted cards with illuminated
  string-light dots in the Apps/Tools grid, and an ice-blue highlight in the side menu.
- The Christmas backdrop photo is refreshed with new key art: the same BCS-liveried BMW M4, cabin and snowman scene,
  redrawn, cropped to the engine's fixed 800x313 banner shape.
- The Apps/Head-unit tools screens, and the start screen's own status line, no longer say "Failed" or "Checking for
  updates". A component that failed to install or update still shows "Failed, retry" on its own tile, exactly as
  before - it just never turns that status line into an alarming word for the whole screen. A catalog check in
  progress, or one that could not reach GitHub, now just keeps showing whatever was last known (the update count, or
  "not checked yet" before the very first check) instead of a transient or alarming message.
- BCS's own GitHub links (bcs-asia/app-store, bcs-asia/bcs-apps) are now hidden everywhere in the Store, not just the
  Sources tab and search: a BCS app's own detail page no longer says "from bcs-asia/...", and the list-style Sources
  screen (reached with the rotary controller, separate from the touch Sources tab) no longer shows them unfiltered
  either - that screen had never been covered by the earlier fix.
