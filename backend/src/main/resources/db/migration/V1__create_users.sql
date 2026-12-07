-- Customer, staff, and administrator identity baseline for v0.0.90.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(320) NOT NULL,
    email_normalized VARCHAR(320) NOT NULL,
    password_hash   VARCHAR(100) NOT NULL,
    full_name       VARCHAR(120) NOT NULL,
    role            VARCHAR(32) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_email_normalized_unique UNIQUE (email_normalized),
    CONSTRAINT users_role_check CHECK (
        role IN ('STUDENT', 'TEACHER', 'GENERAL_CUSTOMER', 'STAFF', 'ADMINISTRATOR')
    ),
    CONSTRAINT users_email_not_blank CHECK (LENGTH(TRIM(email)) > 0),
    CONSTRAINT users_full_name_not_blank CHECK (LENGTH(TRIM(full_name)) > 0),
    CONSTRAINT users_password_hash_not_blank CHECK (LENGTH(TRIM(password_hash)) > 0)
);

CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_created_at ON users (created_at);
