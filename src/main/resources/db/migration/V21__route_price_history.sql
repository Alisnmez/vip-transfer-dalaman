-- Tariff changes are recorded independently of historical bookings and partner accounting.
CREATE TABLE IF NOT EXISTS route_price_history (
    id bigserial PRIMARY KEY,
    created_at timestamptz NOT NULL,
    actor varchar(255) NOT NULL,
    change_type varchar(20) NOT NULL,
    amount numeric(12,2),
    restored_from bigint REFERENCES route_price_history(id),
    row_count integer NOT NULL,
    changes_json text NOT NULL,
    CONSTRAINT route_price_history_positive_count CHECK (row_count > 0)
);
CREATE FUNCTION protect_route_price_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Route price history is append-only'; END; $$;
CREATE TRIGGER immutable_route_price_history BEFORE UPDATE OR DELETE ON route_price_history
    FOR EACH ROW EXECUTE FUNCTION protect_route_price_history();
