let countriesPromise = null;
const citiesCache = new Map();

export const FALLBACK_COUNTRIES = [
  { id: 1, code: 'UZ', name_uz: "O'zbekiston", name_ru: 'Узбекистан', name_en: 'Uzbekistan', phone_code: '+998', default_currency: 'UZS' },
  { id: 2, code: 'KZ', name_uz: "Qozog'iston", name_ru: 'Казахстан', name_en: 'Kazakhstan', phone_code: '+7', default_currency: 'KZT' },
  { id: 3, code: 'KG', name_uz: "Qirg'iziston", name_ru: 'Кыргызстан', name_en: 'Kyrgyzstan', phone_code: '+996', default_currency: 'KGS' },
  { id: 4, code: 'TJ', name_uz: 'Tojikiston', name_ru: 'Таджикистан', name_en: 'Tajikistan', phone_code: '+992', default_currency: 'TJS' },
  { id: 5, code: 'TM', name_uz: 'Turkmaniston', name_ru: 'Туркменистан', name_en: 'Turkmenistan', phone_code: '+993', default_currency: 'TMT' },
  { id: 6, code: 'RU', name_uz: 'Rossiya', name_ru: 'Россия', name_en: 'Russia', phone_code: '+7', default_currency: 'RUB' },
  { id: 7, code: 'TR', name_uz: 'Turkiya', name_ru: 'Турция', name_en: 'Turkey', phone_code: '+90', default_currency: 'TRY' },
  { id: 8, code: 'CN', name_uz: 'Xitoy', name_ru: 'Китай', name_en: 'China', phone_code: '+86', default_currency: 'CNY' },
  { id: 9, code: 'AE', name_uz: 'BAA (Dubay)', name_ru: 'ОАЭ (Дубай)', name_en: 'UAE (Dubai)', phone_code: '+971', default_currency: 'AED' },
  { id: 10, code: 'IR', name_uz: 'Eron', name_ru: 'Иран', name_en: 'Iran', phone_code: '+98', default_currency: 'USD' },
  { id: 11, code: 'AZ', name_uz: 'Ozarbayjon', name_ru: 'Азербайджан', name_en: 'Azerbaijan', phone_code: '+994', default_currency: 'AZN' },
  { id: 12, code: 'GE', name_uz: 'Gruziya', name_ru: 'Грузия', name_en: 'Georgia', phone_code: '+995', default_currency: 'GEL' },
  { id: 13, code: 'BY', name_uz: 'Belarus', name_ru: 'Беларусь', name_en: 'Belarus', phone_code: '+375', default_currency: 'BYN' },
  { id: 14, code: 'DE', name_uz: 'Germaniya', name_ru: 'Германия', name_en: 'Germany', phone_code: '+49', default_currency: 'EUR' },
];

export async function fetchCountries() {
  if (!countriesPromise) {
    countriesPromise = fetch('/api/countries')
      .then((r) => (r.ok ? r.json() : FALLBACK_COUNTRIES))
      .then((rows) => (Array.isArray(rows) && rows.length > 0 ? rows : FALLBACK_COUNTRIES))
      .catch(() => FALLBACK_COUNTRIES);
  }
  return countriesPromise;
}

export async function fetchCities(countryId) {
  if (!countryId) return [];
  const key = String(countryId);
  if (!citiesCache.has(key)) {
    const p = fetch(`/api/countries/${countryId}/cities`)
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => (Array.isArray(rows) ? rows : []))
      .catch(() => []);
    citiesCache.set(key, p);
  }
  return citiesCache.get(key);
}
