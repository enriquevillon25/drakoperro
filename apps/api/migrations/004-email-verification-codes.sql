BEGIN;

CREATE TABLE identity_access.email_verification_codes (
  challenge_ref uuid PRIMARY KEY,
  account_id text COLLATE "C" NOT NULL REFERENCES identity_access.password_credentials (account_id),
  email text COLLATE "C" NOT NULL,
  code_mac bytea NOT NULL CHECK (octet_length(code_mac) = 32),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
  incorrect_attempts integer NOT NULL DEFAULT 0 CHECK (incorrect_attempts BETWEEN 0 AND 5)
);

CREATE INDEX email_verification_codes_account_issued_idx
  ON identity_access.email_verification_codes (account_id, issued_at DESC);

COMMIT;
