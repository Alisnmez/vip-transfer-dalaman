-- Isolated rehearsal only. Promote after the release gate and migration review.
-- A cost follows an assignment. A recorded remittance survives later changes to that assignment.
CREATE TABLE dispatch_driver_cost (
    booking_id bigint NOT NULL,
    leg varchar(8) NOT NULL,
    cost_minor integer NOT NULL CHECK (cost_minor BETWEEN 0 AND 99999999),
    currency varchar(3) NOT NULL,
    try_per_gbp numeric(12,6),
    CHECK ((currency='GBP' AND try_per_gbp IS NULL) OR
           (currency='TRY' AND try_per_gbp IS NOT NULL AND try_per_gbp > 0)),
    PRIMARY KEY (booking_id, leg),
    FOREIGN KEY (booking_id, leg) REFERENCES dispatch_leg(booking_id, leg) ON DELETE CASCADE
);

CREATE TABLE driver_receipt (
    booking_id bigint NOT NULL REFERENCES booking(id),
    leg varchar(8) NOT NULL CHECK (leg IN ('outbound', 'return')),
    pickup_time timestamp(6) NOT NULL,
    pickup varchar(255) NOT NULL,
    destination varchar(255) NOT NULL,
    was_completed boolean NOT NULL,
    assigned_driver varchar(255) NOT NULL,
    assigned_phone varchar(255) NOT NULL,
    assigned_plate varchar(255) NOT NULL,
    driver varchar(100) NOT NULL CHECK (btrim(driver) <> ''),
    phone varchar(40) NOT NULL,
    plate varchar(24) NOT NULL,
    fare_pence bigint NOT NULL CHECK (fare_pence >= 0),
    cost_minor integer NOT NULL CHECK (cost_minor BETWEEN 0 AND 99999999),
    currency varchar(3) NOT NULL,
    try_per_gbp numeric(12,6),
    CHECK ((currency='GBP' AND try_per_gbp IS NULL) OR
           (currency='TRY' AND try_per_gbp IS NOT NULL AND try_per_gbp > 0)),
    amount_pence bigint NOT NULL,
    received_at timestamptz CHECK (received_at IS NULL OR amount_pence > 0),
    updated_by varchar(255) NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT current_timestamp,
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    PRIMARY KEY (booking_id, leg)
);
