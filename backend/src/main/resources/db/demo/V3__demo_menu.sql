INSERT INTO categories (name) VALUES ('Breakfast'), ('Meals'), ('Snacks'), ('Drinks');
INSERT INTO menu_items (category_id, name, description, price, available)
SELECT c.id, d.name, d.description, d.price, d.available
FROM (VALUES
    ('Breakfast','Kanda Poha','Flattened rice, onion, peanuts and fresh lime.',25,true),
    ('Breakfast','Idli Sambar','Two steamed rice cakes with sambar and coconut chutney.',35,true),
    ('Meals','Maharashtrian Thali','Two chapatis, seasonal sabzi, dal and rice.',85,true),
    ('Meals','Rajma Chawal','Kidney bean curry with steamed basmati rice.',65,true),
    ('Snacks','Nashik Misal Pav','Sprouts, spicy tarri, farsan and two pav.',55,true),
    ('Snacks','Vada Pav','Potato fritter with garlic chutney in a soft pav.',20,false),
    ('Drinks','Masala Chai','Ginger and cardamom milk tea.',12,true),
    ('Drinks','Kokum Sharbat','Chilled kokum with cumin and black salt.',25,true)
) AS d(category, name, description, price, available)
JOIN categories c ON c.name = d.category;
