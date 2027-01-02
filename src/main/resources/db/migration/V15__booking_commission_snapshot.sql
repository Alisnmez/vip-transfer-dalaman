ALTER TABLE booking ADD COLUMN commission_per_leg numeric(12,2);
ALTER TABLE booking ADD CONSTRAINT booking_commission_snapshot_valid CHECK (commission_per_leg IS NULL OR (pricing_partner_id IS NOT NULL AND commission_per_leg >= 0));
