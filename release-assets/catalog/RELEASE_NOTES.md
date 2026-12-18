# BCS Store 3.4.54

- Added (Option A): on a car with no activation token, the Store now reads the car's chassis number (VIN) from the
  head unit itself (the OAP SDK's getVin) and sends it to BCS once, the same channel and the same one-time-only way
  the technician-typed VIN already used - so cars that showed no VIN on the BCS Store Live dashboard ("not activated")
  fill it in on their own after this update. A car that already reported its VIN is unchanged; nothing is shown on the
  car's screen; a car whose head unit does not return a VIN simply stays as it was. See PRIVACY.md (Activation).
