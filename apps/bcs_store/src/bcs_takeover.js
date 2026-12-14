'use strict';
/* BCS takeover: installing a BCS app that does what other apps on the car already do removes those first, in the
 * same press, so the car never runs two of them (they would fight over the same thing).
 *
 * BCS NAV (bcs_nav and its tools bcs-nav-d, bcs-nav-map, bcs-nav-render) puts the phone's map on
 * the instrument cluster: it patches CarPlay / Android Auto and owns the cluster's display slots. Every other
 * map-on-cluster app and its tools go when it is installed:
 *   robertn_waze_cluster  Maps on cluster (Robert Nisipeanu, and the forks that keep his ids)
 *                         tools waze-on-cluster, cluster-render
 *   carplay_map_toggle    CarPlay map on cluster (Brusk-eng, isaakbruno2), tool carplay-map
 *   vlad_carplay_mirror   CarPlay Map Mirror (Impossible43), tool vlad-carplay-mirror
 *
 * plan(components, id) -> the updater requests to send before installing id: each such app installed, with the
 * installed tools only it requires (the updater's requiredAlone, as the Remove page takes them along), then each such
 * tool still installed on its own. The updater refuses a tool another app still requires; then that tool stays and
 * bcs-nav-map's install step turns it off (its patch reverted, its services stopped). */
const TAKEOVERS = [{
    by: ['bcs_nav', 'bcs-nav-d', 'bcs-nav-map', 'bcs-nav-render'],
    apps: ['robertn_waze_cluster', 'carplay_map_toggle', 'vlad_carplay_mirror'],
    tools: ['waze-on-cluster', 'carplay-map', 'vlad-carplay-mirror', 'cluster-render'],
}];

function installed(c) { return !!c && (!!c.installed || c.nextStart === 'install') && c.nextStart !== 'remove'; }

function plan(components, id) {
    const t = TAKEOVERS.find((x) => x.by.indexOf(id) >= 0);
    if (!t) return [];
    const all = Array.isArray(components) ? components : [];
    const find = (cid) => all.find((c) => c && c.id === cid);
    const ops = [], gone = new Set();
    t.apps.forEach((a) => {
        const app = find(a);
        if (!installed(app)) return;
        const along = (Array.isArray(app.requiredAlone) ? app.requiredAlone : []).filter((x) => installed(find(x)));
        along.forEach((x) => gone.add(x));
        gone.add(a);
        ops.push(along.length ? { op: 'uninstall', id: a, tools: along } : { op: 'uninstall', id: a });
    });
    t.tools.forEach((x) => {
        if (!gone.has(x) && installed(find(x))) { gone.add(x); ops.push({ op: 'uninstall', id: x }); }
    });
    return ops;
}

module.exports = { TAKEOVERS, plan };
