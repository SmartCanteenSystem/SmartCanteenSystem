package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@Transactional
class DishReviews {
    record Comment(@NotBlank @Size(max=400) String message) {}
    record Entry(long id,String message,Instant createdAt,Integer stars,boolean mine,boolean reported,boolean restored) {}
    record Report(@NotBlank @Pattern(regexp="ABUSE|SPAM|PRIVACY") String reason) {}
    record Case(long id,String dish,String message,int abuse,int spam,int privacy) {}
    record Decision(@NotNull Boolean remove, @Min(1) @Max(500) @Digits(integer=3,fraction=0) java.math.BigDecimal amount) {}
    private final JdbcTemplate db;
    DishReviews(JdbcTemplate db) { this.db=db; }

    @PostMapping("/api/orders/{order}/reviews/{line}")
    @ResponseStatus(NO_CONTENT)
    void publish(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID order,@PathVariable long line,
                 @Valid @RequestBody Comment input) {
        int added=db.update("""
            insert into dish_reviews(line_id,body)
            select i.id,? from order_items i join orders o on o.id=i.order_id
            where o.id=? and i.id=? and o.user_id=? and i.menu_item_id is not null
              and o.status='COLLECTED' and o.payment_status='VERIFIED'
            on conflict do nothing
            """,input.message.strip(),order,line,Long.parseLong(jwt.getSubject()));
        if(added!=1) throw new ResponseStatusException(CONFLICT);
    }

    @GetMapping("/api/orders/dishes/{dish}/reviews")
    List<Entry> list(@AuthenticationPrincipal Jwt jwt,@PathVariable long dish) {
        long user=Long.parseLong(jwt.getSubject());
        return db.query("""
            select r.line_id,r.body,r.created_at,i.stars::integer,o.user_id=?,
                   exists(select 1 from dish_reports p where p.line_id=r.line_id and p.reporter=?),r.state='RESTORED'
              from dish_reviews r join order_items i on i.id=r.line_id join orders o on o.id=i.order_id
             where i.menu_item_id=? and r.state in ('PUBLIC','RESTORED')
             order by r.created_at desc,r.line_id desc limit 30
            """,(rs,n)->new Entry(rs.getLong(1),rs.getString(2),rs.getTimestamp(3).toInstant(),
                (Integer)rs.getObject(4),rs.getBoolean(5),rs.getBoolean(6),rs.getBoolean(7)),user,user,dish);
    }

    @PostMapping("/api/orders/reviews/{line}/report")
    @ResponseStatus(NO_CONTENT)
    void flag(@AuthenticationPrincipal Jwt jwt,@PathVariable long line,@Valid @RequestBody Report input) {
        long user=Long.parseLong(jwt.getSubject());
        // Serialize the threshold decision for concurrent reporters.
        boolean allowed=!db.queryForList("""
            select r.line_id from dish_reviews r join order_items i on i.id=r.line_id
            join orders o on o.id=i.order_id
            where r.line_id=? and r.state='PUBLIC' and o.user_id<>? for update of r
            """,Long.class,line,user).isEmpty();
        if(!allowed || db.update("insert into dish_reports(line_id,reporter,reason) values(?,?,?) on conflict do nothing",
                line,user,input.reason)!=1) throw new ResponseStatusException(CONFLICT);
        db.update("""
            update dish_reviews set state='PENDING' where line_id=?
            and (select count(*) from dish_reports where line_id=?)>=3
            """,line,line);
    }

    @GetMapping("/api/admin/reviews")
    List<Case> cases() {
        return db.query("""
            select r.line_id,i.name,r.body,count(*) filter(where reason='ABUSE'),
                   count(*) filter(where reason='SPAM'),count(*) filter(where reason='PRIVACY')
            from dish_reviews r join order_items i on i.id=r.line_id join dish_reports p on p.line_id=r.line_id
            where r.state='PENDING' group by r.line_id,i.name order by r.created_at limit 50
            """,(rs,n)->new Case(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getInt(4),rs.getInt(5),rs.getInt(6)));
    }

    @PostMapping("/api/admin/reviews/{line}")
    @ResponseStatus(NO_CONTENT)
    void decide(@AuthenticationPrincipal Jwt jwt,@PathVariable long line,@Valid @RequestBody Decision input) {
        if (input.remove != (input.amount != null)) throw new ResponseStatusException(BAD_REQUEST);
        int changed=db.update("""
            update dish_reviews set state=?,penalty=?,moderated_by=?,moderated_at=now()
            where line_id=? and state='PENDING'
            """,input.remove?"REMOVED":"RESTORED",input.amount,Long.parseLong(jwt.getSubject()),line);
        if(changed!=1) throw new ResponseStatusException(CONFLICT);
    }
}
