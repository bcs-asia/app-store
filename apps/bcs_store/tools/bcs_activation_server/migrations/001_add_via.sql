-- Run once against your already-deployed D1 database before deploying the 3.4.31+ Worker that adds /v1/reactivate.json
-- (schema.sql's CREATE TABLE IF NOT EXISTS does not touch a table that already exists, so a fresh schema.sql alone
-- will not add this column to a database created before this migration existed):
--
--   npx wrangler d1 execute bcs-activation --remote --file=migrations/001_add_via.sql
--
-- Safe to run more than once in the sense that a second run just fails on "duplicate column name" and changes
-- nothing; it is not re-run automatically.
ALTER TABLE activations ADD COLUMN via TEXT NOT NULL DEFAULT 'installer';
