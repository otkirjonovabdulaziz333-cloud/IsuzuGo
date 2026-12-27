// seedGeo.js — Davlatlar va shaharlarni PostgreSQL va SQLite uchun umumiy seed qilish
const COUNTRIES_SEED = [
  { code: 'UZ', name_uz: "O'zbekiston", name_ru: 'Узбекистан', name_en: 'Uzbekistan', phone_code: '+998', default_currency: 'UZS' },
  { code: 'KZ', name_uz: "Qozog'iston", name_ru: 'Казахстан', name_en: 'Kazakhstan', phone_code: '+7', default_currency: 'KZT' },
  { code: 'KG', name_uz: "Qirg'iziston", name_ru: 'Кыргызстан', name_en: 'Kyrgyzstan', phone_code: '+996', default_currency: 'KGS' },
  { code: 'TJ', name_uz: 'Tojikiston', name_ru: 'Таджикистан', name_en: 'Tajikistan', phone_code: '+992', default_currency: 'TJS' },
  { code: 'RU', name_uz: 'Rossiya', name_ru: 'Россия', name_en: 'Russia', phone_code: '+7', default_currency: 'RUB' },
  { code: 'TR', name_uz: 'Turkiya', name_ru: 'Турция', name_en: 'Turkey', phone_code: '+90', default_currency: 'TRY' },
];

const CITIES_SEED = {
  UZ: [
    { name_uz: 'Toshkent shahri', name_ru: 'г. Ташкент', name_en: 'Tashkent City' },
    { name_uz: 'Toshkent viloyati', name_ru: 'Ташкентская обл.', name_en: 'Tashkent Region' },
    { name_uz: 'Samarqand', name_ru: 'Самарканд', name_en: 'Samarkand' },
    { name_uz: 'Farg‘ona', name_ru: 'Фергана', name_en: 'Fergana' },
    { name_uz: 'Andijon', name_ru: 'Андижан', name_en: 'Andijan' },
    { name_uz: 'Namangan', name_ru: 'Наманган', name_en: 'Namangan' },
    { name_uz: 'Buxoro', name_ru: 'Бухара', name_en: 'Bukhara' },
    { name_uz: 'Qashqadaryo', name_ru: 'Кашкадарья', name_en: 'Kashkadarya' },
    { name_uz: 'Surxondaryo', name_ru: 'Сурхандарья', name_en: 'Surkhandarya' },
    { name_uz: 'Navoiy', name_ru: 'Навои', name_en: 'Navoi' },
    { name_uz: 'Xorazm', name_ru: 'Хорезм', name_en: 'Khorezm' },
    { name_uz: 'Jizzax', name_ru: 'Джизак', name_en: 'Jizzakh' },
    { name_uz: 'Sirdaryo', name_ru: 'Сырдарья', name_en: 'Syrdarya' },
    { name_uz: 'Qoraqalpog‘iston', name_ru: 'Каракалпакстан', name_en: 'Karakalpakstan' },
  ],
  KZ: [
    { name_uz: 'Olmaota', name_ru: 'Алматы', name_en: 'Almaty' },
    { name_uz: 'Ostona', name_ru: 'Астана', name_en: 'Astana' },
    { name_uz: 'Chimkent', name_ru: 'Шымкент', name_en: 'Shymkent' },
    { name_uz: 'Qarag‘anda', name_ru: 'Караганда', name_en: 'Karaganda' },
    { name_uz: 'Aqto‘be', name_ru: 'Актобе', name_en: 'Aktobe' },
    { name_uz: 'Atirau', name_ru: 'Атырау', name_en: 'Atyrau' },
    { name_uz: 'Taraz', name_ru: 'Тараз', name_en: 'Taraz' },
    { name_uz: 'Pavlodar', name_ru: 'Павлодар', name_en: 'Pavlodar' },
  ],
  KG: [
    { name_uz: 'Bishkek', name_ru: 'Бишкек', name_en: 'Bishkek' },
    { name_uz: 'O‘sh', name_ru: 'Ош', name_en: 'Osh' },
    { name_uz: 'Jalolobod', name_ru: 'Джалал-Абад', name_en: 'Jalal-Abad' },
    { name_uz: 'Qorako‘l', name_ru: 'Каракол', name_en: 'Karakol' },
  ],
  TJ: [
    { name_uz: 'Dushanbe', name_ru: 'Душанбе', name_en: 'Dushanbe' },
    { name_uz: 'Xo‘jand', name_ru: 'Худжанд', name_en: 'Khujand' },
    { name_uz: 'Boxtar', name_ru: 'Бохтар', name_en: 'Bokhtar' },
    { name_uz: 'Ko‘lob', name_ru: 'Куляб', name_en: 'Kulob' },
  ],
  RU: [
    { name_uz: 'Moskva', name_ru: 'Москва', name_en: 'Moscow' },
    { name_uz: 'Sankt-Peterburg', name_ru: 'Санкт-Петербург', name_en: 'Saint Petersburg' },
    { name_uz: 'Qozon', name_ru: 'Казань', name_en: 'Kazan' },
    { name_uz: 'Yekaterinburg', name_ru: 'Екатеринбург', name_en: 'Yekaterinburg' },
    { name_uz: 'Novosibirsk', name_ru: 'Новосибирск', name_en: 'Novosibirsk' },
    { name_uz: 'Krasnodar', name_ru: 'Краснодар', name_en: 'Krasnodar' },
    { name_uz: 'Samara', name_ru: 'Самара', name_en: 'Samara' },
    { name_uz: 'Chelyabinsk', name_ru: 'Челябинск', name_en: 'Chelyabinsk' },
  ],
  TR: [
    { name_uz: 'Istanbul', name_ru: 'Стамбул', name_en: 'Istanbul' },
    { name_uz: 'Anqara', name_ru: 'Анкара', name_en: 'Ankara' },
    { name_uz: 'Izmir', name_ru: 'Измир', name_en: 'Izmir' },
    { name_uz: 'Bursa', name_ru: 'Бурса', name_en: 'Bursa' },
    { name_uz: 'Antaliya', name_ru: 'Анталья', name_en: 'Antalya' },
    { name_uz: 'Mersin', name_ru: 'Мерсин', name_en: 'Mersin' },
    { name_uz: 'Gaziantep', name_ru: 'Газиантеп', name_en: 'Gaziantep' },
  ],
};

async function seedCountriesAndCities({ query, run, get }) {
  for (const c of COUNTRIES_SEED) {
    const existing = await get('SELECT id FROM countries WHERE code = ?', [c.code]);
    if (!existing) {
      await run(
        `INSERT INTO countries (code, name_uz, name_ru, name_en, phone_code, default_currency, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [c.code, c.name_uz, c.name_ru, c.name_en, c.phone_code, c.default_currency]
      );
    }
  }

  const countries = await query('SELECT id, code FROM countries');
  const countryIdByCode = {};
  for (const row of countries) {
    countryIdByCode[row.code] = row.id;
  }

  for (const [code, cities] of Object.entries(CITIES_SEED)) {
    const countryId = countryIdByCode[code];
    if (!countryId) continue;
    for (const city of cities) {
      const existingCity = await get(
        'SELECT id FROM cities WHERE country_id = ? AND name_uz = ?',
        [countryId, city.name_uz]
      );
      if (!existingCity) {
        await run(
          `INSERT INTO cities (country_id, name_uz, name_ru, name_en, is_active) VALUES (?, ?, ?, ?, 1)`,
          [countryId, city.name_uz, city.name_ru, city.name_en]
        );
      }
    }
  }

  // Mavjud O'zbekiston e'lonlarini backfill qilish
  const uzId = countryIdByCode.UZ;
  if (uzId) {
    await run(`UPDATE orders SET from_country_id = ? WHERE from_country_id IS NULL`, [uzId]);
    await run(`UPDATE orders SET to_country_id = ? WHERE to_country_id IS NULL`, [uzId]);
    await run(`UPDATE orders SET currency = 'UZS' WHERE currency IS NULL OR currency = ''`);

    const uzCities = await query('SELECT id, name_uz FROM cities WHERE country_id = ?', [uzId]);
    for (const city of uzCities) {
      await run(
        `UPDATE orders SET from_city_id = ? WHERE from_city_id IS NULL AND from_region = ?`,
        [city.id, city.name_uz]
      );
      await run(
        `UPDATE orders SET to_city_id = ? WHERE to_city_id IS NULL AND to_region = ?`,
        [city.id, city.name_uz]
      );
    }
  }
}

module.exports = { COUNTRIES_SEED, CITIES_SEED, seedCountriesAndCities };
