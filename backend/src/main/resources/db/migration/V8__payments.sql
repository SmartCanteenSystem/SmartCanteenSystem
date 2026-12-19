CREATE TABLE payments (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders(id),
    method varchar(12) NOT NULL CHECK (method IN ('RAZORPAY','UPI','CASH')),
    amount_paise bigint NOT NULL CHECK (amount_paise > 0),
    currency char(3) NOT NULL CHECK (currency='INR'),
    status varchar(16) NOT NULL CHECK (status IN ('PENDING','VERIFIED','FAILED','REFUNDED')),
    provider_order varchar(80) UNIQUE,
    provider_payment varchar(80) UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    verified_at timestamptz,
    CHECK (method<>'RAZORPAY' OR provider_order IS NOT NULL),
    CHECK (status<>'VERIFIED' OR (verified_at IS NOT NULL AND
        (method<>'RAZORPAY' OR provider_payment IS NOT NULL)))
);
CREATE UNIQUE INDEX active_payment ON payments(order_id) WHERE status IN ('PENDING','VERIFIED');
CREATE INDEX payment_history ON payments(order_id,created_at);
CREATE TABLE payment_events (
    event_id varchar(160) PRIMARY KEY,
    payment_id uuid NOT NULL REFERENCES payments(id),
    provider_payment varchar(80) NOT NULL,
    event_type varchar(40) NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now()
);
