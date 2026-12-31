# Replacing the Store's backdrop (no new release needed)

Since 3.4.27, each look's background photo - the one behind the Apps, Tools and USB cards - can be swapped on a
car without building or publishing a new BCS Store release. This is for seasonal promotions, a refreshed BCS
season's scene, or anything else that's just artwork, not a code change.

## Where the files go

On the car, under the Store's data folder (the same place `activation.json` and `look` live):

```
data/background/newyear.png   Happy New Year
data/background/carbon.jpg    Luxury Carbon
data/background/red.webp      Performance Red
```

- One file per look. The extension picks the format: `.png`, `.jpg`/`.jpeg`, or `.webp`.
- A look with no file here keeps its own built-in picture (`src/bcs_bg.js`) - nothing changes for a car with no
  files dropped in.
- The Store already scales and positions the photo to fit its box (the same box the built-in photo fills), so any
  source resolution works; the box is roughly 2.56:1 wide (the built-in photos are 800 x 313), so a photo close to
  that aspect ratio will look best - anything else gets stretched to fit.
- Files over 6 MB are ignored (the car's own picture is used instead), to keep this cheap on a head unit.

## Darkening it for readability

The three built-in backdrops were hand-faded so the title text and cards stay readable. An admin's own photo
usually isn't, so one is added automatically (about 22% black) unless a `.overlay` file says otherwise:

```
data/background/newyear.overlay  a single number from 0 (no darkening) to 1 (black)
```

A look with an override photo but no `.overlay` file gets the default (0.22). A look with no override photo gets
no overlay at all, same as before this feature existed.

## Picking it up

The Store reads these files once at launch, and again whenever the look is changed in Settings > Theme - so a file
dropped in shows up the next time the Store starts, or the next time someone switches themes (even back to the
same one). No reinstall, no catalog release.

## Implementation

`src/bcs_custom_bg.js` - `refresh(dataDir)` does the file I/O (cheap to call again: a file is only re-read when its
size or modified time actually changed); `get(key, embedded)` and `overlay(key)` are pure, in-memory reads used by
the renderer (`src/store_frame.js`), which must stay I/O-free. Tested by `tools/test_custom_bg.js`.
