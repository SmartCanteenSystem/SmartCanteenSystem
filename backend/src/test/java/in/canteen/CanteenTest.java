package in.canteen;

import com.fasterxml.jackson.databind.*;
import java.util.*;
import static org.mockito.Mockito.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest
@AutoConfigureMockMvc(print = org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint.NONE)
class CanteenTest {
    static final String password = UUID.randomUUID().toString();
    static final String staffEmail = UUID.randomUUID()+"@example.test";
    static final String admin = UUID.randomUUID()+"@example.test";

    @DynamicPropertySource
    static void settings(DynamicPropertyRegistry registry) {
        registry.add("FRONTEND_ORIGIN", () -> "https://menu.example.test");
        registry.add("RAZORPAY_KEY_SECRET", () -> checkoutSecret);
        registry.add("RAZORPAY_WEBHOOK_SECRET", () -> webhookSecret);
        registry.add("JWT_SECRET", () -> password);
        registry.add("STAFF_EMAIL", () -> staffEmail);
        registry.add("STAFF_PASSWORD", () -> password);
        registry.add("ADMIN_EMAIL", () -> admin);
        registry.add("ADMIN_PASSWORD", () -> password);
    }

    // One isolated client per test instance. Repeated calls within a test share its limit.
    private static final java.util.concurrent.atomic.AtomicInteger clients=new java.util.concurrent.atomic.AtomicInteger();
    private final String client="198.51.100."+clients.incrementAndGet();
    @Autowired in.canteen.audit.Retention retention;
    @Autowired JdbcTemplate db;
    @Autowired BCryptPasswordEncoder passwords;
    @Autowired MockMvc mvc;

    // These tests share a database and create many orders in the same quarter hour.
    // Isolate unrelated scenarios from the accumulated bookings and restore the site limit.
    private int previousCapacity;
    @org.junit.jupiter.api.BeforeEach void reserveTestSpace(){
        previousCapacity=db.queryForObject("select capacity from kitchen_service",Integer.class);
        db.update("update kitchen_service set capacity=500");
    }
    @org.junit.jupiter.api.AfterEach void restoreTestSpace(){
        db.update("update kitchen_service set capacity=?",previousCapacity);
    }

    @Test void contractMatchesRegisteredRoutes() throws Exception {
        var mapping = mvc.getDispatcherServlet().getWebApplicationContext().getBean(
            "requestMappingHandlerMapping",
            org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping.class);
        var implemented = new TreeSet<String>();
        mapping.getHandlerMethods().keySet().forEach(route -> {
            for (var path : route.getPatternValues()) {
                if (!path.startsWith("/api/")) continue;
                var methods = route.getMethodsCondition().getMethods();
                assertFalse(methods.isEmpty(), path);
                for (var method : methods) implemented.add(method.name()+" "+path);
            }
        });
        var contract = new TreeSet<String>();
        try (var input = java.nio.file.Files.newInputStream(java.nio.file.Path.of("../docs/openapi.yaml"))) {
            var yaml = new org.yaml.snakeyaml.Yaml(
                new org.yaml.snakeyaml.constructor.SafeConstructor(new org.yaml.snakeyaml.LoaderOptions()));
            Map<String,Object> spec = yaml.load(input);
            ((Map<?,?>)spec.get("paths")).forEach((path, entry) -> {
                if (!path.toString().startsWith("/api/")) return;
                ((Map<?,?>)entry).forEach((method, operation) -> {
                    if (Set.of("get","post","put","patch","delete","head","options","trace").contains(method)) {
                        assertTrue(((Map<?,?>)operation).containsKey("responses"), path.toString());
                        contract.add(method.toString().toUpperCase(Locale.ROOT)+" "+path);
                    }
                });
            });
        }
        assertFalse(implemented.isEmpty());
        assertEquals(implemented, contract);
        assertEquals(200, mvc.perform(get("/actuator/health")).andReturn().getResponse().getStatus());
    }
    @Autowired ObjectMapper json;

    JsonNode call(String method, String path, String token, Object data, int expected) throws Exception {
        return call(method, path, token, data, expected, null);
    }

    JsonNode call(String method, String path, String token, Object data, int expected, Integer version) throws Exception {
        var req = request(org.springframework.http.HttpMethod.valueOf(method), "/api/"+path);
        req.with(r->{r.setRemoteAddr(client);return r;});
        if (version != null) req.header(path.startsWith("cart/") ? "X-Cart-Version" : "X-Catalog-Version",version);
        if (token != null) req.header("Authorization", "Bearer "+token);
        if (data != null) req.contentType("application/json").content(json.writeValueAsBytes(data));
        var result = mvc.perform(req).andReturn().getResponse();
        assertEquals(expected, result.getStatus(), method+" "+path);
        return json.readTree(result.getContentAsString());
    }

    String login(String email) throws Exception {
        return call("POST","login",null,Map.of("email",email,"password",password),200).get("token").asText();
    }

    @Test
    @org.junit.jupiter.api.extension.ExtendWith(org.springframework.boot.test.system.OutputCaptureExtension.class)
    void sessionsAndAudit(org.springframework.boot.test.system.CapturedOutput output) throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),409);
        String student=login(email), staff=login(staffEmail), manager=login(admin);
        String audit="admin/audit";
        call("GET",audit,null,null,401);
        call("GET",audit,staff,null,403);
        call("GET",audit,student,null,403);
        call("GET",audit+"?limit=101",manager,null,400);
        call("GET",audit+"?target=invalid",manager,null,400);
        String uid=db.queryForObject("select id::text from users where email=?",String.class,email);
        var response=mvc.perform(get("/api/me").header("Authorization","Bearer "+student))
            .andReturn().getResponse();
        assertEquals(200,response.getStatus());
        assertNull(response.getHeader("Set-Cookie"));
        assertEquals(401,mvc.perform(post("/api/logout").cookie(new jakarta.servlet.http.Cookie("session",student)))
            .andReturn().getResponse().getStatus());
        assertEquals(403,mvc.perform(post("/api/logout").header("Origin","https://other.example.test")
            .header("Authorization","Bearer "+student)).andReturn().getResponse().getStatus());
        call("POST","logout",student,null,204);
        call("GET","me",student,null,401);
        var events=call("GET",audit+"?actor="+uid+"&target="+uid+"&limit=1",manager,null,200);
        assertEquals("SESSION_REVOKED",events.at("/0/action").asText());
        var previous=call("GET",audit+"?actor="+uid+"&before="+events.at("/0/id").asText(),manager,null,200);
        assertEquals("REGISTER",previous.at("/0/action").asText());
        assertFalse(events.toString().contains(student));
        assertFalse(events.toString().contains(email));
        assertFalse(output.getAll().contains(email));
        assertFalse(output.getAll().contains(password));
        assertFalse(output.getAll().contains(student));
        assertThrows(org.springframework.dao.DataAccessException.class,()->
            db.update("delete from audit_logs where id=?",events.at("/0/id").asLong()));
    }

    @Test void loginThrottlesBeforeFurtherPasswordChecks() throws Exception {
        String address=UUID.randomUUID()+"@example.test";
        for(int i=0;i<=8;i++){
            var response=mvc.perform(post("/api/login").with(r->{r.setRemoteAddr("192.0.2.20");return r;})
                .contentType("application/json").content(json.writeValueAsBytes(Map.of("email",address,"password",password))))
                .andReturn().getResponse();
            assertEquals(i==8?429:401,response.getStatus());
            if(i==8)assertEquals("60",response.getHeader("Retry-After"));
        }
    }

    @Test void olderCustomersCanGetACodeAfterPasswordConfirmation() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","CUSTOMER"),201);
        var token=login(email);
        call("POST","recovery-code",token,Map.of("password","incorrect"),400);
        var code=call("POST","recovery-code",token,Map.of("password",password),200);
        assertTrue(code.hasNonNull("code"));
        call("POST","recovery-code",login(staffEmail),Map.of("password",password),403);
    }

    @Test void customerProfileRecoveryAndRevocation() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        var signup=Map.of("email",email,"password",password,"role","STUDENT",
            "name","Test Customer","mobile","9000000000","avatar",0);
        var registration=call("POST","register",null,signup,201);
        var token=login(email);
        var profile=call("GET","me",token,null,200);
        assertEquals("Test Customer",profile.path("name").asText());
        assertEquals("9000000000",profile.path("mobile").asText());
        assertEquals(0,profile.path("avatar").asInt(-1));
        assertFalse(profile.has("code"));
        String code=registration.get("code").asText();
        var next=UUID.randomUUID().toString();
        var recovery=Map.of("email",email,"code",code,"password",next);
        call("POST","recovery",null,Map.of("email",email,"code","wrong","password",next),400);
        assertNotEquals(code,call("POST","recovery",null,recovery,200).get("code").asText());
        call("POST","recovery",null,recovery,400);
        call("GET","me",token,null,401);
        call("POST","login",null,Map.of("email",email,"password",password),401);
        call("POST","login",null,Map.of("email",email,"password",next),200);
    }

    @Test void accessBoundaries() throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        for (String role : List.of("STAFF","ADMIN"))
            call("POST","register",null,Map.of("email",email,"password",password,"role",role),400);
        call("POST","login",null,Map.of("email",email,"password",password),401);
        call("GET","items",null,null,401);
        call("GET","items","invalid",null,401);
        for (String role : List.of("STUDENT","TEACHER","CUSTOMER")) {
            var address = role+email;
            var signup = Map.of("email",address,"password",password,"role",role);
            assertEquals(2,call("POST","register",null,signup,201).size());
            var token = login(address.toLowerCase(Locale.ROOT));
            assertEquals(role,call("GET","me",token,null,200).get("role").asText());
            call("POST","admin/categories",token,Map.of("name","Test"),403);
            call("POST","register",null,signup,409);
        }
    }

    @Test void deviceAndMenuFeedback() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        var response=mvc.perform(post("/api/login").contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("email",email,"password",password)))).andReturn().getResponse();
        var cookie=response.getCookie("canteen_session");
        assertNotNull(cookie);
        assertTrue(cookie.isHttpOnly());
        assertTrue(cookie.getSecure());
        var result=json.readTree(response.getContentAsString());
        var id=result.get("sessionId").asText();
        var token=result.get("token").asText();
        var body=json.writeValueAsBytes(Map.of("sessionId",id));
        call("POST","session",null,Map.of("sessionId",id),401);
        assertEquals(200,mvc.perform(post("/api/session").cookie(cookie).contentType("application/json")
            .content(body)).andReturn().getResponse().getStatus());
        var manager=login(admin);
        call("GET","admin/feedback",token,null,403);
        call("PUT","orders/feedback",token,Map.of("message","  "),400);
        call("PUT","orders/feedback",token,Map.of("message","More tea"),200);
        call("PUT","orders/feedback",token,Map.of("message","More coffee"),200);
        assertEquals(1,call("GET","orders/feedback",token,null,200).size());
        assertEquals("More coffee",call("GET","admin/feedback",manager,null,200).at("/0/message").asText());
        var cat=call("POST","admin/categories",manager,Map.of("name",UUID.randomUUID()),201).get("id").asLong();
        var data=new HashMap<String,Object>(Map.of("categoryId",cat,"name","Coffee","price",12,
            "description","Hot","available",true,"photo","data:image/jpeg;base64,AAAA"));
        call("POST","admin/items",manager,data,400);
        var image=new java.awt.image.BufferedImage(12,12,java.awt.image.BufferedImage.TYPE_INT_RGB);
        var bytes=new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(image,"jpg",bytes);
        data.put("photo","data:image/jpeg;base64,"+Base64.getEncoder().encodeToString(bytes.toByteArray()));
        call("POST","admin/items",token,data,403);
        var item=call("POST","admin/items",manager,data,201);
        var path="/api/photos/"+item.get("photoId").asText();
        assertEquals(200,mvc.perform(get(path)).andReturn().getResponse().getStatus());
        data.put("photo","");
        call("PUT","admin/items/"+item.get("id"),manager,data,200,0);
        assertEquals(404,mvc.perform(get(path)).andReturn().getResponse().getStatus());
        call("POST","logout",token,null,204);
        assertEquals(401,mvc.perform(post("/api/session").cookie(cookie).contentType("application/json")
            .content(body)).andReturn().getResponse().getStatus());
    }

    @Test void sharedCatalog() throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        String customer = login(email), manager = login(admin);
        String name = UUID.randomUUID().toString();
        var id = call("POST","admin/categories",manager,Map.of("name",name),201).get("id").asLong();
        var change=call("GET","admin/audit?target="+id+"&action=CREATE",manager,null,200);
        assertEquals("CATEGORY",change.at("/0/kind").asText());
        assertEquals(db.queryForObject("select id::text from users where email=?",String.class,admin),
                     change.at("/0/actor").asText());
        var category = "admin/categories/"+id;
        call("PUT",category,manager,Map.of("name","New "+name),428);
        call("PUT",category,manager,Map.of("name","New "+name),200,0);
        call("PUT",category,manager,Map.of("name","Lost "+name),412,0);
        call("DELETE",category,manager,null,412,0);
        var dish = new HashMap<String,Object>(Map.of("categoryId",id,"name","Tea","price",-1,
            "description","Ginger","available",true));
        call("POST","admin/items",manager,dish,400);
        dish.put("price",12.50);
        dish.put("prepMinutes",61);
        call("POST","admin/items",manager,dish,400);
        dish.put("prepMinutes",17);
        var path = "items/"+call("POST","admin/items",manager,dish,201).get("id").asLong();
        call("DELETE",category,manager,null,409,1);
        dish.put("name","Masala tea");
        assertEquals(17,call("GET",path,manager,null,200).get("prepMinutes").asInt());
        var otherEditor = call("GET",path,manager,null,200).get("version").asInt();
        var saved = call("PUT","admin/"+path,manager,dish,200,0);
        assertEquals(1,saved.get("version").asInt());
        dish.put("name","Outdated");
        call("PUT","admin/"+path,manager,dish,412,otherEditor);
        call("DELETE","admin/"+path,manager,null,412,otherEditor);
        call("PATCH","admin/"+path+"/availability",manager,Map.of("available",false),412,otherEditor);
        call("PATCH","admin/"+path+"/availability",manager,Map.of("available",false),200,1);
        var item = call("GET",path,customer,null,200);
        assertFalse(item.get("available").asBoolean());
        assertEquals(12.5,item.get("price").asDouble());
        assertEquals("Masala tea",item.get("name").asText());
        var match = call("GET","items?q=GiNgEr&available=false&categoryId="+id,customer,null,200);
        assertEquals(1,match.size());
        assertEquals(item,match.get(0));
        assertTrue(call("GET","items?q=tea&available=true&categoryId="+id,customer,null,200).isEmpty());
        call("DELETE","admin/"+path,manager,null,204,2);
        call("GET",path,customer,null,404);
        call("DELETE",category,manager,null,204,1);
    }

    @ParameterizedTest
    @ValueSource(strings={"STUDENT","TEACHER","CUSTOMER","STAFF","ADMIN"})
    void catalogMatrix(String role) throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        db.update("insert into users(email,password_hash,role) values (?,?,?)",
                  email,passwords.encode(password),role);
        String token = login(email);
        boolean allowed = role.equals("ADMIN");
        call("GET","cart",token,null,allowed || role.equals("STAFF") ? 403 : 200);
        String name = UUID.randomUUID().toString();
        var category = call("POST","admin/categories",token,Map.of("name",name),allowed?201:403);
        long id = allowed ? category.get("id").asLong() : -1;
        String categoryPath = "admin/categories/"+id;
        call("PUT",categoryPath,token,Map.of("name","New "+name),allowed?200:403,0);
        var input = new HashMap<String,Object>(Map.of("categoryId",id,"name","Coffee","price",20,
            "description","Hot","available",true));
        var dish = call("POST","admin/items",token,input,allowed?201:403);
        String path = "admin/items/"+(allowed ? dish.get("id").asLong() : -1);
        input.put("price",25);
        call("PUT",path,token,input,allowed?200:403,0);
        call("PATCH",path+"/availability",token,Map.of("available",false),allowed?200:403,1);
        call("DELETE",path,token,null,allowed?204:403,2);
        call("DELETE",categoryPath,token,null,allowed?204:403,1);
        db.update("delete from users where email=?",email);
    }

    @Test void originPolicy() throws Exception {
        String allowed = "https://menu.example.test";
        for (String origin : List.of(allowed,allowed+".invalid")) {
            var result = mvc.perform(options("/api/admin/items/1")
                .header("Origin",origin)
                .header("Access-Control-Request-Method","PUT")
                .header("Access-Control-Request-Headers","authorization,content-type,x-catalog-version"))
                .andReturn().getResponse();
            assertEquals(origin.equals(allowed)?200:403,result.getStatus());
            assertEquals(origin.equals(allowed)?allowed:null,result.getHeader("Access-Control-Allow-Origin"));
        }
    }
    @Test void cartOwnershipAndPricing() throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        String other = "other"+email;
        for (String address : List.of(email,other))
            call("POST","register",null,Map.of("email",address,"password",password,"role","TEACHER"),201);
        String customer = login(email), second = login(other), manager = login(admin);
        call("GET","cart",null,null,401);
        call("GET","cart",manager,null,403);
        assertTrue(call("GET","cart",customer,null,200).path("lines").isEmpty());
        var cat = call("POST","admin/categories",manager,Map.of("name",UUID.randomUUID().toString()),201);
        var dish = new HashMap<String,Object>(Map.of("name","Tea","description","Hot","price",12.50,
            "available",true,"categoryId",cat.get("id").asLong()));
        long id = call("POST","admin/items",manager,dish,201).get("id").asLong();
        var add = Map.of("itemId",id,"quantity",1);
        call("POST","cart/items",customer,Map.of("itemId",id,"quantity",1,"price",0),400);
        call("POST","cart/items",customer,Map.of("itemId",id,"quantity",1.5),400);
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> call("POST","cart/items",customer,add,200));
            var two = pool.submit(() -> call("POST","cart/items",customer,add,200));
            one.get(); two.get();
        }
        var cart = call("GET","cart",login(email),null,200);
        assertEquals(1,cart.get("lines").size());
        assertEquals(2,cart.get("count").asInt());
        assertEquals(25,cart.get("subtotal").asDouble());
        String path = "cart/items/"+cart.at("/lines/0/id").asLong();
        call("DELETE",path,second,null,404,2);
        call("PUT",path,second,Map.of("quantity",4),404,2);
        assertTrue(call("GET","cart",second,null,200).path("lines").isEmpty());
        call("POST","cart/items",customer,Map.of("itemId",id,"quantity",20),409);
        call("PUT",path,customer,Map.of("quantity",0),400,2);
        call("PUT",path,customer,Map.of("quantity",3),428);
        call("PUT",path,customer,Map.of("quantity",3),412,1);
        call("PUT",path,customer,Map.of("quantity",3),200,2);
        dish.put("price",14);
        call("PUT","admin/items/"+id,manager,dish,200,0);
        var updated = call("GET","cart",customer,null,200);
        assertFalse(updated.get("ready").asBoolean());
        assertEquals(42,updated.get("subtotal").asDouble());
        call("PUT",path,customer,Map.of("quantity",3,"acceptedPrice",12.5),412,3);
        assertTrue(call("PUT",path,customer,Map.of("quantity",3,"acceptedPrice",14),200,3)
            .get("ready").asBoolean());
        call("PATCH","admin/items/"+id+"/availability",manager,Map.of("available",false),200,1);
        call("POST","cart/items",customer,add,409);
        assertEquals(0,call("GET","cart",customer,null,200).get("subtotal").asDouble());
        call("DELETE","admin/items/"+id,manager,null,204,2);
        assertFalse(call("GET","cart",customer,null,200).at("/lines/0/available").asBoolean());
        assertTrue(call("DELETE",path,customer,null,200,4).get("lines").isEmpty());
        call("DELETE","admin/categories/"+cat.get("id").asLong(),manager,null,204,0);
    }

    @Test void submissionUpgradePreservesCatalogAndAccount() {
        String schema="upgrade_"+UUID.randomUUID().toString().replace("-","");
        var source=db.getDataSource();
        try {
            org.flywaydb.core.Flyway.configure().dataSource(source).schemas(schema).defaultSchema(schema)
                .locations("classpath:db/migration").target("4").load().migrate();
            db.update("insert into "+schema+".users(email,password_hash,role) values('fixture@example.test','disabled','STUDENT')");
            db.update("insert into "+schema+".categories(name) values('Breakfast')");
            db.update("insert into "+schema+".menu_items(category_id,name,description,price,available) values(1,'Tea','Hot',12.50,true)");
            var upgraded=org.flywaydb.core.Flyway.configure().dataSource(source).schemas(schema)
                .defaultSchema(schema).locations("classpath:db/migration").load();
            upgraded.migrate();
            upgraded.validate();
            assertEquals("STUDENT",db.queryForObject("select role from "+schema+".users where email='fixture@example.test'",String.class));
            assertEquals(1,db.queryForObject("select count(*) from "+schema+".menu_items i join "+schema+".categories c on c.id=i.category_id where i.name='Tea' and i.price=12.50 and i.available and c.name='Breakfast'",Integer.class));
            assertEquals(0,upgraded.migrate().migrationsExecuted);
        } finally {
            db.execute("drop schema if exists "+schema+" cascade");
        }
    }

    @Test void placementRollbackAndConcurrentAvailability() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        String user=login(email), manager=login(admin);
        String key=UUID.randomUUID().toString();
        long category=call("POST","admin/categories",manager,Map.of("name",key),201).get("id").asLong();
        long item=call("POST","admin/items",manager,Map.of("name","Test lunch","price",25,
            "description","Fixture","categoryId",category,"available",true),201).get("id").asLong();
        var cart=call("POST","cart/items",user,Map.of("itemId",item,"quantity",2),200);
        var request=Map.of("requestId",key,"reviewId",call("GET","orders/review",user,null,200).get("reviewId"));
        long owner=db.queryForObject("select id from users where email=?",Long.class,email);
        // Force the final cart clear to fail after the order, lines and history are written.
        db.execute("create function fail_clear_"+owner+"() returns trigger language plpgsql as $$ begin raise exception 'rollback fixture' using errcode='23514'; end $$");
        try {
            db.execute("create trigger test_clear_"+owner+" before delete on cart_items for each row when (old.user_id="+owner+") execute function fail_clear_"+owner+"()");
            try {
                int code=mvc.perform(post("/api/orders").header("Authorization","Bearer "+user)
                    .contentType("application/json").content(json.writeValueAsBytes(request))).andReturn().getResponse().getStatus();
                assertTrue(code>=400);
            } catch(jakarta.servlet.ServletException ex) {
                assertTrue(org.springframework.core.NestedExceptionUtils.getMostSpecificCause(ex).getMessage().contains("rollback fixture"));
            }
        } finally {
            db.execute("drop function fail_clear_"+owner+"() cascade");
        }
        assertEquals(cart,call("GET","cart",user,null,200));
        assertEquals(0,db.queryForObject("select count(*) from orders where user_id=?",Integer.class,owner));
        assertEquals(0,db.queryForObject("select count(*) from order_items where menu_item_id=?",Integer.class,item));
        assertEquals(0,db.queryForObject("select count(*) from order_status_history where actor_id=?",Integer.class,owner));

        var start=new java.util.concurrent.CyclicBarrier(3);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(3)) {
            java.util.concurrent.Callable<Integer> place=()->{
                start.await(10,java.util.concurrent.TimeUnit.SECONDS);
                return mvc.perform(post("/api/orders").header("Authorization","Bearer "+user)
                    .contentType("application/json").content(json.writeValueAsBytes(request))).andReturn().getResponse().getStatus();
            };
            var first=pool.submit(place);
            var second=pool.submit(place);
            start.await(10,java.util.concurrent.TimeUnit.SECONDS);
            call("PATCH","admin/items/"+item+"/availability",manager,Map.of("available",false),200,0);
            int status=first.get();
            assertTrue(Set.of(200,409,412).contains(status));
            assertEquals(status,second.get());
            int count=status==200?1:0;
            assertEquals(count,db.queryForObject("select count(*) from orders where user_id=?",Integer.class,owner));
            assertEquals(count,db.queryForObject("select count(*) from order_items where menu_item_id=?",Integer.class,item));
            assertEquals(count,db.queryForObject("select count(*) from order_status_history where actor_id=?",Integer.class,owner));
            assertEquals(1-count,call("GET","cart",user,null,200).get("lines").size());
        }
    }

    @org.springframework.transaction.annotation.Transactional
    @Test void orderAlertsAndLimits() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        String user=login(email),chef=login(staffEmail),path="orders/alerts";
        var state=call("GET",path,user,null,200);
        assertFalse(state.get("enabled").asBoolean());
        String key=state.get("applicationKey").asText();
        assertEquals(87,key.length());
        var sub=Map.of("endpoint","https://fcm.googleapis.com/fcm/send/test-device","dh",key,"auth","a".repeat(22));
        call("PUT",path,user,Map.of("endpoint","https://example.org/fake","dh",key,"auth","a".repeat(22)),400);
        call("PUT",path,user,sub,204);
        assertTrue(call("GET",path,user,null,200).get("enabled").asBoolean());
        UUID ticket=UUID.randomUUID();
        db.update("insert into orders(id,user_id,request_id,review_id,total,status,payment_status,payment_method) select ?,id,?,?,25,'PREPARING','VERIFIED','CASH' from users where email=?",
            ticket,UUID.randomUUID(),"a".repeat(64),email);
        db.update("update orders set status='READY' where id=?",ticket);
        assertEquals("READY",db.queryForObject("select event from push_queue where ticket=?",String.class,ticket));
        call("DELETE",path,user,null,204);
        assertEquals(0,db.queryForObject("select count(*) from push_queue where ticket=?",Integer.class,ticket));
        assertFalse(call("GET",path,user,null,200).get("enabled").asBoolean());
        var plan=call("GET","kitchen/service",chef,null,200);
        for(double cap:new double[]{0,-1,1.5,501})
            call("PUT","kitchen/service",chef,Map.of("revision",plan.get("revision"),"accepting",true,"capacity",cap),400);
        var reduced=call("PUT","kitchen/service",chef,Map.of("revision",plan.get("revision"),"accepting",true,"capacity",1),200);
        var slot=reduced.at("/slots/0").asText();
        UUID id=UUID.randomUUID();
        try {
            db.update("insert into orders(id,user_id,request_id,review_id,total,pickup_at) select ?,id,?,?,25,?::timestamptz from users where email=?",
                id,UUID.randomUUID(),"d".repeat(64),slot,email);
            assertFalse(call("GET","orders/service",user,null,200).get("slots").toString().contains(slot));
            db.update("update orders set status='CANCELLED' where id=?",id);
            assertTrue(call("GET","orders/service",user,null,200).get("slots").toString().contains(slot));
        } finally {
            call("PUT","kitchen/service",chef,Map.of("revision",reduced.get("revision"),"accepting",true,"capacity",plan.get("capacity")),200);
        }
    }

    @Test void dishReportAndPenalty() throws Exception {
        String manager=login(admin), email=UUID.randomUUID()+"@example.test";
        var tokens=new ArrayList<String>();
        for(int i=0;i<4;i++) {
            String address=i+email;
            call("POST","register",null,Map.of("email",address,"password",password,"role","STUDENT"),201);
            tokens.add(login(address));
        }
        String owner=tokens.getFirst();
        long category=call("POST","admin/categories",manager,Map.of("name",UUID.randomUUID().toString()),201).get("id").asLong();
        long dish=call("POST","admin/items",manager,Map.of("name","Toast","categoryId",category,
            "price",25,"available",true,"description","Fresh"),201).get("id").asLong();
        UUID id=UUID.randomUUID();
        db.update("""
            insert into orders(id,user_id,request_id,review_id,total,status,payment_status,payment_method)
            select ?,id,?,?,25,'READY','VERIFIED','CASH' from users where email=?
            """,id,UUID.randomUUID(),"c".repeat(64),"0"+email);
        long line=db.queryForObject("insert into order_items(order_id,menu_item_id,name,quantity,unit_price) values (?,?,'Toast',1,25) returning id",Long.class,id,dish);
        String write="orders/"+id+"/reviews/"+line, list="orders/dishes/"+dish+"/reviews",
               report="orders/reviews/"+line+"/report", decision="admin/reviews/"+line;
        var body=Map.of("message","Nice toast");
        call("POST",write,owner,body,409);
        db.update("update orders set status='COLLECTED' where id=?",id);
        call("POST",write,tokens.get(1),body,409);
        call("POST",write,owner,Map.of("message"," "),400);
        call("POST",write,owner,body,204);
        call("POST",write,owner,body,409);
        assertEquals("Nice toast",call("GET",list,tokens.get(1),null,200).at("/0/message").asText());
        var reason=Map.of("reason","SPAM");
        call("POST",report,owner,reason,409);
        call("POST",report,tokens.get(1),reason,204);
        call("POST",report,tokens.get(1),reason,409);
        call("POST",report,tokens.get(2),reason,204);
        var sanction=Map.of("remove",true,"amount",12);
        call("POST",decision,manager,sanction,409);
        call("POST",report,tokens.get(3),reason,204);
        assertEquals(0,call("GET",list,owner,null,200).size());
        call("POST",decision,owner,sanction,403);
        call("POST",decision,manager,Map.of("remove",true,"amount",501),400);
        call("POST",decision,manager,Map.of("remove",true,"amount",2.5),400);
        call("POST","cart/items",owner,Map.of("itemId",dish,"quantity",1),200);
        var old=call("GET","orders/review",owner,null,200);
        assertTrue(old.path("penalty").isNull());
        call("POST",decision,manager,sanction,204);
        call("POST",decision,manager,sanction,409);
        String key=UUID.randomUUID().toString();
        call("POST","orders",owner,Map.of("requestId",key,"reviewId",old.get("reviewId")),412);
        var review=call("GET","orders/review",owner,null,200);
        assertEquals(12,review.at("/penalty/amount").asInt());
        call("POST","orders",owner,Map.of("requestId",key,"reviewId",review.get("reviewId")),412);
        var accepted=Map.of("requestId",key,"reviewId",review.get("reviewId"),"acceptedPenalty",12);
        var placed=call("POST","orders",owner,accepted,200);
        assertEquals(37,placed.at("/summary/total").asInt());
        assertEquals(placed,call("POST","orders",owner,accepted,200));
        assertEquals(placed.at("/summary/id"),call("GET","orders/review",owner,null,200).at("/penalty/pendingOrder"));
        call("POST","orders/"+placed.at("/summary/id").asText()+"/cancel",owner,null,204);
        assertEquals(12,call("GET","orders/review",owner,null,200).at("/penalty/amount").asInt());
    }
    @Test void checkoutRejectsChangesAndDeduplicates() throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        for (String address : List.of(email,"other"+email))
            call("POST","register",null,Map.of("email",address,"password",password,"role","CUSTOMER"),201);
        String customer=login(email), second=login("other"+email), manager=login(admin);
        call("GET","orders",manager,null,403);
        String key = UUID.randomUUID().toString();
        var empty = call("GET","orders/review",customer,null,200);
        call("POST","orders",customer,Map.of("requestId",key,"reviewId",empty.get("reviewId")),409);
        var category = call("POST","admin/categories",manager,Map.of("name",key),201).get("id").asLong();
        var input = new HashMap<String,Object>(Map.of("categoryId",category,"name","Juice",
            "price",12.5,"available",true,"description","Fresh"));
        long dish = call("POST","admin/items",manager,input,201).get("id").asLong();
        String path="admin/items/"+dish;
        var cart = call("POST","cart/items",customer,Map.of("itemId",dish,"quantity",2),200);
        long line = cart.at("/lines/0/id").asLong();
        var review = call("GET","orders/review",customer,null,200);
        var first = Map.of("requestId",key,"reviewId",review.get("reviewId"));
        input.put("price",15);
        call("PUT",path,manager,input,200,0);
        call("POST","orders",customer,first,412);
        assertEquals(2,call("GET","cart",customer,null,200).get("count").asInt());
        call("PUT","cart/items/"+line,customer,Map.of("quantity",2,"acceptedPrice",15),200,1);
        call("PATCH",path+"/availability",manager,Map.of("available",false),200,1);
        var blocked = call("GET","orders/review",customer,null,200);
        call("POST","orders",customer,Map.of("requestId",key,"reviewId",blocked.get("reviewId")),409);
        call("PATCH",path+"/availability",manager,Map.of("available",true),200,2);
        var current=call("GET","orders/review",customer,null,200);
        var place=Map.of("requestId",key,"reviewId",current.get("reviewId"));
        String chef=login(staffEmail);
        var plan=call("GET","orders/service",customer,null,200);
        var change=Map.of("revision",plan.get("revision"),"accepting",false);
        call("PUT","kitchen/service",customer,change,403);
        var paused=call("PUT","kitchen/service",chef,change,200);
        try {
            call("PUT","kitchen/service",chef,change,409);
            call("POST","orders",customer,place,422);
        } finally {
            call("PUT","kitchen/service",chef,Map.of("revision",paused.get("revision"),"accepting",true),200);
        }
        call("POST","orders",customer,Map.of("requestId",key,"reviewId",current.get("reviewId"),
            "pickupAt","2020-01-01T00:00:00Z"),422);
        var slot=plan.at("/slots/3").asText();
        var timed=Map.of("requestId",key,"reviewId",current.get("reviewId"),"pickupAt",slot);
        JsonNode order;
        try (var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var one=pool.submit(()->call("POST","orders",customer,timed,200));
            var two=pool.submit(()->call("POST","orders",customer,timed,200));
            order=one.get();
            assertEquals(order,two.get());
        }
        assertEquals(slot,order.at("/summary/pickupAt").asText());
        call("POST","orders",customer,place,409);
        assertEquals(30,order.at("/summary/total").asDouble());
        assertEquals("PENDING",order.at("/summary/paymentStatus").asText());
        assertEquals("AWAITING_PAYMENT",order.at("/summary/status").asText());
        var id=UUID.fromString(order.at("/summary/id").asText());
        assertEquals(1,db.queryForObject("select count(*) from order_status_history where order_id=?",Integer.class,id));
        assertEquals(1,call("GET","orders",customer,null,200).size());
        call("POST","orders",customer,first,409);
        call("GET","orders/"+id,second,null,404);
        assertTrue(call("GET","cart",customer,null,200).get("lines").isEmpty());
        var reorder=Map.of("cartVersion",call("GET","cart",customer,null,200).get("version").asLong());
        call("POST","orders/"+id+"/reorder",second,Map.of("cartVersion",call("GET","cart",second,null,200).get("version").asLong()),404);
        call("POST","orders/"+id+"/reorder",customer,reorder,204);
        call("POST","orders/"+id+"/reorder",customer,reorder,412);
        assertEquals(2,call("GET","cart",customer,null,200).get("count").asInt());
        call("DELETE",path,manager,null,204,3);
        call("DELETE","admin/categories/"+category,manager,null,204,0);
        assertEquals(order,call("GET","orders/"+id,login(email),null,200));
        call("POST","orders/"+id+"/cancel",second,null,404);
        call("POST","orders/"+id+"/cancel",customer,null,204);
        call("POST","orders/"+id+"/cancel",customer,null,204);
        assertEquals("CANCELLED",call("GET","orders/"+id,customer,null,200).at("/summary/status").asText());
    }

    @ParameterizedTest
    @ValueSource(strings={"RAZORPAY","UPI","CASH"})
    void kitchenRequiresVerifiedPayment(String method) throws Exception {
        var email = UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT",
            "name","Aditya Dhote","mobile","9000000000","avatar",1),201);
        String customer = login(email), staff = login(staffEmail);
        var owner = db.queryForObject("select id from users where email=?",Long.class,email);
        UUID id = UUID.randomUUID();
        db.update("""
            insert into orders(id,user_id,request_id,review_id,total,payment_method)
            values (?,?,?,?,?,?)
            """,id,owner,UUID.randomUUID(),"0".repeat(64),60,method);
        db.update("""
            insert into order_items(order_id,name,unit_price,quantity)
            values (?,'Chai',10,2),(?,'Poha',40,1)
            """,id,id);
        db.update("insert into order_status_history(order_id,status,actor_id) values (?,'AWAITING_PAYMENT',?)",id,owner);
        String command="kitchen/"+id+"/advance";
        var accept = Map.of("expected","PAID");
        var prepare = Map.of("expected","ACCEPTED");
        call("GET","kitchen",customer,null,403);
        call("GET","kitchen/board",customer,null,403);
        call("GET","kitchen/board",null,null,401);
        call("POST",command,customer,accept,403);
        call("GET","kitchen",login(admin),null,403);
        call("GET","orders/"+id,staff,null,403);
        for (String payment : List.of("PENDING","FAILED")) {
            db.update("update orders set payment_status=? where id=?",payment,id);
            assertFalse(call("GET","kitchen",staff,null,200).toString().contains(id.toString()));
            call("POST",command,staff,accept,409);
            call("POST",command,staff,prepare,409);
        }
        // Synthetic payment fixture only. No customer or kitchen endpoint can set this.
        db.update("update orders set status='PAID',payment_status='VERIFIED' where id=?",id);
        db.update("insert into order_status_history(order_id,status,actor_id) values (?,'PAID',?)",id,owner);
        var queue = call("GET","kitchen?status=PAID",staff,null,200);
        var ticket = queue.findParents("id").stream().filter(n->n.get("id").asText().equals(id.toString())).findFirst().orElseThrow();
        assertEquals(2,ticket.get("lines").size());
        assertEquals(2,ticket.at("/lines/0/quantity").asInt());
        assertFalse(ticket.has("userId"));
        assertEquals("Aditya Dhote",ticket.path("customerName").asText());
        assertFalse(ticket.has("mobile") || ticket.has("email"));
        assertTrue(ticket.at("/lines/0/prepMinutes").asInt()>0);
        assertTrue(ticket.get("paidAt").isTextual());
        var board=call("GET","kitchen/board",staff,null,200);
        assertTrue(board.path("updatedAt").isTextual());
        assertTrue(board.path("tokens").size()<=120);
        for(var row:board.path("tokens")){
            assertEquals(2,row.size());
            assertTrue(row.path("token").asText().matches("[a-f0-9]{8}"));
        }
        var forecast=call("GET","orders/"+id,customer,null,200).path("queueEstimate");
        assertTrue(forecast.path("estimatedReadyAt").isTextual());
        assertTrue(forecast.path("ordersAhead").asInt(-1)>=0);
        call("POST",command,staff,prepare,409);
        try (var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Integer> task = () -> mvc.perform(post("/api/"+command)
                .header("Authorization","Bearer "+staff).contentType("application/json")
                .content(json.writeValueAsBytes(accept))).andReturn().getResponse().getStatus();
            var first=pool.submit(task);
            var second=pool.submit(task);
            assertEquals(Set.of(204,409),Set.of(first.get(),second.get()));
        }
        db.update("update orders set pickup_at=now()+interval '45 minutes' where id=?",id);
        call("POST",command,staff,prepare,409);
        db.update("update order_items set prep_minutes=30 where order_id=?",id);
        db.update("update orders set pickup_at=now()+interval '28 minutes' where id=?",id);
        call("POST",command,staff,prepare,204);
        var cooking = call("GET","kitchen?status=PREPARING",staff,null,200);
        assertTrue(cooking.findParents("id").stream().anyMatch(n -> n.get("id").asText().equals(id.toString()) && n.path("startedAt").isTextual()));
        call("POST",command,staff,Map.of("expected","PREPARING"),409);
        db.update("update orders set pickup_at=now()+interval '14 minutes' where id=?",id);
        call("POST",command,staff,Map.of("expected","PREPARING"),204);
        assertFalse(call("GET","kitchen",staff,null,200).toString().contains(id.toString()));
        var order = call("GET","orders/"+id,customer,null,200);
        assertEquals("READY",order.at("/summary/status").asText());
        assertEquals(List.of("AWAITING_PAYMENT","PAID","ACCEPTED","PREPARING","READY"),
            order.get("history").findValuesAsText("status"));
    }
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    in.canteen.payments.Razorpay gateway;
    static final String checkoutSecret = UUID.randomUUID().toString();
    static final String webhookSecret = UUID.randomUUID().toString();

    String sign(String key, byte[] data) throws Exception {
        var mac = javax.crypto.Mac.getInstance("HmacSHA256");
        mac.init(new javax.crypto.spec.SecretKeySpec(key.getBytes(java.nio.charset.StandardCharsets.UTF_8),"HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(data));
    }

    int webhook(String event, byte[] body, String signature) throws Exception {
        return mvc.perform(post("/api/payments/webhook").contentType("application/json").content(body)
            .header("x-razorpay-event-id",event).header("X-Razorpay-Signature",signature))
            .andReturn().getResponse().getStatus();
    }

    @ParameterizedTest
    @ValueSource(booleans={true,false})
    void captureRequiresVerifiedProviderFacts(boolean webhookFirst) throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        for (String address: List.of(email,"other"+email))
            call("POST","register",null,Map.of("email",address,"password",password,"role","STUDENT"),201);
        String customer=login(email), other=login("other"+email);
        Long owner=db.queryForObject("select id from users where email=?",Long.class,email);
        UUID id=UUID.randomUUID();
        db.update("insert into orders(id,user_id,request_id,review_id,total) values (?,?,?,?,?)",
            id,owner,UUID.randomUUID(),"a".repeat(64),60);
        String provider="order_"+id.toString().replace("-","");
        String payment="pay_"+provider.substring(6);
        String path="payments/"+id;
        when(gateway.publicKey()).thenReturn("rzp_test_fixture");
        when(gateway.create(id.toString(),6000L)).thenReturn(provider);
        call("POST",path+"/checkout",null,null,401);
        call("POST",path+"/checkout",login(staffEmail),null,403);
        call("POST",path+"/checkout",other,null,404);
        db.update("update orders set total=0.99 where id=?",id);
        call("POST",path+"/checkout",customer,null,400);
        assertEquals(0,db.queryForObject("select count(*) from payments where order_id=?",Integer.class,id));
        db.update("update orders set total=60 where id=?",id);
        var checkout=call("POST",path+"/checkout",customer,Map.of("amount",1),200);
        assertEquals(6000,checkout.get("amount").asInt());
        assertEquals(checkout,call("POST",path+"/checkout",customer,null,200));
        verify(gateway,times(1)).create(id.toString(),6000L);

        var proof=new HashMap<>(Map.of("providerOrder",provider,"payment",payment,"signature","0".repeat(64)));
        call("POST",path+"/verify",customer,proof,400);
        proof.put("signature",sign(checkoutSecret,(provider+"|"+payment).getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        call("POST",path+"/verify",other,proof,404);
        var facts=json.createObjectNode().put("id",payment).put("order_id",provider).put("amount",1)
            .put("currency","INR").put("captured",true).put("status","captured").put("amount_refunded",0);
        when(gateway.fetch(payment)).thenReturn(facts);
        call("POST",path+"/verify",customer,proof,409);
        facts.put("amount",6000).put("amount_refunded",1);
        call("POST",path+"/verify",customer,proof,409);
        facts.put("amount_refunded",0).put("captured",false);
        call("POST",path+"/verify",customer,proof,409);
        facts.put("captured",true).put("currency","USD");
        call("POST",path+"/verify",customer,proof,409);
        facts.put("currency","INR").put("order_id","order_other");
        call("POST",path+"/verify",customer,proof,409);
        facts.put("order_id",provider);

        var failure = Map.of("event","payment.failed","payload",Map.of("payment",Map.of("entity",
            Map.of("order_id",provider,"id","pay_declined"))));
        byte[] declined=json.writeValueAsBytes(failure);
        String signedFailure=sign(webhookSecret,declined);
        assertEquals(204,webhook(provider+"-failed",declined,signedFailure));
        assertEquals(204,webhook(provider+"-failed",declined,signedFailure));
        assertEquals(checkout,call("POST",path+"/checkout",customer,null,200));
        verify(gateway,times(1)).create(id.toString(),6000L);

        var event=Map.of("event","payment.captured","payload",Map.of("payment",Map.of("entity",facts)));
        byte[] body=json.writeValueAsBytes(event);
        String signature=sign(webhookSecret,body);
        assertEquals(400,webhook(provider,body,sign(checkoutSecret,body)));
        assertEquals(400,webhook(provider,body,signedFailure));
        assertEquals("AWAITING_PAYMENT",db.queryForObject("select status from orders where id=?",String.class,id));
        if(webhookFirst) assertEquals(204,webhook(provider,body,signature));
        call("POST",path+"/verify",customer,proof,204);
        assertEquals(204,webhook(provider,body,signature));
        assertEquals(204,webhook(provider,body,signature));
        call("POST",path+"/checkout",customer,null,409);
        assertEquals("PAID",db.queryForObject("select status from orders where id=?",String.class,id));
        assertEquals(1,db.queryForObject("select count(*) from order_status_history where order_id=? and status='PAID'",Integer.class,id));
        assertEquals(1,db.queryForObject("select count(*) from payment_events where event_id=?",Integer.class,provider));
    }
    @ParameterizedTest
    @ValueSource(strings={"CASH","UPI"})
    @org.junit.jupiter.api.extension.ExtendWith(org.springframework.boot.test.system.OutputCaptureExtension.class)
    void counterRequiresStaffAndSingleSettlement(String method, org.springframework.boot.test.system.CapturedOutput output) throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        for(String address:List.of(email,"other"+email))
            call("POST","register",null,Map.of("email",address,"password",password,"role","STUDENT"),201);
        String customer=login(email), other=login("other"+email), staff=login(staffEmail);
        UUID order=UUID.randomUUID();
        db.update("insert into orders(id,user_id,request_id,review_id,total) select ?,id,?,?,55 from users where email=?",
            order,UUID.randomUUID(),"b".repeat(64),email);
        String path="payments/"+order+"/counter";
        var selection=new HashMap<>(Map.of("method",method));
        if(method.equals("UPI")) selection.put("reference","123456789000");
        call("GET","counter",customer,null,403);
        call("POST",path,other,selection,404);
        call("POST",path,staff,selection,403);
        call("POST",path,customer,selection,204);
        call("POST",path,customer,selection,409);
        assertTrue(call("GET",path,other,null,200).isEmpty());
        var id=call("GET",path,customer,null,200).get(0).get("id").asText();
        assertTrue(call("GET","counter",staff,null,200).toString().contains(id));
        when(gateway.publicKey()).thenReturn("rzp_test_fixture");
        call("POST","payments/"+order+"/checkout",customer,null,409);
        String action,actor;
        Map<String,?> body;
        if(method.equals("CASH")){
            String issue="counter/"+id+"/issue";
            var cash=Map.of("cashReceived",true);
            call("POST",issue,customer,cash,403);
            call("POST",issue,staff,Map.of("cashReceived",false),400);
            String code=call("POST",issue,staff,cash,200).get("code").asText();
            assertFalse(call("GET","counter",staff,null,200).get(0).has("code"));
            call("POST",issue,staff,cash,429);
            action="payments/"+id+"/confirm-cash";
            actor=customer;
            call("POST",action,other,Map.of("code",code),404);
            for(int i=0;i<5;i++) call("POST",action,customer,Map.of("code","000000"),400);
            call("POST",action,customer,Map.of("code",code),400);
            db.update("update verification_otps set issued_at=now()-interval '6 min', expires_at=now()-interval '1 min', attempts=0 where payment_id=?",UUID.fromString(id));
            call("POST",action,customer,Map.of("code",code),400);
            body=Map.of("code",call("POST",issue,staff,cash,200).get("code").asText());
        } else {
            var reject=Map.of("approved",false,"reason","Amount mismatch");
            call("POST","counter/"+id+"/review",customer,reject,403);
            call("POST","counter/"+id+"/review",staff,Map.of("approved",false),400);
            call("POST","counter/"+id+"/review",staff,reject,204);
            assertEquals("Amount mismatch",call("GET",path,customer,null,200).get(0).get("reason").asText());
            call("POST",path,customer,selection,409);
            selection.put("reference","123456789001");
            call("POST",path,customer,selection,204);
            id=call("GET",path,customer,null,200).get(0).get("id").asText();
            action="counter/"+id+"/review";
            actor=staff;
            call("POST",action,staff,Map.of("approved",true),400);
            body=Map.of("approved",true,"creditMatched",true);
        }
        assertEquals("AWAITING_PAYMENT",db.queryForObject("select status from orders where id=?",String.class,order));
        var gate=new java.util.concurrent.CyclicBarrier(2);
        java.util.concurrent.Callable<Integer> confirm=()->{
            gate.await(10,java.util.concurrent.TimeUnit.SECONDS);
            return mvc.perform(post("/api/"+action).header("Authorization","Bearer "+actor)
                .contentType("application/json").content(json.writeValueAsBytes(body))).andReturn().getResponse().getStatus();
        };
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)){
            var attempts=pool.invokeAll(List.of(confirm,confirm));
            assertEquals(Set.of(204,409),Set.of(attempts.get(0).get(),attempts.get(1).get()));
        }
        assertEquals("PAID",db.queryForObject("select status from orders where id=?",String.class,order));
        assertEquals(1,db.queryForObject("select count(*) from order_status_history where order_id=? and status='PAID'",Integer.class,order));
        var audit=call("GET","admin/audit?target="+order+"&action=PAYMENT_"+method,login(admin),null,200);
        assertEquals("VERIFIED",audit.at("/0/result").asText());
        String secret=method.equals("CASH")?body.get("code").toString():"123456789001";
        assertFalse(output.getAll().contains(secret));
        assertFalse(audit.toString().contains("123456789001"));
        assertFalse(audit.toString().contains("Amount mismatch"));
        assertFalse(audit.toString().contains("code"));
        if(method.equals("CASH")) {
            UUID key=UUID.fromString(id);
            db.update("update verification_otps set issued_at=issued_at-interval '32 days',expires_at=expires_at-interval '32 days',consumed_at=consumed_at-interval '32 days' where payment_id=?",key);
            retention.expire();
            assertEquals(1,db.queryForObject("select count(*) from verification_otps where payment_id=?",Integer.class,key));
        }
    }
    @ParameterizedTest
    @ValueSource(strings={"UPI","CASH","RAZORPAY"})
    void staffRefundRequiresProof(String method) throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        String customer=login(email),staff=login(staffEmail);
        UUID order=UUID.randomUUID(),payment=UUID.randomUUID();
        db.update("""
            insert into orders(id,user_id,request_id,review_id,total,status,payment_status,payment_method)
            select ?,id,?,?,55,'ACCEPTED','VERIFIED',? from users where email=?
            """,order,UUID.randomUUID(),"d".repeat(64),method,email);
        db.update("""
            insert into payments(id,order_id,method,amount_paise,currency,status,provider_order,
            provider_payment,upi_reference,verified_at) values(?,?,?,5500,'INR','VERIFIED',?,?,?,now())
            """,payment,order,method,"order_"+payment,"pay_"+payment,method.equals("UPI")?"923456789012":null);
        String path="orders/"+order, cancel="kitchen/"+order+"/cancel";
        assertFalse(call("GET",path+"/care",customer,null,200).get("allowed").asBoolean());
        call("POST",path+"/cancel",customer,null,409);
        call("POST",cancel,customer,null,403);
        call("POST",path+"/refund",customer,null,409);
        call("POST",cancel,staff,null,204);
        call("POST",cancel,staff,null,204);
        call("POST","kitchen/"+order+"/advance",staff,Map.of("expected","ACCEPTED"),409);
        call("GET","kitchen/refunds",customer,null,403);
        var refund=call("GET",path+"/care",customer,null,200).get("refund");
        assertEquals(5500,refund.get("paise").asLong());
        call("POST",path+"/refund",customer,null,204);
        var requested=call("GET",path+"/care",customer,null,200).at("/refund/requestedAt").asText();
        assertFalse(requested.isBlank());
        call("POST",path+"/refund",customer,null,204);
        assertEquals(requested,call("GET",path+"/care",customer,null,200).at("/refund/requestedAt").asText());
        assertEquals("VERIFIED",db.queryForObject("select payment_status from orders where id=?",String.class,order));
        String id=refund.get("id").asText(), url="kitchen/refunds/"+id;
        assertTrue(call("GET","kitchen/refunds",staff,null,200).toString().contains(id));
        if(method.equals("RAZORPAY")){
            when(gateway.publicKey()).thenReturn("rzp_test_fixture");
            var result=json.createObjectNode().put("payment_id","pay_"+payment).put("amount",5500)
                .put("currency","INR").put("id","rfnd_Test123").put("receipt",id).put("status","pending");
            when(gateway.refund("pay_"+payment,id,5500,null)).thenThrow(
                new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_GATEWAY));
            call("POST",url+"/gateway",staff,Map.of(),502);
            call("POST",url+"/gateway",staff,Map.of(),409);
            when(gateway.refund("pay_"+payment,id,5500,"rfnd_Test123")).thenReturn(result);
            call("POST",url+"/gateway",staff,Map.of("reference","rfnd_Test123"),204);
            result.put("status","processed").put("amount",1);
            call("POST",url+"/gateway",staff,Map.of(),502);
            result.put("amount",5500);
            call("POST",url+"/gateway",staff,Map.of(),204);
            call("POST",url+"/gateway",staff,Map.of(),204);
            verify(gateway,times(1)).refund("pay_"+payment,id,5500,null);
        } else {
            String ref=method.equals("CASH")?"CASH-510":"123444567891";
            var body=Map.of("reference",ref,"returned",true);
            call("POST",url+"/record",staff,Map.of("reference",ref,"returned",false),400);
            if(method.equals("UPI"))call("POST",url+"/record",staff,Map.of("reference","923456789012","returned",true),409);
            try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)){
                var one=pool.submit(()->call("POST",url+"/record",staff,body,204));
                var two=pool.submit(()->call("POST",url+"/record",staff,body,204));
                one.get(); two.get();
            }
        }
        assertEquals("PROCESSED",call("GET",path+"/care",customer,null,200).at("/refund/status").asText());
        db.update("insert into order_status_history(order_id,status,actor_id) select id,'PAID',user_id from orders where id=?",order);
        if (method.equals("CASH")) {
            String sales="admin/sales?from=2040-01-01&to=";
            String manager=login(admin);
            call("GET",sales+"2040-01-02",customer,null,403);
            call("GET",sales+"2040-01-02",staff,null,403);
            call("GET",sales+"2040-02-01",manager,null,400);
            db.update("update payments set verified_at='2040-01-01 00:00:00+05:30' where id=?",payment);
            db.update("update refunds set updated_at='2040-01-02 00:00:00+05:30' where order_id=?",order);
            db.update("insert into order_items(order_id,name,unit_price,quantity) values (?,'Historic lunch',55,1)",order);
            var day=call("GET",sales+"2040-01-01",manager,null,200);
            assertEquals(5500,day.at("/events/0/gross").asLong());
            assertEquals(0,day.at("/events/0/returned").asLong(-1));
            assertEquals(5500,day.at("/dishes/0/value").asLong());
            var both=call("GET",sales+"2040-01-02",manager,null,200);
            assertEquals(2,both.get("events").size());
            assertEquals(5500,both.at("/events/1/returned").asLong());
            // An expired OTP must outlive the closure grace window even after settlement.
            db.update("""
                insert into verification_otps(payment_id,staff_id,code_hash,issued_at,expires_at,consumed_at)
                select ?,id,'disabled',now()-interval '32 days',now()-interval '32 days'+interval '5 minutes',
                    now()-interval '32 days'+interval '1 minute' from users where email=?
                """,payment,staffEmail);
            retention.expire();
            assertEquals(1,db.queryForObject("select count(*) from verification_otps where payment_id=?",Integer.class,payment));
            db.update("update order_status_history set changed_at=now()-interval '31 days' where order_id=? and status='CANCELLED'",order);
            retention.expire();
            assertEquals(0,db.queryForObject("select count(*) from verification_otps where payment_id=?",Integer.class,payment));
            assertEquals(1,db.queryForObject("select count(*) from payments where id=?",Integer.class,payment));
        }
        var receipt=call("GET",path+"/receipt",customer,null,200);
        assertEquals(55,receipt.get("refunded").asInt());
        assertEquals(0,receipt.get("net").asInt());
        assertEquals("REFUNDED",call("GET","orders?refunds=true",customer,null,200).at("/0/paymentStatus").asText());
        assertEquals(1,db.queryForObject("select count(*) from refunds where order_id=?",Integer.class,order));
    }

    @Test void recoverMissedCaptureWithoutCreatingAnotherPayment() throws Exception {
        String manager=login(admin),staff=login(staffEmail);
        UUID order=UUID.randomUUID(),payment=UUID.randomUUID();
        String provider="order_"+order.toString().replace("-","");
        String external="pay_"+provider.substring(6);
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","CUSTOMER"),201);
        db.update("""
            insert into orders(id,user_id,request_id,review_id,total,payment_method)
            select ?,id,?,?,55,'RAZORPAY' from users where email=?
            """,order,UUID.randomUUID(),"a".repeat(64),email);
        db.update("""
            insert into payments(id,order_id,method,amount_paise,currency,status,provider_order)
            values(?,?,'RAZORPAY',5500,'INR','PENDING',?)
            """,payment,order,provider);
        String check="payments/"+order+"/check";
        String customer=login(email);
        String second=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",second,"password",password,"role","STUDENT"),201);
        call("POST",check,null,null,401);
        call("POST",check,staff,null,403);
        call("POST",check,login(second),null,404);
        when(gateway.mode()).thenReturn("test");
        call("GET","gateway",null,null,401);
        var mode=call("GET","gateway",customer,null,200);
        assertEquals("test",mode.path("mode").asText());
        assertEquals(1,mode.size());
        assertEquals("NOT_ELIGIBLE",call("POST",check,customer,null,200).get("result").asText());
        String path="admin/payments/"+order+"/reconcile";
        call("POST",path,staff,null,403);
        call("POST",path,login(email),null,403);
        assertEquals("NOT_ELIGIBLE",call("POST",path,manager,null,200).get("result").asText());
        db.update("update payments set created_at=now()-interval '3 minutes' where id=?",payment);
        var facts=json.createObjectNode().put("id",external).put("order_id",provider).put("amount",5500)
            .put("currency","INR").put("captured",true).put("status","captured").put("amount_refunded",0);
        when(gateway.orderPayments(provider)).thenReturn(json.createArrayNode(),json.createArrayNode().add(facts));
        when(gateway.fetch(external)).thenThrow(new org.springframework.web.server.ResponseStatusException(
            org.springframework.http.HttpStatus.BAD_GATEWAY)).thenReturn(facts);
        assertEquals("PENDING",call("POST",check,customer,null,200).get("result").asText());
        assertEquals("WAIT",call("POST",check,customer,null,200).get("result").asText());
        call("POST",path,manager,null,502);
        assertEquals("PENDING",db.queryForObject("select status from payments where id=?",String.class,payment));
        assertEquals("VERIFIED",call("POST",path,manager,null,200).get("result").asText());
        assertEquals("VERIFIED",call("POST",check,customer,null,200).get("result").asText());
        assertEquals("NOT_ELIGIBLE",call("POST",path,manager,null,200).get("result").asText());
        verify(gateway,never()).create(anyString(),anyLong());
        assertEquals(1,db.queryForObject("select count(*) from order_status_history where order_id=? and status='PAID'",Integer.class,order));
        assertEquals(1,db.queryForObject("select count(*) from audit_logs where target_id=? and action='RECONCILE' and result='VERIFIED'",Integer.class,order.toString()));
    }

    @Test void preparationAndCancellationExcludeEachOther() throws Exception {
        String staff=login(staffEmail);
        UUID id=UUID.randomUUID();
        db.update("""
            insert into orders(id,user_id,request_id,review_id,total,status,payment_status,payment_method)
            select ?,id,?,?,55,'ACCEPTED','VERIFIED','CASH' from users where email=?
            """,id,UUID.randomUUID(),"c".repeat(64),staffEmail);
        db.update("insert into payments(id,order_id,method,amount_paise,currency,status,verified_at) values(?,?,'CASH',5500,'INR','VERIFIED',now())",UUID.randomUUID(),id);
        var gate=new java.util.concurrent.CyclicBarrier(2);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)){
            var attempts=List.of("advance","cancel").stream().map(action->pool.submit(()->{
                gate.await(10,java.util.concurrent.TimeUnit.SECONDS);
                return mvc.perform(post("/api/kitchen/"+id+"/"+action).header("Authorization","Bearer "+staff)
                    .contentType("application/json").content(json.writeValueAsBytes(Map.of("expected","ACCEPTED"))))
                    .andReturn().getResponse().getStatus();
            })).toList();
            assertEquals(Set.of(204,409),Set.of(attempts.get(0).get(),attempts.get(1).get()));
        }
        boolean cancelled="CANCELLED".equals(db.queryForObject("select status from orders where id=?",String.class,id));
        assertEquals(cancelled?1:0,db.queryForObject("select count(*) from refunds where order_id=?",Integer.class,id));
        assertEquals(1,db.queryForObject("select count(*) from order_status_history where order_id=?",Integer.class,id));
    }
    @Test void singleUsePickupAndReceipt() throws Exception {
        var email=UUID.randomUUID()+"@example.test";
        for(var address:List.of(email,"other"+email))
            call("POST","register",null,Map.of("email",address,"password",password,"role","STUDENT"),201);
        String customer=login(email), other=login("other"+email), staff=login(staffEmail);
        UUID id=UUID.randomUUID();
        db.update("""
            insert into orders(id,user_id,request_id,review_id,total)
            select ?,id,?,?,55.25 from users where email=?
            """,id,UUID.randomUUID(),"f".repeat(64),email);
        db.update("insert into order_items(order_id,name,quantity,unit_price) values (?,'Poha',1,55.25)",id);
        String issue="orders/"+id+"/pickup", receipt="orders/"+id+"/receipt";
        String check="kitchen/pickup/check", collect="kitchen/pickup/collect";
        call("POST",issue,customer,null,409);
        call("GET",receipt,customer,null,409);
        call("POST",issue,staff,null,403);
        call("POST",issue,other,null,404);
        db.update("update orders set status='PREPARING',payment_method='CASH',payment_status='VERIFIED' where id=?",id);
        db.update("insert into order_status_history(order_id,status,actor_id) select id,'PAID',user_id from orders where id=?",id);
        call("POST",issue,customer,null,409);
        db.update("update orders set status='READY' where id=?",id);
        call("GET",receipt,other,null,404);
        call("GET",receipt,staff,null,403);
        assertEquals(id.toString(),call("GET","orders?active=true",customer,null,200).at("/0/id").asText());
        var old=Map.of("code",call("POST",issue,customer,null,200).get("code").asText());
        call("POST",check,customer,old,403);
        assertTrue(call("POST",check,staff,old,200).path("customerName").isNull());
        db.update("update users set full_name='Aditya Dhote' where email=?",email);
        db.update("update pickup_qr set issued_at=now()-interval '10 minutes',expires_at=now()-interval '5 minutes' where order_id=?",id);
        call("POST",collect,staff,old,410);
        var revoked=Map.of("code",call("POST",issue,customer,null,200).get("code").asText());
        call("POST",check,staff,old,404);
        db.update("update orders set status='CANCELLED' where id=?",id);
        call("POST",collect,staff,revoked,404);
        db.update("update orders set status='READY' where id=?",id);
        var code=Map.of("code",call("POST",issue,customer,null,200).get("code").asText());
        var verifiedTicket=call("POST",check,staff,code,200);
        assertEquals("Poha",verifiedTicket.at("/lines/0/name").asText());
        assertEquals("Aditya Dhote",verifiedTicket.path("customerName").asText());
        assertFalse(verifiedTicket.has("mobile") || verifiedTicket.has("email"));
        var gate=new java.util.concurrent.CyclicBarrier(2);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Integer> attempt=()->{
                gate.await(10,java.util.concurrent.TimeUnit.SECONDS);
                return mvc.perform(post("/api/"+collect).header("Authorization","Bearer "+staff)
                    .contentType("application/json").content(json.writeValueAsBytes(code))).andReturn().getResponse().getStatus();
            };
            var both=pool.invokeAll(List.of(attempt,attempt));
            assertEquals(Set.of(200,409),Set.of(both.get(0).get(),both.get(1).get()));
        }
        call("POST",issue,customer,null,409);
        call("POST",check,staff,code,409);
        assertEquals(1,db.queryForObject("select count(*) from order_status_history where order_id=? and status='COLLECTED'",Integer.class,id));
        assertTrue(call("GET","orders?active=true",customer,null,200).isEmpty());
        var bill=call("GET",receipt,customer,null,200);
        assertEquals("COLLECTED",bill.at("/summary/status").asText());
        assertEquals(55.25,bill.get("net").asDouble());
        assertEquals(55.25,bill.at("/lines/0/unitPrice").asDouble());
        String manager=login(admin);
        var trail=call("GET","admin/audit?target="+id+"&action=PICKUP_COLLECTED",manager,null,200);
        assertEquals(1,trail.size());
        assertEquals(db.queryForObject("select id::text from users where email=?",String.class,staffEmail),
                     trail.at("/0/actor").asText());
        assertFalse(trail.toString().contains(code.get("code")));
        db.update("update pickup_qr set issued_at=issued_at-interval '32 days',expires_at=expires_at-interval '32 days',consumed_at=consumed_at-interval '32 days' where order_id=?",id);
        retention.expire();
        assertEquals(1,db.queryForObject("select count(*) from pickup_qr where order_id=?",Integer.class,id));
        db.update("update order_status_history set changed_at=changed_at-interval '31 days' where order_id=?",id);
        retention.expire();
        assertEquals(0,db.queryForObject("select count(*) from pickup_qr where order_id=?",Integer.class,id));
        assertEquals(1,call("GET","admin/audit?target="+id+"&action=PICKUP_COLLECTED",manager,null,200).size());
        call("GET",receipt,customer,null,200);
    }

    @Test void historyCursorSurvivesNewOrders() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        String customer=login(email);
        String insert="insert into orders(id,user_id,request_id,review_id,total) select ?,id,?,?,55 from users where email=?";
        for(int i=0;i<12;i++)db.update(insert,UUID.randomUUID(),UUID.randomUUID(),"a".repeat(64),email);
        call("GET","orders?offset=1001",customer,null,400);
        var first=call("GET","orders",customer,null,200);
        assertEquals(10,first.size());
        db.update(insert,UUID.randomUUID(),UUID.randomUUID(),"a".repeat(64),email);
        var next=call("GET","orders?before="+first.at("/9/id").asText(),customer,null,200);
        assertEquals(2,next.size());
        assertTrue(Collections.disjoint(first.findValuesAsText("id"),next.findValuesAsText("id")));
    }
    @Test void studentRewardsAndPrivateDishRatings() throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        for (String address : List.of(email,"other"+email))
            call("POST","register",null,Map.of("email",address,"password",password,"role","STUDENT"),201);
        String token=login(email),other=login("other"+email),manager=login(admin);
        var category=call("POST","admin/categories",manager,Map.of("name",UUID.randomUUID().toString()),201).get("id").asLong();
        long dish=call("POST","admin/items",manager,Map.of("name","Campus poha","categoryId",category,
            "price",55,"available",true,"description","Fresh"),201).get("id").asLong();
        call("POST","cart/items",token,Map.of("itemId",dish,"quantity",1),200);
        var review=call("GET","orders/review",token,null,200);
        String key=UUID.randomUUID().toString();
        var input=Map.of("requestId",key,"reviewId",review.get("reviewId"),"coupon","CAMPUS10");
        call("POST","orders",token,input,409);
        for(int i=0;i<3;i++){
            UUID id=UUID.randomUUID();
            db.update("""
                insert into orders(id,user_id,request_id,review_id,total,status,payment_status,payment_method)
                select ?,id,?,?,55,'COLLECTED','VERIFIED','CASH' from users where email=?
                """,id,UUID.randomUUID(),"a".repeat(64),email);
            long line=db.queryForObject("""
                insert into order_items(order_id,menu_item_id,name,quantity,unit_price)
                values (?,?,'Campus poha',1,55) returning id
                """,Long.class,id,dish);
            String path="orders/"+id+"/ratings/"+line;
            call("PUT",path,other,Map.of("stars",5),404);
            call("PUT",path,token,Map.of("stars",6),400);
            call("PUT",path,token,Map.of("stars",2),204);
            call("PUT",path,token,Map.of("stars",5),204);
        }
        var campus=call("GET","orders/campus",token,null,200);
        assertEquals(1,campus.at("/wallet/coupons").asInt());
        assertEquals(dish,campus.at("/favourites/0").asLong());
        double share=campus.at("/today/"+dish).asDouble();
        assertTrue(share>0 && share<=100);
        assertEquals(share,call("GET","orders/campus",other,null,200).at("/today/"+dish).asDouble());
        assertTrue(call("GET","orders/campus",other,null,200).get("updates").isEmpty());
        var order=call("POST","orders",token,input,200);
        assertEquals(45,order.at("/summary/total").asInt());
        assertEquals(share,call("GET","orders/campus",token,null,200).at("/today/"+dish).asDouble());
        assertEquals(order,call("POST","orders",token,input,200));
        call("POST","orders",token,Map.of("requestId",key,"reviewId",review.get("reviewId")),409);
        var path="orders/"+order.at("/summary/id").asText();
        call("PUT",path+"/ratings/"+order.at("/lines/0/lineId").asLong(),token,Map.of("stars",3),404);
        assertEquals(0,call("GET","orders/campus",token,null,200).at("/wallet/coupons").asInt());
        call("POST",path+"/cancel",token,null,204);
        assertEquals(1,call("GET","orders/campus",token,null,200).at("/wallet/coupons").asInt());
    }
}
