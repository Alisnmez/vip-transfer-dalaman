-- Isolated TEST staging only. Do not add to active Flyway paths.
-- Script separator: ;;

CREATE TABLE partner_policy_snapshot_2027 (
    booking_id bigint PRIMARY KEY REFERENCES booking(id) ON DELETE RESTRICT,
    partner_id bigint NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    policy_version varchar(24) NOT NULL CHECK (policy_version = 'PARTNER_2027'),
    fare_pence bigint NOT NULL CHECK (fare_pence > 0),
    booked_at timestamptz NOT NULL,
    scheduled_service_at timestamp,
    masked_reference varchar(7) CHECK (masked_reference ~ '^[*]{3}[A-Z0-9]{4}$'),
    UNIQUE (booking_id, partner_id),
    UNIQUE (booking_id, partner_id, fare_pence, booked_at)
);;

-- Stored observations do not verify cash or grant earnings. No absence-to-zero inference.
CREATE TABLE partner_cash_observation_2027 (
    booking_id bigint NOT NULL,
    partner_id bigint NOT NULL,
    expected_pence bigint NOT NULL,
    booked_at timestamptz NOT NULL,
    cash_status varchar(20) NOT NULL,
    observed_pence bigint,
    observed_at timestamptz NOT NULL,
    recorded_at timestamptz NOT NULL,
    PRIMARY KEY (booking_id, observed_at, recorded_at),
    FOREIGN KEY (booking_id, partner_id, expected_pence, booked_at)
        REFERENCES partner_policy_snapshot_2027(booking_id, partner_id, fare_pence, booked_at) ON DELETE RESTRICT,
    CHECK (booked_at <= observed_at AND observed_at <= recorded_at),
    -- A reported exception is evidence only: no amount, authorisation or adjustment is inferred.
    CHECK (CASE cash_status
        WHEN 'NOT_COLLECTED' THEN observed_pence IS NOT NULL AND observed_pence = 0
        WHEN 'PARTIAL' THEN observed_pence IS NOT NULL AND observed_pence > 0 AND observed_pence < expected_pence
        WHEN 'WITH_DRIVER' THEN observed_pence IS NOT NULL AND observed_pence = expected_pence
        WHEN 'DIFFERENCE_REPORTED' THEN observed_pence IS NULL
        WHEN 'REFUND_REPORTED' THEN observed_pence IS NULL
        ELSE FALSE
    END)
);;

CREATE TRIGGER immutable_partner_cash_observation_2027 BEFORE UPDATE OR DELETE ON partner_cash_observation_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();;

CREATE TABLE partner_accrual_2027 (
    booking_id bigint PRIMARY KEY,
    partner_id bigint NOT NULL,
    nominal_pence bigint NOT NULL CHECK (nominal_pence >= 0),
    cap_allowance_pence bigint CHECK (cap_allowance_pence >= 0),
    earned_pence bigint,
    FOREIGN KEY (booking_id, partner_id) REFERENCES partner_paid_event_2027(booking_id, partner_id) ON DELETE RESTRICT,
    FOREIGN KEY (booking_id, partner_id) REFERENCES partner_policy_snapshot_2027(booking_id, partner_id) ON DELETE RESTRICT,
    CHECK (earned_pence IS NULL OR earned_pence = nominal_pence),
    CHECK ((earned_pence IS NOT NULL) = (cap_allowance_pence IS NOT NULL AND nominal_pence <= cap_allowance_pence))
);;

CREATE INDEX idx_partner_policy_snapshot_2027_partner_date ON partner_policy_snapshot_2027(partner_id, booked_at);;
CREATE INDEX idx_partner_accrual_2027_partner ON partner_accrual_2027(partner_id);;

CREATE TRIGGER immutable_partner_policy_snapshot_2027 BEFORE UPDATE OR DELETE ON partner_policy_snapshot_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();;
CREATE TRIGGER immutable_partner_accrual_2027 BEFORE UPDATE OR DELETE ON partner_accrual_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();;

-- Serialise routing with both legacy ledgers on the same booking row, only in the staged schema.
CREATE FUNCTION fence_partner_policy_snapshot_2027() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    b booking%ROWTYPE;
BEGIN
    SELECT * INTO b FROM booking WHERE id = NEW.booking_id FOR UPDATE;
    IF NOT FOUND OR b.pricing_partner_id IS DISTINCT FROM NEW.partner_id
        OR b.price IS DISTINCT FROM NEW.fare_pence / 100.00
        OR b.created_at IS NULL OR b.trip_type IS DISTINCT FROM 'one-way' OR b.status IS DISTINCT FROM 'CONFIRMED'
        OR b.commission_per_leg IS NOT NULL
        OR EXISTS (SELECT 1 FROM partner_booking_accounts WHERE booking_id = NEW.booking_id)
        OR EXISTS (SELECT 1 FROM partner_commission_legs WHERE booking_id = NEW.booking_id)
    THEN
        RAISE EXCEPTION 'Booking cannot be allocated to the staged 2027 policy' USING ERRCODE = '23514';
    END IF;
    NEW.booked_at := b.created_at;
    NEW.scheduled_service_at := b.transfer_date_time;
    NEW.masked_reference := CASE WHEN b.reference ~ '^[A-Z0-9]{7}$' THEN '***' || right(b.reference, 4) END;
    RETURN NEW;
END;
$$;;

CREATE TRIGGER check_partner_policy_snapshot_2027 BEFORE INSERT ON partner_policy_snapshot_2027
    FOR EACH ROW EXECUTE FUNCTION fence_partner_policy_snapshot_2027();;

CREATE FUNCTION fence_partner_legacy_allocation_2027() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM id FROM booking WHERE id = NEW.booking_id FOR UPDATE;
    IF EXISTS (SELECT 1 FROM partner_policy_snapshot_2027 WHERE booking_id = NEW.booking_id)
    THEN
        RAISE EXCEPTION 'Booking already has a staged 2027 policy snapshot' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;;

CREATE TRIGGER fence_legacy_account_2027 BEFORE INSERT OR UPDATE OF booking_id ON partner_booking_accounts
    FOR EACH ROW EXECUTE FUNCTION fence_partner_legacy_allocation_2027();;
CREATE TRIGGER fence_legacy_leg_2027 BEFORE INSERT OR UPDATE OF booking_id ON partner_commission_legs
    FOR EACH ROW EXECUTE FUNCTION fence_partner_legacy_allocation_2027();;

CREATE FUNCTION fence_partner_legacy_snapshot_2027() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.commission_per_leg IS NOT NULL
        AND EXISTS (SELECT 1 FROM partner_policy_snapshot_2027 WHERE booking_id = NEW.id)
    THEN
        RAISE EXCEPTION 'Booking already has a staged 2027 policy snapshot' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;;

CREATE TRIGGER fence_legacy_snapshot_2027 BEFORE UPDATE OF commission_per_leg ON booking
    FOR EACH ROW EXECUTE FUNCTION fence_partner_legacy_snapshot_2027();;
