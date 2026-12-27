// seedGeo.js — 14 ta asosiy yuk tashish davlati va ularning barcha asosiy shaharlari (UZ / RU / EN)
const COUNTRIES_SEED = [
  { code: 'UZ', name_uz: "O'zbekiston", name_ru: 'Узбекистан', name_en: 'Uzbekistan', phone_code: '+998', default_currency: 'UZS' },
  { code: 'KZ', name_uz: "Qozog'iston", name_ru: 'Казахстан', name_en: 'Kazakhstan', phone_code: '+7', default_currency: 'KZT' },
  { code: 'KG', name_uz: "Qirg'iziston", name_ru: 'Кыргызстан', name_en: 'Kyrgyzstan', phone_code: '+996', default_currency: 'KGS' },
  { code: 'TJ', name_uz: 'Tojikiston', name_ru: 'Таджикистан', name_en: 'Tajikistan', phone_code: '+992', default_currency: 'TJS' },
  { code: 'TM', name_uz: 'Turkmaniston', name_ru: 'Туркменистан', name_en: 'Turkmenistan', phone_code: '+993', default_currency: 'TMT' },
  { code: 'RU', name_uz: 'Rossiya', name_ru: 'Россия', name_en: 'Russia', phone_code: '+7', default_currency: 'RUB' },
  { code: 'TR', name_uz: 'Turkiya', name_ru: 'Турция', name_en: 'Turkey', phone_code: '+90', default_currency: 'TRY' },
  { code: 'CN', name_uz: 'Xitoy', name_ru: 'Китай', name_en: 'China', phone_code: '+86', default_currency: 'CNY' },
  { code: 'AE', name_uz: 'BAA (Dubay)', name_ru: 'ОАЭ (Дубай)', name_en: 'UAE (Dubai)', phone_code: '+971', default_currency: 'AED' },
  { code: 'IR', name_uz: 'Eron', name_ru: 'Иран', name_en: 'Iran', phone_code: '+98', default_currency: 'USD' },
  { code: 'AZ', name_uz: 'Ozarbayjon', name_ru: 'Азербайджан', name_en: 'Azerbaijan', phone_code: '+994', default_currency: 'AZN' },
  { code: 'GE', name_uz: 'Gruziya', name_ru: 'Грузия', name_en: 'Georgia', phone_code: '+995', default_currency: 'GEL' },
  { code: 'BY', name_uz: 'Belarus', name_ru: 'Беларусь', name_en: 'Belarus', phone_code: '+375', default_currency: 'BYN' },
  { code: 'DE', name_uz: 'Germaniya', name_ru: 'Германия', name_en: 'Germany', phone_code: '+49', default_currency: 'EUR' },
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
    { name_uz: 'Aqtau', name_ru: 'Актау', name_en: 'Aktau' },
    { name_uz: 'Taraz', name_ru: 'Тараз', name_en: 'Taraz' },
    { name_uz: 'Pavlodar', name_ru: 'Павлодар', name_en: 'Pavlodar' },
    { name_uz: 'O‘skemen', name_ru: 'Усть-Каменогорск', name_en: 'Oskemen' },
    { name_uz: 'Semey', name_ru: 'Семей', name_en: 'Semey' },
    { name_uz: 'Qizilo‘rda', name_ru: 'Кызылорда', name_en: 'Kyzylorda' },
    { name_uz: 'Qo‘stanay', name_ru: 'Костанай', name_en: 'Kostanay' },
    { name_uz: 'Oral', name_ru: 'Уральск', name_en: 'Uralsk' },
    { name_uz: 'Turkiston', name_ru: 'Туркестан', name_en: 'Turkistan' },
    { name_uz: 'Petropavlovsk', name_ru: 'Петропавловск', name_en: 'Petropavlovsk' },
  ],
  KG: [
    { name_uz: 'Bishkek', name_ru: 'Бишкек', name_en: 'Bishkek' },
    { name_uz: 'O‘sh', name_ru: 'Ош', name_en: 'Osh' },
    { name_uz: 'Jalolobod', name_ru: 'Джалал-Абад', name_en: 'Jalal-Abad' },
    { name_uz: 'Qorako‘l', name_ru: 'Каракол', name_en: 'Karakol' },
    { name_uz: 'To‘qmoq', name_ru: 'Токмок', name_en: 'Tokmok' },
    { name_uz: 'Norin', name_ru: 'Нарын', name_en: 'Naryn' },
    { name_uz: 'Talas', name_ru: 'Талас', name_en: 'Talas' },
    { name_uz: 'Batken', name_ru: 'Баткен', name_en: 'Batken' },
  ],
  TJ: [
    { name_uz: 'Dushanbe', name_ru: 'Душанбе', name_en: 'Dushanbe' },
    { name_uz: 'Xo‘jand', name_ru: 'Худжанд', name_en: 'Khujand' },
    { name_uz: 'Boxtar', name_ru: 'Бохтар', name_en: 'Bokhtar' },
    { name_uz: 'Ko‘lob', name_ru: 'Куляб', name_en: 'Kulob' },
    { name_uz: 'Istaravshan', name_ru: 'Истаравшан', name_en: 'Istaravshan' },
    { name_uz: 'Tursunzoda', name_ru: 'Турсунзаде', name_en: 'Tursunzoda' },
    { name_uz: 'Panjakent', name_ru: 'Пенджикент', name_en: 'Panjakent' },
  ],
  TM: [
    { name_uz: 'Ashxobod', name_ru: 'Ашхабад', name_en: 'Ashgabat' },
    { name_uz: 'Turkmanobod', name_ru: 'Туркменабад', name_en: 'Turkmenabat' },
    { name_uz: 'Toshhovuz', name_ru: 'Дашогуз', name_en: 'Dashoguz' },
    { name_uz: 'Mari', name_ru: 'Мары', name_en: 'Mary' },
    { name_uz: 'Turkmanboshi', name_ru: 'Туркменбаши', name_en: 'Turkmenbashi' },
    { name_uz: 'Bolqonobod', name_ru: 'Балканабат', name_en: 'Balkanabat' },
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
    { name_uz: 'Nijniy Novgorod', name_ru: 'Нижний Новгород', name_en: 'Nizhny Novgorod' },
    { name_uz: 'Ufa', name_ru: 'Уфа', name_en: 'Ufa' },
    { name_uz: 'Rostov-Don', name_ru: 'Ростов-на-Дону', name_en: 'Rostov-on-Don' },
    { name_uz: 'Omsk', name_ru: 'Омск', name_en: 'Omsk' },
    { name_uz: 'Krasnoyarsk', name_ru: 'Красноярск', name_en: 'Krasnoyarsk' },
    { name_uz: 'Voronej', name_ru: 'Воронеж', name_en: 'Voronezh' },
    { name_uz: 'Perm', name_ru: 'Пермь', name_en: 'Perm' },
    { name_uz: 'Volgograd', name_ru: 'Волгоград', name_en: 'Volgograd' },
    { name_uz: 'Saratov', name_ru: 'Саратов', name_en: 'Saratov' },
    { name_uz: 'Tyumen', name_ru: 'Тюмень', name_en: 'Tyumen' },
    { name_uz: 'Orenburg', name_ru: 'Оренбург', name_en: 'Orenburg' },
    { name_uz: 'Astraxan', name_ru: 'Астрахань', name_en: 'Astrakhan' },
    { name_uz: 'Vladivostok', name_ru: 'Владивосток', name_en: 'Vladivostok' },
  ],
  TR: [
    { name_uz: 'Istanbul', name_ru: 'Стамбул', name_en: 'Istanbul' },
    { name_uz: 'Anqara', name_ru: 'Анкара', name_en: 'Ankara' },
    { name_uz: 'Izmir', name_ru: 'Измир', name_en: 'Izmir' },
    { name_uz: 'Bursa', name_ru: 'Бурса', name_en: 'Bursa' },
    { name_uz: 'Antaliya', name_ru: 'Анталья', name_en: 'Antalya' },
    { name_uz: 'Mersin', name_ru: 'Мерсин', name_en: 'Mersin' },
    { name_uz: 'Gaziantep', name_ru: 'Газиантеп', name_en: 'Gaziantep' },
    { name_uz: 'Adana', name_ru: 'Адана', name_en: 'Adana' },
    { name_uz: 'Konya', name_ru: 'Конья', name_en: 'Konya' },
    { name_uz: 'Kayseri', name_ru: 'Кайсери', name_en: 'Kayseri' },
    { name_uz: 'Trabzon', name_ru: 'Трабзон', name_en: 'Trabzon' },
    { name_uz: 'Samsun', name_ru: 'Самсун', name_en: 'Samsun' },
    { name_uz: 'Denizli', name_ru: 'Денизли', name_en: 'Denizli' },
  ],
  CN: [
    { name_uz: 'Urumchi', name_ru: 'Урумчи', name_en: 'Urumqi' },
    { name_uz: 'Qashqar', name_ru: 'Кашгар', name_en: 'Kashgar' },
    { name_uz: 'Xorgos', name_ru: 'Хоргос', name_en: 'Khorgos' },
    { name_uz: 'Guanchjou', name_ru: 'Гуанчжоу', name_en: 'Guangzhou' },
    { name_uz: 'Ivu', name_ru: 'Иу', name_en: 'Yiwu' },
    { name_uz: 'Shanxay', name_ru: 'Шанхай', name_en: 'Shanghai' },
    { name_uz: 'Pekin', name_ru: 'Пекин', name_en: 'Beijing' },
    { name_uz: 'Shenchjen', name_ru: 'Шэньчжэнь', name_en: 'Shenzhen' },
    { name_uz: 'Sian', name_ru: 'Сиань', name_en: "Xi'an" },
    { name_uz: 'Chendu', name_ru: 'Чэнду', name_en: 'Chengdu' },
    { name_uz: 'Tyantszin', name_ru: 'Тяньцзинь', name_en: 'Tianjin' },
    { name_uz: 'Ningbo', name_ru: 'Нинбо', name_en: 'Ningbo' },
  ],
  AE: [
    { name_uz: 'Dubay', name_ru: 'Дубай', name_en: 'Dubai' },
    { name_uz: 'Abu-Dabi', name_ru: 'Абу-Даби', name_en: 'Abu Dhabi' },
    { name_uz: 'Sharja', name_ru: 'Шарджа', name_en: 'Sharjah' },
    { name_uz: 'Jebel Ali', name_ru: 'Джебель-Али', name_en: 'Jebel Ali' },
  ],
  IR: [
    { name_uz: 'Tehron', name_ru: 'Тегеран', name_en: 'Tehran' },
    { name_uz: 'Bandar-Abbos', name_ru: 'Бендер-Аббас', name_en: 'Bandar Abbas' },
    { name_uz: 'Mashhad', name_ru: 'Мешхед', name_en: 'Mashhad' },
    { name_uz: 'Tabriz', name_ru: 'Тебриз', name_en: 'Tabriz' },
    { name_uz: 'Isfahon', name_ru: 'Исфахан', name_en: 'Isfahan' },
    { name_uz: 'Sheroz', name_ru: 'Шираз', name_en: 'Shiraz' },
    { name_uz: 'Sari', name_ru: 'Сари', name_en: 'Sari' },
  ],
  AZ: [
    { name_uz: 'Boku', name_ru: 'Баку', name_en: 'Baku' },
    { name_uz: 'Ganja', name_ru: 'Гянджа', name_en: 'Ganja' },
    { name_uz: 'Sumgayit', name_ru: 'Сумгаит', name_en: 'Sumgait' },
    { name_uz: 'Alat (Port)', name_ru: 'Алят (Порт)', name_en: 'Alat (Port)' },
    { name_uz: 'Lankaran', name_ru: 'Ленкорань', name_en: 'Lankaran' },
  ],
  GE: [
    { name_uz: 'Tbilisi', name_ru: 'Тбилиси', name_en: 'Tbilisi' },
    { name_uz: 'Batumi', name_ru: 'Батуми', name_en: 'Batumi' },
    { name_uz: 'Poti', name_ru: 'Поти', name_en: 'Poti' },
    { name_uz: 'Kutaisi', name_ru: 'Кутаиси', name_en: 'Kutaisi' },
    { name_uz: 'Rustavi', name_ru: 'Рустави', name_en: 'Rustavi' },
  ],
  BY: [
    { name_uz: 'Minsk', name_ru: 'Минск', name_en: 'Minsk' },
    { name_uz: 'Brest', name_ru: 'Брест', name_en: 'Brest' },
    { name_uz: 'Gomel', name_ru: 'Гомель', name_en: 'Gomel' },
    { name_uz: 'Grodno', name_ru: 'Гродно', name_en: 'Grodno' },
    { name_uz: 'Vitebsk', name_ru: 'Витебск', name_en: 'Vitebsk' },
    { name_uz: 'Mogilyov', name_ru: 'Могилёв', name_en: 'Mogilev' },
  ],
  DE: [
    { name_uz: 'Berlin', name_ru: 'Берлин', name_en: 'Berlin' },
    { name_uz: 'Gamburg', name_ru: 'Гамбург', name_en: 'Hamburg' },
    { name_uz: 'Myunxen', name_ru: 'Мюнхен', name_en: 'Munich' },
    { name_uz: 'Frankfurt', name_ru: 'Франкфурт', name_en: 'Frankfurt' },
    { name_uz: 'Kyoln', name_ru: 'Кёльн', name_en: 'Cologne' },
    { name_uz: 'Dyusseldorf', name_ru: 'Дюссельдорф', name_en: 'Dusseldorf' },
    { name_uz: 'Shtutgart', name_ru: 'Штутгарт', name_en: 'Stuttgart' },
    { name_uz: 'Dortmund', name_ru: 'Дортмунд', name_en: 'Dortmund' },
    { name_uz: 'Leyptsig', name_ru: 'Лейпциг', name_en: 'Leipzig' },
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
