# BCS Store 3.4.39

- BCS Christmas has its own accent colour now: a holly green, instead of sharing Performance Red's exact red. Every
  card frame, highlight line, tag and badge the Christmas look draws used that same red before, which made it hard
  to tell at a glance from the Performance Red theme; it now reads as its own look.
- A BCS app's own page (tap into BCS Store, BCS YouTube, or any other BCS-published app) no longer names where it
  comes from. Every other screen already kept our GitHub links off a customer's screen - the Sources tab, search,
  the app list - but this one page had been showing "from bcs-asia/app-store" (or "bcs-asia/bcs-apps") regardless.
  It now stays silent about the source for our own apps, exactly like everywhere else; a community app's own page is
  unaffected and still names its source.
- The Apps/Head-unit tools screens, and the start screen's own status line, no longer say "Failed" or "Checking for
  updates". A component that failed to install or update still shows "Failed, retry" on its own tile, exactly as
  before - it just never turns that status line into an alarming word for the whole screen. A catalog check in
  progress, or one that could not reach GitHub, now just keeps showing whatever was last known (the update count, or
  "not checked yet" before the very first check) instead of a transient or alarming message.
