CREATE TABLE carts (
    user_id bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0)
);
CREATE TABLE cart_items (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES carts(user_id) ON DELETE CASCADE,
    item_id bigint REFERENCES menu_items(id) ON DELETE SET NULL,
    saved_name varchar(100) NOT NULL,
    saved_price numeric(8,2) NOT NULL CHECK (saved_price > 0),
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
    UNIQUE (user_id, item_id)
);
CREATE INDEX cart_dish ON cart_items(item_id);
