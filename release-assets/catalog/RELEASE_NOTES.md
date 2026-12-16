# BCS Store 3.4.49

Fixes the White Christmas backdrop photo (the BMW M4 in the snow): it never actually appeared behind the app
cards or in the Settings > Theme preview, on any version so far including 3.4.48. It was stored as a JPEG, and
this app's only image decoder only reads PNG - every other embedded picture in the app was already PNG, this one
was missed. Re-encoded it as a PNG (the same format already used for the other two backdrops), so it now actually
renders, on every screen, as intended in 3.4.48.

No other change - the real artwork decorations and the every-screen backdrop from 3.4.48 are otherwise unchanged.
