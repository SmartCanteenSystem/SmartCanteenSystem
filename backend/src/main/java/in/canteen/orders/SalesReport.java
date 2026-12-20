package in.canteen.orders;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Covered by Security's /api/admin/** SCOPE_ADMIN matcher.
@RestController
class SalesReport {
    private final JdbcTemplate db;
    SalesReport(JdbcTemplate db) { this.db = db; }

    record Report(long orders, List<Map<String,Object>> events,
                  List<Map<String,Object>> dishes, List<Map<String,Object>> queue) {}

    @GetMapping("/api/admin/sales")
    @Transactional(readOnly=true, isolation=Isolation.REPEATABLE_READ)
    public Report sales(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        if (from.getYear()<2000 || to.getYear()>2100 || to.isBefore(from)
                || ChronoUnit.DAYS.between(from,to)>=31)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select 1 to 31 days in 2000–2100.");
        var zone = ZoneId.of("Asia/Kolkata");
        var start = from.atStartOfDay(zone).toOffsetDateTime();
        var end = to.plusDays(1).atStartOfDay(zone).toOffsetDateTime();
        long orders = db.queryForObject(
            "select count(*) from orders where created_at>=? and created_at<?", Long.class,start,end);
        var events = db.queryForList("""
            select (ts at time zone 'Asia/Kolkata')::date::text as day, method,
                   count(*) filter (where sale) as payments,
                   count(*) filter (where not sale) as refunds,
                   sum(case when sale then amount else 0 end)::bigint as gross,
                   sum(case when sale then 0 else amount end)::bigint as returned
            from (
                select verified_at as ts, method, amount_paise as amount, true as sale
                from payments where verified_at>=? and verified_at<? and status in ('VERIFIED','REFUNDED')
                union all
                select r.updated_at, p.method, r.amount_paise, false
                from refunds r join payments p on p.id=r.payment_id
                where r.status='PROCESSED' and r.updated_at>=? and r.updated_at<?
            ) ledger group by 1,2 order by 1,2
            """,start,end,start,end);
        var dishes = db.queryForList("""
            select i.name, sum(i.quantity) as quantity,
                   sum(i.unit_price*100*i.quantity)::bigint as value
            from payments p join order_items i on i.order_id=p.order_id
            where p.verified_at>=? and p.verified_at<? and p.status in ('VERIFIED','REFUNDED')
            group by i.name order by quantity desc, i.name limit 1001
            """,start,end);
        if (dishes.size()>1000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "More than 1000 dishes. Shorten the period.");
        var queue = db.queryForList("""
            select kind, id, status, total from (
                select kind,id,status,count(*) over(partition by kind) as total,row_number() over(partition by kind order by ts,id) as position
                from (
                    select 'Verification' as kind, order_id as id, method as status, created_at as ts
                    from payments where status='PENDING' and method in ('CASH','UPI')
                    union all
                    select 'Refund',order_id,status,created_at from refunds where status<>'PROCESSED'
                    union all
                    select 'Kitchen',id,status,created_at from orders
                    where status in ('PAID','ACCEPTED','PREPARING','READY') and payment_status='VERIFIED'
                ) pending
            ) ranked where position<=25 order by kind,position
            """);
        return new Report(orders, events, dishes, queue);
    }
}
