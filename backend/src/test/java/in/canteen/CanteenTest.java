package in.canteen;

import com.fasterxml.jackson.databind.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest
@AutoConfigureMockMvc(printOnlyOnFailure = false)
class CanteenTest {
    static final String password = UUID.randomUUID().toString();
    static final String admin = UUID.randomUUID()+"@example.test";

    @DynamicPropertySource
    static void settings(DynamicPropertyRegistry registry) {
        registry.add("JWT_SECRET", () -> password);
        registry.add("ADMIN_EMAIL", () -> admin);
        registry.add("ADMIN_PASSWORD", () -> password);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    JsonNode call(String method, String path, String token, Object data, int expected) throws Exception {
        return call(method, path, token, data, expected, null);
    }

    JsonNode call(String method, String path, String token, Object data, int expected, Integer version) throws Exception {
        var req = request(org.springframework.http.HttpMethod.valueOf(method), "/api/"+path);
        if (version != null) req.header("X-Catalog-Version",version);
        if (token != null) req.header("Authorization", "Bearer "+token);
        if (data != null) req.contentType("application/json").content(json.writeValueAsBytes(data));
        var result = mvc.perform(req).andReturn().getResponse();
        assertEquals(expected, result.getStatus(), method+" "+path);
        return json.readTree(result.getContentAsString());
    }

    String login(String email) throws Exception {
        return call("POST","login",null,Map.of("email",email,"password",password),200).get("token").asText();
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

    @Test void sharedCatalog() throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        call("POST","register",null,Map.of("email",email,"password",password,"role","STUDENT"),201);
        String customer = login(email), manager = login(admin);
        String name = UUID.randomUUID().toString();
        var id = call("POST","admin/categories",manager,Map.of("name",name),201).get("id").asLong();
        var category = "admin/categories/"+id;
        call("PUT",category,manager,Map.of("name","New "+name),428);
        call("PUT",category,manager,Map.of("name","New "+name),200,0);
        call("PUT",category,manager,Map.of("name","Lost "+name),412,0);
        call("DELETE",category,manager,null,412,0);
        var dish = new HashMap<String,Object>(Map.of("categoryId",id,"name","Tea","price",-1,
            "description","Ginger","available",true));
        call("POST","admin/items",manager,dish,400);
        dish.put("price",12.50);
        var path = "items/"+call("POST","admin/items",manager,dish,201).get("id").asLong();
        call("DELETE",category,manager,null,409,1);
        dish.put("name","Masala tea");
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
        call("DELETE","admin/"+path,manager,null,204,2);
        call("GET",path,customer,null,404);
        call("DELETE",category,manager,null,204,1);
    }
}
