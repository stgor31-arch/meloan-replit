CREATE TABLE account_email_identities (
  email varchar PRIMARY KEY,
  user_id varchar NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  verified_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT account_email_normalized CHECK (email = lower(email))
);
CREATE TABLE account_email_challenges (
  id varchar PRIMARY KEY,
  email varchar NOT NULL,
  session_hash varchar NOT NULL,
  code_hash varchar NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  expires_at timestamp NOT NULL,
  consumed_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX account_email_challenges_expires_idx ON account_email_challenges(expires_at);
CREATE TABLE account_passkeys (
  credential_id varchar PRIMARY KEY,
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now(),
  last_used_at timestamp,
  revoked_at timestamp
);
CREATE INDEX account_passkeys_user_idx ON account_passkeys(user_id);
CREATE TABLE account_passkey_challenges (
  id varchar PRIMARY KEY,
  kind varchar NOT NULL CHECK (kind IN ('register','authenticate')),
  session_hash varchar NOT NULL,
  user_id varchar REFERENCES users(id) ON DELETE CASCADE,
  expected text NOT NULL,
  expires_at timestamp NOT NULL,
  consumed_at timestamp
);
CREATE INDEX account_passkey_challenges_expires_idx ON account_passkey_challenges(expires_at);
CREATE UNIQUE INDEX users_email_lower_unique ON users(lower(email)) WHERE email IS NOT NULL;
