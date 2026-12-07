-- Menu items with price and availability for customer browse and admin CRUD.
CREATE TABLE menu_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id     UUID NOT NULL,
    name            VARCHAR(120) NOT NULL,
    description     VARCHAR(500),
    price           NUMERIC(10, 2) NOT NULL,
    is_available    BOOLEAN NOT NULL DEFAULT TRUE,
    image_url       VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT menu_items_category_fk
        FOREIGN KEY (category_id) REFERENCES categories (id),
    CONSTRAINT menu_items_name_not_blank CHECK (LENGTH(TRIM(name)) > 0),
    CONSTRAINT menu_items_price_positive CHECK (price >= 0)
);

CREATE INDEX idx_menu_items_category_id ON menu_items (category_id);
CREATE INDEX idx_menu_items_available ON menu_items (is_available);
CREATE INDEX idx_menu_items_name ON menu_items (LOWER(name));
