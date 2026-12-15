ALTER TABLE pricing_offers
 DROP CONSTRAINT pricing_offer_banner_template,
 DROP CONSTRAINT pricing_offer_banner_speed,
 ADD CONSTRAINT pricing_offer_banner_template CHECK (banner_template IN (
    'MINIMAL', 'LUXURY', 'SEASONAL', 'MODERN', 'NEW_YEAR',
    'VALENTINE', 'SPRING', 'EASTER', 'EARLY_SUMMER', 'MED_TRAVEL',
    'PEAK_SUMMER', 'LUX_HOLIDAY', 'LATE_SUMMER', 'AUTUMN', 'HALLOWEEN',
    'BLACK_FRIDAY', 'WINTER', 'XMAS_CLASSIC', 'XMAS_PREMIUM', 'EARLY_BOOKING',
    'LAST_MINUTE', 'CLEAN_TRAVEL', 'GOLD_LINE', 'MED_BREEZE', 'SOFT_NEUTRAL',
    'AIRPORT_MOTION'
 )),
 ADD CONSTRAINT pricing_offer_banner_speed CHECK (banner_speed = 0 OR banner_speed BETWEEN 8 AND 120);
