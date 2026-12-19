ALTER TABLE orders ADD COLUMN pickup_at timestamptz;
CREATE TABLE kitchen_service (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    accepting boolean NOT NULL DEFAULT true,
    revision bigint NOT NULL DEFAULT 0
);
INSERT INTO kitchen_service DEFAULT VALUES;
