package in.canteen.identity;

import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseCookie;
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
    private final JwtDecoder decoder;
    private final String dummy;

    private final AuthLimit limits;
    private final org.springframework.jdbc.core.JdbcTemplate db;

    Identity(Accounts accounts, BCryptPasswordEncoder passwords, JwtEncoder encoder, JwtDecoder decoder,
             AuthLimit limits, org.springframework.jdbc.core.JdbcTemplate db) {
        this.limits=limits;
        this.db=db;
        this.accounts = accounts;
        this.passwords = passwords;
        this.encoder = encoder;
        this.decoder = decoder;
        dummy = passwords.encode(UUID.randomUUID().toString());
    }

    record Signup(@NotBlank @Email @Size(max=254) String email,
                  @NotBlank @Size(min=10,max=72) String password,
                  @NotNull @Pattern(regexp="STUDENT|TEACHER|CUSTOMER") String role,
                  @Size(max=60) String name,
                  @Pattern(regexp="[6-9][0-9]{9}") String mobile,
                  @Min(0) @Max(8) Integer avatar) {}
    record Login(@NotBlank @Email @Size(max=254) String email,
                 @NotBlank @Size(max=72) String password) {}
    record Recovery(@NotBlank @Email @Size(max=254) String email,
                    @NotBlank @Size(max=64) String code,
                    @NotBlank @Size(min=10,max=72) String password) {}
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    record Profile(String email, String role, String name, String mobile, Integer avatar) {
        Profile(Account u) { this(u.email,u.role,u.fullName,u.mobile,u.avatar); }
    }
    record Session(String token, Profile user, String sessionId) {}
    record Resume(@NotNull UUID sessionId) {}

    @Value("${FRONTEND_ORIGIN:http://localhost:5173}")
    private String origin;

    private void sessionCookie(HttpServletResponse response, String token) {
        var cookie=ResponseCookie.from("canteen_session",token).path("/api/session")
            .httpOnly(true).sameSite("Strict").secure(origin.startsWith("https://"))
            .maxAge(token.isEmpty()?0:1800).build();
        response.addHeader("Set-Cookie",cookie.toString());
    }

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
    Map<String,String> register(@Valid @RequestBody Signup input) {
        checkLength(input.password);
        String email=normalize(input.email);
        boolean profile=input.name!=null || input.mobile!=null || input.avatar!=null;
        if(profile && (input.name==null || input.name.isBlank() || input.mobile==null || input.avatar==null))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String code=UUID.randomUUID().toString();
        int created=db.update("""
            insert into users(email,password_hash,role,full_name,mobile,avatar,recovery_hash)
            values(?,?,?,?,?,?,?) on conflict(email) do nothing
            """,email,passwords.encode(input.password),input.role,profile?input.name.strip():null,
            input.mobile,input.avatar,profile?passwords.encode(code):null);
        if(created==0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        if(profile) return Map.of("email",email,"role",input.role,"code",code);
        return Map.of("email",email,"role",input.role);
    }

    record ConfirmPassword(@NotBlank @Size(max=72) String password) {}

    @PostMapping("/recovery-code")
    @org.springframework.transaction.annotation.Transactional
    public Map<String,String> issueCode(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ConfirmPassword input) {
        checkLength(input.password);
        if(!limits.admit("issue:"+jwt.getSubject(),5,Instant.now()))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        var user=accounts.findById(Long.valueOf(jwt.getSubject())).orElseThrow();
        if(!passwords.matches(input.password,user.passwordHash))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String code=UUID.randomUUID().toString();
        if(db.update("update users set recovery_hash=? where id=? and password_hash=?",
                passwords.encode(code),user.id,user.passwordHash)!=1)
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("insert into audit_logs(actor_id,action,target_type,target_id,result) values(?,'RECOVERY_CODE_ISSUED','ACCOUNT',?,'SUCCESS')",
            user.id,user.id.toString());
        return Map.of("code",code);
    }

    @PostMapping("/recovery")
    @org.springframework.transaction.annotation.Transactional
    public Map<String,String> recover(@Valid @RequestBody Recovery input) {
        checkLength(input.password);
        String email=normalize(input.email);
        if(!limits.admit("recover:"+email,5,Instant.now()))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        var user=accounts.findByEmail(email).orElse(null);
        String hash=user==null?null:user.recoveryHash;
        if(!passwords.matches(input.code.strip(),hash==null?dummy:hash) || hash==null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String next=UUID.randomUUID().toString();
        int changed=db.update("""
            update users set password_hash=?, recovery_hash=?, auth_version=auth_version+1
            where id=? and recovery_hash=? and role in ('STUDENT','TEACHER','CUSTOMER')
            """,passwords.encode(input.password),passwords.encode(next),user.id,hash);
        if(changed!=1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        db.update("insert into audit_logs(actor_id,action,target_type,target_id,result) values(?,'PASSWORD_RESET','ACCOUNT',?,'SUCCESS')",
            user.id,user.id.toString());
        return Map.of("code",next);
    }

    @PostMapping("/session")
    Session resume(@CookieValue(value="canteen_session",defaultValue="") String token,
                   @Valid @RequestBody Resume input) {
        try {
            var jwt=decoder.decode(token);
            if(input.sessionId.toString().equals(jwt.getId()) && Instant.now().isBefore(jwt.getExpiresAt()))
                return new Session(token,me(jwt),jwt.getId());
        } catch(JwtException | IllegalArgumentException invalid) {
            // Missing, expired or revoked session.
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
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
            .id(UUID.randomUUID().toString()).issuedAt(now).expiresAt(now.plusSeconds(1800)).claim("scope", user.role).claim("ver",user.authVersion).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var token = encoder.encode(JwtEncoderParameters.from(header, claims));
        sessionCookie(response,token.getTokenValue());
        return new Session(token.getTokenValue(),new Profile(user),claims.getId());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @org.springframework.transaction.annotation.Transactional
    public void logout(@AuthenticationPrincipal Jwt jwt, HttpServletResponse response) {
        sessionCookie(response,"");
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
        return new Profile(user);
    }
}
