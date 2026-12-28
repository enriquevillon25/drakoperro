BEGIN;

ALTER TABLE dog_profile.dogs
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  ADD CONSTRAINT dogs_owner_name_key UNIQUE (owner_id, name);

COMMIT;
