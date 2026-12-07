-- Menu category catalog for browsing and administrator CRUD.
CREATE TABLE categories (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(80) NOT NULL,
    name_normalized VARCHAR(80) NOT NULL,
    description VARCHAR(255),
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT categories_name_normalized_unique UNIQUE (name_normalized),
    CONSTRAINT categories_name_not_blank CHECK (LENGTH(TRIM(name)) > 0)
);

CREATE INDEX idx_categories_sort_order ON categories (sort_order, name);
