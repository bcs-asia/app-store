CREATE TABLE IF NOT EXISTS installs (
  id         TEXT PRIMARY KEY,      -- random install id made on the head unit when sharing is switched on
  first_seen INTEGER NOT NULL,      -- unix seconds
  last_seen  INTEGER NOT NULL,
  ver        TEXT NOT NULL DEFAULT '',
  hmi        TEXT NOT NULL DEFAULT '',
  country    TEXT NOT NULL DEFAULT '',
  region     TEXT NOT NULL DEFAULT '',
  city       TEXT NOT NULL DEFAULT '',
  ip         TEXT NOT NULL DEFAULT '',   -- shortened: IPv4 a.b.c.0, IPv6 first three groups
  pings      INTEGER NOT NULL DEFAULT 1,
  locked     INTEGER NOT NULL DEFAULT 0  -- 3.4.33: set from the dashboard (Lock/Lock all); read by /v1/feed.json, never by the Store's own check-in
);
CREATE INDEX IF NOT EXISTS installs_last_seen ON installs(last_seen);

-- 3.4.39: this car's chassis number (VIN), from the Store's one-time-only &vin= on its very first /v1/feed.json
-- request (src/store.js's _feedUrlFirst, src/bcs_activation.js) - PRIVACY.md's "Activation" section. Kept in its
-- own table rather than a column on installs, so recording one never touches the install's own row - but as of
-- 3.4.40, PRIVACY.md says it is kept alongside this install's record, so /api/stats, the dashboard's main list and
-- the CSV export all LEFT JOIN it in by install id. /api/activation-lookup still answers the other direction too -
-- a chassis number from a customer, wanting the install id - for support who only has the VIN on hand.
CREATE TABLE IF NOT EXISTS activations (
  install_id   TEXT NOT NULL,
  vin          TEXT NOT NULL,
  activated_at INTEGER NOT NULL,
  PRIMARY KEY (install_id)
);
CREATE INDEX IF NOT EXISTS activations_vin ON activations(vin);

-- 3.4.59: the cars BCS has activated. An activated install is never locked, whatever installs.locked says. `how`:
-- installer (its VIN was activated with the BCS Installer: the bcs-activation database), staff (code and VIN typed on
-- the dashboard) or car (the VIN was already activated on an earlier install of the same car). active 0: taken back.
CREATE TABLE IF NOT EXISTS registrations (
  install_id TEXT PRIMARY KEY,
  vin        TEXT NOT NULL DEFAULT '',
  active     INTEGER NOT NULL DEFAULT 1,
  how        TEXT NOT NULL DEFAULT 'staff',
  at         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS registrations_vin ON registrations(vin);

-- 3.4.59: auto_lock 1: an install heard from for the first time starts locked, unless it is activated. Off at first.
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);

-- 3.6.1: BCS Cluster and its license: one row per install whose Store said (&cl= on /v1/feed.json) that BCS Cluster is on the car. ends: the
-- last day, YYYYMMDD in Malaysia's time; six months from the first check-in, moved on from the BCS Cluster page. off 1: turned off by BCS.
CREATE TABLE IF NOT EXISTS clusters (
  install_id TEXT PRIMARY KEY,
  vin        TEXT NOT NULL DEFAULT '',
  ver        TEXT NOT NULL DEFAULT '',
  first_seen INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL,
  starts     TEXT NOT NULL,
  ends       TEXT NOT NULL,
  off        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS clusters_vin ON clusters(vin);

-- 3.6.5: where a car was first heard from: its first check-in's place, never changed after (installs has the latest one). Cars from before this
-- table start with the last place known then.
CREATE TABLE IF NOT EXISTS origins (
  install_id TEXT PRIMARY KEY,
  country    TEXT NOT NULL DEFAULT '',
  region     TEXT NOT NULL DEFAULT '',
  city       TEXT NOT NULL DEFAULT '',
  at         INTEGER NOT NULL
);
INSERT OR IGNORE INTO origins (install_id, country, region, city, at) SELECT id, country, region, city, first_seen FROM installs WHERE country != '';

-- 3.6.5: the BCS apps on each car (&apps= on /v1/feed.json, src/apps.js); a row goes when the app does. No license here: these follow BCS Store's
-- activation; BCS Cluster's own is in clusters.
CREATE TABLE IF NOT EXISTS app_installs (
  install_id TEXT NOT NULL,
  app        TEXT NOT NULL,
  ver        TEXT NOT NULL DEFAULT '',
  first_seen INTEGER NOT NULL,
  PRIMARY KEY (install_id, app)
);
CREATE INDEX IF NOT EXISTS app_installs_app ON app_installs(app);
INSERT OR IGNORE INTO app_installs (install_id, app, ver, first_seen) SELECT install_id, 'bcs_cluster_theme', ver, first_seen FROM clusters;

-- 3.6.6: the theme BCS Cluster shows on each car (&ct= on /v1/feed.json, src/apps.js): the latest one only; the row goes with BCS Cluster.
CREATE TABLE IF NOT EXISTS cluster_themes (
  install_id TEXT PRIMARY KEY,
  theme      TEXT NOT NULL,
  since      INTEGER NOT NULL       -- when this theme was first heard of
);
