package in.canteen.identity;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class Identity {
    private final Accounts accounts;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder encoder;
    private final String dummy;

    private final AuthLimit limits;
    private final org.springframework.jdbc.core.JdbcTemplate db;

    Identity(Accounts accounts, BCryptPasswordEncoder passwords, JwtEncoder encoder,
             AuthLimit limits, org.springframework.jdbc.core.JdbcTemplate db) {
        this.limits=limits;
        this.db=db;
        this.accounts = accounts;
        this.passwords = passwords;
        this.encoder = encoder;
        dummy = passwords.encode(UUID.randomUUID().toString());
    }

    record Signup(@NotBlank @Email @Size(max=254) String email,
                  @NotBlank @Size(min=10,max=72) String password,
                  @NotNull @Pattern(regexp="STUDENT|TEACHER|CUSTOMER") String role) {}
    record Login(@NotBlank @Email @Size(max=254) String email,
                 @NotBlank @Size(max=72) String password) {}
    record Profile(String email, String role) {}
    record Session(String token, Profile user) {}

    private String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private void checkLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    @Bean
    ApplicationRunner provision(@Value("${ADMIN_EMAIL:}") String email,
                                @Value("${ADMIN_PASSWORD:}") String password,
                                @Value("${STAFF_EMAIL:}") String staffEmail,
                                @Value("${STAFF_PASSWORD:}") String staffPassword) {
        return args -> {
            provisionRole(email,password,"ADMIN");
            provisionRole(staffEmail,staffPassword,"STAFF");
        };
    }

    private void provisionRole(String email,String password,String role) {
        if (email.isBlank() && password.isEmpty()) return;
        if (!email.matches("[^@\\s]+@[^@\\s]+") || password.isBlank() || password.length()<12)
            throw new IllegalArgumentException("Check "+role+" email and password (12+ characters)");
        checkLength(password);
        var account = accounts.findByEmail(normalize(email)).orElseGet(() ->
            accounts.save(new Account(normalize(email),passwords.encode(password),role)));
        if (!account.role.equals(role))
            throw new IllegalStateException("Cannot change an existing account role");
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    Profile register(@Valid @RequestBody Signup input) {
        checkLength(input.password);
        String email=normalize(input.email);
        int created=db.update("insert into users(email,password_hash,role) values(?,?,?) on conflict(email) do nothing",
            email,passwords.encode(input.password),input.role);
        if(created==0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return new Profile(email,input.role);
    }

    @PostMapping("/login")
    Session login(@Valid @RequestBody Login input, jakarta.servlet.http.HttpServletRequest request,
                  jakarta.servlet.http.HttpServletResponse response) {
        String key="login:"+request.getRemoteAddr()+":"+normalize(input.email);
        if (!limits.admit(key,8,Instant.now())) {
            response.setHeader("Retry-After","60");
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        }
        checkLength(input.password);
        var user = accounts.findByEmail(normalize(input.email)).orElse(null);
        if (!passwords.matches(input.password, user == null ? dummy : user.passwordHash) || user == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        limits.clear(key);
        var now = Instant.now();
        var claims = JwtClaimsSet.builder().issuer("smart-canteen").subject(user.id.toString())
            .id(UUID.randomUUID().toString()).issuedAt(now).expiresAt(now.plusSeconds(1800)).claim("scope", user.role).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var token = encoder.encode(JwtEncoderParameters.from(header, claims));
        return new Session(token.getTokenValue(), new Profile(user.email, user.role));
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @org.springframework.transaction.annotation.Transactional
    public void logout(@AuthenticationPrincipal Jwt jwt) {
        int inserted = db.update("insert into revoked_sessions(session_id,expires_at) values(?,?) on conflict do nothing",
            UUID.fromString(jwt.getId()), java.sql.Timestamp.from(jwt.getExpiresAt()));
        if(inserted==1)
            db.update("insert into audit_logs(actor_id,action,target_type,target_id,result) values(?,'SESSION_REVOKED','ACCOUNT',?,'SUCCESS')",
                Long.valueOf(jwt.getSubject()),jwt.getSubject());
    }

    @GetMapping("/me")
    Profile me(@AuthenticationPrincipal Jwt jwt) {
        var user = accounts.findById(Long.valueOf(jwt.getSubject()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return new Profile(user.email, user.role);
    }
}
