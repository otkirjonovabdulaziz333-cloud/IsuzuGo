-- IsuzuGo Multi-Country & i18n Safe Migration (PostgreSQL)
-- Mavjud O'zbekiston ma'lumotlarini saqlagan holda jadvallar va ustunlarni qo'shadi.

BEGIN;

-- 1. Davlatlar jadvali
CREATE TABLE IF NOT EXISTS countries (
  id SERIAL PRIMARY KEY,
  code VARCHAR(2) UNIQUE NOT NULL,
  name_uz TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL,
  phone_code TEXT NOT NULL,
  default_currency VARCHAR(8) NOT NULL DEFAULT 'UZS',
  is_active INTEGER NOT NULL DEFAULT 1
);

INSERT INTO countries (code, name_uz, name_ru, name_en, phone_code, default_currency, is_active)
VALUES
  ('UZ', 'O''zbekiston', 'Узбекистан', 'Uzbekistan', '+998', 'UZS', 1),
  ('KZ', 'Qozog''iston', 'Казахстан', 'Kazakhstan', '+7', 'KZT', 1),
  ('KG', 'Qirg''iziston', 'Кыргызстан', 'Kyrgyzstan', '+996', 'KGS', 1),
  ('TJ', 'Tojikiston', 'Таджикистан', 'Tajikistan', '+992', 'TJS', 1),
  ('RU', 'Rossiya', 'Россия', 'Russia', '+7', 'RUB', 1),
  ('TR', 'Turkiya', 'Турция', 'Turkey', '+90', 'TRY', 1)
ON CONFLICT (code) DO UPDATE SET
  name_uz = EXCLUDED.name_uz,
  name_ru = EXCLUDED.name_ru,
  name_en = EXCLUDED.name_en,
  phone_code = EXCLUDED.phone_code,
  default_currency = EXCLUDED.default_currency;

-- 2. Shaharlar / Hududlar jadvali
CREATE TABLE IF NOT EXISTS cities (
  id SERIAL PRIMARY KEY,
  country_id INTEGER NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  name_uz TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  UNIQUE(country_id, name_uz)
);

-- O'zbekiston hududlari (mavjud REGIONS_DATA nomlari bilan mos)
INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active)
SELECT c.id, v.name_uz, v.name_ru, v.name_en, 1
FROM countries c
CROSS JOIN (VALUES
  ('Toshkent shahri', 'г. Ташкент', 'Tashkent City'),
  ('Toshkent viloyati', 'Ташкентская обл.', 'Tashkent Region'),
  ('Samarqand', 'Самарканд', 'Samarkand'),
  ('Farg‘ona', 'Фергана', 'Fergana'),
  ('Andijon', 'Андижан', 'Andijan'),
  ('Namangan', 'Наманган', 'Namangan'),
  ('Buxoro', 'Бухара', 'Bukhara'),
  ('Qashqadaryo', 'Кашкадарья', 'Kashkadarya'),
  ('Surxondaryo', 'Сурхандарья', 'Surkhandarya'),
  ('Navoiy', 'Навои', 'Navoi'),
  ('Xorazm', 'Хорезм', 'Khorezm'),
  ('Jizzax', 'Джизак', 'Jizzakh'),
  ('Sirdaryo', 'Сырдарья', 'Syrdarya'),
  ('Qoraqalpog‘iston', 'Каракалпакстан', 'Karakalpakstan')
) AS v(name_uz, name_ru, name_en)
WHERE c.code = 'UZ'
ON CONFLICT (country_id, name_uz) DO NOTHING;

-- Qozog'iston shaharlari
INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active)
SELECT c.id, v.name_uz, v.name_ru, v.name_en, 1
FROM countries c
CROSS JOIN (VALUES
  ('Olmaota', 'Алматы', 'Almaty'),
  ('Ostona', 'Астана', 'Astana'),
  ('Chimkent', 'Шымкент', 'Shymkent'),
  ('Qarag‘anda', 'Караганда', 'Karaganda'),
  ('Aqto‘be', 'Актобе', 'Aktobe'),
  ('Atirau', 'Атырау', 'Atyrau'),
  ('Taraz', 'Тараз', 'Taraz'),
  ('Pavlodar', 'Павлодар', 'Pavlodar')
) AS v(name_uz, name_ru, name_en)
WHERE c.code = 'KZ'
ON CONFLICT (country_id, name_uz) DO NOTHING;

-- Qirg'iziston shaharlari
INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active)
SELECT c.id, v.name_uz, v.name_ru, v.name_en, 1
FROM countries c
CROSS JOIN (VALUES
  ('Bishkek', 'Бишкек', 'Bishkek'),
  ('O‘sh', 'Ош', 'Osh'),
  ('Jalolobod', 'Джалал-Абад', 'Jalal-Abad'),
  ('Qorako‘l', 'Каракол', 'Karakol')
) AS v(name_uz, name_ru, name_en)
WHERE c.code = 'KG'
ON CONFLICT (country_id, name_uz) DO NOTHING;

-- Tojikiston shaharlari
INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active)
SELECT c.id, v.name_uz, v.name_ru, v.name_en, 1
FROM countries c
CROSS JOIN (VALUES
  ('Dushanbe', 'Душанбе', 'Dushanbe'),
  ('Xo‘jand', 'Худжанд', 'Khujand'),
  ('Boxtar', 'Бохтар', 'Bokhtar'),
  ('Ko‘lob', 'Куляб', 'Kulob')
) AS v(name_uz, name_ru, name_en)
WHERE c.code = 'TJ'
ON CONFLICT (country_id, name_uz) DO NOTHING;

-- Rossiya shaharlari
INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active)
SELECT c.id, v.name_uz, v.name_ru, v.name_en, 1
FROM countries c
CROSS JOIN (VALUES
  ('Moskva', 'Москва', 'Moscow'),
  ('Sankt-Peterburg', 'Санкт-Петербург', 'Saint Petersburg'),
  ('Qozon', 'Казань', 'Kazan'),
  ('Yekaterinburg', 'Екатеринбург', 'Yekaterinburg'),
  ('Novosibirsk', 'Новосибирск', 'Novosibirsk'),
  ('Krasnodar', 'Краснодар', 'Krasnodar'),
  ('Samara', 'Самара', 'Samara'),
  ('Chelyabinsk', 'Челябинск', 'Chelyabinsk')
) AS v(name_uz, name_ru, name_en)
WHERE c.code = 'RU'
ON CONFLICT (country_id, name_uz) DO NOTHING;

-- Turkiya shaharlari
INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active)
SELECT c.id, v.name_uz, v.name_ru, v.name_en, 1
FROM countries c
CROSS JOIN (VALUES
  ('Istanbul', 'Стамбул', 'Istanbul'),
  ('Anqara', 'Анкара', 'Ankara'),
  ('Izmir', 'Измир', 'Izmir'),
  ('Bursa', 'Бурса', 'Bursa'),
  ('Antaliya', 'Анталья', 'Antalya'),
  ('Mersin', 'Мерсин', 'Mersin'),
  ('Gaziantep', 'Газиантеп', 'Gaziantep')
) AS v(name_uz, name_ru, name_en)
WHERE c.code = 'TR'
ON CONFLICT (country_id, name_uz) DO NOTHING;

-- 3. Orders jadvaliga xalqaro ustunlarni xavfsiz qo'shish
ALTER TABLE orders ADD COLUMN IF NOT EXISTS from_country_id INTEGER REFERENCES countries(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS to_country_id INTEGER REFERENCES countries(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS from_city_id INTEGER REFERENCES cities(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS to_city_id INTEGER REFERENCES cities(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency VARCHAR(8) DEFAULT 'UZS';

-- 4. Mavjud O'zbekiston e'lonlarini yangi ustunlarga xavfsiz bog'lash
UPDATE orders
SET
  from_country_id = COALESCE(from_country_id, (SELECT id FROM countries WHERE code = 'UZ' LIMIT 1)),
  to_country_id = COALESCE(to_country_id, (SELECT id FROM countries WHERE code = 'UZ' LIMIT 1)),
  currency = COALESCE(NULLIF(currency, ''), 'UZS');

UPDATE orders o
SET from_city_id = ci.id
FROM cities ci
JOIN countries co ON co.id = ci.country_id
WHERE co.code = 'UZ'
  AND o.from_city_id IS NULL
  AND o.from_region = ci.name_uz;

UPDATE orders o
SET to_city_id = ci.id
FROM cities ci
JOIN countries co ON co.id = ci.country_id
WHERE co.code = 'UZ'
  AND o.to_city_id IS NULL
  AND o.to_region = ci.name_uz;

CREATE INDEX IF NOT EXISTS idx_orders_countries ON orders(from_country_id, to_country_id);
CREATE INDEX IF NOT EXISTS idx_orders_cities ON orders(from_city_id, to_city_id);

COMMIT;
