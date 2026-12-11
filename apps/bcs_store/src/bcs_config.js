'use strict';
/* Settings of the BCS servers.
 * FEED_URL: the BCS feed (analytics/README.md). The Store adds it to the updater as a hidden https source, because on a head unit only
 *   the updater can reach the internet, not the Store app. The updater reads it when it checks; the answer carries the announcements,
 *   and the request (a random install id, the Store and iDrive versions in its query) is the usage check-in. Empty: no feed.
 * STATS_URL: kept empty; the Store app cannot look up internet names itself (getaddrinfo ENOTFOUND on the car).
 * REACTIVATE_URL: tools/bcs_activation_server's /v1/reactivate.json. Same trick as FEED_URL - a hidden https source, fetched
 *   by the updater, not by this app - but only while this install has no valid token (store.js _ensureReactivation): it lets a
 *   car that was activated once but lost its local token (a wipe, a data-folder reset) get a fresh one over its own internet
 *   connection, without a technician reconnecting. The server only reissues a token for a hwid it has already signed one for
 *   before, so a car that never went through the Installer still cannot activate itself this way. Empty: no self-reactivation. */
/* FEED_ENABLED: on in 3.4.0 with its safeguards (one fixed install id, one feed source, the loop breaker; store.js). Off in 3.3.5 to 3.3.63,
 *   while the feed made head units hang or lag. */
module.exports = { FEED_URL: 'https://bcs-stats.bcs-asia.workers.dev/v1/feed.json', STATS_URL: '', FEED_ENABLED: true,
    REACTIVATE_URL: 'https://bcs-activation.bcs-asia.workers.dev/v1/reactivate.json' };
