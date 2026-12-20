package in.canteen.audit;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@EnableScheduling
public class Retention {
    private final JdbcTemplate db;
    public Retention(JdbcTemplate db) { this.db=db; }

    // Require positive evidence of closure. Missing history always retains the code.
    private static final String CLOSED = """
        and o.status in ('CANCELLED','COLLECTED')
        and (select max(h.changed_at) from order_status_history h
             where h.order_id=o.id and h.status=o.status) <= now()-interval '720 hours'
        and not exists(select 1 from refunds r where r.order_id=o.id and r.status<>'PROCESSED')
        """;

    @Scheduled(cron="0 15 3 * * *",zone="Asia/Kolkata")
    @Transactional
    public void expire() {
        db.update("""
            delete from verification_otps v using payments p, orders o
            where v.payment_id=p.id and p.order_id=o.id
            and v.expires_at <= now()-interval '720 hours'
            """+CLOSED);
        db.update("""
            delete from pickup_qr q using orders o
            where q.order_id=o.id and q.expires_at <= now()-interval '720 hours'
            """+CLOSED);
        // Keep denials beyond JWT validator clock skew.
        db.update("delete from revoked_sessions where expires_at < now()-interval '5 minutes'");
    }
}
