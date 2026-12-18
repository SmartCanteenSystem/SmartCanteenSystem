CREATE TABLE orders (
    id uuid PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users(id),
    request_id uuid NOT NULL,
    review_id char(64) NOT NULL,
    total numeric(14,2) NOT NULL CHECK (total > 0),
    status varchar(32) NOT NULL DEFAULT 'AWAITING_PAYMENT'
        CHECK (status IN ('AWAITING_PAYMENT','PAID','ACCEPTED','PREPARING','READY','COLLECTED','CANCELLED')),
    payment_status varchar(16) NOT NULL DEFAULT 'PENDING'
        CHECK (payment_status IN ('PENDING','VERIFIED','FAILED','REFUNDED')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id,request_id),
    CHECK (status NOT IN ('PAID','ACCEPTED','PREPARING','READY') OR payment_status='VERIFIED')
);
CREATE INDEX customer_orders ON orders(user_id,created_at DESC,id);

CREATE TABLE order_items (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders(id),
    menu_item_id bigint REFERENCES menu_items(id) ON DELETE SET NULL,
    name varchar(100) NOT NULL,
    unit_price numeric(8,2) NOT NULL CHECK(unit_price > 0),
    quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 20)
);
CREATE INDEX order_lines ON order_items(order_id,id);
CREATE INDEX order_dish ON order_items(menu_item_id);

CREATE TABLE order_status_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders(id),
    previous_status varchar(32),
    status varchar(32) NOT NULL,
    actor_id bigint NOT NULL REFERENCES users(id),
    changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_transitions ON order_status_history(order_id,id);
