# BCS Store 3.4.38

- The Apps/Head-unit tools screens, and the start screen's own status line, no longer say "Failed" or "Checking for
  updates". A component that failed to install or update still shows "Failed, retry" on its own tile, exactly as
  before - it just never turns that status line into an alarming word for the whole screen. A catalog check in
  progress, or one that could not reach GitHub, now just keeps showing whatever was last known (the update count, or
  "not checked yet" before the very first check) instead of a transient or alarming message.
