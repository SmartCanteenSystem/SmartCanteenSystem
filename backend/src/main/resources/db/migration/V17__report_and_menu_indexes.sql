-- Category filters narrow the candidate set before literal substring matching.
CREATE INDEX menu_category_lookup ON menu_items(category_id,available,name,id);
-- Match the mixed sort direction of the history cursor, including timestamp ties.
CREATE INDEX customer_history ON orders(user_id,created_at DESC,id DESC);
DROP INDEX customer_orders;
-- Keep the active queue small even with many collected tickets.
CREATE INDEX kitchen_stage ON orders(status,created_at,id) INCLUDE (pickup_at)
  WHERE payment_status='VERIFIED' AND status IN ('PAID','ACCEPTED','PREPARING');
CREATE INDEX sales_verified ON payments(verified_at,method) INCLUDE(amount_paise,order_id)
  WHERE status IN ('VERIFIED','REFUNDED');
CREATE INDEX sales_returns ON refunds(updated_at) INCLUDE(payment_id,amount_paise)
  WHERE status='PROCESSED';
CREATE INDEX placed_window ON orders(created_at);
