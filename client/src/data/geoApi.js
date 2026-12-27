let countriesPromise = null;
const citiesCache = new Map();

export const FALLBACK_COUNTRIES = [
  { id: 1, code: 'UZ', name_uz: "O'zbekiston", name_ru: 'Узбекистан', name_en: 'Uzbekistan', phone_code: '+998', default_currency: 'UZS' },
  { id: 2, code: 'KZ', name_uz: "Qozog'iston", name_ru: 'Казахстан', name_en: 'Kazakhstan', phone_code: '+7', default_currency: 'KZT' },
  { id: 3, code: 'KG', name_uz: "Qirg'iziston", name_ru: 'Кыргызстан', name_en: 'Kyrgyzstan', phone_code: '+996', default_currency: 'KGS' },
  { id: 4, code: 'TJ', name_uz: 'Tojikiston', name_ru: 'Таджикистан', name_en: 'Tajikistan', phone_code: '+992', default_currency: 'TJS' },
  { id: 5, code: 'RU', name_uz: 'Rossiya', name_ru: 'Россия', name_en: 'Russia', phone_code: '+7', default_currency: 'RUB' },
  { id: 6, code: 'TR', name_uz: 'Turkiya', name_ru: 'Турция', name_en: 'Turkey', phone_code: '+90', default_currency: 'TRY' },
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
