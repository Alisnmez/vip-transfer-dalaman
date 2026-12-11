-- Isolated TEST settlement evidence only, deliberately outside the active Flyway paths.
-- No state transitions, scheduling jobs or payment writers. Script separator: ;;

-- An explicitly supplied cutoff identifies the fixture's already-resolved cycle.
-- Absence means the report has no reconciliation evidence, not that payouts are zero.
CREATE TABLE partner_payout_cutoff_2027 (
    partner_id bigint NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    cutoff timestamptz NOT NULL,
    cycle_key uuid NOT NULL,
    PRIMARY KEY (partner_id, cutoff)
);;

CREATE TABLE partner_payout_group_2027 (
    partner_id bigint NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    cycle_key uuid NOT NULL,
    planned_pence bigint NOT NULL CHECK (planned_pence > 0),
    recorded_at timestamptz NOT NULL,
    PRIMARY KEY (partner_id, cycle_key),
    UNIQUE (partner_id, cycle_key, recorded_at)
);;

-- A recorded actual payout is its own fact. A linked receipt reduces that group's reservation.
-- An unlinked receipt remains a payout, but must not silently release any group reservation.
CREATE TABLE partner_payout_receipt_2027 (
    evidence_id uuid PRIMARY KEY,
    partner_id bigint NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    cycle_key uuid,
    group_recorded_at timestamptz,
    paid_pence bigint NOT NULL CHECK (paid_pence > 0),
    paid_at timestamptz NOT NULL,
    recorded_at timestamptz NOT NULL,
    FOREIGN KEY (partner_id, cycle_key, group_recorded_at)
        REFERENCES partner_payout_group_2027(partner_id, cycle_key, recorded_at) ON DELETE RESTRICT,
    CHECK (paid_at <= recorded_at),
    CHECK ((cycle_key IS NULL AND group_recorded_at IS NULL)
        OR (cycle_key IS NOT NULL AND group_recorded_at IS NOT NULL AND group_recorded_at <= recorded_at))
);;

CREATE INDEX idx_partner_payout_receipt_2027_cutoff ON partner_payout_receipt_2027(partner_id, recorded_at);;

CREATE TRIGGER immutable_partner_payout_cutoff_2027 BEFORE UPDATE OR DELETE ON partner_payout_cutoff_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();;
CREATE TRIGGER immutable_partner_payout_group_2027 BEFORE UPDATE OR DELETE ON partner_payout_group_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();;
CREATE TRIGGER immutable_partner_payout_receipt_2027 BEFORE UPDATE OR DELETE ON partner_payout_receipt_2027
    FOR EACH ROW EXECUTE FUNCTION protect_partner_program_history();;
