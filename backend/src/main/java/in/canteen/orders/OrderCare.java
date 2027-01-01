package in.canteen.orders;

import in.canteen.payments.Razorpay;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
class OrderCare {
    record Refund(UUID id, UUID orderId, String method, long paise, String status, String evidence,
                  Instant createdAt, Instant updatedAt, Instant requestedAt) {}
    record Options(boolean allowed, String reason, Refund refund) {}
    private record State(String stage,String payment,String method) {}
    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    private final Razorpay gateway;

    OrderCare(JdbcTemplate db, TransactionTemplate tx, Razorpay gateway) {
        this.db=db;
        this.tx=tx;
        this.gateway=gateway;
    }

    private State state(UUID order,Long owner,boolean lock) {
        return db.query("""
            select status,payment_status,payment_method from orders
            where id=? and (?::bigint is null or user_id=?)
            """+(lock?" for update":""),(rs,n)->new State(rs.getString(1),rs.getString(2),rs.getString(3)),order,owner,owner)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND));
    }

    private boolean unpaid(State s) {
        return s.stage.equals("AWAITING_PAYMENT") && s.payment.equals("PENDING") && s.method==null;
    }

    private boolean paid(State s) {
        return Set.of("PAID","ACCEPTED").contains(s.stage) && s.payment.equals("VERIFIED");
    }

    private List<Refund> refunds(String filter,Object... params) {
        return db.query("""
            select r.id,r.order_id,p.method,r.amount_paise,r.status,r.evidence,r.created_at,r.updated_at,r.requested_at
            from refunds r join payments p on p.id=r.payment_id
            """+filter,(rs,n)->new Refund(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),rs.getString(3),
                rs.getLong(4),rs.getString(5),rs.getString(6),rs.getTimestamp(7).toInstant(),
                rs.getTimestamp(8).toInstant(),Checkout.instant(rs,"requested_at")),params);
    }

    @Transactional(readOnly=true)
    Options options(long owner,UUID id) {
        var s=state(id,owner,false);
        String reason=unpaid(s)?"Cancel before choosing a payment method. No money will be taken."
            :paid(s)?"Only staff can cancel a paid order. Contact the counter before preparation starts."
            :s.stage.equals("CANCELLED")?"Order cancelled."
            :s.stage.equals("AWAITING_PAYMENT")?"Payment started. Check with the counter before cancelling."
            :"The cancellation window has closed.";
        return new Options(unpaid(s),reason,s.stage.equals("CANCELLED")?refunds("where r.order_id=?",id).stream().findFirst().orElse(null):null);
    }

    @Transactional
    void cancel(long actor,UUID id,boolean staff) {
        var s=state(id,staff?null:actor,true);
        if(s.stage.equals("CANCELLED"))return;
        if(staff?!paid(s):!unpaid(s))throw new ResponseStatusException(CONFLICT);
        if(staff && db.update("""
            insert into refunds(id,order_id,payment_id,amount_paise,created_by)
            select ?,o.id,p.id,p.amount_paise,? from orders o join payments p on p.order_id=o.id
            where o.id=? and p.status='VERIFIED' and p.method=o.payment_method and p.amount_paise=o.total*100
            """,UUID.randomUUID(),actor,id)!=1)throw new ResponseStatusException(CONFLICT);
        db.update("update orders set status='CANCELLED' where id=?",id);
        db.update("insert into order_status_history(order_id,previous_status,status,actor_id) values (?,?,'CANCELLED',?)",
            id,s.stage,actor);
    }

    // The customer may request attention only for an existing, staff-authorized obligation.
    // Never alter the amount, payment status or provider settlement on this path.
    @Transactional
    void requestRefund(long owner,UUID order) {
        var stage=db.query("select status from orders where id=? and user_id=?",
            (rs,n)->rs.getString(1),order,owner).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        if(!stage.equals("CANCELLED"))throw new ResponseStatusException(CONFLICT);
        int changed=db.update("""
            update refunds set requested_at=coalesce(requested_at,now())
            where order_id=? and status<>'PROCESSED' and requested_at is null
            """,order);
        if(changed==0 && refunds("where r.order_id=?",order).isEmpty())
            throw new ResponseStatusException(CONFLICT);
    }

    List<Refund> queue() {
        return refunds("where r.status<>'PROCESSED' order by r.requested_at nulls last,r.created_at,r.id");
    }

    private Refund lock(UUID id) {
        return refunds("where r.id=? for update of r",id).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(NOT_FOUND));
    }

    private void processed(Refund r,long actor,String evidence) {
        if(db.update("""
            update orders set payment_status='REFUNDED' where id=? and status='CANCELLED'
            and payment_status='VERIFIED' and total*100=?
            """,r.orderId,r.paise)!=1)throw new ResponseStatusException(CONFLICT);
        if(db.update("update payments set status='REFUNDED' where order_id=? and status='VERIFIED'",r.orderId)!=1)
            throw new ResponseStatusException(CONFLICT);
        try {
            db.update("update refunds set status='PROCESSED',handled_by=?,evidence=?,updated_at=now() where id=?",
                actor,evidence,r.id);
        } catch(org.springframework.dao.DuplicateKeyException e) {
            throw new ResponseStatusException(CONFLICT);
        }
    }

    @Transactional
    void manual(long staff,UUID id,String reference) {
        var r=lock(id);
        if(r.method.equals("RAZORPAY"))throw new ResponseStatusException(CONFLICT);
        String evidence=reference.strip().toUpperCase(Locale.ROOT);
        if(!evidence.matches(r.method.equals("UPI")?"[0-9]{12}":"[A-Z0-9][A-Z0-9/-]{2,39}"))
            throw new ResponseStatusException(BAD_REQUEST);
        if(r.status.equals("PROCESSED")&&evidence.equals(r.evidence))return;
        if(!r.status.equals("DUE") || (r.method.equals("UPI")&&Boolean.TRUE.equals(db.queryForObject(
            "select exists(select 1 from payments where upi_reference=?)",Boolean.class,evidence))))
            throw new ResponseStatusException(CONFLICT);
        processed(r,staff,evidence);
    }

    // Commit the reservation before network I/O. A timeout may have succeeded remotely.
    // Recovery accepts only a matching provider lookup and never replays a POST.
    void reconcile(long staff,UUID id,String external) {
        gateway.publicKey();
        var r=tx.execute(status->{
            var current=lock(id);
            if(!current.method.equals("RAZORPAY"))throw new ResponseStatusException(CONFLICT);
            if(current.status.equals("DUE")){
                if(external!=null)throw new ResponseStatusException(BAD_REQUEST);
                db.update("update refunds set status='SUBMITTED',handled_by=?,updated_at=now() where id=?",staff,id);
            } else if(current.status.equals("SUBMITTED") && external==null)throw new ResponseStatusException(CONFLICT);
            return current;
        });
        if(r.status.equals("PROCESSED"))return;
        String payment=db.queryForObject("select provider_payment from payments where order_id=? and method='RAZORPAY' and status='VERIFIED'",String.class,r.orderId);
        String lookup=r.evidence!=null?r.evidence:external;
        var facts=gateway.refund(payment,id.toString(),r.paise,lookup);
        String ref=facts.path("id").asText();
        if(!ref.matches("rfnd_[A-Za-z0-9]{1,59}") || (lookup!=null&&!ref.equals(lookup)) ||
            !payment.equals(facts.path("payment_id").asText()) || !id.toString().equals(facts.path("receipt").asText()) ||
            !"INR".equals(facts.path("currency").asText()) || !facts.path("amount").isIntegralNumber() ||
            facts.path("amount").asLong()!=r.paise)throw new ResponseStatusException(BAD_GATEWAY);
        String next=switch(facts.path("status").asText()){
            case "processed" -> "PROCESSED";
            case "failed" -> "FAILED";
            case "pending" -> "PENDING";
            default -> throw new ResponseStatusException(BAD_GATEWAY);
        };
        tx.executeWithoutResult(status->{
            var current=lock(id);
            if(current.status.equals("PROCESSED"))return;
            if(current.evidence!=null&&!current.evidence.equals(ref))throw new ResponseStatusException(CONFLICT);
            if(next.equals("PROCESSED"))processed(current,staff,ref);
            else db.update("update refunds set status=?,evidence=?,handled_by=?,updated_at=now() where id=?",next,ref,staff,id);
        });
    }
}
