-- Isolated Flyway rehearsal only. Promote to main db/migration after the target backup and restore checks.
-- One independently revocable, high-entropy read key per partner. No changes to accounting.
CREATE TABLE partner_portal_access (
    partner_id bigint PRIMARY KEY REFERENCES partners(id) ON DELETE CASCADE,
    key_digest bytea UNIQUE CHECK (octet_length(key_digest) = 32),
    changed_at timestamptz NOT NULL DEFAULT now()
);

-- Reactivating an account must never restore the previous partner's access.
CREATE FUNCTION revoke_partner_portal_access() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE partner_portal_access SET key_digest = NULL, changed_at = now()
      WHERE partner_id = NEW.id AND key_digest IS NOT NULL;
    RETURN NEW;
END;
$$;
CREATE TRIGGER partner_portal_deactivated AFTER UPDATE OF active, archived ON partners
    FOR EACH ROW WHEN (NOT NEW.active OR NEW.archived)
    EXECUTE FUNCTION revoke_partner_portal_access();
