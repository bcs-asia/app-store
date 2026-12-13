# BCS Store privacy

## Usage statistics (anonymous)

The Store sends car statistics to the BCS server so BCS can plan better. There is no personal information in them.

It sends: a random install ID (made at the first check-in, not linked to you, your car or your VIN), the Store version, your iDrive
version (7 or 8), each time the car's updater reads the BCS feed (when the Store or its News page opens, and every six hours) with internet. The server also sees your
internet connection: it works out your **country, region and city** from it and keeps a **shortened internet address** (the last
part removed). This channel never receives your name, VIN, accounts, GPS position, the apps you install or anything you type.

BCS uses it to count how many cars use the Store and which versions and countries to look after. It is not sold or shared.

To have the record of an install deleted, contact BCS with the install ID (the Store's data folder, file `install-id`).

## Activation (your car's chassis number, once)

Separately from the statistics above: when BCS Automotive Solutions installs or activates BCS Store on your car (by a technician
running the BCS Installer, or a one-off manual activation by BCS support), your car's 17-character chassis number (VIN) and a
one-way hash of your head unit's hardware ID are sent once to BCS's activation server and logged there, so BCS support can tell
which car an activation belongs to if you contact them for help. The Store sends this at most once per install - once it has
succeeded, the Store never sends the VIN again, even across restarts or reinstalls of the same data. This is kept apart from the
anonymous statistics above: the VIN is never linked to the random install ID used for statistics, and ordinary check-ins never
carry a VIN.

## Remote lock

BCS Automotive Solutions can remotely lock a Store install - identified only by its random, anonymous install ID, never by VIN -
if, for example, it turns out to have been installed without BCS's authorization. A locked Store shows "Contact BCS Automotive
Solutions" and hides Apps, Tools and Sources until BCS unlocks it again, or until someone taps the BCS logo on the locked screen
ten times in a row, which unlocks that one install once and for good (it will not lock again from the logo the next time) - a way
for a technician to recover a car in person without waiting on BCS.

## Announcements (the News tab)

They come through the same BCS feed. The BCS server fetches `news.json` and the photos from this repository on GitHub and passes
them on; the car itself does not contact GitHub for them.

Controller: BCS Automotive Solutions. Contact: _add your contact address here_.
