ALTER TABLE payments
    ADD COLUMN upi_reference varchar(12) UNIQUE,
    ADD COLUMN reviewed_by bigint REFERENCES users(id),
    ADD COLUMN reviewed_at timestamptz,
    ADD COLUMN rejection varchar(160),
    ADD CONSTRAINT upi_reference_required CHECK
        (method <> 'UPI' OR (upi_reference IS NOT NULL AND upi_reference ~ '^[0-9]{12}$'));
CREATE TABLE verification_otps (
    payment_id uuid PRIMARY KEY REFERENCES payments(id),
    purpose varchar(20) NOT NULL DEFAULT 'CASH_RECEIPT' CHECK (purpose='CASH_RECEIPT'),
    code_hash varchar(100) NOT NULL,
    staff_id bigint NOT NULL REFERENCES users(id),
    issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    expires_at timestamptz NOT NULL,
    attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
    consumed_at timestamptz
);
CREATE INDEX pending_counter ON payments(created_at) WHERE status='PENDING' AND method IN ('UPI','CASH');
