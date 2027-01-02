# Changelog

## 3.7.6

- The community source idrive-labs/mgu-apps is gone: it no longer exists on GitHub, so every check ended in "Check failed ... HTTP 404". The Store also takes it
  off cars that have it.

## 3.7.3

- Community sources: two that offered copies of other people's apps are gone (Acmilangr365, aidac); the originals stay. New: Paget96 Garage (iDrive 7 and 8) and
  the Horology cluster (iDrive 7).

## 3.7.2

- A BCS Cluster theme switched while the Store runs is told to BCS once it has stood for a minute (at most one every five minutes), so BCS sees the
  theme each car uses now. Until 3.7.1 it was told only at the Store's next start.

## 3.7.1

- The way back from BCS's own server to GitHub works for a car that has moved already: when BCS says so, or by itself when the server cannot be
  reached for two days while other sources can. The apps stay as they are; nothing is installed again.

## 3.7.0

- BCS's own server can give the Store and BCS's apps to activated cars, with no sign-in. The Store adds it beside GitHub and moves the car over only
  once BCS has turned that on for the car and the server lists everything the car has; nothing is installed again. Until then updates come from
  GitHub as before, and they do again if BCS turns it off.

## 3.6.8

- Happy New Year shows the picture of the country the car is online from (29 countries); everywhere else Kuala Lumpur, as before. Only that one picture
  is downloaded, and it is kept for when the car has no internet.

## 3.6.7

- New theme Happy New Year, the default: a red M4 before Kuala Lumpur's skyline and fireworks, night-blue cards, red buttons. It takes White Christmas's
  place: a car that had White Christmas shows Happy New Year; Titanium, Performance Red and Luxury Carbon stay as chosen.

## 3.6.6

- The Store's check-in names the theme BCS Cluster shows, so BCS can see which themes are used most.

## 3.6.5

- The Store's check-in names the BCS apps on the car with their versions, so BCS can count its own apps. Other apps are never named.

## 3.6.4

- BCS CLUSTER: a new line on its card and Home's banner, and a clearer text on its page.

## 3.6.3

- Apps shows every app, installed or not, each with its state, in BCS's half and the community's. An app stays in its place once it is
  installed. Tools already did; Installed still lists only what is on the car. The Store's own card comes last.

## 3.6.2

- Home's banner features BCS CLUSTER on iDrive 7 once it is released; until then, and on iDrive 8, it stays BCS NAV.
- The banner's app shows its own picture; Home did not load it, so a letter could stand there.

## 3.6.1

- BCS Cluster's license: when BCS Cluster is on the car, the Store's check-in says so with its version, and BCS's answer carries the
  license to BCS Cluster. A check-in is made when BCS Cluster is installed or updated.

## 3.6.0

- New: BCS Updater. On a car where another Store stays, BCS Store now has an updater of its own beside that Store's. It comes with
  this update and works from the next start of the head unit. Until then, and whenever BCS Updater does not answer, the Store uses the
  car's updater as 3.5.11 did.
- The other Store, its updater, deploy tool and tools are not touched, and both Stores can install, update and remove apps.
- BCS Updater takes over the car's sources, GitHub accounts and proxy setting once, at its first start.
- A car without another Store is as before: BCS's own updater is the car's, and BCS Updater is not installed there.

## 3.5.11

- Installed from another Store: with that Store's updater 0.8.96 or newer, BCS Store works at once, without a restart, and the
  car code shows about a minute after the car is online. The other Store keeps working beside it.
- That updater is offered under Updates again: it now serves BCS Store too (0.8.89 to 0.8.95 do not, and stay hidden).
- Once BCS's updater is on the car, BCS's own versions of the tools the car already has (renderer, internet uplink, app privacy,
  Python) are installed by the Store, one each time it hears from the updater. A version that fails is not tried again.
- "Setup needed: store_app" is gone: the Store says to restart the head unit instead.
- The screens name BCS only: no other Store in Settings, Sources or Installed. Licences and credits are in LICENSES.txt and on GitHub.

## 3.5.10

- A locked Store can update itself: Update BCS Store on the lock popup.
- The ten taps for a technician are easier to make: a much larger area, more time between taps, and a countdown.

## 3.5.9

- A Store BCS has not seen yet reaches BCS about a minute sooner after the restart, and asks BCS before anything else.
- The lock popup says to leave the car on after that restart, and shows that the setup is running.

## 3.5.8

- The locked Store shows its car code only once BCS has answered for it, so a code on the screen is always one BCS can activate.
  Until then it says what to do: restart the head unit, connect to the internet, or wait for BCS.

## 3.5.7

- New: once BCS has activated the car, the Store says so and offers Restart now. The lock popup has Restart head unit too, while online.

## 3.5.6

- BCS's test car only: in BCS STORE DEV, Apps > Made by BCS shows BCS STORE, BCS STORE DEV and every DEV app also when they are
  installed, and says so when the DEV source cannot be read.

## 3.5.5

- BCS's test car only: BCS STORE DEV without BCS STORE beside it sends the chassis number and its own version to BCS-stats.

## 3.5.4

- Fixed: on the car nothing of BCS's lock was ever saved (an option the head unit's Node 8 does not have), so a Store that BCS had
  locked opened anyway. "Locked" now holds, also after a restart and without internet.
- Fixed, for the same reason: the car code changed with every start, and the chassis number and the Store's version did not reach
  BCS-stats. A car keeps the code BCS already knows it by.

## 3.5.3

- BCS's test car only: BCS STORE DEV can remove BCS STORE (it goes after the next restart) and install it again, and its lock popup
  shows the car code BCS-stats knows. BCS STORE itself is as 3.5.2.

## 3.5.2

- Fixed: a Store installed from the GitHub source still opened in 3.5.1 when an earlier version had once been told "not locked". Without
  the updater's key it now always shows the lock popup with the car code, until BCS has answered after the restart.
- A car BCS has activated remembers it, and stays open if it loses the key later (with the BCS-stats of 3.5.2).

## 3.5.1

- Fixed: a Store installed from the GitHub source over the MGU Store by a version before 3.4.61 stayed open after an update, with
  no BCS apps. It now shows the lock popup with the car code, until BCS has answered. A car BCS has answered before stays as it is.
- Fixed: Apps said "You have every BCS app" when BCS's apps could not be listed. It says to restart the head unit instead.

## 3.5.0

- New design, on every page and in every theme: a slim menu with the page names, large headings, calm cards, bigger buttons.
- New theme Titanium (Settings): graphite with light titanium buttons and no backdrop photo, the lightest to draw. White
  Christmas stays the default; Performance Red and Luxury Carbon have the new layout too. A car keeps the theme it chose.
- New Home page: BCS NAV on a banner, how many updates wait, the latest news with its photo, and a row of apps.
- Changed: Apps shows only what is not installed yet, as large cards that are swiped sideways, in two halves: Made by BCS and
  Community. Tools are no longer among them. Search, from Home too, finds apps and tools together, installed or not.
- New page Installed: every app on the car, or every tool. Tools keeps its own page.
- Changed: Updates is one list, with the number waiting, Update all and Check for updates beside it.
- Changed: the themes are at the top of Settings, a tap changes the look at once. USB is a page of Settings (its number shows on
  the menu's Settings), and Restart head unit is there too.
- News is as it was: one announcement on the whole page with its photo and full text, and the previous and next buttons.
- iDrive 8 has the same pages, with more beside each other.

## 3.4.62

- Added: on BCS's own test car, the test build installs beside BCS STORE as an app of its own, BCS STORE DEV, with its own tile,
  theme and settings. Each updates from its own source. A customer's car does not have that source, so nothing changes there.
- Fixed: a copy of BCS Store in another source showed as an app that could not be installed ("already installed from").

## 3.4.61

- Fixed: a new install (for example from the MGU Store) opened unlocked, with a ring that never stopped and none of BCS's
  apps. A new Store now starts with the "not activated" popup and its car code, and stays so until BCS has answered. Before
  the first restart the popup says to restart the head unit: BCS's updater goes in then. A Store that was already on the car
  is not locked by this update, and a car with BCS's activation token is not held.
- Changed: a new install asks BCS first, before it adds the other sources.
- Changed: while the updater gives the Store no key, Apps says "Restart the head unit to finish setup".

## 3.4.60

- Added: the popup of a locked Store shows the Wi-Fi signal, and has Connect to Wi-Fi. It opens the Store's Wi-Fi page, so
  a car without internet can be connected (scan, password) and then activated with Check again. Everything else stays off.

## 3.4.59

- Changed: a Store that BCS has locked shows a popup over every page: "This Store is not activated, please contact your
  installer or BCS Team for the unlock", with the car code BCS finds the car by, and Check again. Nothing else works while it
  is there: no apps, tools, updates, USB, sources or settings, and phone access is switched off.
- Changed: tapping the BCS logo 10 times unlocks it once in each version of the Store. An update ends that, and gives the
  10 taps back. On iDrive 8, which does not show the logo, tap the lock picture on the popup.
- Fixed: the chassis number (VIN) often never reached BCS. It was only on the first address the Store gave the updater, which
  was replaced at once. It is now part of every check-in, once it is known.

## 3.4.58

- Added: the Store brings BCS's own updater. It requires the new tool "BCS Tools", which is installed with this update and
  puts BCS's updater and deploy tool in at the next start of the head unit. This also repairs a car where the MGU Store's
  updater 0.8.89 was installed ("forbidden" on Remove, Restart head unit, sources). Nothing else on the car changes.

## 3.4.57

- The MGU Store's updater 0.8.89 and later is no longer offered as an update, alone or with Update all: it gives its key only to the MGU
  Store, so with it BCS Store is refused ("forbidden") to remove apps, change sources or restart the head unit. BCS's own
  updater is offered.
- Fixed: on Sources, a message ("Remove failed: ...") was drawn over the number of sources. The message now stands alone.

## 3.4.56

- Added, for BCS's own test car only (a car that has the source bcs-asia/developers): the page of an app or tool that
  failed says why, in the updater's words. Customers' cars still say only "Failed".

## 3.4.55

- Fixed: the theme chosen in Settings > Theme went back to BCS White Christmas. Saving it used an option that iDrive 7's
  older Node does not have, so it was never written there. Also, when the head unit's app manager has to restart an app a
  second time in one run, it deletes the app's whole data folder, the only place the choice was kept. It is now saved
  in a way both head units know, also kept outside that folder, and put back by itself when the Store starts. If a head unit lets the Store
  save it nowhere, the Theme page says so with the reason. After this update, choose the theme once more.
- Fixed: the Store's small saved files are replaced whole, so power lost during a save no longer leaves an empty one.

## 3.4.54

- Added (Option A): on a car with no activation token, the Store now reads the car's chassis number (VIN) from the
  head unit itself (the OAP SDK's getVin) and sends it to BCS once, the same channel and the same one-time-only way
  the technician-typed VIN already used - so cars that showed no VIN on the BCS Store Live dashboard ("not activated")
  fill it in on their own after this update. A car that already reported its VIN is unchanged; nothing is shown on the
  car's screen; a car whose head unit does not return a VIN simply stays as it was. See PRIVACY.md (Activation).

## 3.4.53

- Added: BCS TUBE for iDrive 8. The Store now reads BCS's iDrive 8 catalog by itself on iDrive 8 cars, as it does on
  iDrive 7, so BCS TUBE shows at the top of Apps there too. iDrive 7 cars are not affected.

## 3.4.52

- Faster: apps and tools no longer load by themselves in the background. Each list shows 12, and pulling it up at
  the end brings the next 12 (without the half-second wait it had). More sources load only once a list is at its end.
- Faster: opening the Store no longer rewrites the hidden fallback pages (two messages to the head unit for every app
  and tool, each time), the updater's status messages are drawn together instead of one by one, and an untouched
  screen sends the picture it has instead of building it again every second.
- Faster: opening the Store again within ten minutes does not check every source again. Check for updates still does.
- Fixed: the word "Changes" showed over NEW and the date on the Announcements page.
- Changed: the Announcements text panel lines up with the poster (same top and bottom, right against its edge), has
  square corners and lets 30 % of the backdrop through. The count and the arrows are on it, and a long text takes a
  smaller size instead of being cut.
- Changed: White Christmas has a new left menu after BCS's own mockup: one rounded midnight-blue panel with the logo,
  an ice-blue lit tile for the open tab, new Apps, Updates and News icons and blue count badges.

## 3.4.51

- Fixed: the Announcements (News) page's text was hard to read, especially on Performance Red, since the theme's
  photo (added behind every screen in 3.4.48) sat directly behind the text with nothing to separate them. Added a
  solid panel behind the headline, date and body text so it reads clearly over any photo.
- Changed: app cards, the Search/All apps/Installed header buttons and the Install now/Update now buttons are now
  rounded in every theme. They were already meant to be - a theme-wide setting was flattening every rounded corner
  back to square no matter what radius a screen asked for, which is why they still looked like "two boxes".
- Changed: the Christmas theme's left-hand menu gave its selected tab the same gold bar as Luxury Carbon, which
  looked plain and generic next to the snowy backdrop. It now gets its own look: a blue base, a soft white glow
  around the icon, and a small snowflake accent (the asset sheet's own artwork, like the card decorations).

## 3.4.50

- Fixed: the Christmas card's gift box decoration showed a cropped-looking sliver of the neighbouring blue gift
  box on its sheet - re-cropped tightly, no bleed.
- Fixed: the string lights across the card's top edge were hand-drawn dots, not BCS's own artwork - replaced with
  the asset sheet's actual string-lights strand, repeated across the whole top edge instead of a single small copy
  (which the corner's pine sprig was fully covering before).
- Changed: the bottom-left corner, which had no winter decoration at all, now has the sheet's own icicles.
- Changed: the card is noticeably more see-through, so the backdrop (now actually rendering since 3.4.49) reads
  clearly behind it instead of mostly covering it.

## 3.4.49

- Fixed: the White Christmas backdrop photo (the BMW M4 in the snow) never actually appeared behind the cards or
  in the Settings > Theme preview, on any version, including 3.4.48 - it was stored as a JPEG, and this app's only
  image decoder only reads PNG (every other embedded picture in the app already was). Re-encoded it as a PNG (same
  format already used for the other two backdrops), so it now actually renders. No code changes needed elsewhere.

## 3.4.48

- Changed: the White Christmas card's corner decorations (pine sprig, gift box) now draw BCS's own cropped
  artwork from the official theme asset sheet, instead of the hand-drawn vector shapes used before.
- Changed: the theme's backdrop photo now shows behind every screen (Settings, Updates, Sources, Accounts, Wi-Fi,
  etc.), not only Apps/Tools/USB as before.

## 3.4.47

- Fixed: 3.4.46 failed to install on real cars. The new src/bcs_fs.js (added for the theme-persistence fix) was
  never added to mgu-app.json's module list, so the packaged app shipped without it and crashed loading - every
  file that depends on it (store.js, bcs_lock.js, bcs_activation.js, bcs_stats.js) would fail. Added
  tools/test_modules.js to the build chain, which checks that every local require() in a packaged file is itself
  in the module list, so a file missing from packaging like this fails the build instead of reaching a car.

## 3.4.46

- Fixed: a car's chosen theme (Settings > Theme) could silently revert to BCS White Christmas after the car was
  switched off and on again. The setting was written to disk but never flushed to flash, so an abrupt power-off
  (the head unit going off, not a clean shutdown) could lose it and fall back to the old value. The same fix
  (write, then flush to flash before returning) now covers every small state file the Store keeps that matters if
  lost: the theme choice, the activation record, the remote-lock cache and its one-time override marker, and the
  per-install analytics id.

## 3.4.45

- BCS White Christmas's card decorations redone: the pine sprig is now a few uneven needles with a dab of snow
  instead of a symmetric fan with a berry (which read as a pineapple), and the gift box moved to the bottom-right
  corner with a clearer box-and-bow shape, matching the approved mockup. The card itself now fades toward the
  bottom too, like the Performance Red theme's cards, so the snowy photo shows through instead of being hidden.
- BCS NAV's source is public again: every iDrive 7 car gets its catalog once more, same as 3.4.41 before 3.4.42
  pulled it from new cars while a bug was being fixed.

## 3.4.44

- BCS White Christmas's cards now carry a small pine sprig (top-left corner) and a gift box (bottom-left corner),
  matching the approved mockup more closely, alongside the existing gold string lights and "Install now" button.

## 3.4.43

- BCS White Christmas's accent is warm gold again, not ice blue: it now matches its own frosted cards (string lights,
  gold "Install now" button) and the approved mockup, instead of clashing with them.

## 3.4.42

- BCS NAV's source is no longer added to every car while BCS NAV is in testing: the Store removes it from any car
  that does not have BCS NAV installed, and keeps it where BCS NAV is installed (or being installed), so those cars
  keep getting its updates.

## 3.4.41

- BCS NAV is a built-in source (iDrive 7): https://github.com/bcs-asia/bcs-apps/releases/download/nav/catalog.json,
  added on every iDrive 7 car like BCS TUBE's, shown as BCS's own.

## 3.4.40

- Two more community sources the Store offers to add: ANIMOTION (animated instrument-cluster themes, HUD layouts and
  centre-screen designs, iDrive 7 - needs cluster-render, and a paid per-car activation code from the maker) and
  Queensland Motorsport (race dash, exhaust/tune, datalogger, fault codes, cluster/HUD widgets and lights, iDrive 7
  and 8).

## 3.4.39

- Installing BCS NAV (or its tools) now removes every other map-on-cluster app and its tools first, in the same
  press: Maps on cluster (robertn_waze_cluster with waze-on-cluster and cluster-render), CarPlay map on cluster
  (carplay_map_toggle, carplay-map) and CarPlay Map Mirror (vlad_carplay_mirror, vlad-carplay-mirror). They patch the
  same CarPlay and take the same cluster slots, so only one can run. A tool another app still needs stays installed;
  BCS NAV Map's install step then turns it off.

## 3.4.38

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

## 3.4.37

- BCS Christmas's backdrop is now BCS's own key art (approved by BMW Autobavaria) in place of the generic snowy
  street photo from 3.4.35: a BCS-liveried BMW M4 outside a lit cabin at dusk, with a snowman, string lights and
  the "Merry Christmas" wordmark.
- Admins overriding the Christmas backdrop from the BCS Store Live dashboard's per-car photo upload (3.4.27) keep
  their own photo; this only changes the look's *built-in* picture, used when no override is in place.

## 3.4.36

- The Apps and Head-unit tools tabs no longer say "Failed" next to their own label just because one tile in the
  list has an error. That line now only ever shows a running install or how many updates there are; a failed
  tile still shows its own "Failed, retry" on its own card, exactly as before.

## 3.4.35

- BCS Christmas gets a refresh: swapped its gold accent for BCS's own blue and red (its own brand colours, not a
  borrowed gold), and replaced its backdrop photo with a new snowy village street scene (lit cottages, a Christmas
  tree, warm lantern light) in place of the previous mountain-and-moon photo. Only the colours and the photo change
  here - the postcard-style app cards, script card titles and glowing bulb update-buttons from the mockup are a
  separate follow-up, not part of this release.
- Admins overriding the Christmas backdrop from the BCS Store Live dashboard's per-car photo upload (3.4.27) keep
  their own photo; this only changes the look's *built-in* picture, used when no override is in place.

## 3.4.34

- Brings back a BCS activation token (removed in 3.4.31), reworked: writing one no longer locks the Store by itself.
  It is now purely a record of which car an install belongs to, used once to report the car's chassis number (VIN)
  to BCS (see below) - a missing or invalid token no longer shows "Not activated" or anything else different. The
  BCS Installer writes it during Install/Update as before; `tools/inject_token.js` is new, for a manual/field
  activation without reinstalling (see its own header comment for its three modes).
- New: a remote lock. BCS Automotive Solutions can now lock or unlock any BCS Store install at any time from the BCS
  Store Live dashboard - no new release needed - identified only by the install's existing anonymous statistics ID,
  never by VIN. A locked Store shows "Contact BCS Automotive Solutions" and hides Apps, Tools and Sources. A
  technician can recover a locked car in person, without BCS, by tapping the BCS logo at the top of a locked screen
  ten times in a row - this works once per install and never again afterward. This release ships with every
  install unlocked by default; nothing changes until BCS locks one from the dashboard.
- New: the BCS Store Live dashboard gets a "Locked" count, a "Lock all" / "Unlock all" pair of buttons, a Locked
  column on the Latest installs table, and a per-row Lock/Unlock button.
- The Store now reports its car's VIN to BCS once (from the activation token, if there is one) the very first time it
  ever adds the BCS feed source - never again after that, and never as part of its ordinary check-ins. This is so
  BCS support can tell which car an install belongs to when its owner asks for help; see `PRIVACY.md` for exactly
  what this does and does not include, and how it differs from the Store's existing anonymous usage statistics
  (which still never receive a VIN at all).

## 3.4.33

- Fixes the Apps page lagging, worst right after install or update: while sources are still loading, the Store
  redraws every 120ms, and that redraw used to re-check the entire list of components and sources from scratch
  every single time even when nothing about them had changed. Now it only re-checks what might actually have
  changed each tick; the full list is rebuilt only when the updater actually reports something new. This matters
  more than it used to now that BCS Store carries dozens of its own sources.
- Tapping the Apps or Tools tab again while already on it now jumps the list back to the top, instead of doing
  nothing. Switching tabs, or opening a page from one and going Back, is unaffected.

## 3.4.32

- BCS YouTube (bcs-asia/bcs-apps) is now added as a direct release-asset URL instead of a generic `releases` channel:
  each head unit's own release carries its own `catalog.json` (an iDrive 7 car gets the id7 one), so this fixes an
  iDrive 7 or iDrive 8 car sometimes missing BCS YouTube when GitHub's "latest release" happened to be the other
  head unit's. Only the id7 URL is wired up so far; iDrive 8 keeps waiting for BCS YouTube until its own URL is added.
  A car already on 3.4.30 or 3.4.31 has its old `bcs-asia/bcs-apps` source removed automatically and replaced with
  this one. It stays hidden from the Sources screen and pinned to the top of the Apps list exactly as before.

## 3.4.31

- The BCS Installer activation lock (introduced in 3.4.26) is removed for now: the Store no longer checks for or
  requires an activation token at all, and the Installer no longer asks the activation server for one. This is a
  deliberate step back while the activation mechanism itself is reworked - a bench car was found to run with its
  token written to a path the Store never actually reads (`/var/opt/bcs_store/data/...`, not the real
  `/var/opt/public/oap/oap_<uid>/data/...` the app runs from), and there is more to fix before relying on it again.
  A car on 3.4.26-3.4.30 that was showing "Not activated" starts working normally again once updated to this
  version; nothing else changes.

## 3.4.30

- BCS YouTube (bcs-asia/bcs-apps, iDrive 7 and iDrive 8) is now a built-in source, like BCS Store's own repository, so it shows up without the customer having to add it by hand.
- BCS's own sources (BCS Store and BCS YouTube) no longer show up as entries on the Sources screen, and no longer appear in search results as "found in: source" - their GitHub links stay off a customer's screen. They still work exactly the same; only the Sources list changes.
- BCS Store and every app from a BCS source (BCS YouTube included) now sort to the top of the Apps and Tools lists, ahead of community sources.

## 3.4.29

- Fixes a bug in 3.4.26's activation check that could lock an existing, already-activated install out of the Store on its own update, even without any issue on that car: the check now also recognises an upgrade from mgu-deploy's own install bookkeeping, not only from files bcs_store itself may or may not have written. No action needed on any car.
- The BCS activation server is now live, so BCS Installer installs issue a real signed token again.
- The Store and Tools screens no longer show the updater's or GitHub's raw error text when an app, a source check, or a catalog check fails - just that it failed. (Detailed errors are still in the car's own logs for support to read.)

## 3.4.28

- BCS Christmas's backdrop is now a snowy mountain village at night - a full moon, warm paper lanterns, falling snow - in place of the previous illustrated winter scene. Same BCS red/blue accent colours in the UI on top of it; only the photo behind the cards has changed.

## 3.4.27

- Replaceable backdrop: each look's background photo (behind the Apps, Tools and USB cards) can now be swapped by an admin by dropping a PNG, JPG or WebP file on the car, with no new release needed - an optional overlay file sets how dark a readability overlay goes over it. The built-in BCS Christmas, Performance Red and Luxury Carbon backdrops are unchanged unless a file is dropped in for them. See apps/bcs_store/src/bcs_custom_bg.js.

## 3.4.26

- Activation: BCS Store now checks for a signed activation token, written onto the car only by the BCS Installer, and shows a lock screen instead of the ordinary Store on any copy without one for that car. Existing installs keep working with no action needed. See apps/bcs_store/src/bcs_activation.js.

## 3.4.25

- BCS Christmas replaces BCS Blue and is the default look: midnight-blue winter night, gold-framed dark glass cards, gold buttons. Cars that had BCS Blue get it; Performance Red and Luxury Carbon stay as they were.

## 3.4.24

- 7 more community sources, loaded as you scroll the Apps list: FDX100/KB, james10424/idrive7-custom, Hyperionism/idrive7-cockpit-plus, chyiz/mgu-apps, cruzen991/Cluster, Acmilangr365/idrive7-apps and sl0w-apps/gs-apps.

## 3.4.23

- Search on the Apps and Tools pages (name, description or source; the word chip clears it; "{n} found").
- The next 12 tiles and the extra sources now load by themselves, slowly, while the Store is quiet.

## 3.4.22

- 14 more community sources, loaded as you scroll the Apps list: alexp50/bmw-apps, pinguinooo/idrive7-apps, hexlay/idrive7-custom-apps, iAbadia/idrive-games, Impossible43/vlad-mgu-apps, alexpereap/pereaperformance-idrive7-apps, HasMan/turnkey-ethanol-blend, BMWEnthusiastUK/mgu-storage-monitor, mistergahan/mgu-backgammon, MaxxxFoka/IDRIVE7GAMES (iDrive 7); grabandrey/idrive-apps, grabandrey/esagono-cluster, giuseppesalatino-boop/mgu-apps-id8, vecyoroleg-lgtm/turnkey-e-blend-id8 (iDrive 8). A car only gets the sources for its own head unit.
- pinguinooo, hexlay and NamelsMissing are no longer removed as "retired": they could be read again.

## 3.4.21

- Two more sources, loaded as you scroll the Apps list: idrive-labs/mgu-apps (Sideways drift telemetry; iDrive 7 and 8) and NamelsMissing/mgu-apps (heating, cluster lyrics, light flasher and more; iDrive 7).

## 3.4.20

- One more source loaded with the first ones: eroobeeroo/idrive7-cluster-info.
- The menu's picture and word are centred in the open tab (Performance Red and Luxury Carbon).

## 3.4.17

- Smaller backdrop pictures (800 px wide, fewer shades; both about 55% smaller). They are drawn stretched behind the cards, so they are a little softer.
- Opening the Store: the Apps list is drawn first; the look at the sources starts 1.5 s later, then the sources load a few at a time as before. The QR code code is read only when a QR page is opened.

## 3.4.16

- Pull a list past its end and it gives a little, then springs back; the ring shows and the next tiles load.
- Sources and System pages (iDrive 7): the title and the back button no longer sit over the BCS logo.
- Removed waliworld/MGU-Styles2 (HTTP 404 on the car). Cars that have it get it removed automatically.

## 3.4.15

- The Apps and Tools lists show 12 tiles at first. Scroll to the bottom and a turning ring shows below the last row (not in a card, no text); a moment later the next 12 tiles appear, and so on. Once every tile is shown, the same scroll loads the next sources (three at a time). The ring row can also be pressed. This replaces 3.4.14's ring tile at the end of the list.
- News: the arrows and the "1 of 4" count moved to the bottom row (right); the text stops above them (iDrive 8: the text is a little smaller to leave room).

## 3.4.14

- Faster Apps and Tools lists: the screen was rebuilt with a scan of every app for each app (slow with a few hundred apps from two dozen sources). It is now built in one pass: about 25 times faster here, the screens are the same.
- Sources load as you scroll: the 14 main sources are added at once as before; the 10 newer community sources wait. When the Apps or Tools list is scrolled to its end, or the ring at its end is pressed, the next three are added while the ring turns (no text). A car that already has them all shows no ring. Each source is still added once per run, and the loop breaker still applies.

## 3.4.13

- One more source, added when missing: waliworld/Beem-Net (a web browser for iDrive 7 and 8; beta; Releases).

## 3.4.12

- One more source, added when missing: waliworld/MGU-Styles2 (Releases). The repository could not be read when this was added, so it shows as unavailable until it is public with a catalog.

## 3.4.11

- One more source, added when missing: jsbaughman/apps (a copy of the bimmer-lab apps: Cluster Themes and HUD Widgets; iDrive 7; built from the main branch). It uses the same app ids as bimmer-lab/apps, so an app installed from one of the two is updated only from that one.

## 3.4.10

- One more source, added when missing: sas46/idrive7_dpf_app (a diesel particulate filter regeneration monitor; iDrive 7; built from the main branch).

## 3.4.9

- Statistics: the Store version and the iDrive generation (ID7 or ID8) are back in the feed address, so the dashboard shows them again. The address is fixed for a given install of a given build: the id, the version and the generation (taken from the RHMI the Store loaded, not from the updater). When the Store itself is updated, the old feed source is replaced once: the new address is written down first, the replacement happens at most once per address even across restarts, and it does not happen at all when the address cannot be saved. The loop breaker still guards every source add and remove.

## 3.4.8

- One more source, added when missing: Vizualyse/idrive-apps (Cast to cluster: a phone stream on the instrument cluster or the HUD; iDrive 7; a tech demo tested on a bench unit; Releases).

## 3.4.7

- Three more sources, added when missing: robertnisipeanu/idrive-apps (cluster-render and the Waze cluster tools; Releases), ALMSTRA/idv7lol (cluster theme editor; iDrive 7; Releases) and eroobeeroo/idrive7-cluster-info (cluster layouts and vehicle information; iDrive 7; built from the main branch). 3.4.6 added mlurker/bmw-idrive7-apps and dwz365365/id7f.

## 3.4.6

- Two new sources, added when missing: mlurker/bmw-idrive7-apps (HUD turn and blind spot signals; iDrive 7) and dwz365365/id7f (a cluster map app; iDrive 7, experimental: parked testing only). Both are on the Releases channel.

## 3.4.5

- News: more of the announcement text shows. The text starts higher (the gap under the title is gone), the text column is wider, the arrows moved up beside the "1 of 2" count so the text can use the column down to the bottom, and the layout is the same on iDrive 8.

## 3.4.4

- The side menu is easier to hit: each tab's touch area is now its whole cell (before, 8 px at the sides and 16 px between the tabs did nothing when pressed).

## 3.4.3

- New: a Check for updates button under the lists on the Updates page (iDrive 7 and iDrive 8). One press asks the updater to check every source once, which also brings the latest announcements. While it runs the button is greyed and says Checking, and a second press does nothing, so it cannot be pressed in a loop.

## 3.4.2

- Fix: on a car where the Store could not save its install ID, the feed was never added (News said "feed not added yet", and no check-in reached the server). The ID now comes from something stable of the unit when it cannot be saved, so it is still one fixed ID.
- The News page says exactly why the feed is not there yet (for example: no install ID, updater busy, adding the other sources, no updater key, stopped by the loop breaker).

## 3.4.1

- Fix: the loop breaker of 3.4.0 counted every message to the updater, so a fresh install adding its dozen sources in a row looked like a loop: it switched the feed off and closed the Store (News said "feed not added yet"). It now counts only the same message to the same target (the same source added, removed or checked) more than 10 times within 10 seconds.
- With the feed off, News says "No announcements yet" and no longer "Cannot load".

## 3.4.0

- The BCS feed (announcements and the usage check-in) is back, with safeguards after the head-unit hangs of 3.3.x:
  - One fixed install ID. It is made once, saved and read back; if it cannot be saved, no feed is added and no second ID is ever made. The feed address holds only that ID.
  - Exactly one feed source in the updater. If an earlier version left more, the extras are removed; none is added while one exists.
  - Loop breaker: more than 10 messages to the updater (add or remove a source, check) within 10 seconds stops the feed, leaves a flag so it stays off for this version, and closes the Store.
  - Announcements are asked for only when the Store is opened while the car is online, once per opening. The News tab sends nothing itself. Photos are read only while News is on screen.
- Announcements stay empty for the first test on one car.

## 3.3.63

- Clean-up: with the BCS feed off, the Store no longer makes an install ID and deletes the install ID and the announcement files (text and photos) an earlier version kept in its own data folder. Together with 3.3.62 (every leftover BCS feed source removed from the updater) nothing of the feed or the announcements is left on the car. Everything else is as in 3.3.62.

## 3.3.62

- Clean-up: every BCS feed source an earlier version left in the updater is now removed, all at once and even while the updater is busy (3.3.61 removed them one by one as the updater sent its state). Nothing is added back. Everything else is as in 3.3.61.

## 3.3.61

- The BCS feed is switched off for good in this build (News and the usage check-in). On the cars it made the head unit hang or lag. The Store removes the feed source from the updater, once, and adds nothing. Everything else is as in 3.3.6.

## 3.3.6

- The BCS feed (News and the usage check-in) is back on. A blank Store page was seen with 3.3.4; to be safe, the announcement photo is now read only while News is on screen, so no other screen carries picture data. Announcements are still empty on purpose for this first test.

## 3.3.5

- Safety release: the BCS feed (News and the usage check-in) is switched off while a blank Store page seen on a car with 3.3.4 is traced. The Store removes the feed source from the updater, once, and adds nothing. News shows nothing until the feed is back; everything else is as in 3.3.4.

## 3.3.4

- Fix: News and the usage statistics could not reach the internet. On a head unit only the updater can (the Store app got `getaddrinfo ENOTFOUND raw.githubusercontent.com`). The Store now adds one hidden source to the updater, the BCS feed on our server: the updater reads it with its other sources, the announcements come back as its entries (text and photo), and the request is the usage check-in. The source and its entries are not shown anywhere else.
- News: opening the page asks the updater to check; with no announcements it says why (for example Offline).
- USB: a stick marked as a copy of the BCS-Asia repository (the sticks made for the releases) now shows BCS Store in the USB tab; before, the Store hid every copy of itself that did not come from GitHub.
- Announcement photos are under 120 KB now (the updater keeps an icon of 128 KiB at most).

## 3.3.3

- Fix: 3.3.2 stayed on "loading" on the car. The usage statistics asked for a random ID with a function the car's older Node does not have (crypto.randomUUID), which stopped the Store from starting. The ID is now made with randomBytes, and a statistics or announcements error can no longer stop the Store from starting.
- Fix: the announcements and statistics network calls now use only what the car's older Node has (the URL class and the request(options) form).

## 3.3.2

- Usage statistics are on: the Store now reports to the BCS statistics server (bcs-stats.bcs-asia.workers.dev). See PRIVACY.md.
- Source removed: istt1899/x3 (the Store takes it out of the updater when it finds it, and does not add it again).

## 3.3.1

- Source removed: istt1899/x3 (the Store takes it out of the updater when it finds it, and does not add it again).
- News: the page fetches the announcements every time it is opened (and when the Store opens), not only at start and every half hour; it says Checking... while it does and, when it cannot load them, why (for example offline).

## 3.3.0

- New source added when missing: noth4m4d/mgu-hamadstools (AirPlay screen mirroring while parked, and Waze Cards on the instrument cluster; iDrive 7).

- News tab (it takes the place of Sources, which is now a row in Settings): announcements with photos, fetched from the BCS Store's GitHub (the announcements/ folder; add one by dropping a photo in announcements/inbox). A NEW tag shows on one not opened yet and a count on the tab. What was fetched is kept, so the page works offline.
- Usage statistics, always on once the BCS server address is set in src/bcs_config.js: the Store tells the server that it is alive (a random install ID, the Store and iDrive versions; the server works out country, region and city from the connection and keeps a shortened address). Nothing about the owner. PRIVACY.md says exactly what.

## 3.2.2

- New sources added by the Store when missing: waliworld/iDrive8-RideTube (BeeMTube2, YouTube for iDrive 8), cauliflowermossgrape/idrive7-apps (shift lights, dyno, G-Force, fault scanner and more) and IterioDev/car-apps (Seats, Ambient Light, Drive Recorder, Turn View, Car Data and more).

## 3.2.1

- Performance Red is sharp: square cards, buttons, tags, rows and icons; a red corner flag and a fading red line on every card; a flat red band on the open tab.
- Performance Red shows a black, red and white BMW M4 GT3 photo behind the Apps, Tools and USB cards (BCS Blue keeps its plain look).
- Luxury Carbon, a third look: carbon-fibre photo backdrop with a curved light sweep, black glass cards with gold frames, gold buttons and a gold bar on the open tab.
- Settings > Theme: a tile per look with a miniature of the Apps screen in it.

## 3.2.0

- Settings > Theme: choose BCS Blue or Performance Red. The choice is kept on the head unit; Performance Red stays the default.

## 3.1.0

- Sport design in red and black: graphite cards with a red bar on their left edge, red buttons and accents, a black menu with a slanted red band on the open tab (a white disc with a red icon), red count badges.

## 3.0.3

- Apps and Tools have two buttons left of the Wi-Fi state: All apps (All tools) and Installed. Installed lists what is installed, including Robert's MGU Store when it is installed; All keeps hiding it.

## 3.0.2

- Community sources that do not work on the cars are removed, and no longer added: eroobeeroo, arefahmad, pinguinooo and nickgcode (idrive7-apps), aurelmarius/bmw-games, hexlay/idrive7-custom-apps, NamelsMissing/mgu-apps, isaakbruno2/carplay-map-cluster. Where a car already has one, the Store removes it from the updater.
- Kept: aurelmarius/bmw-apps, istt1899/x3, aidac/apps and the BCS, bimmer-lab and JustAnotherPU feeds.

## 3.0.1

- Adds the aidac/apps source (a bimmer-lab fork: Cluster Themes, HUD Widgets), add-only, from the main branch.

## 3.0.0

- New side menu: each tab is a round icon button over its word. The open tab is a BCS-blue disc with a soft halo, the count badge is a red dot on the disc.
- More community sources are added to the Store (add-only): eroobeeroo, arefahmad, pinguinooo, nickgcode, aurelmarius (apps and games), hexlay, NamelsMissing, istt1899/x3, JustAnotherPU (ridewatch, moonride, waze-hud), pllanaio/mgu-browser, isaakbruno2/carplay-map-cluster, from the awesome-bmw-mgu list.

## 2.2.9

- The Store is named BCS STORE: on the head unit's app tile and in the Store's own screens.
- Robert Nisipeanu's MGU Store is hidden again; BCS Store is the only Store offered.
- The side menu's tabs (Apps, Tools, Updates, USB, Sources, Settings) are larger buttons of their own: a bigger icon and word, the open tab in the BCS blue, the count badge inside the button. The iDrive 7 menu is wider.

## 2.2.8

- No change to the Store itself. Release packaging: merging a version's release assets now publishes the release and refreshes the OTA catalog automatically, and the release carries the icon.

## 2.2.7

- Robert Nisipeanu's MGU Store is listed again, to install or remove like any other app. BCS Store itself is still offered only from bcs-asia/app-store.

## 2.2.6

- The catalog lists the Store under the title "Store", the text of its entry point on the head unit (the Store still shows as "BCS Store" in its own screens). The updater hands an installed app over from a removed source to the source whose listing has the same title; "BCS Store" did not match, so 2.1.x installed from bcs-develop could not be replaced from bcs-asia.

## 2.2.5

- BCS Store is offered only from the bcs-asia/app-store source: another source's copy of it (the retired bcs-develop one) is not shown.
- Fix: the Store recognised a source by a field the updater does not send, so the retired bcs-develop sources were never removed and the BCS sources were asked for again every start. It now uses the source's label (its repository).

## 2.2.4

- The app id is `bcs_store` again (the id of the 2.1.x Store), so this installs over 2.1.x as an ordinary update and the updater already gives it its key: Remove, Restart head unit and the Wi-Fi buttons work without any head-unit setup. (2.2.0 to 2.2.3 used `bcs_store_2`.)
- A car whose updater is set to another Store id still needs `store_app = bcs_store` in updater.local.conf (SETUP.md).

## 2.2.3

- Restart head unit, installs and every other request that needs the updater's key now say "Setup needed: store_app" on the screen when the Store has no key, instead of doing nothing (updater.local.conf: store_app = bcs_store, then restart the head unit; SETUP.md).
- The message is short enough for the Preferred connection page.

## 2.2.2

Fixes from the first head-unit test.

- ID7 / ID8 tags on the app cards (the head units an app supports; none stated = both).
- The Store is named "BCS Store" everywhere, never with its source's name behind it.
- The upstream Store (robertn_store) is hidden completely, so nobody installs it from here.
- The retired bcs-develop sources are removed from the updater when found, and are no longer added.
- Updates lists only what has an update (or waits on something, or is not working); "All up to date" when nothing does.
- Sources has a Refresh button (the same as Check now); Wi-Fi's Scan is now "Refresh network".
- When the updater has not given the Store its key (updater.local.conf needs `store_app = bcs_store`), the buttons that need it say "Setup needed ..." instead of "no updater secret". See SETUP.md in the release.

## 2.2.1

BCS Store, rebuilt on Robert Nisipeanu's MGU Store 0.9.40 (the upstream Store's behaviour, tests and updater protocol unchanged).

- Six tabs: Apps, Tools, Updates, USB, Sources, Settings. Settings is a list of pages (Wi-Fi, Accounts, Preferred connection, Proxy, Phone access, System); System has the versions, Check now, Restart head unit and who made the Store.
- Large cards on Apps, Tools and USB, with Install now / Update now on the card; no source line (two sources' apps of the same name say their source in the title).
- A Wi-Fi signal-strength chip (No WiFi, or the bars of the uplink's signal) instead of Online / Offline / Checking.
- The BCS logo on every screen, held once in memory.
- BCS sources (bcs-asia/app-store first, then the community feeds) are added when missing, one at a time; the updater keeps the source records, and the upstream tools source stays as the updater's own.
- The upstream Store (robertn_store) is not offered beside this one; an installed copy is listed so it can be removed.
- Own id (bcs_store), vendor, logo and tile icon; this Store cannot be removed from itself.
