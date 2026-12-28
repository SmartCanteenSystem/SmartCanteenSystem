package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api")
@Transactional
class Pickup {
    private static final String ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random=new SecureRandom();
    private final JdbcTemplate db;
    private final Checkout checkout;

    Pickup(JdbcTemplate db, Checkout checkout) {
        this.db=db;
        this.checkout=checkout;
    }

    record Code(@NotNull @Pattern(regexp="[A-HJ-NP-Z2-9]{16}") String code) {}
    record Pass(String code,Instant expiresAt) {}
    record Ticket(UUID id,String customerName,List<Kitchen.Portion> lines) {}
    record Receipt(Checkout.Summary summary,List<Checkout.Line> lines,
                   Instant paidAt,BigDecimal paid,BigDecimal refunded,BigDecimal net) {}

    private byte[] digest(String code) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.US_ASCII));
        } catch(NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @PostMapping("/orders/{id}/pickup")
    Pass issue(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id) {
        var eligible=db.query("""
            select status='READY' and payment_status='VERIFIED'
            from orders where id=? and user_id=? for update
            """,(rs,n)->rs.getBoolean(1),id,Long.parseLong(jwt.getSubject()))
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        if(!eligible)throw new ResponseStatusException(CONFLICT);
        var value=new StringBuilder();
        for(int i=0;i<16;i++)value.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        String code=value.toString();
        var expiry=db.query("""
            insert into pickup_qr(order_id,token_hash,issued_at,expires_at)
            values (?,?,clock_timestamp(),clock_timestamp()+interval '5 minutes')
            on conflict(order_id) do update set token_hash=excluded.token_hash,
              issued_at=excluded.issued_at,expires_at=excluded.expires_at
            where pickup_qr.consumed_at is null returning expires_at
            """,(rs,n)->rs.getTimestamp(1).toInstant(),id,digest(code));
        if(expiry.isEmpty())throw new ResponseStatusException(CONFLICT);
        return new Pass(code,expiry.getFirst());
    }

    private Ticket validate(String code) {
        byte[] hash=digest(code);
        // Always lock the order before the pass, as on replacement and revocation.
        UUID id=db.query("""
            select o.id from orders o join pickup_qr q on q.order_id=o.id
            where q.token_hash=? for update of o
            """,(rs,n)->rs.getObject(1,UUID.class),hash).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        String customerName = db.query("""
            select q.consumed_at is not null, q.expires_at<=clock_timestamp(),
                   o.status='READY' and o.payment_status='VERIFIED',u.full_name
            from pickup_qr q join orders o on o.id=q.order_id join users u on u.id=o.user_id
            where q.order_id=? and q.token_hash=? for update of q
            """,rs->{
                if(!rs.next())throw new ResponseStatusException(NOT_FOUND);
                if(rs.getBoolean(1))throw new ResponseStatusException(CONFLICT);
                if(rs.getBoolean(2))throw new ResponseStatusException(GONE);
                if(!rs.getBoolean(3))throw new ResponseStatusException(UNPROCESSABLE_ENTITY);
                return rs.getString(4);
            },id,hash);
        return new Ticket(id,customerName,db.query("select name,quantity,prep_minutes from order_items where order_id=? order by id",
            (rs,n)->new Kitchen.Portion(rs.getString(1),rs.getInt(2),rs.getInt(3)),id));
    }

    @PostMapping("/kitchen/pickup/check")
    Ticket check(@RequestBody @Valid Code input) { return validate(input.code); }

    @PostMapping("/kitchen/pickup/collect")
    Ticket collect(@AuthenticationPrincipal Jwt actor,@RequestBody @Valid Code input) {
        var ticket=validate(input.code);
        long staff=Long.parseLong(actor.getSubject());
        if(db.update("""
            update pickup_qr set consumed_at=statement_timestamp(),collected_by=?
            where order_id=? and consumed_at is null and expires_at>statement_timestamp()
            """,staff,ticket.id)!=1)throw new ResponseStatusException(GONE);
        if(db.update("""
            update orders set status='COLLECTED' where id=? and status='READY' and payment_status='VERIFIED'
            """,ticket.id)!=1)throw new ResponseStatusException(CONFLICT);
        db.update("""
            insert into order_status_history(order_id,previous_status,status,actor_id)
            values (?,'READY','COLLECTED',?)
            """,ticket.id,staff);
        return ticket;
    }

    @GetMapping("/orders/{id}/receipt")
    Receipt receipt(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id) {
        long owner=Long.parseLong(jwt.getSubject());
        db.queryForList("select id from orders where id=? and user_id=? for share",UUID.class,id,owner);
        var order=checkout.find(owner,id);
        var summary=order.summary();
        if(!Set.of("VERIFIED","REFUNDED").contains(summary.paymentStatus()))
            throw new ResponseStatusException(CONFLICT);
        var paidAt=order.history().stream().filter(h->h.status().equals("PAID"))
            .map(Checkout.Milestone::at).findFirst().orElseThrow(()->new ResponseStatusException(CONFLICT));
        var refunded="REFUNDED".equals(summary.paymentStatus())?summary.total():BigDecimal.ZERO;
        return new Receipt(summary,order.lines(),paidAt,summary.total(),refunded,summary.total().subtract(refunded));
    }
}
