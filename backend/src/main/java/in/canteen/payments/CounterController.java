package in.canteen.payments;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api")
class CounterController {
    private final CounterService service;
    CounterController(CounterService service) { this.service=service; }
    record Selection(@NotNull @Pattern(regexp="CASH|UPI") String method, String reference) {}
    record Review(@NotNull Boolean approved, boolean creditMatched, @Size(max=160) String reason) {}
    record Receipt(@AssertTrue boolean cashReceived) {}
    record Code(@NotNull @Pattern(regexp="[0-9]{6}") String code) {}

    @GetMapping("/payments/{order}/counter")
    List<CounterService.Ticket> latest(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID order) {
        return service.latest(Long.parseLong(jwt.getSubject()),order);
    }

    @PostMapping("/payments/{order}/counter")
    @ResponseStatus(NO_CONTENT)
    void submit(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID order,@RequestBody @Valid Selection input) {
        service.submit(Long.parseLong(jwt.getSubject()),order,input.method,input.reference);
    }

    @PostMapping("/payments/{id}/confirm-cash")
    ResponseEntity<Void> confirm(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestBody @Valid Code input) {
        return service.confirm(Long.parseLong(jwt.getSubject()),id,input.code)
            ? ResponseEntity.noContent().build() : ResponseEntity.badRequest().build();
    }

    @GetMapping("/counter")
    List<CounterService.Ticket> queue() { return service.queue(); }

    @PostMapping("/counter/{id}/review")
    @ResponseStatus(NO_CONTENT)
    void review(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestBody @Valid Review input) {
        if(input.approved && !input.creditMatched) throw new ResponseStatusException(BAD_REQUEST);
        service.review(Long.parseLong(jwt.getSubject()),id,input.approved,input.reason);
    }

    @PostMapping("/counter/{id}/issue")
    CounterService.Issued issue(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestBody @Valid Receipt input) {
        return service.issue(Long.parseLong(jwt.getSubject()),id);
    }
}
