'use strict';
/* Settings of the BCS servers.
 * FEED_URL: the BCS feed (analytics/README.md). The Store adds it to the updater as a hidden https source, because on a head unit only
 *   the updater can reach the internet, not the Store app. The updater reads it when it checks; the answer carries the announcements,
 *   and the request (a random install id, the Store and iDrive versions in its query) is the usage check-in. Empty: no feed.
 * STATS_URL: kept empty; the Store app cannot look up internet names itself (getaddrinfo ENOTFOUND on the car). */
/* FEED_ENABLED: on in 3.4.0 with its safeguards (one fixed install id, one feed source, the loop breaker; store.js). Off in 3.3.5 to 3.3.63,
 *   while the feed made head units hang or lag. */
/* FEATURED: the app in Home's banner, by its id in the catalog (without _dev, or iDrive 8's 8): the first one that a source offers for this
 *   head unit. An app that is not public yet is passed over, so it takes the banner by itself once it is released. */
const FEATURED = ['bcs_cluster_theme', 'bcs_nav'];
/* OTA_URL (3.7.0): BCS's own server (ota/README.md), an https source that lists the full Store and BCS's apps to activated cars. The updater sends this
 *   install's id with it as a code, so nobody signs in. OTA_MOVED: the GitHub sources it takes the place of, removed once it offers all
 *   that came from them and BCS has turned the move on for this car (src/bcs_ota.js). Empty OTA_URL: GitHub only, as before 3.7.0.
 *   bcs-asia/app-store-lite (3.7.1) is where Store Lite comes from: once the car has the server, Lite's list there is of no more use.
 *   BCS STORE DEV reads the server's DEV list and gives up BCS's test source instead. */
const { DEV } = require('./bcs_id.js');
const OTA = 'https://bcs-ota.bcs-asia.workers.dev';
const OTA_URL = DEV ? `${OTA}/dev/catalog.json` : `${OTA}/catalog.json`;
const APPS = 'https://github.com/bcs-asia/bcs-apps/releases/download';
const OTA_MOVED = DEV ? ['bcs-asia/developers'] : ['bcs-asia/app-store', 'bcs-asia/app-store-lite', `${APPS}/id7/catalog.json`, `${APPS}/id8/catalog.json`, `${APPS}/nav/catalog.json`];
module.exports = { OTA_URL, OTA_MOVED, FEATURED, FEED_URL: 'https://bcs-stats.bcs-asia.workers.dev/v1/feed.json', STATS_URL: '', FEED_ENABLED: true };
