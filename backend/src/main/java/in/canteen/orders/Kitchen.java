package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/kitchen")
@Transactional
class Kitchen {
    enum Stage { PAID, ACCEPTED, PREPARING }
    record Portion(String name, int quantity) {}
    record Ticket(UUID id, String status, Instant createdAt, Instant pickupAt, List<Portion> lines) {}
    record Advance(@NotNull Stage expected) {}
    private final JdbcTemplate db;
    Kitchen(JdbcTemplate db) { this.db = db; }

    @GetMapping
    List<Ticket> queue(@RequestParam(required=false) Stage status) {
        var tickets = new LinkedHashMap<UUID, Ticket>();
        db.query("""
            select o.id,o.status,o.created_at,o.pickup_at,i.name,i.quantity
              from orders o join order_items i on i.order_id=o.id
             where o.payment_status='VERIFIED' and o.status in ('PAID','ACCEPTED','PREPARING')
               and (?='' or o.status=?)
             order by coalesce(o.pickup_at - interval '15 minutes',o.created_at),o.created_at,o.id,i.id
            """, rs -> {
                UUID id = rs.getObject("id",UUID.class);
                if (!tickets.containsKey(id)) {
                    tickets.put(id,new Ticket(id,rs.getString("status"),
                        rs.getTimestamp("created_at").toInstant(),Checkout.instant(rs,"pickup_at"),new ArrayList<>()));
                }
                tickets.get(id).lines.add(new Portion(rs.getString("name"),rs.getInt("quantity")));
            }, status==null?"":status.name(),status==null?"":status.name());
        return List.copyOf(tickets.values());
    }

    @PostMapping("/{id}/advance")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void advance(@AuthenticationPrincipal Jwt actor, @PathVariable UUID id, @Valid @RequestBody Advance input) {
        String next = switch (input.expected) {
            case PAID -> "ACCEPTED";
            case ACCEPTED -> "PREPARING";
            case PREPARING -> "READY";
        };
        // PostgreSQL rechecks both predicates after a competing row update.
        int changed = db.update("""
            update orders set status=?
             where id=? and status=? and payment_status='VERIFIED'
               and (status='PAID' or pickup_at is null or pickup_at<=now()+interval '15 minutes')
            """,next,id,input.expected.name());
        if (changed!=1) throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("""
            insert into order_status_history(order_id,previous_status,status,actor_id)
            values (?,?,?,?)
            """,id,input.expected.name(),next,Long.parseLong(actor.getSubject()));
    }
}
