package in.canteen.identity;

import java.time.*;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.servlet.HandlerInterceptor;
import jakarta.servlet.http.*;

@Component
class AuthLimit implements WebMvcConfigurer, HandlerInterceptor {
    private record Bucket(Instant end,int count) {}
    private final Map<String,Bucket> windows = new HashMap<>();

    synchronized boolean admit(String key, int limit, Instant now) {
        Bucket b=windows.get(key);
        if(b==null || !now.isBefore(b.end())) {
            if(windows.size()>=8192) {
                windows.values().removeIf(v->!now.isBefore(v.end()));
                if(windows.size()>=8192) return false;
            }
            b=new Bucket(now.plusSeconds(60),0);
        }
        if(b.count()>=limit) return false;
        windows.put(key,new Bucket(b.end(),b.count()+1));
        return true;
    }

    synchronized void clear(String key) { windows.remove(key); }

    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/login","/api/register","/api/recovery");
    }

    public boolean preHandle(HttpServletRequest request,HttpServletResponse response,Object handler) {
        if(!"POST".equals(request.getMethod()) ||
            admit("ip:"+request.getRemoteAddr(),90,Instant.now())) return true;
        response.setStatus(429);
        response.setHeader("Retry-After","60");
        return false;
    }
}
