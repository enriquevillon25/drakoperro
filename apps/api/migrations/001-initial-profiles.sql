BEGIN;

CREATE SCHEMA owner_profile;
CREATE SCHEMA dog_profile;

CREATE TABLE owner_profile.profiles (
  owner_id text PRIMARY KEY,
  account_id text NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  country_ref text,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);

CREATE INDEX owner_profiles_account_idx ON owner_profile.profiles (account_id);

CREATE TABLE dog_profile.collections (
  owner_id text PRIMARY KEY,
  revision integer NOT NULL CHECK (revision >= 0),
  active_dog_ids text[] NOT NULL DEFAULT '{}',
  remembered_dog_ids text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE dog_profile.dogs (
  dog_id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES dog_profile.collections (owner_id),
  name text COLLATE "C" NOT NULL,
  breed_kind text NOT NULL CHECK (breed_kind IN ('identified', 'mixed', 'unknown')),
  breed_id text,
  sex text NOT NULL CHECK (sex IN ('male', 'female', 'unknown')),
  birth_date date,
  death_date date,
  profile_photo_id text,
  CHECK ((breed_kind = 'identified') = (breed_id IS NOT NULL)),
  CHECK (death_date IS NULL OR birth_date IS NULL OR death_date >= birth_date),
  UNIQUE (owner_id, dog_id)
);

CREATE TABLE dog_profile.registrations (
  owner_id text NOT NULL,
  operation_ref text COLLATE "C" NOT NULL,
  dog_id text NOT NULL,
  input jsonb NOT NULL,
  PRIMARY KEY (owner_id, dog_id),
  FOREIGN KEY (owner_id, dog_id) REFERENCES dog_profile.dogs (owner_id, dog_id)
);

COMMIT;
