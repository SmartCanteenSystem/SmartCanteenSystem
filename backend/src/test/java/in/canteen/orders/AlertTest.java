package in.canteen.orders;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import com.nimbusds.jose.jwk.*;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
class AlertTest {
    @Test void encryptedRequest() throws Exception {
        java.security.Security.addProvider(new org.bouncycastle.jce.provider.BouncyCastleProvider());
        var sender=new OrderAlerts.Sender(new ECKeyGenerator(Curve.P_256).generate(),"https://example.com");
        var target=new OrderAlerts.Device("https://fcm.googleapis.com/fcm/send/device",
            OrderAlerts.Sender.point(new ECKeyGenerator(Curve.P_256).generate()),"a".repeat(22));
        var req=sender.prepare(target,"READY 12345678");
        assertEquals("aes128gcm",req.headers().firstValue("Content-Encoding").orElseThrow());
        assertTrue(req.headers().firstValue("Authorization").orElseThrow().startsWith("vapid "));
    }
}
