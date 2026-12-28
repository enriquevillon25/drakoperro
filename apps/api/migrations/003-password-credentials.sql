BEGIN;

CREATE TABLE identity_access.password_credentials (
  account_id text COLLATE "C" PRIMARY KEY CHECK (length(account_id) > 0),
  email text COLLATE "C" NOT NULL UNIQUE CHECK (length(email) > 0),
  verifier_version integer NOT NULL CHECK (verifier_version > 0),
  password_salt bytea NOT NULL CHECK (octet_length(password_salt) = 16),
  password_digest bytea NOT NULL CHECK (octet_length(password_digest) = 32),
  email_verified_at timestamptz
);

CREATE TABLE identity_access.email_verification_continuations (
  credential_digest bytea PRIMARY KEY CHECK (octet_length(credential_digest) = 32),
  account_id text COLLATE "C" NOT NULL REFERENCES identity_access.password_credentials (account_id),
  expires_at timestamptz NOT NULL
);

CREATE INDEX email_verification_continuations_account_idx
  ON identity_access.email_verification_continuations (account_id);

COMMIT;
