# BCS Store 3.4.55

- Fixed: the theme chosen in Settings > Theme went back to BCS White Christmas. Saving it used an option that iDrive 7's
  older Node does not have, so it was never written there. Also, when the head unit's app manager has to restart an app a
  second time in one run, it deletes the app's whole data folder, the only place the choice was kept. It is now saved
  in a way both head units know, also kept outside that folder, and put back by itself when the Store starts. If a head unit lets the Store
  save it nowhere, the Theme page says so with the reason. After this update, choose the theme once more.
- Fixed: the Store's small saved files are replaced whole, so power lost during a save no longer leaves an empty one.
