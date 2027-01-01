package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.NO_CONTENT;

@RestController
@RequestMapping("/api")
class CareController {
    private final OrderCare service;
    CareController(OrderCare service){this.service=service;}
    record Evidence(@NotBlank @Size(max=40) String reference,@AssertTrue boolean returned) {}
    record Lookup(@Pattern(regexp="rfnd_[A-Za-z0-9]{1,59}") String reference) {}

    @GetMapping("/orders/{order}/care")
    OrderCare.Options options(@AuthenticationPrincipal Jwt actor,@PathVariable UUID order) {
        return service.options(Long.parseLong(actor.getSubject()),order);
    }

    @PostMapping("/orders/{order}/cancel")
    @ResponseStatus(NO_CONTENT)
    void ownerCancel(@AuthenticationPrincipal Jwt actor,@PathVariable UUID order) {
        service.cancel(Long.parseLong(actor.getSubject()),order,false);
    }

    @PostMapping("/orders/{order}/refund")
    @ResponseStatus(NO_CONTENT)
    void requestRefund(@AuthenticationPrincipal Jwt actor,@PathVariable UUID order) {
        service.requestRefund(Long.parseLong(actor.getSubject()),order);
    }

    @PostMapping("/kitchen/{order}/cancel")
    @ResponseStatus(NO_CONTENT)
    void staffCancel(@AuthenticationPrincipal Jwt actor,@PathVariable UUID order) {
        service.cancel(Long.parseLong(actor.getSubject()),order,true);
    }

    @GetMapping("/kitchen/refunds")
    List<OrderCare.Refund> queue() { return service.queue(); }

    @PostMapping("/kitchen/refunds/{id}/record")
    @ResponseStatus(NO_CONTENT)
    void record(@AuthenticationPrincipal Jwt actor,@PathVariable UUID id,@RequestBody @Valid Evidence input) {
        service.manual(Long.parseLong(actor.getSubject()),id,input.reference);
    }

    @PostMapping("/kitchen/refunds/{id}/gateway")
    @ResponseStatus(NO_CONTENT)
    void gateway(@AuthenticationPrincipal Jwt actor,@PathVariable UUID id,@RequestBody @Valid Lookup input) {
        service.reconcile(Long.parseLong(actor.getSubject()),id,input.reference);
    }
}
