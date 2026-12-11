CREATE TABLE booking_email_challenge (
    request_key varchar(64) PRIMARY KEY,
    address_hash char(64) NOT NULL,
    code_hash char(64) NOT NULL,
    issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX booking_email_challenge_address ON booking_email_challenge(address_hash, issued_at);
CREATE TABLE booking_email_suppression (
    address_hash char(64) PRIMARY KEY,
    recorded_at timestamptz NOT NULL DEFAULT now()
);
