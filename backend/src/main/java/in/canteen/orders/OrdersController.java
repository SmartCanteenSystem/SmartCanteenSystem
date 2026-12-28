package in.canteen.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders")
class OrdersController {
    record Placement(@NotNull UUID requestId, @NotNull @Pattern(regexp="[0-9a-f]{64}") String reviewId, java.time.Instant pickupAt, @Pattern(regexp="CAMPUS10") String coupon, @Min(1) @Max(500) @Digits(integer=3,fraction=0) java.math.BigDecimal acceptedPenalty) {}
    private final Checkout checkout;

    OrdersController(Checkout checkout) { this.checkout = checkout; }

    @GetMapping("/review")
    Checkout.Review review(@AuthenticationPrincipal Jwt jwt) {
        return checkout.review(Long.parseLong(jwt.getSubject()));
    }

    @PostMapping
    Checkout.Order place(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Placement input) {
        return checkout.place(Long.parseLong(jwt.getSubject()),input.requestId,input.reviewId,input.pickupAt,input.coupon,input.acceptedPenalty==null?null:input.acceptedPenalty.intValueExact());
    }

    @GetMapping
    List<Checkout.Summary> recent(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue="0") int offset, @RequestParam(defaultValue="false") boolean refunds,
            @RequestParam(defaultValue="false") boolean active,@RequestParam(required=false) UUID before) {
        return checkout.recent(Long.parseLong(jwt.getSubject()),offset,refunds,active,before);
    }

    @GetMapping("/{id}")
    Checkout.Order find(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return checkout.find(Long.parseLong(jwt.getSubject()),id);
    }

    record Reorder(@NotNull @PositiveOrZero Long cartVersion) {}

    @PostMapping("/{id}/reorder")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void reorder(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody Reorder input){
        checkout.reorder(Long.parseLong(jwt.getSubject()),id,input.cartVersion);
    }
}
