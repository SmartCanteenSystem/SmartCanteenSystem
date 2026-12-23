ALTER TABLE users
    ADD COLUMN full_name varchar(60),
    ADD COLUMN mobile varchar(10) CHECK (mobile ~ '^[6-9][0-9]{9}$'),
    ADD COLUMN avatar integer CHECK (avatar BETWEEN 0 AND 8),
    ADD COLUMN recovery_hash varchar(60),
    ADD COLUMN auth_version integer NOT NULL DEFAULT 0;
