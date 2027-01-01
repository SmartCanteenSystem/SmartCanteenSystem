package in.canteen.orders;

import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/kitchen/board")
class TokenBoard {
    record Token(String token,String status) {}
    record Board(Instant updatedAt,List<Token> tokens) {}
    private final JdbcTemplate db;
    TokenBoard(JdbcTemplate db){this.db=db;}

    @GetMapping
    Board read() {
        // Staff-only via existing kitchen RBAC. Never send names, order lines,
        // payment data, pickup secrets or the complete order identifier.
        var rows=db.query("""
            select left(id::text,8) token,status from (
                (select id,status,created_at,1 priority from orders
                 where payment_status='VERIFIED' and status='READY'
                 order by created_at,id limit 30)
                union all
                select ticket.id,ticket.status,ticket.created_at,stage.priority
                  from (values ('PREPARING',2),('ACCEPTED',3),('PAID',4)) stage(status,priority)
                 cross join lateral (
                    select id,status,created_at from orders
                     where payment_status='VERIFIED' and status in ('PAID','ACCEPTED','PREPARING')
                       and status=stage.status
                     order by created_at,id limit 30
                 ) ticket
            ) active order by priority,created_at,id
            """,(rs,n)->new Token(rs.getString(1),rs.getString(2)));
        return new Board(Instant.now(),rows);
    }
}
