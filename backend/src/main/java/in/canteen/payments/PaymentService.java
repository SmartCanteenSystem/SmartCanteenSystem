package in.canteen.payments;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
class PaymentService {
    record Checkout(String key, String providerOrder, long amount, String currency) {}
    record Attempt(UUID id, UUID order, long owner, long amount, String providerOrder,
                   String providerPayment, String status) {}
    private final Razorpay gateway;
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final String checkoutSecret;
    private final String webhookSecret;

    PaymentService(Razorpay gateway, JdbcTemplate db, ObjectMapper json,
                   @Value("${RAZORPAY_KEY_SECRET:}") String checkoutSecret,
                   @Value("${RAZORPAY_WEBHOOK_SECRET:}") String webhookSecret) {
        this.gateway=gateway;
        this.db=db;
        this.json=json;
        this.checkoutSecret=checkoutSecret;
        this.webhookSecret=webhookSecret;
    }

    Checkout start(long owner, UUID id) {
        String key=gateway.publicKey();
        var amount = db.query("""
            select total,status,payment_status,payment_method from orders where id=? and user_id=? for update
            """,(rs,n)->{
                if ((rs.getString(4)!=null && !"RAZORPAY".equals(rs.getString(4))) || !"AWAITING_PAYMENT".equals(rs.getString(2)) || !"PENDING".equals(rs.getString(3)))
                    throw new ResponseStatusException(HttpStatus.CONFLICT);
                return rs.getBigDecimal(1).movePointRight(2).longValueExact();
            },id,owner).stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (amount < 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        var pending = db.queryForList("""
            select provider_order from payments where order_id=? and method='RAZORPAY' and status='PENDING'
            """,String.class,id);
        if (!pending.isEmpty()) return new Checkout(key,pending.getFirst(),amount,"INR");

        // One reusable provider order per checkout. No client-supplied amount.
        UUID payment=UUID.randomUUID();
        String provider=gateway.create(id.toString(),amount);
        db.update("""
            insert into payments(id,order_id,method,amount_paise,currency,status,provider_order)
            values (?,?,'RAZORPAY',?,'INR','PENDING',?)
            """,payment,id,amount,provider);
        db.update("update orders set payment_method='RAZORPAY' where id=?",id);
        return new Checkout(key,provider,amount,"INR");
    }

    String mode() { return gateway.mode(); }

    String checkOwn(long owner, UUID order) {
        String status=db.queryForList("""
            select payment_status from orders
            where id=? and user_id=? and payment_method='RAZORPAY' for update
            """,String.class,order,owner).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        if ("VERIFIED".equals(status)) return "VERIFIED";
        if (!"PENDING".equals(status)) return "NOT_ELIGIBLE";
        if (db.queryForObject("""
            select exists(select 1 from audit_logs where actor_id=? and target_id=?
              and action='RECONCILE' and happened_at>now()-interval '30 seconds')
            """,Boolean.class,owner,order.toString())) return "WAIT";
        return reconcile(owner,order);
    }

    // Lookup only. A retry never creates a provider order or initiates capture.
    String reconcile(long actor,UUID order) {
        String provider=db.queryForList("""
            select p.provider_order from payments p join orders o on o.id=p.order_id
            where p.order_id=? and p.method='RAZORPAY' and p.status='PENDING'
              and o.payment_status='PENDING' and o.status='AWAITING_PAYMENT'
              and p.created_at<=now()-interval '2 minutes'
            """,String.class,order).stream().findFirst().orElse(null);
        if(provider==null) return "NOT_ELIGIBLE";
        var saved=attempt(provider);
        String candidate=null;
        for(var row:gateway.orderPayments(provider)) {
            if(!"captured".equals(row.path("status").asText())) continue;
            if(candidate!=null || !provider.equals(row.path("order_id").asText())
                    || !row.path("id").asText().matches("pay_[A-Za-z0-9]{1,75}"))
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            candidate=row.get("id").asText();
        }
        if(candidate!=null) confirm(saved,candidate);
        String result=candidate==null?"PENDING":"VERIFIED";
        db.update("insert into audit_logs(actor_id,action,target_type,target_id,result) values(?,'RECONCILE','ORDER',?,?)",
            actor,order.toString(),result);
        return result;
    }

    private Attempt attempt(String providerOrder) {
        return db.query("""
            select p.id,p.order_id,o.user_id,p.amount_paise,p.provider_order,p.provider_payment,p.status
            from payments p join orders o on o.id=p.order_id
            where p.provider_order=? and p.method='RAZORPAY' and p.currency='INR'
            """,(rs,n)->new Attempt(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),rs.getLong(3),
                rs.getLong(4),rs.getString(5),rs.getString(6),rs.getString(7)),providerOrder)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private static void verify(byte[] message, String signature, String secret) {
        if (secret.isBlank() || signature==null || !signature.matches("[a-fA-F0-9]{64}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            var mac=Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
            if (!MessageDigest.isEqual(mac.doFinal(message),HexFormat.of().parseHex(signature)))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Cannot authenticate provider event",ex);
        }
    }

    void callback(long owner,UUID order,String providerOrder,String payment,String signature) {
        gateway.publicKey();
        var saved=attempt(providerOrder);
        if (saved.owner!=owner || !saved.order.equals(order))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        verify((saved.providerOrder+"|"+payment).getBytes(StandardCharsets.UTF_8),signature,checkoutSecret);
        confirm(saved,payment);
    }

    void webhook(byte[] payload,String signature,String eventId) {
        gateway.publicKey();
        verify(payload,signature,webhookSecret);
        if (payload.length>262144 || eventId.isBlank() || eventId.length()>160) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        JsonNode event;
        try { event=json.readTree(payload); }
        catch (IOException ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST); }
        String type=event.path("event").asText();
        if (!Set.of("payment.captured","payment.failed","order.paid").contains(type)) return;
        var entity=event.at("/payload/payment/entity");
        var saved=attempt(entity.path("order_id").asText());
        String payment=entity.path("id").asText();
        if (!payment.matches("pay_[A-Za-z0-9]{1,75}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        int inserted=db.update("""
            insert into payment_events(event_id,payment_id,provider_payment,event_type) values (?,?,?,?)
            on conflict do nothing
            """,eventId,saved.id,payment,type);
        // A failed checkout attempt may be retried against the same provider order.
        if (inserted==0 || type.equals("payment.failed")) return;
        confirm(saved,payment);
    }

    private void confirm(Attempt saved,String payment) {
        if (Set.of("VERIFIED","REFUNDED").contains(saved.status) && payment.equals(saved.providerPayment)) return;
        var facts=gateway.fetch(payment);
        if (!payment.equals(facts.path("id").asText()) ||
            !saved.providerOrder.equals(facts.path("order_id").asText()) ||
            !facts.path("amount").isIntegralNumber() || saved.amount!=facts.path("amount").asLong() ||
            !"INR".equals(facts.path("currency").asText()) ||
            !"captured".equals(facts.path("status").asText()) || !facts.path("captured").isBoolean() || !facts.path("captured").asBoolean() ||
            !facts.path("amount_refunded").isIntegralNumber() || facts.path("amount_refunded").asLong(-1)!=0)
            throw new ResponseStatusException(HttpStatus.CONFLICT);

        int changed=db.update("""
            update orders set status='PAID',payment_status='VERIFIED'
            where id=? and payment_method='RAZORPAY' and payment_status='PENDING'
              and status='AWAITING_PAYMENT' and total*100=?
            """,saved.order,saved.amount);
        if (changed==0) {
            var current=attempt(saved.providerOrder);
            if (Set.of("VERIFIED","REFUNDED").contains(current.status) && payment.equals(current.providerPayment)) return;
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        if (db.update("""
            update payments set status='VERIFIED',provider_payment=?,verified_at=now()
             where id=? and status='PENDING'
            """,payment,saved.id)!=1) throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("""
            insert into order_status_history(order_id,previous_status,status,actor_id)
            values (?,'AWAITING_PAYMENT','PAID',?)
            """,saved.order,saved.owner);
    }
}
