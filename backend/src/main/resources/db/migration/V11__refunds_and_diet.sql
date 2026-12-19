ALTER TABLE menu_items ADD COLUMN vegetarian boolean NOT NULL DEFAULT false;
ALTER TABLE payments ADD CONSTRAINT settlement_identity UNIQUE(id,order_id,amount_paise);
CREATE TABLE refunds (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL UNIQUE REFERENCES orders(id),
    payment_id uuid NOT NULL UNIQUE,
    amount_paise bigint NOT NULL CHECK (amount_paise>0),
    status varchar(16) NOT NULL DEFAULT 'DUE' CHECK(status IN ('DUE','SUBMITTED','PENDING','FAILED','PROCESSED')),
    evidence varchar(64) UNIQUE,
    created_by bigint NOT NULL REFERENCES users(id),
    handled_by bigint REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK(status <> 'PROCESSED' OR (evidence IS NOT NULL AND handled_by IS NOT NULL)),
    FOREIGN KEY(payment_id,order_id,amount_paise) REFERENCES payments(id,order_id,amount_paise)
);
CREATE INDEX open_refunds ON refunds(created_at) WHERE status <> 'PROCESSED';
