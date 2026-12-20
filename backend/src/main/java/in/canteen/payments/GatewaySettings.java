package in.canteen.payments;

import java.net.URI;
import java.util.Set;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

record GatewaySettings(String mode, String key, String secret, String webhook) {
    GatewaySettings {
        if (!Set.of("off","test","live").contains(mode))
            throw new IllegalArgumentException("Unknown RAZORPAY_MODE");
        if (!mode.equals("off") && (!key.matches("rzp_"+mode+"_[A-Za-z0-9]+") ||
                secret.isBlank() || webhook.isBlank() || secret.equals(webhook) ||
                !secret.equals(secret.strip()) || !webhook.equals(webhook.strip())))
            throw new IllegalArgumentException("Expected matching Razorpay key and distinct secrets");
    }

    @Override public String toString() { return "GatewaySettings[mode="+mode+"]"; }

    static GatewaySettings from(Environment env) {
        boolean test=env.getProperty("RAZORPAY_TEST_ENABLED",Boolean.class,false);
        boolean live=env.getProperty("RAZORPAY_LIVE_ENABLED",Boolean.class,false);
        String mode=env.getProperty("RAZORPAY_MODE",test ? "test" : "off");
        if ((test && !"test".equals(mode)) || live!="live".equals(mode))
            throw new IllegalArgumentException("Conflicting Razorpay mode and activation settings");
        if (live) {
            URI origin=URI.create(env.getProperty("FRONTEND_ORIGIN",""));
            String url=env.getProperty("spring.datasource.url","");
            if (!env.acceptsProfiles(Profiles.of("production")) ||
                    env.acceptsProfiles(Profiles.of("test","demo","dev","local")) ||
                    !"https".equals(origin.getScheme()) || origin.getHost()==null ||
                    !origin.getHost().contains(".") || origin.getHost().matches("[0-9.]+") ||
                    origin.getUserInfo()!=null || origin.getQuery()!=null || origin.getFragment()!=null ||
                    !origin.getPath().isEmpty() || !url.startsWith("jdbc:postgresql://") ||
                    !url.matches(".*[?&]sslmode=verify-full(&.*)?") ||
                    url.indexOf("sslmode=")!=url.lastIndexOf("sslmode="))
                throw new IllegalArgumentException("Live payments require production, HTTPS and verified PostgreSQL TLS");
        }
        return new GatewaySettings(mode,env.getProperty("RAZORPAY_KEY_ID",""),
            env.getProperty("RAZORPAY_KEY_SECRET",""),env.getProperty("RAZORPAY_WEBHOOK_SECRET",""));
    }
}
