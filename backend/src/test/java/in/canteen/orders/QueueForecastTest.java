package in.canteen.orders;

import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class QueueForecastTest {
    final Instant now=Instant.parse("2026-12-31T06:00:00Z");
    QueueForecast.Work work(String stage,Instant pickup,Instant started,int minutes) {
        return new QueueForecast.Work(UUID.randomUUID(),stage,pickup,started,minutes);
    }
    @Test void activeWorkAndEarlierTicketsDelayNextOrder() {
        var cooking=work("PREPARING",null,now.minusSeconds(120),5);
        var first=work("ACCEPTED",null,null,4);
        var next=work("PAID",null,null,7);
        var queue=List.of(cooking,first,next);
        assertEquals(now.plusSeconds(3*60),QueueForecast.calculateFor(queue,cooking.id(),now).estimatedReadyAt());
        assertEquals(now.plusSeconds(7*60),QueueForecast.calculateFor(queue,first.id(),now).estimatedReadyAt());
        var estimate=QueueForecast.calculateFor(queue,next.id(),now);
        assertEquals(now.plusSeconds(14*60),estimate.estimatedReadyAt());
        assertEquals(2,estimate.ordersAhead());
        assertNull(QueueForecast.calculateFor(queue,UUID.randomUUID(),now));
    }
    @Test void respectsPickupTargetAndKeepsOverdueEstimateStable() {
        var over=work("PREPARING",null,now.minusSeconds(600),2);
        var future=work("PAID",now.plusSeconds(1800),null,5);
        var queue=List.of(over,future);
        assertEquals(now.minusSeconds(480),QueueForecast.calculateFor(queue,over.id(),now).estimatedReadyAt());
        assertEquals(now.minusSeconds(480),QueueForecast.calculateFor(queue,over.id(),now.plusSeconds(5)).estimatedReadyAt());
        assertEquals(future.pickupAt(),QueueForecast.calculateFor(queue,future.id(),now).estimatedReadyAt());
    }
    @Test void futureCookingTimestampIsClamped() {
        var cooking=work("PREPARING",null,now.plusSeconds(15),5);
        assertEquals(now.plusSeconds(300),QueueForecast.calculateFor(List.of(cooking),cooking.id(),now).estimatedReadyAt());
    }
}
