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
    record Plan(boolean accepting, long revision, List<Instant> slots) {}
    record Change(@NotNull Boolean accepting, @NotNull Long revision) {}
    private final JdbcTemplate db;
    ServicePlan(JdbcTemplate db) { this.db=db; }

    @GetMapping({"/orders/service","/kitchen/service"})
    Plan read() {
        return load(db,false);
    }

    @PutMapping("/kitchen/service")
    Plan change(@Valid @RequestBody Change input) {
        if (db.update("update kitchen_service set accepting=?,revision=revision+1 where revision=?",
                input.accepting(),input.revision())!=1)
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        return read();
    }

    // Shared locks allow concurrent checkouts but serialize them with a staff pause.
    static Plan load(JdbcTemplate db,boolean lock) {
        return db.queryForObject("select accepting,revision,clock_timestamp() from kitchen_service"
            +(lock?" for share":""), (rs,n)->{
                boolean open=rs.getBoolean(1);
                long first=(rs.getTimestamp(3).toInstant().getEpochSecond()+600)/900+1;
                List<Instant> slots=open ? LongStream.range(first,first+8)
                    .mapToObj(i->Instant.ofEpochSecond(i*900)).toList() : List.of();
                return new Plan(open,rs.getLong(2),slots);
            });
    }

    static void validate(JdbcTemplate db, Instant pickup) {
        var plan=load(db,true);
        if(!plan.accepting() || (pickup!=null && !plan.slots().contains(pickup)))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
    }
}
