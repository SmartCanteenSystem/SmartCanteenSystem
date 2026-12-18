ALTER TABLE orders ADD COLUMN payment_method varchar(12)
    CHECK (payment_method IN ('RAZORPAY','UPI','CASH'));
ALTER TABLE orders ADD CONSTRAINT verified_method_required
    CHECK (payment_status <> 'VERIFIED' OR payment_method IS NOT NULL);
CREATE INDEX kitchen_queue ON orders(created_at,id)
    WHERE payment_status='VERIFIED' AND status IN ('PAID','ACCEPTED','PREPARING');
