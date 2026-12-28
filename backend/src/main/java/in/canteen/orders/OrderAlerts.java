package in.canteen.orders;

import com.nimbusds.jose.jwk.*;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.Security;
import java.time.Duration;
import java.util.*;
import nl.martijndwars.webpush.*;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/orders/alerts")
@EnableScheduling
class OrderAlerts {
    record Device(@NotBlank @Size(max=1800) String endpoint,
                  @NotNull @Pattern(regexp="[A-Za-z0-9_-]{87}") String dh,
                  @NotNull @Pattern(regexp="[A-Za-z0-9_-]{22}") String auth) {}
    record Settings(String applicationKey,boolean enabled) {}
    record Job(long id,UUID session,Device device,String event,UUID ticket) {}
    private final JdbcTemplate db;
    private final String subject;
    private final HttpClient client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
    private volatile Sender sender;

    OrderAlerts(JdbcTemplate db,@Value("${FRONTEND_ORIGIN:https://canteen-production-54d24374.up.railway.app}") String subject){
        this.db=db;
        this.subject=subject;
    }
    static class Sender extends AbstractPushService<Sender> {
        final String applicationKey;
        Sender(ECKey pair,String contact) throws Exception {
            super(point(pair),pair.getD().toString(),contact);
            applicationKey=point(pair);
        }
        static String point(ECKey key){
            var bytes=java.nio.ByteBuffer.allocate(65).put((byte)4).put(key.getX().decode()).put(key.getY().decode()).array();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        }
        java.net.http.HttpRequest prepare(Device device,String text) throws Exception {
            var push=prepareRequest(new Notification(device.endpoint,device.dh,device.auth,
                text.getBytes(StandardCharsets.UTF_8),300),Encoding.AES128GCM);
            var req=java.net.http.HttpRequest.newBuilder(URI.create(push.getUrl())).timeout(Duration.ofSeconds(5));
            push.getHeaders().forEach(req::header);
            return req.POST(java.net.http.HttpRequest.BodyPublishers.ofByteArray(push.getBody())).build();
        }
    }
    private synchronized Sender sender() throws Exception {
        if(sender==null){
            Security.addProvider(new BouncyCastleProvider());
            var keys=db.queryForList("select jwk from push_identity",String.class);
            if(keys.isEmpty()){
                db.update("insert into push_identity(jwk) values(?) on conflict do nothing",
                    new ECKeyGenerator(Curve.P_256).generate().toJSONString());
            }
            sender=new Sender(ECKey.parse(db.queryForObject("select jwk from push_identity",String.class)),subject);
        }
        return sender;
    }
    @GetMapping
    Settings settings(@AuthenticationPrincipal Jwt jwt) throws Exception {
        return new Settings(sender().applicationKey,db.queryForObject(
            "select exists(select 1 from push_devices where session_id=?)",Boolean.class,UUID.fromString(jwt.getId())));
    }
    @PutMapping
    @ResponseStatus(NO_CONTENT)
    @Transactional
    void enable(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Device device) throws Exception {
        sender();
        try {
            URI url=URI.create(device.endpoint);
            String host=url.getHost();
            if(!"https".equals(url.getScheme()) || host==null || url.getPort()!=-1 || url.getRawUserInfo()!=null
                || url.getFragment()!=null || url.getPath().length()<5 ||
                !(host.equals("fcm.googleapis.com") || host.equals("updates.push.services.mozilla.com")
                || host.equals("web.push.apple.com") || host.endsWith(".notify.windows.com")))
                throw new IllegalArgumentException();
            Utils.loadPublicKey(device.dh);
        } catch(Exception bad){throw new ResponseStatusException(BAD_REQUEST);}
        var id=UUID.fromString(jwt.getId());
        db.update("delete from push_devices where session_id=? or (endpoint=? and dh=? and auth=?)",
            id,device.endpoint,device.dh,device.auth);
        db.update("insert into push_devices(session_id,endpoint,dh,auth) values(?,?,?,?)",id,device.endpoint,device.dh,device.auth);
    }
    @DeleteMapping
    @ResponseStatus(NO_CONTENT)
    void disable(@AuthenticationPrincipal Jwt jwt){
        db.update("delete from push_devices where session_id=?",UUID.fromString(jwt.getId()));
    }

    // Claim committed events without holding a database connection over the network.
    @Scheduled(fixedDelay=5000,initialDelay=10000)
    void dispatch(){
        db.update("delete from push_queue where expires<=now() or attempts>=4");
        var jobs=db.query("""
            with batch as (select id from push_queue where due<=now() order by id limit 10 for update skip locked)
            update push_queue q set attempts=attempts+1,due=now()+interval '90 seconds'
            from batch,push_devices p,device_sessions d,orders o,users u
            where q.id=batch.id and q.session_id=p.session_id and d.id=p.session_id and d.valid_until>now()
              and o.id=q.ticket and o.user_id=d.user_id and u.id=d.user_id and u.auth_version=d.auth_version
              and ((q.event='READY' and o.status='READY') or exists(
                select 1 from refunds r where r.order_id=o.id and r.status=q.event))
            returning q.id,p.session_id,p.endpoint,p.dh,p.auth,q.event,q.ticket
            """,(rs,n)->new Job(rs.getLong(1),rs.getObject(2,UUID.class),
                new Device(rs.getString(3),rs.getString(4),rs.getString(5)),rs.getString(6),rs.getObject(7,UUID.class)));
        for(var job:jobs){
            try{
                var req=sender().prepare(job.device,job.event+" "+job.ticket.toString().substring(0,8));
                int status=client.send(req,HttpResponse.BodyHandlers.discarding()).statusCode();
                if(status==404||status==410)
                    db.update("delete from push_devices where session_id=? and endpoint=?",job.session,job.device.endpoint);
                else if(status>=200 && status<300)db.update("delete from push_queue where id=?",job.id);
            }catch(InterruptedException stop){Thread.currentThread().interrupt();return;}
            catch(Exception failure){
                org.slf4j.LoggerFactory.getLogger(OrderAlerts.class).warn("Push failed ({})",failure.getClass().getSimpleName());
            }
        }
    }
}
