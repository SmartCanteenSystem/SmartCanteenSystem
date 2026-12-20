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

    @Test void liveRequiresIndependentActivationAndProductionSettings() {
        var env=new org.springframework.mock.env.MockEnvironment();
        assertEquals("off",GatewaySettings.from(env).mode());
        env.setProperty("RAZORPAY_MODE","live");
        env.setProperty("RAZORPAY_KEY_ID","rzp_live_fixture");
        env.setProperty("RAZORPAY_KEY_SECRET","fixture-checkout");
        env.setProperty("RAZORPAY_WEBHOOK_SECRET","fixture-webhook");
        assertThrows(IllegalArgumentException.class,()->GatewaySettings.from(env));
        env.setProperty("RAZORPAY_LIVE_ENABLED","true");
        assertThrows(IllegalArgumentException.class,()->GatewaySettings.from(env));
        env.setActiveProfiles("production");
        env.setProperty("FRONTEND_ORIGIN","https://canteen.example.test");
        assertThrows(IllegalArgumentException.class,()->GatewaySettings.from(env));
        env.setProperty("spring.datasource.url","jdbc:postgresql://db.example.test/campus?sslmode=verify-full");
        assertEquals("live",GatewaySettings.from(env).mode());
        assertFalse(GatewaySettings.from(env).toString().contains("fixture"));
        env.setActiveProfiles("production","demo");
        assertThrows(IllegalArgumentException.class,()->GatewaySettings.from(env));
        env.setActiveProfiles("production");
        env.setProperty("RAZORPAY_KEY_ID","rzp_test_fixture");
        assertThrows(IllegalArgumentException.class,()->GatewaySettings.from(env));
        env.setProperty("RAZORPAY_MODE","test");
        assertThrows(IllegalArgumentException.class,()->GatewaySettings.from(env));
        env.setProperty("RAZORPAY_LIVE_ENABLED","false");
        assertEquals("test",GatewaySettings.from(env).mode());
    }

    @Test void refuseLiveCheckoutOnTestDatabase() {
        var db=org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class);
        org.mockito.Mockito.when(db.queryForObject(
            "select mode from gateway_environment where singleton",String.class)).thenReturn("test");
        assertDoesNotThrow(()->Razorpay.bindMode(db,"test"));
        assertThrows(IllegalStateException.class,()->Razorpay.bindMode(db,"live"));
    }
}
