# BCS Store privacy

## Usage statistics

The Store sends car statistics to the BCS server so BCS can plan better, and so BCS can tell which cars are activated.

It sends: a random install ID (made at the first check-in), the Store version, your iDrive version (7 or 8) and, if BCS Cluster is
installed, its version, each time the car's
updater reads the BCS feed (when the Store or its News page opens, and every six hours) with internet. The server also sees your
internet connection: it works out your **country, region and city** from it and keeps a **shortened internet address** (the last
part removed). This channel never receives your name, accounts, GPS position, the other apps you install or anything you type. Your
car's chassis number (VIN), once the Store knows it, is sent with it - see below - and is kept alongside this install's record
so BCS staff can look up which car an install belongs to.

BCS uses it to count how many cars use the Store and which versions and countries to look after. It is not sold or shared.

To have the record of an install deleted, contact BCS with the install ID (the Store's data folder, file `install-id`).

## Activation (your car's chassis number)

Your car's 17-character chassis number (VIN) is sent to BCS's server with each check-in and kept alongside this install's record,
so BCS staff can identify which car an install belongs to: to activate it, to find it if you contact them for help, or if it turns
out to have been installed without BCS's authorization. The VIN comes from the technician who set the car up (with the BCS
Installer) or, when there is none, is read by the Store from the head unit itself. BCS staff can also enter the VIN you give them,
with the car code the Store shows, when they activate your car.

## BCS Cluster's license

If BCS Cluster is on the car, BCS keeps the start and the last day of its license with this install's record and the chassis number, and
can renew it or turn BCS Cluster off from its server. The car reads this with its check-in.

## Remote lock

BCS Automotive Solutions can remotely lock a Store that is not activated, for example one installed without BCS's authorization. Before any locking is switched on, BCS marks every car already installed as activated, so a Store update never locks an existing customer. After that, by default a Store that BCS has not activated (for example one installed straight from the public GitHub source rather than through the BCS Installer) is locked from its first check-in. A
locked Store shows "This Store is not activated, please contact your installer or BCS Team for the unlock" with the car code, and
does nothing else until BCS activates or unlocks it. BCS NAV and BCS TUBE lock with it. Nothing else in the car is affected. Ten
taps on the BCS logo (on iDrive 8, the lock picture) unlock it once in each version of the Store, a way for a technician to
recover a car in person without waiting on BCS.

## Announcements (the News tab)

They come through the same BCS feed. The BCS server fetches `news.json` and the photos from this repository on GitHub and passes
them on; the car itself does not contact GitHub for them.

Controller: BCS Automotive Solutions. Contact: _add your contact address here_.
