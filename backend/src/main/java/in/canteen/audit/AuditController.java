package in.canteen.audit;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class AuditController {
    private final JdbcTemplate db;
    AuditController(JdbcTemplate db) { this.db=db; }

    @GetMapping("/api/admin/audit")
    List<Map<String,Object>> search(@RequestParam(required=false) String target,
            @RequestParam(required=false) String action, @RequestParam(required=false) Long actor,
            @RequestParam(required=false) Long before, @RequestParam(defaultValue="25") int limit) {
        if (limit<1 || limit>100 || (actor!=null && actor<1) || (before!=null && before<1)
                || (action!=null && !action.matches("[A-Z_]{1,48}"))
                || (target!=null && !target.matches("[0-9]{1,19}|(?i:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})")))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String sql = """
            select id::text as id, happened_at as at, actor_id::text as actor,
                   action, target_type as kind, target_id as target, result
            from audit_logs where true
            """;
        List<Object> params = new ArrayList<>();
        if(target!=null) { sql+=" and target_id=?"; params.add(target.toLowerCase(Locale.ROOT)); }
        if(actor!=null) { sql+=" and actor_id=?"; params.add(actor); }
        if(action!=null) { sql+=" and action=?"; params.add(action); }
        if(before!=null) { sql+=" and id<?"; params.add(before); }
        params.add(limit);
        return db.queryForList(sql+" order by id desc limit ?",params.toArray());
    }
}
