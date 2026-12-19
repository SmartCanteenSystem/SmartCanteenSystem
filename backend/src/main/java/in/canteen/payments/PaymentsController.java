package in.canteen.payments;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
class PaymentsController {
    record Proof(@NotNull @Pattern(regexp="order_[A-Za-z0-9]{1,74}") String providerOrder,
                 @NotNull @Pattern(regexp="pay_[A-Za-z0-9]{1,75}") String payment,
                 @NotNull @Pattern(regexp="[0-9a-fA-F]{64}") String signature) {}

    private final PaymentService service;

    PaymentsController(PaymentService service) { this.service = service; }

    @PostMapping("/{id}/checkout")
    PaymentService.Checkout start(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.start(Long.parseLong(jwt.getSubject()),id);
    }

    @PostMapping("/{id}/verify")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void verify(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Proof proof) {
        service.callback(Long.parseLong(jwt.getSubject()),id,proof.providerOrder,proof.payment,proof.signature);
    }

    @PostMapping(value="/webhook",consumes="application/json")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void webhook(@RequestBody byte[] payload, @RequestHeader("X-Razorpay-Signature") String signature,
                 @RequestHeader("x-razorpay-event-id") String eventId) {
        service.webhook(payload,signature,eventId);
    }
}
