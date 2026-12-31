CREATE TABLE IF NOT EXISTS borrower_devices (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid()::text,
  loan_id varchar NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  invitation_id varchar NOT NULL REFERENCES loan_invitations(id) ON DELETE CASCADE,
  token_hash varchar NOT NULL,
  pin_salt varchar,
  pin_hash varchar,
  passkey_id varchar,
  passkey_public_key text,
  passkey_counter bigint NOT NULL DEFAULT 0,
  failed_attempts integer NOT NULL DEFAULT 0,
  expires_at timestamp NOT NULL,
  revoked_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  last_used_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT borrower_devices_pin_pair CHECK ((pin_salt IS NULL) = (pin_hash IS NULL)),
  CONSTRAINT borrower_devices_passkey_pair CHECK ((passkey_id IS NULL) = (passkey_public_key IS NULL)),
  CONSTRAINT borrower_devices_authenticator CHECK (pin_hash IS NOT NULL OR passkey_id IS NOT NULL),
  CONSTRAINT borrower_devices_failed_attempts CHECK (failed_attempts >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS borrower_devices_token_hash_unique ON borrower_devices(token_hash);
CREATE UNIQUE INDEX IF NOT EXISTS borrower_devices_passkey_unique ON borrower_devices(passkey_id);
CREATE INDEX IF NOT EXISTS borrower_devices_loan_idx ON borrower_devices(loan_id);
