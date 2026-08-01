-- Optimistic versioning prevents concurrent provider events from advancing
-- the same ride from a stale state.
ALTER TABLE "Ride" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
