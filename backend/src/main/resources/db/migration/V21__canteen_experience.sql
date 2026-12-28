CREATE TABLE dish_photos (
    id uuid PRIMARY KEY,
    jpeg bytea NOT NULL CHECK (octet_length(jpeg) BETWEEN 1 AND 1000000)
);
ALTER TABLE menu_items ADD COLUMN photo_id uuid UNIQUE REFERENCES dish_photos(id);
CREATE TABLE customer_feedback (
    user_id bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    message varchar(500) NOT NULL CHECK (btrim(message) <> ''),
    updated timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE device_sessions (
    id uuid PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    secret_hash bytea NOT NULL,
    auth_version integer NOT NULL,
    valid_until timestamptz NOT NULL
);
CREATE INDEX device_session_owner ON device_sessions(user_id);
