package in.canteen.orders;

import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;

/** A conservative, queue-aware estimate; only staff can confirm readiness.
 * Slot capacity is an admission limit, not a measured cooking concurrency.
 */
final class QueueForecast {
    record Estimate(Instant estimatedReadyAt, int ordersAhead, Instant calculatedAt) {}
    record Work(UUID id,String status,Instant pickupAt,Instant startedAt,int prepMinutes) {}

    // Load only the fields used by the forecast, one row per active ticket.
    // Keep the same priority as the kitchen; currently cooking tickets run first.
    // Stop processing as soon as the requested order is reached (no estimate map).
    static Estimate forOrder(JdbcTemplate db,UUID target,Instant now) {
        return db.query("""
            select o.id,o.status,o.pickup_at,prep.minutes,timing.started_at
              from orders o
             cross join lateral (
                select coalesce(max(i.prep_minutes),10) minutes
                  from order_items i where i.order_id=o.id
             ) prep
             left join lateral (
                select min(changed_at) started_at from order_status_history
                 where order_id=o.id and status='PREPARING'
             ) timing on o.status='PREPARING'
             where o.payment_status='VERIFIED' and o.status in ('PAID','ACCEPTED','PREPARING')
             order by (o.status='PREPARING') desc,
                coalesce(o.pickup_at-make_interval(mins=>greatest(15,prep.minutes)),o.created_at),
                o.created_at,o.id
            """,(ResultSetExtractor<Estimate>) rs -> {
                var forecast=new Cursor(now);
                while(rs.next()) {
                    var work=new Work(rs.getObject("id",UUID.class),rs.getString("status"),
                        Checkout.instant(rs,"pickup_at"),Checkout.instant(rs,"started_at"),rs.getInt("minutes"));
                    var estimate=forecast.accept(work,target);
                    if(estimate!=null)return estimate;
                }
                return null;
            });
    }

    // Ordered preparing-first inputs. O(n) time, O(1) accumulator space.
    static Estimate calculateFor(Iterable<Work> queue,UUID target,Instant now) {
        var forecast=new Cursor(now);
        for(var work:queue) {
            var estimate=forecast.accept(work,target);
            if(estimate!=null)return estimate;
        }
        return null;
    }

    private static final class Cursor {
        private final Instant now;
        private Instant cursor;
        private int ahead;
        Cursor(Instant now){this.now=now;this.cursor=now;}

        Estimate accept(Work work,UUID target) {
            int minutes=Math.max(1,work.prepMinutes());
            if("PREPARING".equals(work.status())) {
                Instant started=work.startedAt()==null||work.startedAt().isAfter(now)?now:work.startedAt();
                // An overdue estimate must not keep moving forward as if it were known.
                Instant cooked=started.plusSeconds(60L*minutes);
                Instant ready=work.pickupAt()==null?cooked:max(cooked,work.pickupAt());
                if(work.id().equals(target))return new Estimate(ready,0,now);
                // Reserve at least one more minute for still-active overdue work.
                cursor=max(cursor,max(cooked,now.plusSeconds(60)));
                ahead++;
                return null;
            }
            if(!"PAID".equals(work.status())&&!"ACCEPTED".equals(work.status()))return null;
            Instant eligible=work.pickupAt()==null?now:work.pickupAt().minusSeconds(60L*Math.max(15,minutes));
            Instant cooked=max(cursor,eligible).plusSeconds(60L*minutes);
            Instant ready=work.pickupAt()==null?cooked:max(cooked,work.pickupAt());
            if(work.id().equals(target))return new Estimate(ready,ahead,now);
            cursor=cooked;
            ahead++;
            return null;
        }
    }

    private static Instant max(Instant a,Instant b){return a.isAfter(b)?a:b;}
}
