package in.canteen.cart;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class CartService {
    public record Line(long id, Long itemId, String name, int quantity, BigDecimal price,
                       BigDecimal savedPrice, boolean available, boolean priceChanged,
                       BigDecimal amount, int prepMinutes) {}
    public record Cart(long version, List<Line> lines, int count, BigDecimal subtotal, boolean ready) {}
    private record Dish(String name, BigDecimal price, boolean available) {}

    private final JdbcTemplate db;

    public CartService(JdbcTemplate db) {
        this.db = db;
    }

    // Serialize edits per owner, including the first concurrent insert.
    private long lock(long owner) {
        db.update("insert into carts(user_id) values (?) on conflict do nothing",owner);
        return db.queryForObject("select version from carts where user_id=? for update",Long.class,owner);
    }

    private Cart snapshot(long owner, long version) {
        var lines = db.query("""
            select c.id, c.item_id, c.quantity, c.saved_price,
                   coalesce(m.name, c.saved_name) as name,
                   coalesce(m.price, c.saved_price) as price,
                   coalesce(m.available, false) as available, coalesce(m.prep_minutes,10) as prep_minutes
            from cart_items c left join menu_items m on m.id=c.item_id
            where c.user_id=? order by c.id
            """, (rs,n) -> {
                var price = rs.getBigDecimal("price");
                var saved = rs.getBigDecimal("saved_price");
                boolean available = rs.getBoolean("available");
                int quantity = rs.getInt("quantity");
                return new Line(rs.getLong("id"),rs.getObject("item_id",Long.class),rs.getString("name"),
                    quantity,price,saved,available,price.compareTo(saved)!=0,
                    available ? price.multiply(BigDecimal.valueOf(quantity)) : BigDecimal.ZERO, rs.getInt("prep_minutes"));
            },owner);
        return new Cart(version,lines,lines.stream().mapToInt(Line::quantity).sum(),
            lines.stream().map(Line::amount).reduce(BigDecimal.ZERO,BigDecimal::add),
            !lines.isEmpty() && lines.stream().allMatch(line -> line.available && !line.priceChanged));
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void lockForPlacement(long owner) {
        lock(owner);
        db.queryForList("""
            select m.id from menu_items m join cart_items c on c.item_id=m.id
            where c.user_id=? order by m.id for share of m
            """,Long.class,owner);
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void clearPurchased(long owner, long expected) {
        if (db.update("update carts set version=version+1 where user_id=? and version=?",owner,expected)!=1)
            throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
        db.update("delete from cart_items where user_id=?",owner);
    }

    public Cart read(long owner) {
        return snapshot(owner,lock(owner));
    }

    private Cart changed(long owner) {
        long version = db.queryForObject(
            "update carts set version=version+1 where user_id=? returning version",Long.class,owner);
        return snapshot(owner,version);
    }

    private Dish purchasable(long itemId) {
        var dish = db.query("select name,price,available from menu_items where id=? for share",
            (rs,n) -> new Dish(rs.getString(1),rs.getBigDecimal(2),rs.getBoolean(3)),itemId)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!dish.available) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return dish;
    }

    public Cart add(long owner, long itemId, int quantity) {
        lock(owner);
        var dish = purchasable(itemId);
        int rows = db.update("""
            insert into cart_items(user_id,item_id,saved_name,saved_price,quantity)
            values (?,?,?,?,?)
            on conflict (user_id,item_id) do update
            set quantity=cart_items.quantity+excluded.quantity
            where cart_items.quantity+excluded.quantity <= 20
            """,owner,itemId,dish.name,dish.price,quantity);
        if (rows==0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return changed(owner);
    }

    public Cart edit(long owner, long id, Long expected, Integer quantity, BigDecimal acceptedPrice) {
        long version = lock(owner);
        var line = snapshot(owner,version).lines.stream().filter(row -> row.id==id).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (expected==null) throw new ResponseStatusException(HttpStatus.PRECONDITION_REQUIRED);
        if (expected!=version) throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
        if (quantity==null) {
            db.update("delete from cart_items where id=? and user_id=?",id,owner);
        } else {
            if (line.itemId==null) throw new ResponseStatusException(HttpStatus.CONFLICT);
            var dish = purchasable(line.itemId);
            if (acceptedPrice!=null && acceptedPrice.compareTo(dish.price)!=0)
                throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
            db.update("update cart_items set quantity=?,saved_price=? where id=? and user_id=?",
                quantity,acceptedPrice==null?line.savedPrice:dish.price,id,owner);
        }
        return changed(owner);
    }
}
