CREATE TABLE pickup_qr (
    order_id uuid PRIMARY KEY REFERENCES orders(id),
    token_hash bytea NOT NULL UNIQUE CHECK(octet_length(token_hash)=32),
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    collected_by bigint REFERENCES users(id),
    CHECK (expires_at>issued_at),
    CHECK ((consumed_at IS NULL)=(collected_by IS NULL)),
    CHECK (consumed_at IS NULL OR (consumed_at>=issued_at AND consumed_at<expires_at))
);

-- Credentials issued before a reversal or readiness change must stay invalid.
CREATE FUNCTION revoke_open_pickup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status <> 'READY' OR NEW.payment_status <> 'VERIFIED' THEN
        DELETE FROM pickup_qr WHERE order_id=NEW.id AND consumed_at IS NULL;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER revoke_open_pickup AFTER UPDATE OF status,payment_status ON orders
    FOR EACH ROW EXECUTE FUNCTION revoke_open_pickup();
