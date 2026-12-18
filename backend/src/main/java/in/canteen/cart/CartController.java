package in.canteen.cart;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import in.canteen.cart.CartService.Cart;

@RestController
@RequestMapping("/api/cart")
class CartController {
    record Add(@NotNull @Positive Long itemId, @NotNull @Min(1) @Max(20) Integer quantity) {}
    record Edit(@NotNull @Min(1) @Max(20) Integer quantity, @Positive BigDecimal acceptedPrice) {}

    private final CartService service;
    CartController(CartService service) { this.service = service; }

    @GetMapping
    Cart get(@AuthenticationPrincipal Jwt jwt) {
        return service.read(Long.parseLong(jwt.getSubject()));
    }

    @PostMapping("/items")
    Cart add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Add input) {
        return service.add(Long.parseLong(jwt.getSubject()),input.itemId,input.quantity);
    }

    @PutMapping("/items/{id}")
    Cart update(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                @RequestHeader(value="X-Cart-Version",required=false) Long version,
                @Valid @RequestBody Edit input) {
        return service.edit(Long.parseLong(jwt.getSubject()),id,version,input.quantity,input.acceptedPrice);
    }

    @DeleteMapping("/items/{id}")
    Cart remove(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                @RequestHeader(value="X-Cart-Version",required=false) Long version) {
        return service.edit(Long.parseLong(jwt.getSubject()),id,version,null,null);
    }
}
