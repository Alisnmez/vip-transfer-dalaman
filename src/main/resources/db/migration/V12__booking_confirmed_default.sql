-- Only new rows that omit status use CONFIRMED. Historical PENDING rows and
-- their quoted fares remain unchanged; there is deliberately no data backfill.
ALTER TABLE booking ALTER COLUMN status SET DEFAULT 'CONFIRMED';
