ALTER TABLE refunds ADD COLUMN requested_at timestamptz;
CREATE INDEX refunds_attention ON refunds(requested_at,created_at,id) WHERE status <> 'PROCESSED';
CREATE INDEX kitchen_ready_board ON orders(created_at,id)
    WHERE payment_status='VERIFIED' AND status='READY';
