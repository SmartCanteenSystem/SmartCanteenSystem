INSERT INTO categories(name) VALUES ('Breakfast'),('Meals'),('Snacks'),('Drinks'),('Desserts')
ON CONFLICT DO NOTHING;

INSERT INTO menu_items(category_id,name,description,price,available)
SELECT c.id, d.name, d.description, d.price, true
FROM (VALUES
    ('Breakfast', 'Aloo Paratha', 'Stuffed potato flatbread with butter and curd.', 40),
    ('Breakfast', 'Masala Dosa', 'Crisp dosa with potato masala and coconut chutney.', 55),
    ('Breakfast', 'Medu Vada', 'Two lentil fritters with sambar and chutney.', 35),
    ('Breakfast', 'Upma', 'Roasted semolina, cashews and curry leaves.', 30),
    ('Snacks', 'Paneer Tikka', 'Charred paneer with peppers and mint chutney.', 80),
    ('Snacks', 'French Fries', 'Golden potato fries with a side of ketchup.', 45),
    ('Snacks', 'Samosa', 'Flaky pastry with a spiced potato filling.', 18),
    ('Snacks', 'Bombay Grilled Sandwich', 'Grilled vegetables, green chutney and cheese.', 55),
    ('Meals', 'Pav Bhaji', 'Buttered pav with mashed vegetable curry.', 65),
    ('Snacks', 'Pani Puri', 'Six crisp puris with tangy mint water.', 30),
    ('Snacks', 'Veg Momos', 'Steamed vegetable dumplings with chilli dip.', 55),
    ('Snacks', 'Cheese Corn Pizza', 'Sweet corn, mozzarella and tomato sauce.', 95),
    ('Snacks', 'Bhel Puri', 'Puffed rice with sev and tamarind chutney.', 30),
    ('Snacks', 'Dahi Papdi Chaat', 'Papdi with yoghurt, sev and sweet chutney.', 45),
    ('Snacks', 'Kothimbir Vadi', 'Coriander and gram flour bites with green chutney.', 35),
    ('Snacks', 'Paneer Kathi Roll', 'Paneer, onion and peppers wrapped in roti.', 65),
    ('Meals', 'Paneer Butter Masala', 'Creamy tomato curry with paneer and naan.', 110),
    ('Meals', 'Chole Bhature', 'Punjabi chickpea curry with two fluffy bhature.', 75),
    ('Meals', 'Veg Biryani', 'Fragrant basmati rice, vegetables and raita.', 85),
    ('Meals', 'Dal Khichdi', 'Rice and moong dal finished with ghee.', 55),
    ('Meals', 'Pink Sauce Pasta', 'Penne with creamy tomato sauce and herbs.', 90),
    ('Meals', 'Veg Hakka Noodles', 'Stir-fried noodles with cabbage and peppers.', 70),
    ('Meals', 'Veg Fried Rice', 'Rice tossed with vegetables and spring onions.', 70),
    ('Meals', 'Curd Rice', 'Yoghurt rice with mustard seeds and pomegranate.', 50),
    ('Drinks', 'Cold Coffee', 'Chilled milk coffee over ice.', 50),
    ('Drinks', 'Mint Soda', 'Fresh mint, lime and sparkling water.', 30),
    ('Drinks', 'Mango Lassi', 'Thick yoghurt blended with mango pulp.', 45),
    ('Drinks', 'Rose Milk', 'Cold milk with rose syrup over ice.', 35),
    ('Desserts', 'Gulab Jamun', 'Two soft dumplings in cardamom syrup.', 30),
    ('Desserts', 'Brownie Sundae', 'Chocolate brownie with ice cream and fudge.', 75),
    ('Desserts', 'Jalebi', 'Golden syrup-soaked spirals.', 25),
    ('Desserts', 'Fruit Salad', 'Seasonal cut fruit with fresh mint.', 45)
) AS d(category,name,description,price)
JOIN categories c ON lower(trim(c.name))=lower(d.category)
ON CONFLICT DO NOTHING;
