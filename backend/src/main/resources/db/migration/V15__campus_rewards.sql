ALTER TABLE orders ADD COLUMN coupon varchar(16) CHECK (coupon = 'CAMPUS10');
ALTER TABLE order_items ADD COLUMN stars smallint CHECK (stars BETWEEN 1 AND 5);
CREATE INDEX customer_rewards ON orders(user_id,status) WHERE coupon IS NOT NULL OR status='COLLECTED';
