INSERT INTO users (email, name, password_salt, password_hash)
VALUES (
  'name@mail.ru',
  'Пользователь',
  'calorietrack_seed_salt',
  '2486d637efe456de7db8ab89d26b68d01d46fa73000dc8cbdc155fb0e22136bd6b64e5fb9e3a8cea4e6be7ddc742e2e580d793769ec0e9c2b645d6b400fd93cc'
);

INSERT INTO food_items
(name, normalized_name, type, category, calories_per_100g, proteins_per_100g, fats_per_100g, carbohydrates_per_100g)
VALUES
('Овсянка', 'овсянка', 'PRODUCT', 'Крупы', 366, 11.9, 7.2, 69.3),
('Банан', 'банан', 'PRODUCT', 'Фрукты', 96, 1.5, 0.5, 21.0),
('Куриная грудка', 'куриная грудка', 'PRODUCT', 'Мясо', 165, 31.0, 3.6, 0),
('Рис отварной', 'рис отварной', 'PRODUCT', 'Крупы', 130, 2.7, 0.3, 28.2),
('Творог 5%', 'творог 5%', 'PRODUCT', 'Молочные продукты', 121, 17.2, 5.0, 1.8),
('Курица с рисом', 'курица с рисом', 'DISH', 'Готовые блюда', 155, 14.0, 3.0, 18.0),
('Овощной салат', 'овощной салат', 'DISH', 'Готовые блюда', 54, 1.5, 3.0, 5.0);
