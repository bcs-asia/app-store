# BCS Store privacy

## Usage statistics (anonymous)

The Store sends car statistics to the BCS server so BCS can plan better. There is no personal information in them.

It sends: a random install ID (made at the first check-in), the Store version, your iDrive version (7 or 8), each time the car's
updater reads the BCS feed (when the Store or its News page opens, and every six hours) with internet. The server also sees your
internet connection: it works out your **country, region and city** from it and keeps a **shortened internet address** (the last
part removed). This channel never receives your name, accounts, GPS position, the apps you install or anything you type. Your
car's chassis number (VIN) is sent separately, once, at activation - see below - and is kept alongside this install's record so
BCS staff can look up which car an install belongs to.

BCS uses it to count how many cars use the Store and which versions and countries to look after. It is not sold or shared.

To have the record of an install deleted, contact BCS with the install ID (the Store's data folder, file `install-id`).

## Activation (your car's chassis number, once)

Your car's 17-character chassis number (VIN) is sent once to BCS's server and kept alongside this install's record, so BCS
staff can identify which car an install belongs to - including to find and lock or unlock the right car if you contact them for
help, or if it turns out to have been installed without BCS's authorization. The VIN comes either from the technician who set
the car up (running the BCS Installer, or a one-off manual activation by BCS support) or, when there is none, is read by the
Store from the head unit itself. The Store sends the VIN at most once per install - once it has succeeded, the Store never
sends it again, even across restarts or reinstalls of the same data; ordinary statistics check-ins never carry a VIN of their
own.

## Remote lock

BCS Automotive Solutions can remotely lock a Store install - by its install ID, or by looking it up from the car's chassis number
(VIN) if that is what's on hand - if, for example, it turns out to have been installed without BCS's authorization. A locked Store shows "Contact BCS Automotive
Solutions" and hides Apps, Tools and Sources until BCS unlocks it again, or until someone taps the BCS logo on the locked screen
ten times in a row, which unlocks that one install once and for good (it will not lock again from the logo the next time) - a way
for a technician to recover a car in person without waiting on BCS.

## Announcements (the News tab)

They come through the same BCS feed. The BCS server fetches `news.json` and the photos from this repository on GitHub and passes
them on; the car itself does not contact GitHub for them.

Controller: BCS Automotive Solutions. Contact: _add your contact address here_.
