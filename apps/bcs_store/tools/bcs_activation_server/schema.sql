CREATE TABLE IF NOT EXISTS activations (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  hwid       TEXT NOT NULL,         -- sha256(/etc/machine-id), what the token is bound to (apps/bcs_store/src/bcs_activation.js)
  vin        TEXT NOT NULL DEFAULT '',
  issued_at  INTEGER NOT NULL,      -- unix seconds, also the value signed into the token's payload
  ip         TEXT NOT NULL DEFAULT '',   -- the Installer PC's address, shortened (IPv4 a.b.c.0, IPv6 first three groups)
  country    TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS activations_hwid ON activations(hwid);
CREATE INDEX IF NOT EXISTS activations_issued_at ON activations(issued_at);
