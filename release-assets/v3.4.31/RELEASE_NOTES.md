# BCS Store 3.4.31

- Fixes the Installer's activation step: it was writing the car's activation token to `/var/opt/bcs_store/data/activation.json`, which is not where `bcs_store` actually runs on a real car (it is deployed as an OAP app under `/var/opt/public/oap/oap_<uid>/`, whose uid is assigned per install). The Installer now finds the real folder itself, so a car activated with this version shows as activated right away.
- A car that was already activated once but has lost its local token (a reset, a wiped data folder) can now get a fresh one over its own internet connection, without a technician reconnecting to the car - it never grants a first activation to a car that never went through the Installer.
