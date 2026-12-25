ALTER TABLE booking ADD COLUMN original_price numeric(12,2), ADD COLUMN discount_amount numeric(12,2), ADD COLUMN pricing_offer_id bigint REFERENCES pricing_offers(id) ON DELETE RESTRICT, ADD COLUMN pricing_partner_id bigint REFERENCES partners(id) ON DELETE RESTRICT;
ALTER TABLE booking ADD CONSTRAINT booking_offer_snapshot_valid CHECK (pricing_offer_id IS NULL OR (original_price IS NOT NULL AND discount_amount IS NOT NULL AND discount_amount > 0 AND original_price > discount_amount));
CREATE INDEX idx_booking_pricing_partner ON booking(pricing_partner_id);
