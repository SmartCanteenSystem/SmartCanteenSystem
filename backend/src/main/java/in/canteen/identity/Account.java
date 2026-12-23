package in.canteen.identity;

import jakarta.persistence.*;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

@Entity
@Table(name = "users")
class Account {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String email;
    String passwordHash;
    String role;
    String fullName;
    String mobile;
    Integer avatar;
    String recoveryHash;
    int authVersion;

    protected Account() {}

    Account(String email, String hash, String role) {
        this.email = email;
        this.passwordHash = hash;
        this.role = role;
    }
}

interface Accounts extends JpaRepository<Account, Long> {
    Optional<Account> findByEmail(String email);
}
