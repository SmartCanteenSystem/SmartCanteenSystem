-- Production starter menu. Flyway runs this once, so later admin edits and deletions persist.
CREATE TEMP TABLE starter_menu (
    section text NOT NULL,
    dish text PRIMARY KEY,
    amount integer NOT NULL CHECK (amount > 0)
) ON COMMIT DROP;

INSERT INTO starter_menu VALUES
    ('Breakfast', 'Kanda Poha', 25),
    ('Breakfast', 'Upma', 30),
    ('Breakfast', 'Sabudana Khichdi', 40),
    ('Breakfast', 'Aloo Paratha', 45),
    ('Breakfast', 'Paneer Paratha', 60),
    ('Breakfast', 'Methi Thepla', 35),
    ('Breakfast', 'Bread Butter', 20),
    ('Breakfast', 'Moong Dal Chilla', 40),
    ('Breakfast', 'Besan Chilla', 35),
    ('Breakfast', 'Thalipeeth', 45),
    ('South Indian', 'Plain Dosa', 45),
    ('South Indian', 'Masala Dosa', 60),
    ('South Indian', 'Mysore Masala Dosa', 75),
    ('South Indian', 'Cheese Dosa', 80),
    ('South Indian', 'Rava Dosa', 65),
    ('South Indian', 'Onion Uttapam', 55),
    ('South Indian', 'Tomato Uttapam', 55),
    ('South Indian', 'Idli Sambar', 35),
    ('South Indian', 'Medu Vada', 40),
    ('South Indian', 'Appe', 40),
    ('Snacks', 'Vada Pav', 20),
    ('Snacks', 'Samosa', 20),
    ('Snacks', 'Kachori', 25),
    ('Snacks', 'Misal Pav', 60),
    ('Snacks', 'Pav Bhaji', 70),
    ('Snacks', 'Dabeli', 25),
    ('Snacks', 'Kanda Bhaji', 35),
    ('Snacks', 'Batata Bhaji', 30),
    ('Snacks', 'Sabudana Vada', 40),
    ('Snacks', 'Bread Pakora', 30),
    ('Chaat', 'Bhel Puri', 35),
    ('Chaat', 'Sev Puri', 40),
    ('Chaat', 'Dahi Puri', 45),
    ('Chaat', 'Pani Puri', 30),
    ('Chaat', 'Ragda Pattice', 50),
    ('Chaat', 'Samosa Chaat', 45),
    ('Chaat', 'Aloo Tikki Chaat', 45),
    ('Chaat', 'Corn Chaat', 40),
    ('Chaat', 'Sprouts Chaat', 40),
    ('Chaat', 'Papdi Chaat', 45),
    ('Sandwiches and Wraps', 'Veg Sandwich', 40),
    ('Sandwiches and Wraps', 'Bombay Grilled Sandwich', 60),
    ('Sandwiches and Wraps', 'Cheese Corn Sandwich', 65),
    ('Sandwiches and Wraps', 'Paneer Tikka Sandwich', 75),
    ('Sandwiches and Wraps', 'Cucumber Sandwich', 35),
    ('Sandwiches and Wraps', 'Aloo Toast', 45),
    ('Sandwiches and Wraps', 'Veg Frankie', 50),
    ('Sandwiches and Wraps', 'Paneer Wrap', 70),
    ('Sandwiches and Wraps', 'Cheese Chilli Toast', 55),
    ('Sandwiches and Wraps', 'Schezwan Veg Roll', 60),
    ('Fast Food', 'Veg Burger', 60),
    ('Fast Food', 'Aloo Tikki Burger', 50),
    ('Fast Food', 'Paneer Burger', 80),
    ('Fast Food', 'Cheese Corn Pizza', 110),
    ('Fast Food', 'Margherita Pizza', 100),
    ('Fast Food', 'Paneer Tikka Pizza', 130),
    ('Fast Food', 'French Fries', 50),
    ('Fast Food', 'Peri Peri Fries', 65),
    ('Fast Food', 'White Sauce Pasta', 90),
    ('Fast Food', 'Red Sauce Pasta', 85),
    ('Indo Chinese', 'Veg Fried Rice', 75),
    ('Indo Chinese', 'Schezwan Rice', 85),
    ('Indo Chinese', 'Veg Hakka Noodles', 80),
    ('Indo Chinese', 'Chilli Garlic Noodles', 85),
    ('Indo Chinese', 'Veg Manchurian', 90),
    ('Indo Chinese', 'Chilli Paneer', 110),
    ('Indo Chinese', 'Veg Spring Rolls', 60),
    ('Indo Chinese', 'Steamed Veg Momos', 60),
    ('Indo Chinese', 'Fried Veg Momos', 70),
    ('Indo Chinese', 'Manchow Soup', 55),
    ('Lunch', 'Mini Thali', 80),
    ('Lunch', 'Veg Thali', 110),
    ('Lunch', 'Dal Rice', 60),
    ('Lunch', 'Rajma Chawal', 75),
    ('Lunch', 'Chole Rice', 70),
    ('Lunch', 'Veg Pulao', 65),
    ('Lunch', 'Veg Biryani', 95),
    ('Lunch', 'Paneer Biryani', 120),
    ('Lunch', 'Curd Rice', 50),
    ('Lunch', 'Dal Khichdi', 65),
    ('Beverages', 'Masala Chai', 15),
    ('Beverages', 'Ginger Tea', 15),
    ('Beverages', 'Filter Coffee', 25),
    ('Beverages', 'Cold Coffee', 55),
    ('Beverages', 'Lemon Soda', 30),
    ('Beverages', 'Nimbu Pani', 20),
    ('Beverages', 'Buttermilk', 20),
    ('Beverages', 'Sweet Lassi', 40),
    ('Beverages', 'Mango Shake', 60),
    ('Beverages', 'Chocolate Shake', 65),
    ('Desserts', 'Gulab Jamun', 30),
    ('Desserts', 'Rasgulla', 30),
    ('Desserts', 'Rasmalai', 45),
    ('Desserts', 'Shrikhand', 40),
    ('Desserts', 'Rice Kheer', 35),
    ('Desserts', 'Gajar Halwa', 45),
    ('Desserts', 'Moong Dal Halwa', 50),
    ('Desserts', 'Jalebi', 30),
    ('Desserts', 'Malai Kulfi', 35),
    ('Desserts', 'Fruit Custard', 45);

-- Use reserves only when a starter dish already exists.
ALTER TABLE starter_menu ADD COLUMN reserve boolean NOT NULL DEFAULT false;
INSERT INTO starter_menu VALUES
    ('Breakfast', 'Vegetable Dalia', 35, true),
    ('Breakfast', 'Matar Poha', 30, true),
    ('South Indian', 'Lemon Rice', 50, true),
    ('South Indian', 'Curd Vada', 45, true),
    ('Snacks', 'Kothimbir Vadi', 40, true),
    ('Snacks', 'Palak Pakora', 35, true),
    ('Chaat', 'Chana Chaat', 40, true),
    ('Sandwiches and Wraps', 'Corn Spinach Toast', 65, true),
    ('Fast Food', 'Potato Wedges', 55, true),
    ('Indo Chinese', 'Veg Clear Soup', 45, true),
    ('Lunch', 'Jeera Rice', 55, true),
    ('Lunch', 'Chole Bhature', 80, true),
    ('Beverages', 'Kokum Sharbat', 25, true),
    ('Beverages', 'Rose Milk', 40, true),
    ('Desserts', 'Basundi', 55, true),
    ('Desserts', 'Puran Poli', 45, true);

-- Preserve existing dishes even if the operator used a different category.
DELETE FROM starter_menu s WHERE EXISTS (
    SELECT 1 FROM menu_items m WHERE lower(trim(m.name)) = lower(trim(s.dish))
);

DELETE FROM starter_menu WHERE dish IN (
    SELECT dish FROM starter_menu ORDER BY reserve, dish OFFSET 100
);

INSERT INTO categories(name)
SELECT DISTINCT section FROM starter_menu
ON CONFLICT DO NOTHING;

INSERT INTO menu_items(category_id, name, description, price, available, vegetarian)
SELECT c.id, s.dish, '', s.amount, false, true
FROM starter_menu s
JOIN categories c ON lower(trim(c.name)) = lower(trim(s.section))
ON CONFLICT DO NOTHING;
