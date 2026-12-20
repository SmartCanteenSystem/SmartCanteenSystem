-- Only run on the temporary restored database. All fixture writes roll back.
BEGIN;
DO $$ BEGIN
  IF current_database() !~ '^rehearsal_[a-f0-9]{16}$' THEN
    RAISE EXCEPTION 'Isolated rehearsal database required';
  END IF;
END $$;
SET LOCAL timezone='Asia/Kolkata';
INSERT INTO categories(id,name) SELECT 100000+n,'Sample group '||n FROM generate_series(1,100) n;
INSERT INTO menu_items(id,category_id,name,description,price,available)
SELECT 100000+n,100001+(n%100),'Sample dish '||n,'Campus lunch',50,(n%1000)>=100
FROM generate_series(1,10000) n;
INSERT INTO users(id,email,password_hash,role)
SELECT 100000+n,'sample'||n||'@example.invalid','disabled','STUDENT' FROM generate_series(1,500) n;
INSERT INTO orders(id,user_id,request_id,review_id,total,status,payment_method,payment_status,created_at)
SELECT gen_random_uuid(),100001+(n%500),gen_random_uuid(),repeat('a',64),50,
       CASE WHEN n<=20 THEN 'PAID' WHEN n<=200 THEN 'PREPARING' ELSE 'COLLECTED' END,
       'CASH','VERIFIED',timestamptz '2035-01-01 00:00:00+05:30'+n*interval '5 minutes'
FROM generate_series(1,30000) n;
INSERT INTO order_items(order_id,menu_item_id,name,unit_price,quantity)
SELECT id,100001,'Sample dish 1',50,1 FROM orders WHERE user_id>100000;
INSERT INTO payments(id,order_id,method,amount_paise,currency,status,verified_at)
SELECT gen_random_uuid(),id,'CASH',5000,'INR','VERIFIED',created_at FROM orders WHERE user_id>100000;
ANALYZE menu_items;
ANALYZE orders;
ANALYZE order_items;
ANALYZE payments;
CREATE TEMP VIEW catalog_run AS
 SELECT id FROM menu_items WHERE category_id=100001 AND NOT available
 AND (position('lunch' in lower(name))>0 OR position('lunch' in lower(description))>0)
 ORDER BY name,id;
CREATE TEMP VIEW queue_run AS
 SELECT o.id,i.name,i.quantity FROM orders o JOIN order_items i ON i.order_id=o.id
 WHERE o.payment_status='VERIFIED' AND o.status IN ('PAID','ACCEPTED','PREPARING') AND o.status='PAID'
 ORDER BY coalesce(o.pickup_at-interval '15 minutes',o.created_at),o.created_at,o.id,i.id;
CREATE TEMP VIEW history_run AS
 SELECT o.id,(SELECT sum(quantity) FROM order_items WHERE order_id=o.id) AS quantity
 FROM orders o WHERE user_id=100001 AND (created_at,id)<(timestamptz '2035-04-01','00000000-0000-0000-0000-000000000000'::uuid)
 ORDER BY created_at DESC,id DESC LIMIT 10;
CREATE TEMP VIEW sales_run AS
 SELECT (verified_at at time zone 'Asia/Kolkata')::date AS day,method,sum(amount_paise) AS gross
 FROM payments WHERE status IN ('VERIFIED','REFUNDED')
 AND verified_at>='2035-01-02' AND verified_at<'2035-01-03' GROUP BY 1,2 ORDER BY 1,2;
CREATE TEMP VIEW signatures AS
 SELECT (SELECT jsonb_agg(c) FROM catalog_run c) AS catalog,
        (SELECT jsonb_agg(q) FROM queue_run q) AS queue,
        (SELECT jsonb_agg(h) FROM history_run h) AS history,
        (SELECT jsonb_agg(s) FROM sales_run s) AS sales;
CREATE TEMP TABLE expected AS SELECT * FROM signatures;
DO $$ BEGIN
  IF (SELECT count(*) FROM catalog_run)<>10 OR (SELECT count(*) FROM queue_run)<>20
     OR (SELECT count(*) FROM history_run)<>10 OR (SELECT gross FROM sales_run) IS DISTINCT FROM 1440000
  THEN RAISE EXCEPTION 'Unexpected fixture totals'; END IF;
END $$;
SAVEPOINT tuned;
DROP INDEX menu_unavailable,customer_history,kitchen_stage,sales_verified,sales_returns,placed_window;
CREATE INDEX customer_orders ON orders(user_id,created_at DESC,id);
DO $$ BEGIN
  IF EXISTS(SELECT * FROM signatures EXCEPT SELECT * FROM expected)
  THEN RAISE EXCEPTION 'Query results changed'; END IF;
END $$;
\echo BEFORE_INDEXES
\ir plans.sql
ROLLBACK TO tuned;
\echo AFTER_INDEXES
\ir plans.sql
\echo Reconciled 10 out-of-stock matches, 20 paid orders, 10 history rows and 1440000 paise
ROLLBACK;
