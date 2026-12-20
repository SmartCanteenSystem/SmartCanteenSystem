package in.canteen.identity;

import org.springframework.context.annotation.*;
import org.springframework.core.env.*;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;

@Configuration
class DeploymentChecks {
    @Bean
    static BeanFactoryPostProcessor validateSettings(Environment env) {
        return factory -> check(env);
    }

    static void check(Environment env) {
        String origin=env.getProperty("FRONTEND_ORIGIN","http://localhost:5173");
        boolean local=origin.matches("https?://(localhost|127[.]0[.]0[.]1)(:[0-9]{1,5})?");
        if(env.acceptsProfiles(Profiles.of("demo")) &&
            (!local || env.acceptsProfiles(Profiles.of("prod","production"))))
            throw new IllegalStateException("Demo requires a loopback frontend and no production profile");
        if(!local && !origin.startsWith("https://"))
            throw new IllegalStateException("Non-local FRONTEND_ORIGIN requires HTTPS");
        if(env.getProperty("DB_PASSWORD","").isBlank())
            throw new IllegalStateException("DB_PASSWORD is required");
        String jwt=env.getProperty("JWT_SECRET","");
        if(jwt.isBlank() || jwt.getBytes(java.nio.charset.StandardCharsets.UTF_8).length<32)
            throw new IllegalStateException("JWT_SECRET requires 32 bytes");
    }
}
