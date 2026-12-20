package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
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
@RequestMapping("/api/orders")
@Transactional
class Campus {
    record Wallet(boolean student, long pickups, long coupons) {}
    record Notice(UUID id, String status, String refund, Instant at) {}
    record Overview(Wallet wallet, List<Notice> updates, List<Long> favourites, Map<Long,Double> today) {}
    record Rating(@NotNull @Min(1) @Max(5) Integer stars) {}
    private final JdbcTemplate db;
    Campus(JdbcTemplate db) { this.db=db; }

    // Checkout holds the owner's cart row lock. A pending order reserves the
    // coupon and cancellation releases it, including before payment.
    static Wallet wallet(JdbcTemplate db,long owner) {
        return db.queryForObject("""
            select u.role='STUDENT',
              count(*) filter(where o.status='COLLECTED' and o.payment_status='VERIFIED'),
              count(*) filter(where o.coupon is not null and o.status<>'CANCELLED')
            from users u left join orders o on o.user_id=u.id
            where u.id=? group by u.role
            """,(rs,n)->{
                boolean student=rs.getBoolean(1);
                long pickups=rs.getLong(2);
                return new Wallet(student,pickups,student?Math.max(0,pickups/3-rs.getLong(3)):0);
            },owner);
    }

    @GetMapping("/campus")
    Overview overview(@AuthenticationPrincipal Jwt jwt) {
        long owner=Long.parseLong(jwt.getSubject());
        var updates=db.query("""
            select o.id,o.status,r.status,greatest(o.created_at,r.updated_at,
                (select max(changed_at) from order_status_history h where h.order_id=o.id)) updated
            from orders o left join refunds r on r.order_id=o.id
            where o.user_id=? order by updated desc,o.id desc limit 20
            """,(rs,n)->new Notice(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3),
                rs.getTimestamp(4).toInstant()),owner);
        var picks=db.queryForList("""
            select i.menu_item_id from order_items i join orders o on o.id=i.order_id
            where o.user_id=? and o.status='COLLECTED' and o.payment_status='VERIFIED'
              and i.menu_item_id is not null
            group by i.menu_item_id having coalesce(avg(i.stars),4)>=4
            order by avg(i.stars) desc nulls last,count(*) desc,max(o.created_at) desc,i.menu_item_id
            limit 20
            """,Long.class,owner);
        // Every portion counts once. No customer or order identifiers leave this aggregate.
        var today=new HashMap<Long,Double>();
        db.query("""
            select i.menu_item_id, 100.0*sum(i.quantity)/sum(sum(i.quantity)) over ()
            from orders o join order_items i on o.id=i.order_id
            where o.status<>'CANCELLED' and o.payment_status='VERIFIED'
              and o.created_at >= date_trunc('day',now(),'Asia/Kolkata')
              and o.created_at <= now() and i.menu_item_id is not null
            group by i.menu_item_id
            """,(org.springframework.jdbc.core.RowCallbackHandler)rs->{
                today.put(rs.getLong(1),rs.getDouble(2));
            });
        return new Overview(wallet(db,owner),updates,picks,today);
    }

    @PutMapping("/{id}/ratings/{line}")
    @ResponseStatus(NO_CONTENT)
    void rate(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@PathVariable long line,
              @Valid @RequestBody Rating input) {
        if(db.update("""
            update order_items i set stars=? from orders o
            where o.id=? and o.user_id=? and o.id=i.order_id and i.id=?
            and o.status='COLLECTED' and o.payment_status='VERIFIED'
            """,input.stars(),id,Long.parseLong(jwt.getSubject()),line)!=1)
            throw new ResponseStatusException(NOT_FOUND);
    }
}
