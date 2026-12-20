package in.canteen.payments;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Component
@DependsOnDatabaseInitialization
public class Razorpay {
    private final RestClient api;
    private final String key;

    private final String mode;

    @Autowired
    Razorpay(Environment env, JdbcTemplate db) {
        this(GatewaySettings.from(env));
        if (!"off".equals(mode)) bindMode(db, mode);
    }

    static void bindMode(JdbcTemplate db, String mode) {
        db.update("insert into gateway_environment(singleton,mode) values(true,?) on conflict do nothing",mode);
        if (!mode.equals(db.queryForObject("select mode from gateway_environment where singleton", String.class)))
            throw new IllegalStateException("Use a separate database for test and live payments");
    }

    Razorpay(boolean enabled, String key, String secret, String webhook) {
        this(new GatewaySettings(enabled ? "test" : "off",key,secret,webhook));
    }

    public String mode() { return mode; }

    private Razorpay(GatewaySettings settings) {
        this.mode=settings.mode();
        boolean enabled=!"off".equals(mode);
        String key=settings.key();
        String secret=settings.secret();
        this.key = enabled ? key : null;
        if (!enabled) { api=null; return; }
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(8));
        api=RestClient.builder().baseUrl("https://api.razorpay.com/v1")
            .requestFactory(factory).defaultHeaders(headers -> headers.setBasicAuth(key,secret)).build();
    }

    public String publicKey() {
        if (key==null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        return key;
    }

    public String create(String receipt, long amount) {
        publicKey();
        try {
            var order = api.post().uri("/orders").body(Map.of("receipt",receipt,"amount",amount,"currency","INR"))
                .retrieve().body(JsonNode.class);
            if (order==null || !order.path("id").asText().matches("order_[A-Za-z0-9]+") ||
                !order.path("amount").isIntegralNumber() || order.path("amount").asLong()!=amount ||
                !"INR".equals(order.path("currency").asText()) || !receipt.equals(order.path("receipt").asText()))
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            return order.get("id").asText();
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }

    public JsonNode orderPayments(String providerOrder) {
        publicKey();
        if (!providerOrder.matches("order_[A-Za-z0-9]+"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            var data=api.get().uri("/orders/{id}/payments",providerOrder).retrieve().body(JsonNode.class);
            if(data==null || !data.path("items").isArray())
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            return data.get("items");
        } catch(RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }

    public JsonNode fetch(String payment) {
        publicKey();
        if (!payment.matches("pay_[A-Za-z0-9]+")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            var result=api.get().uri("/payments/{id}",payment).retrieve().body(JsonNode.class);
            if (result==null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            return result;
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }

    public JsonNode refund(String payment, String receipt, long amount, String refundId) {
        publicKey();
        if (!payment.matches("pay_[A-Za-z0-9]+") || (refundId!=null && !refundId.matches("rfnd_[A-Za-z0-9]+")))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            var response = refundId==null
                ? api.post().uri("/payments/{id}/refund",payment)
                    .body(Map.of("amount",amount,"speed","normal","receipt",receipt)).retrieve()
                : api.get().uri("/refunds/{id}",refundId).retrieve();
            var result=response.body(JsonNode.class);
            if(result==null)throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            return result;
        } catch(RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }
}
