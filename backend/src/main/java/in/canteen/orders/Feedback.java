package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
class Feedback {
    record Input(@NotBlank @Size(max=500) String message) {}
    record Note(long id,String name,String message,Instant updated) {}
    private final JdbcTemplate db;
    Feedback(JdbcTemplate db){this.db=db;}
    private List<Note> notes(String where,Object... args){
        return db.query("""
            select f.user_id,u.full_name,f.message,f.updated from customer_feedback f
            join users u on u.id=f.user_id
            """+where+" order by f.updated desc", (r,n)->new Note(r.getLong(1),r.getString(2),
                r.getString(3),r.getTimestamp(4).toInstant()),args);
    }
    @GetMapping("/api/admin/feedback")
    List<Note> all(){return notes("");}
    @GetMapping("/api/orders/feedback")
    List<Note> mine(@AuthenticationPrincipal Jwt jwt){
        return notes("where f.user_id=?", Long.valueOf(jwt.getSubject()));
    }
    @PutMapping("/api/orders/feedback")
    @org.springframework.transaction.annotation.Transactional
    public Note write(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Input input){
        db.update("""
            insert into customer_feedback(user_id,message) values(?,?)
            on conflict(user_id) do update set message=excluded.message,updated=now()
            """,Long.valueOf(jwt.getSubject()),input.message.strip());
        return mine(jwt).getFirst();
    }
}
