ALTER TABLE menu_items ADD COLUMN prep_minutes integer NOT NULL DEFAULT 10 CHECK (prep_minutes BETWEEN 1 AND 60);
ALTER TABLE order_items ADD COLUMN prep_minutes integer NOT NULL DEFAULT 10 CHECK (prep_minutes BETWEEN 1 AND 60);

-- Preserve the estimates previously displayed by the menu.
UPDATE menu_items SET prep_minutes = (ARRAY[5,5,12,9,7,4,4,2,12,10,7,6,15,8,5,9,10,5,12,15,5,5,7,10,15,12,15,12,12,10,10,5,5,3,4,3,3,5,6,4])[id::integer] WHERE id BETWEEN 1 AND 40;
UPDATE order_items oi SET prep_minutes = m.prep_minutes FROM menu_items m WHERE oi.menu_item_id = m.id;
