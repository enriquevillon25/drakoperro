BEGIN;

ALTER TABLE identity_access.password_credentials
  ADD COLUMN credential_revision bigint NOT NULL DEFAULT 1 CHECK (credential_revision > 0);

CREATE TABLE identity_access.registration_consents (
  account_id text COLLATE "C" PRIMARY KEY REFERENCES identity_access.password_credentials (account_id),
  terms_version text NOT NULL CHECK (length(terms_version) > 0),
  privacy_version text NOT NULL CHECK (length(privacy_version) > 0),
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE identity_access.password_recovery_codes (
  challenge_ref uuid PRIMARY KEY,
  account_id text COLLATE "C" NOT NULL REFERENCES identity_access.password_credentials (account_id),
  email text COLLATE "C" NOT NULL,
  credential_revision bigint NOT NULL CHECK (credential_revision > 0),
  code_mac bytea NOT NULL CHECK (octet_length(code_mac) = 32),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
  incorrect_attempts integer NOT NULL DEFAULT 0 CHECK (incorrect_attempts BETWEEN 0 AND 5)
);
CREATE INDEX password_recovery_codes_account_issued_idx
  ON identity_access.password_recovery_codes (account_id, issued_at DESC);

CREATE TABLE identity_access.password_recovery_continuations (
  credential_digest bytea PRIMARY KEY CHECK (octet_length(credential_digest) = 32),
  account_id text COLLATE "C" NOT NULL REFERENCES identity_access.password_credentials (account_id),
  challenge_ref uuid NOT NULL REFERENCES identity_access.password_recovery_codes (challenge_ref),
  expires_at timestamptz NOT NULL
);

CREATE TABLE identity_access.password_reset_grants (
  credential_digest bytea PRIMARY KEY CHECK (octet_length(credential_digest) = 32),
  account_id text COLLATE "C" NOT NULL REFERENCES identity_access.password_credentials (account_id),
  challenge_ref uuid NOT NULL REFERENCES identity_access.password_recovery_codes (challenge_ref),
  credential_revision bigint NOT NULL CHECK (credential_revision > 0),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);

COMMIT;
