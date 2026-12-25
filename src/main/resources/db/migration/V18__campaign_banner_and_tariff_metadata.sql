-- Additive banner configuration. No route price, saved booking, commission or bonus is changed.
ALTER TABLE pricing_offers
 ADD COLUMN IF NOT EXISTS price_includes_discount boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS banner_enabled boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS banner_template varchar(16) NOT NULL DEFAULT 'MINIMAL',
 ADD COLUMN IF NOT EXISTS banner_background varchar(7),
 ADD COLUMN IF NOT EXISTS banner_text_color varchar(7),
 ADD COLUMN IF NOT EXISTS banner_message jsonb NOT NULL DEFAULT '{}'::jsonb,
 ADD COLUMN IF NOT EXISTS banner_speed integer NOT NULL DEFAULT 24,
 ADD CONSTRAINT pricing_offer_banner_template CHECK (banner_template IN ('MINIMAL','LUXURY','SEASONAL','MODERN')),
 ADD CONSTRAINT pricing_offer_banner_speed CHECK (banner_speed BETWEEN 8 AND 120),
 ADD CONSTRAINT pricing_offer_banner_colors CHECK ((banner_background IS NULL OR banner_background ~ '^#[0-9A-Fa-f]{6}$') AND (banner_text_color IS NULL OR banner_text_color ~ '^#[0-9A-Fa-f]{6}$')),
 ADD CONSTRAINT pricing_offer_banner_messages CHECK (jsonb_typeof(banner_message) = 'object'),
 ADD CONSTRAINT pricing_offer_tariff_context CHECK (NOT price_includes_discount OR (partner_id IS NULL AND date_basis='BOOKING' AND discount_type='PERCENTAGE')),
 ADD CONSTRAINT pricing_offer_banner_context CHECK (NOT banner_enabled OR (partner_id IS NULL AND date_basis='BOOKING'));

-- The existing TEST Hibernate updater may already have added nullable columns without defaults.
UPDATE pricing_offers SET price_includes_discount=coalesce(price_includes_discount,false),
 banner_enabled=coalesce(banner_enabled,false),banner_template=coalesce(banner_template,'MINIMAL'),
 banner_message=coalesce(banner_message,'{}'::jsonb),banner_speed=coalesce(banner_speed,24)
WHERE price_includes_discount IS NULL OR banner_enabled IS NULL OR banner_template IS NULL OR banner_message IS NULL OR banner_speed IS NULL;
ALTER TABLE pricing_offers
 ALTER COLUMN price_includes_discount SET DEFAULT false, ALTER COLUMN price_includes_discount SET NOT NULL,
 ALTER COLUMN banner_enabled SET DEFAULT false, ALTER COLUMN banner_enabled SET NOT NULL,
 ALTER COLUMN banner_template SET DEFAULT 'MINIMAL', ALTER COLUMN banner_template SET NOT NULL,
 ALTER COLUMN banner_message SET DEFAULT '{}'::jsonb, ALTER COLUMN banner_message SET NOT NULL,
 ALTER COLUMN banner_speed SET DEFAULT 24, ALTER COLUMN banner_speed SET NOT NULL;

-- The owner states published sales already include December's 5%. This is metadata, NOT another discount.
-- Reuse an exact existing December 5% booking offer; never create a duplicate or rewrite its usages.
UPDATE pricing_offers SET name='December Special Offer',active=true,price_includes_discount=true,
 banner_enabled=true,banner_template='MINIMAL',version=version+1
WHERE id=(SELECT min(id) FROM pricing_offers WHERE partner_id IS NULL AND date_basis='BOOKING'
 AND discount_type='PERCENTAGE' AND discount_value=5
 AND starts_at='2026-12-01T00:00:00Z'::timestamptz AND ends_at='2027-01-01T00:00:00Z'::timestamptz)
AND NOT EXISTS(SELECT 1 FROM pricing_offers other WHERE other.partner_id IS NULL AND other.active
 AND other.id<>pricing_offers.id AND (other.starts_at IS NULL OR other.starts_at<'2027-01-01T00:00:00Z'::timestamptz)
 AND (other.ends_at IS NULL OR other.ends_at>'2026-12-01T00:00:00Z'::timestamptz));

INSERT INTO pricing_offers(name,active,starts_at,ends_at,date_basis,discount_type,discount_value,used_count,version,price_includes_discount,banner_enabled,banner_template)
SELECT 'December Special Offer',true,'2026-12-01T00:00:00Z'::timestamptz,'2027-01-01T00:00:00Z'::timestamptz,'BOOKING','PERCENTAGE',5,0,0,true,true,'MINIMAL'
WHERE NOT EXISTS(SELECT 1 FROM pricing_offers WHERE partner_id IS NULL AND date_basis='BOOKING'
 AND discount_type='PERCENTAGE' AND discount_value=5 AND starts_at='2026-12-01T00:00:00Z'::timestamptz AND ends_at='2027-01-01T00:00:00Z'::timestamptz)
AND NOT EXISTS(SELECT 1 FROM pricing_offers WHERE partner_id IS NULL AND active
 AND (starts_at IS NULL OR starts_at<'2027-01-01T00:00:00Z'::timestamptz)
 AND (ends_at IS NULL OR ends_at>'2026-12-01T00:00:00Z'::timestamptz));
