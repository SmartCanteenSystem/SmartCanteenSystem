package in.canteen.payments;

import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
class ReconciliationController {
    private final PaymentService payments;

    ReconciliationController(PaymentService payments) { this.payments=payments; }

    @GetMapping("/api/gateway")
    Map<String,String> gateway() {
        return Map.of("mode",payments.mode());
    }

    @PostMapping("/api/payments/{order}/check")
    Map<String,String> check(@AuthenticationPrincipal Jwt actor, @PathVariable UUID order) {
        return Map.of("result",payments.checkOwn(Long.parseLong(actor.getSubject()),order));
    }

    @PostMapping("/api/admin/payments/{order}/reconcile")
    Map<String,String> reconcile(@AuthenticationPrincipal Jwt actor, @PathVariable UUID order) {
        return Map.of("result",payments.reconcile(Long.parseLong(actor.getSubject()),order));
    }
}
