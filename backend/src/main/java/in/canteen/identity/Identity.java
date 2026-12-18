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

    Identity(Accounts accounts, BCryptPasswordEncoder passwords, JwtEncoder encoder) {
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
        var user = accounts.save(new Account(normalize(input.email), passwords.encode(input.password), input.role));
        return new Profile(user.email, user.role);
    }

    @PostMapping("/login")
    Session login(@Valid @RequestBody Login input) {
        checkLength(input.password);
        var user = accounts.findByEmail(normalize(input.email)).orElse(null);
        if (!passwords.matches(input.password, user == null ? dummy : user.passwordHash) || user == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        var now = Instant.now();
        var claims = JwtClaimsSet.builder().issuer("smart-canteen").subject(user.id.toString())
            .issuedAt(now).expiresAt(now.plusSeconds(1800)).claim("scope", user.role).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var token = encoder.encode(JwtEncoderParameters.from(header, claims));
        return new Session(token.getTokenValue(), new Profile(user.email, user.role));
    }

    @GetMapping("/me")
    Profile me(@AuthenticationPrincipal Jwt jwt) {
        var user = accounts.findById(Long.valueOf(jwt.getSubject()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return new Profile(user.email, user.role);
    }
}
