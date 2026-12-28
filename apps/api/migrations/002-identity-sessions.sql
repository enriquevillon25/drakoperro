BEGIN;

CREATE SCHEMA identity_access;

CREATE TABLE identity_access.session_accounts (
  account_id text COLLATE "C" PRIMARY KEY,
  generation bigint NOT NULL DEFAULT 0 CHECK (generation >= 0)
);

CREATE TABLE identity_access.sessions (
  session_ref uuid PRIMARY KEY,
  account_id text COLLATE "C" NOT NULL REFERENCES identity_access.session_accounts (account_id),
  generation bigint NOT NULL CHECK (generation >= 0),
  credential_digest bytea NOT NULL UNIQUE CHECK (octet_length(credential_digest) = 32),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX sessions_account_idx ON identity_access.sessions (account_id);

COMMIT;
