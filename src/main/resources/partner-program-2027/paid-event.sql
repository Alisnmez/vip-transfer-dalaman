-- Staged DDL: deliberately outside Flyway's db/migration location.
-- CI exercises it against a disposable PostgreSQL instance; there is no deployed writer.
CREATE TABLE partner_paid_event_2027 (
    booking_id bigint PRIMARY KEY REFERENCES booking(id) ON DELETE RESTRICT,
    partner_id bigint NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    verified_pence bigint NOT NULL CHECK (verified_pence > 0),
    currency varchar(3) NOT NULL CHECK (currency = 'GBP'),
    booked_at timestamptz NOT NULL,
    service_at timestamp NOT NULL,
    received_at timestamptz NOT NULL,
    recorded_at timestamptz NOT NULL,
    recorded_by varchar(255) NOT NULL CHECK (length(trim(recorded_by)) > 0),
    UNIQUE (booking_id, partner_id),
    CHECK (booked_at <= received_at AND received_at <= recorded_at)
);
CREATE TRIGGER immutable_partner_paid_event_2027
    BEFORE UPDATE OR DELETE ON partner_paid_event_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();
