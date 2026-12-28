package in.canteen.orders;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.canteen.cart.CartService;
import in.canteen.cart.CartService.Cart;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
class Checkout {
    record Review(Cart cart, String reviewId, Campus.Wallet wallet) {}
    record Line(String name, BigDecimal unitPrice, int quantity,long lineId,Integer stars, int prepMinutes) {}
    record Summary(UUID id, BigDecimal total, String status, String paymentStatus, Instant createdAt, String method, String firstDish, int quantity, String refundStatus, Instant pickupAt, String coupon) {}
    record Milestone(String status, Instant at) {}
    record Order(Summary summary, List<Line> lines, List<Milestone> history) {}
    private record Prior(UUID id, String reviewId, Instant pickupAt, String coupon) {}
    private final CartService carts;
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    Checkout(CartService carts, JdbcTemplate db, ObjectMapper mapper) {
        this.carts = carts;
        this.db = db;
        this.mapper = mapper;
    }

    Review review(long owner) {
        Cart cart = carts.read(owner);
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(mapper.writeValueAsBytes(cart));
            return new Review(cart, HexFormat.of().formatHex(digest),Campus.wallet(db,owner));
        } catch (java.io.IOException | java.security.NoSuchAlgorithmException failure) {
            throw new IllegalStateException("Could not prepare checkout", failure);
        }
    }

    Order place(long owner, UUID requestId, String reviewId, Instant pickupAt, String coupon) {
        // Serialize retries before inspecting a possibly cleared cart.
        carts.lockForPlacement(owner);
        var prior = db.query("select id,review_id,pickup_at,coupon from orders where user_id=? and request_id=?",
            (rs,n) -> new Prior(rs.getObject(1,UUID.class),rs.getString(2),instant(rs,"pickup_at"),rs.getString("coupon")),owner,requestId);
        if (!prior.isEmpty()) {
            if (!prior.getFirst().reviewId.equals(reviewId) || !Objects.equals(prior.getFirst().pickupAt,pickupAt)
                    || !Objects.equals(prior.getFirst().coupon,coupon))
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            return find(owner,prior.getFirst().id);
        }
        Review current = review(owner);
        if (!current.reviewId.equals(reviewId))
            throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
        if (!current.cart.ready()) throw new ResponseStatusException(HttpStatus.CONFLICT);

        ServicePlan.validate(db,pickupAt);
        BigDecimal total=current.cart.subtotal();
        if(coupon!=null) {
            if(!"CAMPUS10".equals(coupon) || current.wallet.coupons()<1 || total.compareTo(BigDecimal.valueOf(50))<0)
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            total=total.subtract(BigDecimal.TEN);
        }
        UUID id = UUID.randomUUID();
        db.update("insert into orders(id,user_id,request_id,review_id,total,pickup_at,coupon) values(?,?,?,?,?,?,?)",
            id,owner,requestId,reviewId,total,pickupAt==null?null:java.sql.Timestamp.from(pickupAt),coupon);
        for (var line : current.cart.lines()) {
            db.update("""
                insert into order_items(order_id,menu_item_id,name,unit_price,quantity,prep_minutes)
                values (?,?,?,?,?,(select prep_minutes from menu_items where id=?))
                """,id,line.itemId(),line.name(),line.price(),line.quantity(),line.itemId());
        }
        db.update("insert into order_status_history(order_id,status,actor_id) values(?,?,?)",
            id,"AWAITING_PAYMENT",owner);
        carts.clearPurchased(owner,current.cart.version());
        return find(owner,id);
    }

    private static final String SUMMARY = """
        select id,total,status,payment_status,created_at,payment_method,pickup_at,coupon,
            (select name from order_items where order_id=o.id order by id limit 1) dish,
            (select sum(quantity) from order_items where order_id=o.id) quantity,
            (select status from refunds where order_id=o.id) refund_status
        from orders o where user_id=?
        """;

    static Instant instant(java.sql.ResultSet rs,String field) throws java.sql.SQLException {
        var value=rs.getTimestamp(field);
        return value==null?null:value.toInstant();
    }

    static Summary map(java.sql.ResultSet rs,int row) throws java.sql.SQLException {
        return new Summary(rs.getObject("id",UUID.class),rs.getBigDecimal("total"),
            rs.getString("status"),rs.getString("payment_status"),rs.getTimestamp("created_at").toInstant(),
            rs.getString("payment_method"),rs.getString("dish"),rs.getInt("quantity"),rs.getString("refund_status"),instant(rs,"pickup_at"),rs.getString("coupon"));
    }

    List<Summary> recent(long owner, int offset, boolean refunds, boolean active, UUID before) {
        // Keep legacy page numbers bounded. Deep history uses the (created_at,id) cursor.
        if(offset<0 || offset>1000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String filter=refunds?" and exists(select 1 from refunds where order_id=o.id)":"";
        if(active)filter+=" and status in ('PAID','ACCEPTED','PREPARING','READY') and payment_status='VERIFIED'";
        String sort=active?" (status='READY') desc,":"";
        if(before!=null){
            if(active||offset!=0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            return db.query(SUMMARY+filter+"""
                 and (o.created_at,o.id)<(select created_at,id from orders where user_id=? and id=?)
                 order by created_at desc,id desc limit 10
                """,Checkout::map,owner,owner,before);
        }
        return db.query(SUMMARY+filter+" order by"+sort+" created_at desc,id desc limit 10 offset ?",Checkout::map,owner,offset);
    }

    Order find(long owner, UUID id) {
        var summary = db.query(SUMMARY+" and id=?",Checkout::map,owner,id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        var lines = db.query("select name,unit_price,quantity,id,stars::integer,prep_minutes from order_items where order_id=? order by id",
            (rs,n) -> new Line(rs.getString(1),rs.getBigDecimal(2),rs.getInt(3),rs.getLong(4),(Integer)rs.getObject(5),rs.getInt(6)),id);
        var history = db.query("""
            select status,changed_at from order_status_history where order_id=? order by id
            """,(rs,n) -> new Milestone(rs.getString(1),rs.getTimestamp(2).toInstant()),id);
        return new Order(summary,lines,history);
    }

    void reorder(long owner,UUID id,long version) {
        if(carts.read(owner).version()!=version) throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
        record Entry(Long item,int count) {}
        var lines=db.query("""
            select i.menu_item_id,i.quantity from orders o join order_items i on i.order_id=o.id
            where o.id=? and o.user_id=? order by i.menu_item_id
            """,(rs,n)->new Entry(rs.getObject(1,Long.class),rs.getInt(2)),id,owner);
        if(lines.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        for(var line:lines) {
            if(line.item==null)throw new ResponseStatusException(HttpStatus.CONFLICT);
            carts.add(owner,line.item,line.count);
        }
    }
}
