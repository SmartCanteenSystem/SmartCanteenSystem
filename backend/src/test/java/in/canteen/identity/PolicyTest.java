package in.canteen.identity;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class PolicyTest {
    @Test void bucketsRecoverAtTheBoundary() {
        var limiter=new AuthLimit();
        Instant start=Instant.EPOCH;
        for(int i=0;i<8;i++) assertTrue(limiter.admit("login",8,start));
        assertFalse(limiter.admit("login",8,start.plusSeconds(59)));
        assertTrue(limiter.admit("login",8,start.plusSeconds(60)));
    }

    @Test void secretsAndProfiles() {
        var env=new MockEnvironment();
        assertThrows(IllegalStateException.class,()->DeploymentChecks.check(env));
        env.setProperty("DB_PASSWORD","fixture");
        assertThrows(IllegalStateException.class,()->DeploymentChecks.check(env));
        env.setProperty("JWT_SECRET",java.util.UUID.randomUUID().toString());
        env.setActiveProfiles("demo");
        DeploymentChecks.check(env);
        env.setProperty("FRONTEND_ORIGIN","https://menu.example.test");
        assertThrows(IllegalStateException.class,()->DeploymentChecks.check(env));
        env.setActiveProfiles("production","demo");
        env.setProperty("FRONTEND_ORIGIN","http://localhost:5173");
        assertThrows(IllegalStateException.class,()->DeploymentChecks.check(env));
    }
}
