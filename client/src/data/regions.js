export const REGIONS_DATA = {
  "Toshkent shahri": [
    "Yunusobod", "Chilonzor", "Mirzo Ulug‘bek", "Yashnobod", "Mirobod",
    "Shayxontohur", "Olmazor", "Uchtepa", "Yakkasaroy", "Sergeli", "Bektemir", "Yangihayot"
  ],
  "Toshkent viloyati": [
    "Chinoz", "Zangiota", "Yangiyo‘l", "Qibray", "Toshkent tumani", "Bo‘stonliq",
    "Chirchiq sh.", "Olmaliq sh.", "Angren sh.", "Bekobod sh.", "Parkent", "Piskent", "Oqqo‘rg‘on", "Yuqori Chirchiq"
  ],
  "Samarqand": [
    "Samarqand sh.", "Pastdarg‘om", "Urgut", "Toyloq", "Jomboy", "Bulung‘ur",
    "Ishtixon", "Payariq", "Kattaqo‘rg‘on sh.", "Narpay", "Oqdaryo", "Paxtachi"
  ],
  "Farg‘ona": [
    "Farg‘ona sh.", "Marg‘ilon sh.", "Qo‘qon sh.", "Quva", "Oltiariq",
    "Rishton", "Beshariq", "Uchko‘prik", "Bag‘dod", "Toshloq", "Yozyovon"
  ],
  "Andijon": [
    "Andijon sh.", "Asaka", "Shahrixon", "Xo‘jaobod", "Qo‘rg‘ontepa",
    "Baliqchi", "Buloqboshi", "Izboskan", "Jalaquduq", "Marhamat", "Paxtaobod"
  ],
  "Namangan": [
    "Namangan sh.", "Chust", "Pop", "Kosonsoy", "To‘raqo‘rg‘on",
    "Uychi", "Yangiqo‘rg‘on", "Uchqo‘rg‘on", "Chortoq", "Mingbuloq"
  ],
  "Buxoro": [
    "Buxoro sh.", "G‘ijduvon", "Kogon sh.", "Vobkent", "Jondor",
    "Romitan", "Shofirkon", "Qorako‘l", "Olot", "Peshku"
  ],
  "Qashqadaryo": [
    "Qarshi sh.", "Shahrisabz sh.", "Kitob", "Yakkabog‘", "Kasbi",
    "Nishon", "Koson", "G‘uzor", "Qamashi", "Chiroqchi", "Muborak"
  ],
  "Surxondaryo": [
    "Termiz sh.", "Denov", "Sherobod", "Sho‘rchi", "Boysun",
    "Sariosiyo", "Qumqo‘rg‘on", "Jarqo‘rg‘on", "Uzun", "Angor"
  ],
  "Navoiy": [
    "Navoiy sh.", "Zarafshon sh.", "Karmana", "Qiziltepa", "Xatirchi",
    "Navbahor", "Nurota", "Tomdi", "Uchquduq"
  ],
  "Xorazm": [
    "Urganch sh.", "Xiva sh.", "Xonqa", "Shovot", "Gurlan",
    "Bog‘ot", "Qo‘shko‘pir", "Hazorasp", "Yangiariq", "Yangibozor"
  ],
  "Jizzax": [
    "Jizzax sh.", "G‘allaorol", "Zomin", "Paxtakor", "Do‘stlik",
    "Sharof Rashidov", "Zarbdor", "Mirzacho‘l", "Baxmal", "Forish"
  ],
  "Sirdaryo": [
    "Guliston sh.", "Yangiyer sh.", "Shirin sh.", "Boyovut", "Sayxunobod",
    "Sardoba", "Oqoltin", "Mirzaobod", "Xovos"
  ],
  "Qoraqalpog‘iston": [
    "Nukus sh.", "Xo‘jayli", "Qo‘ng‘irot", "Beruniy", "To‘rtko‘l",
    "Amudaryo", "Chimboy", "Mo‘ynoq", "Ellikqal’a", "Taxiatosh sh."
  ]
};

export const BODY_TYPES = [
  "Farqi yo‘q",
  "Tentli",
  "Fura (20t / Evrotent)",
  "Muzlatkichli (Refrijerator)",
  "Bortli (Ochiq)",
  "Izotermik furgon",
  "Quruq furgon",
  "Evro-furgon",
  "Konteynerovoz"
];

export const BODY_TYPES_FILTER = [
  "ALL",
  "Tentli",
  "Fura (20t / Evrotent)",
  "Muzlatkichli (Refrijerator)",
  "Bortli (Ochiq)",
  "Izotermik furgon",
  "Quruq furgon",
  "Evro-furgon",
  "Konteynerovoz"
];

export const CURRENCIES = ['UZS', 'USD', 'RUB', 'KZT', 'KGS', 'TJS', 'TMT', 'TRY', 'CNY', 'AED', 'AZN', 'GEL', 'BYN', 'EUR'];

export const COUNTRY_FLAGS = {
  UZ: '🇺🇿',
  KZ: '🇰🇿',
  KG: '🇰🇬',
  TJ: '🇹🇯',
  TM: '🇹🇲',
  RU: '🇷🇺',
  TR: '🇹🇷',
  CN: '🇨🇳',
  AE: '🇦🇪',
  IR: '🇮🇷',
  AZ: '🇦🇿',
  GE: '🇬🇪',
  BY: '🇧🇾',
  DE: '🇩🇪',
};

export const pickLangName = (item, lang = 'uz') => {
  if (!item) return '';
  if (lang === 'ru') return item.name_ru || item.name_uz || item.name_en || '';
  if (lang === 'en') return item.name_en || item.name_uz || item.name_ru || '';
  return item.name_uz || item.name_ru || item.name_en || '';
};

export const getOrderGeoLabel = (ord, side, lang = 'uz') => {
  const country =
    lang === 'ru' ? ord[`${side}_country_ru`] :
    lang === 'en' ? ord[`${side}_country_en`] :
    ord[`${side}_country_uz`];
  const city =
    (lang === 'ru' ? ord[`${side}_city_ru`] :
     lang === 'en' ? ord[`${side}_city_en`] :
     ord[`${side}_city_uz`]) || ord[`${side}_region`] || '';
  const code = ord[`${side}_country_code`] || '';
  const flag = COUNTRY_FLAGS[code] || '';
  const district = ord[`${side}_district`] ? ` (${ord[`${side}_district`]})` : '';
  const prefix = country && code && code !== 'UZ' ? `${flag} ${country}, ` : (flag ? `${flag} ` : '');
  return `${prefix}${city}${district}`.trim();
};
