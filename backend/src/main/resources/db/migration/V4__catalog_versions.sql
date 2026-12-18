-- V3 is reserved for the optional demo catalog.
ALTER TABLE categories ADD COLUMN version bigint NOT NULL DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN version bigint NOT NULL DEFAULT 0;
