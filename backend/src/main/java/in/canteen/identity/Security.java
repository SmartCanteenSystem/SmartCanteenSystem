package in.canteen.identity;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class Security {
    @Bean
    BCryptPasswordEncoder passwords() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    SecretKey key(@Value("${JWT_SECRET}") String secret) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (secret.isBlank() || bytes.length < 32) throw new IllegalArgumentException("JWT_SECRET requires 32 bytes");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    JwtEncoder encoder(SecretKey key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean
    JwtDecoder decoder(SecretKey key, org.springframework.jdbc.core.JdbcTemplate db) {
        var decoder = NimbusJwtDecoder.withSecretKey(key).build();
        var standard=JwtValidators.createDefaultWithIssuer("smart-canteen");
        decoder.setJwtValidator(jwt -> {
            var result=standard.validate(jwt);
            if(result.hasErrors()) return result;
            if(jwt.getId()!=null && jwt.getExpiresAt()!=null) {
                try {
                    var id=java.util.UUID.fromString(jwt.getId());
                    Object version=jwt.getClaims().getOrDefault("ver",0);
                    if(version instanceof Number n && db.queryForObject("""
                            select exists(select 1 from users where id=? and auth_version=?)
                            and not exists(select 1 from revoked_sessions where session_id=?)
                            """,Boolean.class,Long.valueOf(jwt.getSubject()),n.intValue(),id)) return result;
                } catch(IllegalArgumentException ignored) { /* invalid session */ }
            }
            return org.springframework.security.oauth2.core.OAuth2TokenValidatorResult.failure(
                new org.springframework.security.oauth2.core.OAuth2Error("invalid_token"));
        });
        return decoder;
    }

    @Bean
    SecurityFilterChain filter(HttpSecurity http,
            @Value("${FRONTEND_ORIGIN:http://localhost:5173}") String origin) throws Exception {
        if (!origin.matches("https?://[a-zA-Z0-9.-]+(:[0-9]{1,5})?"))
            throw new IllegalArgumentException("FRONTEND_ORIGIN must be a single HTTP(S) origin");
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(List.of(origin));
        cors.setAllowedHeaders(List.of("Authorization","Content-Type","X-Catalog-Version","X-Cart-Version"));
        cors.setAllowedMethods(List.of("GET","POST","PUT","PATCH","DELETE"));
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        // Protected routes require bearer headers. Only /api/session accepts a scoped cookie plus a tab ID.
        return http.cors(c -> c.configurationSource(source)).csrf(c -> c.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.POST, "/api/register", "/api/login", "/api/session", "/api/recovery", "/api/payments/webhook").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/logout").authenticated()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/assets/**", "/*.svg", "/*.webp", "/alerts.js").permitAll()
                .requestMatchers(HttpMethod.HEAD, "/", "/index.html", "/assets/**", "/*.svg", "/*.webp", "/alerts.js").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/photos/*", "/actuator/health").permitAll()
                .requestMatchers("/api/recovery-code","/api/cart","/api/cart/**","/api/orders","/api/orders/**","/api/payments/**").hasAnyAuthority("SCOPE_STUDENT","SCOPE_TEACHER","SCOPE_CUSTOMER")
                .requestMatchers("/api/kitchen","/api/kitchen/**","/api/counter","/api/counter/**").hasAuthority("SCOPE_STAFF")
                .requestMatchers("/api/admin/**").hasAuthority("SCOPE_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/**").authenticated()
                .anyRequest().denyAll())
            .oauth2ResourceServer(o -> o.jwt(j -> {})).build();
    }
}
