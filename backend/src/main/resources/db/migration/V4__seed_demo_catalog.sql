-- Deterministic demo catalog for local evaluation of the v0.0.90 journey.
-- Passwords are not seeded here; administrator provisioning remains private.

INSERT INTO categories (id, name, name_normalized, description, sort_order)
VALUES
    ('11111111-1111-1111-1111-111111111101', 'Breakfast', 'breakfast', 'Morning staples ready before first lecture', 1),
    ('11111111-1111-1111-1111-111111111102', 'Mains', 'mains', 'Hot plates for lunch and evening rush', 2),
    ('11111111-1111-1111-1111-111111111103', 'Snacks', 'snacks', 'Quick bites between classes', 3),
    ('11111111-1111-1111-1111-111111111104', 'Beverages', 'beverages', 'Tea, coffee, and cold drinks', 4);

INSERT INTO menu_items (id, category_id, name, description, price, is_available)
VALUES
    ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', 'Masala Dosa', 'Crisp dosa with potato filling and chutney', 60.00, TRUE),
    ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', 'Poha', 'Flattened rice with peanuts and lemon', 35.00, TRUE),
    ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111102', 'Veg Thali', 'Roti, dal, sabzi, rice, and salad', 90.00, TRUE),
    ('22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111102', 'Paneer Wrap', 'Grilled paneer wrap with mint yogurt', 75.00, FALSE),
    ('22222222-2222-2222-2222-222222222205', '11111111-1111-1111-1111-111111111103', 'Samosa Plate', 'Two samosas with green chutney', 30.00, TRUE),
    ('22222222-2222-2222-2222-222222222206', '11111111-1111-1111-1111-111111111103', 'Veg Sandwich', 'Toasted sandwich with seasonal vegetables', 45.00, TRUE),
    ('22222222-2222-2222-2222-222222222207', '11111111-1111-1111-1111-111111111104', 'Filter Coffee', 'South Indian style filter coffee', 25.00, TRUE),
    ('22222222-2222-2222-2222-222222222208', '11111111-1111-1111-1111-111111111104', 'Fresh Lime Soda', 'Sweet or salted lime soda', 30.00, TRUE);
