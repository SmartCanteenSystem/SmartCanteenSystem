CREATE TABLE audit_logs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    happened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    actor_id bigint,
    action varchar(48) NOT NULL CHECK (action ~ '^[A-Z_]+$'),
    target_type varchar(16) NOT NULL CHECK (target_type IN ('ACCOUNT','ORDER','CATEGORY','ITEM')),
    target_id varchar(36) NOT NULL CHECK (target_id ~ '^([0-9]+|[0-9a-f-]{36})$'),
    result varchar(24) NOT NULL CHECK (result ~ '^[A-Z_]+$')
);
CREATE INDEX audit_by_target ON audit_logs(target_id,id DESC);
CREATE INDEX audit_by_actor ON audit_logs(actor_id,id DESC);
CREATE INDEX audit_by_action ON audit_logs(action,id DESC);

CREATE FUNCTION protect_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Audit history is append only';
END $$;
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION protect_audit();

CREATE TABLE revoked_sessions (
    session_id uuid PRIMARY KEY,
    expires_at timestamptz NOT NULL
);
CREATE INDEX revoked_expiry ON revoked_sessions(expires_at);

-- Business changes and their audit rows commit or roll back together.
CREATE FUNCTION record_operation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    actor bigint;
    target uuid;
    event_name text;
    outcome text := 'SUCCESS';
BEGIN
    IF TG_TABLE_NAME='users' THEN
        INSERT INTO audit_logs(actor_id,action,target_type,target_id,result)
        VALUES (CASE WHEN TG_OP='UPDATE' OR NEW.role IN ('ADMIN','STAFF') THEN NULL ELSE NEW.id END,
            CASE WHEN TG_OP='UPDATE' THEN 'PASSWORD_CHANGED'
                 WHEN NEW.role IN ('ADMIN','STAFF') THEN 'PROVISION_' || NEW.role
                 ELSE 'REGISTER' END,'ACCOUNT',NEW.id::text,outcome);
        RETURN NEW;
    ELSIF TG_TABLE_NAME='order_status_history' THEN
        actor := NEW.actor_id;
        target := NEW.order_id;
        event_name := CASE WHEN NEW.status='COLLECTED' THEN 'PICKUP_COLLECTED' ELSE 'ORDER_STATUS' END;
        outcome := NEW.status;
    ELSIF TG_TABLE_NAME='payments' THEN
        target := NEW.order_id;
        IF NEW.method='CASH' AND NEW.status='VERIFIED' THEN
            SELECT user_id INTO actor FROM orders WHERE id=target;
        ELSE
            actor := NEW.reviewed_by;
        END IF;
        event_name := 'PAYMENT_' || NEW.method;
        outcome := NEW.status;
    ELSIF TG_TABLE_NAME='verification_otps' THEN
        SELECT order_id INTO target FROM payments WHERE id=NEW.payment_id;
        actor := NEW.staff_id;
        event_name := 'CASH_CODE_ISSUED';
    ELSIF TG_TABLE_NAME='refunds' THEN
        actor := coalesce(NEW.handled_by,NEW.created_by);
        target := NEW.order_id;
        event_name := 'REFUND';
        outcome := NEW.status;
    END IF;
    INSERT INTO audit_logs(actor_id,action,target_type,target_id,result)
        VALUES(actor,event_name,'ORDER',target::text,outcome);
    RETURN NEW;
END $$;
CREATE TRIGGER account_created AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION record_operation();
CREATE TRIGGER credential_changed AFTER UPDATE OF password_hash ON users FOR EACH ROW
    WHEN (OLD.password_hash IS DISTINCT FROM NEW.password_hash) EXECUTE FUNCTION record_operation();
CREATE TRIGGER order_changed AFTER INSERT ON order_status_history FOR EACH ROW EXECUTE FUNCTION record_operation();
CREATE TRIGGER payment_decision AFTER UPDATE OF status ON payments FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION record_operation();
CREATE TRIGGER cash_code AFTER INSERT OR UPDATE OF issued_at ON verification_otps FOR EACH ROW EXECUTE FUNCTION record_operation();
CREATE TRIGGER refund_created AFTER INSERT ON refunds FOR EACH ROW EXECUTE FUNCTION record_operation();
CREATE TRIGGER refund_changed AFTER UPDATE OF status ON refunds FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION record_operation();
