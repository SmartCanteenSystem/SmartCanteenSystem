package in.canteen.catalog;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.ArrayList;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Entity
@Table(name = "categories")
class Category {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Version public long version;
    public String name;
}

@Entity
@Table(name = "menu_items")
class Dish {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Version public long version;
    public Long categoryId;
    public String name;
    public String description;
    @Column(precision=8, scale=2)
    public BigDecimal price;
    public boolean available;
    public boolean vegetarian;
    public int prepMinutes = 10;
    public java.util.UUID photoId;
}

interface Categories extends JpaRepository<Category, Long> {
    List<Category> findAllByOrderByNameAsc();
}

interface Dishes extends JpaRepository<Dish, Long>, JpaSpecificationExecutor<Dish> {
}

@RestController
@RequestMapping("/api")
@Transactional
class Catalog {
    private final Categories categories;
    private final Dishes dishes;

    private final org.springframework.jdbc.core.JdbcTemplate db;

    private void audit(String action, String type, long id) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        db.update("insert into audit_logs(actor_id,action,target_type,target_id,result) values(?,?,?,?,'SUCCESS')",
            Long.valueOf(auth.getName()), action, type, Long.toString(id));
    }

    Catalog(Categories categories, Dishes dishes, org.springframework.jdbc.core.JdbcTemplate db) {
        this.db = db;
        this.categories = categories;
        this.dishes = dishes;
    }

    record CategoryInput(@NotBlank @Size(max=60) String name) {}
    record DishInput(@NotBlank @Size(max=100) String name,
                     @NotNull @Size(max=300) String description,
                     @NotNull @Positive @Digits(integer=6, fraction=2) BigDecimal price,
                     @NotNull Long categoryId, @NotNull Boolean available, boolean vegetarian,
                     @Size(max=650000) String photo,
                     @Min(1) @Max(60) Integer prepMinutes) {}
    record Availability(@NotNull Boolean available) {}

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private void requireVersion(Long expected, long actual) {
        if (expected == null) throw new ResponseStatusException(HttpStatus.PRECONDITION_REQUIRED);
        if (expected != actual) throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
    }

    @GetMapping("/categories")
    List<Category> categories() {
        return categories.findAllByOrderByNameAsc();
    }

    @PostMapping("/admin/categories")
    @ResponseStatus(HttpStatus.CREATED)
    Category createCategory(@Valid @RequestBody CategoryInput input) {
        var category = new Category();
        category.name = input.name.strip();
        var created = categories.save(category);
        audit("CREATE","CATEGORY",created.id);
        return created;
    }

    @PutMapping("/admin/categories/{id}")
    Category rename(@PathVariable long id,
            @RequestHeader(value="X-Catalog-Version", required=false) Long expected, @Valid @RequestBody CategoryInput input) {
        var category = categories.findById(id).orElseThrow(this::missing);
        requireVersion(expected, category.version);
        category.name = input.name.strip();
        audit("RENAME","CATEGORY",id);
        return category;
    }

    @DeleteMapping("/admin/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeCategory(@PathVariable long id,
            @RequestHeader(value="X-Catalog-Version", required=false) Long expected) {
        var category = categories.findById(id).orElseThrow(this::missing);
        requireVersion(expected, category.version);
        categories.delete(category);
        audit("DELETE","CATEGORY",id);
    }

    @GetMapping("/items")
    List<Dish> items(@RequestParam(defaultValue="") String q,
                     @RequestParam(required=false) Long categoryId,
                     @RequestParam(required=false) Boolean available) {
        String term = q.strip().toLowerCase(Locale.ROOT);
        if (term.length() > 300) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return dishes.findAll((root, query, cb) -> {
            var filters = new ArrayList<Predicate>();
            if (categoryId != null) filters.add(cb.equal(root.get("categoryId"), categoryId));
            if (available != null) filters.add(available
                ? cb.isTrue(root.get("available")) : cb.isFalse(root.get("available")));
            if (!term.isEmpty()) {
                filters.add(cb.or(
                    cb.gt(cb.locate(cb.lower(root.get("name")), term), 0),
                    cb.gt(cb.locate(cb.lower(root.get("description")), term), 0)));
            }
            return cb.and(filters.toArray(Predicate[]::new));
        }, Sort.by("name", "id"));
    }

    @GetMapping("/items/{id}")
    Dish item(@PathVariable long id) {
        return dishes.findById(id).orElseThrow(this::missing);
    }

    @GetMapping(value="/photos/{id}",produces="image/jpeg")
    byte[] photo(@PathVariable java.util.UUID id){
        return db.query("select jpeg from dish_photos where id=?",(r,n)->r.getBytes(1),id)
            .stream().findFirst().orElseThrow(this::missing);
    }

    private java.util.UUID upload(String data) {
        if(data.isEmpty())return null;
        String prefix="data:image/jpeg;base64,";
        if(!data.startsWith(prefix)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try(var bytes=new java.io.ByteArrayOutputStream();
            var stream=new javax.imageio.stream.MemoryCacheImageInputStream(
                new java.io.ByteArrayInputStream(java.util.Base64.getDecoder().decode(data.substring(prefix.length()))))){
            var reader=javax.imageio.ImageIO.getImageReadersByFormatName("JPEG").next();
            try{
                reader.setInput(stream);
                if(reader.getWidth(0)>800 || reader.getHeight(0)>800)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
                // Re-encode only pixels, discarding embedded metadata.
                if(!javax.imageio.ImageIO.write(reader.read(0),"jpeg",bytes))
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            }finally{reader.dispose();}
            var id=java.util.UUID.randomUUID();
            db.update("insert into dish_photos(id,jpeg) values(?,?)",id,bytes.toByteArray());
            return id;
        }catch(java.io.IOException | IllegalArgumentException e){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }

    private Dish save(Dish dish, DishInput input) {
        if (!categories.existsById(input.categoryId))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        dish.categoryId = input.categoryId;
        dish.name = input.name.strip();
        dish.description = input.description.strip();
        dish.price = input.price;
        dish.available = input.available;
        dish.vegetarian = input.vegetarian;
        if (input.prepMinutes != null) dish.prepMinutes = input.prepMinutes;
        var old=dish.photoId;
        if(input.photo!=null) dish.photoId=upload(input.photo);
        var result=dishes.saveAndFlush(dish);
        if(old!=null && input.photo!=null) db.update("delete from dish_photos where id=?",old);
        return result;
    }

    @PostMapping("/admin/items")
    @ResponseStatus(HttpStatus.CREATED)
    Dish create(@Valid @RequestBody DishInput input) {
        var created = save(new Dish(), input);
        audit("CREATE","ITEM",created.id);
        return created;
    }

    @PutMapping("/admin/items/{id}")
    Dish update(@PathVariable long id,
            @RequestHeader(value="X-Catalog-Version", required=false) Long expected, @Valid @RequestBody DishInput input) {
        var dish = item(id);
        requireVersion(expected, dish.version);
        var updated = save(dish, input);
        audit("UPDATE","ITEM",id);
        return updated;
    }

    @PatchMapping("/admin/items/{id}/availability")
    Dish toggle(@PathVariable long id,
            @RequestHeader(value="X-Catalog-Version", required=false) Long expected, @Valid @RequestBody Availability input) {
        var dish = item(id);
        requireVersion(expected, dish.version);
        dish.available = input.available;
        audit(input.available ? "AVAILABLE" : "UNAVAILABLE","ITEM",id);
        return dish;
    }

    @DeleteMapping("/admin/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable long id,
            @RequestHeader(value="X-Catalog-Version", required=false) Long expected) {
        var dish = item(id);
        requireVersion(expected, dish.version);
        dishes.delete(dish);
        dishes.flush();
        if(dish.photoId!=null)db.update("delete from dish_photos where id=?",dish.photoId);
        audit("DELETE","ITEM",id);
    }
}
