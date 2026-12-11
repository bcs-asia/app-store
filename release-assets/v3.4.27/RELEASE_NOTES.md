# BCS Store 3.4.27

- **Replaceable backdrop**: each look's background photo (behind the Apps, Tools and USB cards) can now be swapped by an admin by dropping a PNG, JPG or WebP file on the car - no new release or catalog update needed, just a file at `data/background/<look>.(png|jpg|jpeg|webp)`. An optional `.overlay` file sets how dark a readability overlay goes over it; the built-in backdrops already handle their own readability and are unaffected. See `CUSTOM_BACKGROUND.md` in the app's folder for the exact file names and format.
- Cars with no override file keep the same backdrops as 3.4.26: same BCS Christmas, Performance Red and Luxury Carbon artwork.
- Nothing else changes: same apps, same sources, same activation behaviour.
