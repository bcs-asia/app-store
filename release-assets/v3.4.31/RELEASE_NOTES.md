# BCS Store 3.4.31

- The BCS Installer activation lock (introduced in 3.4.26) is removed for now: the Store no longer checks for or requires an activation token, and the Installer no longer asks the activation server for one. A bench car was found to run with its token written to a path the Store never actually reads, and there is more to fix before relying on activation again. A car on 3.4.26-3.4.30 that was showing "Not activated" starts working normally again once updated to this version; nothing else changes.
