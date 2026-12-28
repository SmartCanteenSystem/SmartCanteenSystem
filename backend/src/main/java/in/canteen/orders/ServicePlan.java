package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.stream.LongStream;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
@Transactional
class ServicePlan {
    record Plan(boolean accepting, long revision, List<Instant> slots, int capacity, int remaining) {}
    record Change(@NotNull Boolean accepting, @NotNull Long revision, @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(500) @jakarta.validation.constraints.Digits(integer=3,fraction=0) java.math.BigDecimal capacity) {}
    private final JdbcTemplate db;
    ServicePlan(JdbcTemplate db) { this.db=db; }

    @GetMapping({"/orders/service","/kitchen/service"})
    Plan read() {
        return load(db,false);
    }

    @PutMapping("/kitchen/service")
    Plan change(@Valid @RequestBody Change input) {
        if (db.update("update kitchen_service set accepting=?,capacity=coalesce(?,capacity),revision=revision+1 where revision=?",
                input.accepting(),input.capacity(),input.revision())!=1)
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        return read();
    }

    // Hold the singleton until insertion. Count after acquiring it so waiters see committed orders.
    static Plan load(JdbcTemplate db,boolean lock) {
        record Settings(boolean open,long revision,int capacity) {}
        var settings=db.queryForObject("select accepting,revision,capacity from kitchen_service"+
            (lock?" for update":""),(rs,n)->new Settings(rs.getBoolean(1),rs.getLong(2),rs.getInt(3)));
        long now=db.queryForObject("select floor(extract(epoch from clock_timestamp()))::bigint",Long.class);
        long current=now/900, first=(now+600)/900+1;
        var counts=new java.util.HashMap<Long,Integer>();
        db.query("""
            select floor(extract(epoch from coalesce(pickup_at,created_at))/900)::bigint,count(*)
            from orders where status<>'CANCELLED' and coalesce(pickup_at,created_at)>=to_timestamp(?)
            and coalesce(pickup_at,created_at)<to_timestamp(?) group by 1
            """,(org.springframework.jdbc.core.RowCallbackHandler)rs->{counts.put(rs.getLong(1),rs.getInt(2));},
            current*900,(first+8)*900);
        var slots=LongStream.range(first,first+8)
            .filter(i->settings.open && counts.getOrDefault(i,0)<settings.capacity)
            .mapToObj(i->Instant.ofEpochSecond(i*900)).toList();
        return new Plan(settings.open,settings.revision,slots,settings.capacity,
            Math.max(0,settings.capacity-counts.getOrDefault(current,0)));
    }

    static void validate(JdbcTemplate db, Instant pickup) {
        var plan=load(db,true);
        if(!plan.accepting() || (pickup==null ? plan.remaining()==0 : !plan.slots().contains(pickup)))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
    }
}
