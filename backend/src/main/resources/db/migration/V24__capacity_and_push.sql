ALTER TABLE kitchen_service ADD COLUMN capacity integer NOT NULL DEFAULT 20 CHECK(capacity BETWEEN 1 AND 500);
CREATE INDEX service_window ON orders ((coalesce(pickup_at,created_at))) WHERE status <> 'CANCELLED';

CREATE TABLE push_identity (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  jwk text NOT NULL
);
CREATE TABLE push_devices (
  session_id uuid PRIMARY KEY REFERENCES device_sessions(id) ON DELETE CASCADE,
  endpoint text UNIQUE NOT NULL,
  dh text NOT NULL,
  auth text NOT NULL
);
CREATE TABLE push_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES push_devices(session_id) ON DELETE CASCADE,
  ticket uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  due timestamptz NOT NULL DEFAULT now(),
  expires timestamptz NOT NULL DEFAULT now()+interval '10 minutes'
);
CREATE INDEX push_due ON push_queue(due);
CREATE FUNCTION queue_canteen_alert() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ticket_id uuid;
BEGIN
  IF TG_TABLE_NAME='orders' THEN ticket_id:=NEW.id;
  ELSE ticket_id:=NEW.order_id;
  END IF;
  INSERT INTO push_queue(session_id,ticket,event)
    SELECT p.session_id,o.id,NEW.status FROM orders o
    JOIN device_sessions d ON d.user_id=o.user_id AND d.valid_until>now()
    JOIN push_devices p ON p.session_id=d.id WHERE o.id=ticket_id;
  RETURN NEW;
END $$;
CREATE TRIGGER push_ready AFTER UPDATE OF status ON orders FOR EACH ROW
 WHEN (NEW.status='READY' AND OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION queue_canteen_alert();
CREATE TRIGGER push_refund_start AFTER INSERT ON refunds FOR EACH ROW EXECUTE FUNCTION queue_canteen_alert();
CREATE TRIGGER push_refund_status AFTER UPDATE OF status ON refunds FOR EACH ROW
 WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION queue_canteen_alert();
