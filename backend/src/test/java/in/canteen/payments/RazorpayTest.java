package in.canteen.payments;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class RazorpayTest {
    @Test void disabledProviderCannotCreateOrFetch() {
        var gateway = new Razorpay(false,"","","");
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE,
            assertThrows(ResponseStatusException.class,() -> gateway.create("receipt",100L)).getStatusCode());
        assertThrows(ResponseStatusException.class,() -> gateway.fetch("pay_example"));
    }

    @Test void rejectNonTestConfigurationAndSharedSecrets() {
        assertThrows(IllegalArgumentException.class,() -> new Razorpay(true,"invalid","a","b"));
        assertThrows(IllegalArgumentException.class,() -> new Razorpay(true,"rzp_test_example","a","a"));
        assertThrows(IllegalArgumentException.class,() -> new Razorpay(true,"rzp_test_example","a",""));
        var gateway = new Razorpay(true,"rzp_test_example","a","b");
        assertEquals("rzp_test_example",gateway.publicKey());
        assertEquals(HttpStatus.BAD_REQUEST,
            assertThrows(ResponseStatusException.class,() -> gateway.fetch("../other")).getStatusCode());
    }
}
