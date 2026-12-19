package in.canteen.payments;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
class CounterService {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder encoder;
    private final SecureRandom random = new SecureRandom();
    CounterService(JdbcTemplate db, BCryptPasswordEncoder encoder) {
        this.db=db;
        this.encoder=encoder;
    }

    record Ticket(UUID id, UUID orderId, String method, long paise, String reference,
                  String status, String reason, Instant expiresAt, int attempts) {}
    record Issued(String code, Instant expiresAt) {}
    private static final String DETAILS = """
        select p.id,p.order_id,p.method,p.amount_paise,p.upi_reference,p.status,p.rejection,
               v.expires_at,coalesce(v.attempts,0) attempts
        from payments p join orders o on p.order_id=o.id
        left join verification_otps v on v.payment_id=p.id
        """;

    private List<Ticket> query(String suffix,Object... args) {
        return db.query(DETAILS+suffix,(rs,n)->new Ticket(
            rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),rs.getString(3),rs.getLong(4),
            rs.getString(5),rs.getString(6),rs.getString(7),
            rs.getTimestamp(8)==null?null:rs.getTimestamp(8).toInstant(),rs.getInt(9)),args);
    }

    List<Ticket> queue() {
        return query("""
            where p.method in ('CASH','UPI') and p.status='PENDING'
            and o.status='AWAITING_PAYMENT' and o.payment_status='PENDING'
            order by p.created_at
            """);
    }

    List<Ticket> latest(long owner,UUID order) {
        return query("where o.user_id=? and o.id=? order by p.created_at desc limit 1",owner,order);
    }

    void submit(long owner,UUID order,String method,String reference) {
        if (method.equals("UPI") ? reference==null || !reference.matches("[0-9]{12}") : reference!=null)
            throw new ResponseStatusException(BAD_REQUEST);
        long amount=db.query("""
            select total,status,payment_status,payment_method from orders where id=? and user_id=? for update
            """,(rs,n)->{
                if (!"AWAITING_PAYMENT".equals(rs.getString(2)) || !"PENDING".equals(rs.getString(3))
                    || rs.getString(4)!=null) throw new ResponseStatusException(CONFLICT);
                return rs.getBigDecimal(1).movePointRight(2).longValueExact();
            },order,owner).stream().findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        if(db.update("""
            insert into payments(id,order_id,method,amount_paise,currency,status,upi_reference)
            values (?,?,?,?,'INR','PENDING',?) on conflict do nothing
            """,UUID.randomUUID(),order,method,amount,reference)!=1) throw new ResponseStatusException(CONFLICT);
        db.update("update orders set payment_method=? where id=?",method,order);
    }

    private Ticket lock(UUID id,String method,Long owner) {
        var ticket=query("""
            where p.id=? and p.method=? and (?::bigint is null or o.user_id=?)
            for update of o,p
            """,id,method,owner,owner).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        if(!"PENDING".equals(ticket.status)) throw new ResponseStatusException(CONFLICT);
        return ticket;
    }

    void review(long staff,UUID id,boolean approved,String reason) {
        var ticket=lock(id,"UPI",null);
        if(approved) {
            settle(ticket,staff);
            return;
        }
        if(reason==null || reason.isBlank()) throw new ResponseStatusException(BAD_REQUEST);
        db.update("update payments set status='FAILED',rejection=?,reviewed_by=?,reviewed_at=now() where id=?",
            reason.trim(),staff,id);
        db.update("update orders set payment_method=null where id=? and status='AWAITING_PAYMENT'",ticket.orderId);
    }

    Issued issue(long staff,UUID id) {
        lock(id,"CASH",null);
        String code=String.valueOf(100000+random.nextInt(900000));
        var expiry=db.query("""
            insert into verification_otps(payment_id,staff_id,code_hash,expires_at)
            values (?,?,?,clock_timestamp()+interval '5 minutes')
            on conflict(payment_id) do update set staff_id=excluded.staff_id, code_hash=excluded.code_hash,
                issued_at=clock_timestamp(), expires_at=excluded.expires_at, attempts=0
            where verification_otps.consumed_at is null
                and verification_otps.issued_at<=clock_timestamp()-interval '60 seconds'
            returning expires_at
            """,(rs,n)->rs.getTimestamp(1).toInstant(),id,staff,encoder.encode(code));
        if(expiry.isEmpty()) throw new ResponseStatusException(TOO_MANY_REQUESTS);
        return new Issued(code,expiry.getFirst());
    }

    // Return a normal failure so Spring commits the failed attempt counter.
    boolean confirm(long owner, UUID id, String code) {
        var ticket=lock(id,"CASH",owner);
        var hashes=db.queryForList("""
            select code_hash from verification_otps where payment_id=? and purpose='CASH_RECEIPT'
            and attempts<5 and consumed_at is null and expires_at>clock_timestamp()
            """,String.class,id);
        if(hashes.isEmpty()) return false;
        if(!encoder.matches(code,hashes.getFirst())) {
            db.update("update verification_otps set attempts=attempts+1 where payment_id=?",id);
            return false;
        }
        var staff=db.queryForList("""
            update verification_otps set consumed_at=clock_timestamp()
            where payment_id=? and consumed_at is null and expires_at>clock_timestamp() returning staff_id
            """,Long.class,id);
        if(staff.isEmpty()) return false;
        settle(ticket,staff.getFirst());
        return true;
    }

    private void settle(Ticket ticket,long staff) {
        if(db.update("""
            update orders set status='PAID', payment_status='VERIFIED'
            where id=? and status='AWAITING_PAYMENT' and payment_status='PENDING'
                and payment_method=? and total*100=?
            """,ticket.orderId,ticket.method,ticket.paise)!=1) throw new ResponseStatusException(CONFLICT);
        db.update("""
            update payments set status='VERIFIED',verified_at=now(),reviewed_by=?,reviewed_at=now() where id=?
            """,staff,ticket.id);
        db.update("""
            insert into order_status_history(order_id,previous_status,status,actor_id)
            values (?,'AWAITING_PAYMENT','PAID',?)
            """,ticket.orderId,staff);
    }
}
