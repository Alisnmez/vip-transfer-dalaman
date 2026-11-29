-- Normalize only route_prices: saved booking.price values are never repriced.
-- Retain each row's one-way price and currency; this is not an FX conversion.
-- Skip invalid/nonpositive fares and values whose double would overflow numeric(12,2).
-- Bump the optimistic-lock version only for rows whose derived fare changes.
UPDATE route_prices
SET round_trip_price = price * 2,
    version = version + 1
WHERE price > 0
  AND price <= 4999999999.99
  AND (round_trip_price IS NULL OR round_trip_price <> price * 2);
