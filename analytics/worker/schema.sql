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
-- own table, never as a column on installs: PRIVACY.md promises the VIN is "never linked to the random install ID
-- used for statistics", so it must stay out of the table /api/stats and the dashboard's main list read from. It is
-- only ever looked up the other way around - BCS support has a chassis number from a customer and wants the install
-- id - via /api/activation-lookup, never joined into the installs listing or CSV export.
CREATE TABLE IF NOT EXISTS activations (
  install_id   TEXT NOT NULL,
  vin          TEXT NOT NULL,
  activated_at INTEGER NOT NULL,
  PRIMARY KEY (install_id)
);
CREATE INDEX IF NOT EXISTS activations_vin ON activations(vin);
