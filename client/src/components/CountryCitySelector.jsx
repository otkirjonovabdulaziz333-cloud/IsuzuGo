import React, { useEffect, useState } from 'react';
import { useLang } from '../context/LanguageContext';
import { fetchCountries, fetchCities } from '../data/geoApi';
import { COUNTRY_FLAGS, REGIONS_DATA, pickLangName } from '../data/regions';

export const CountryCitySelector = ({
  label,
  dotColor = 'bg-emerald-500',
  countryId = '',
  cityId = '',
  district = '',
  onChange,
  onDistrictChange,
  mode = 'form', // 'form' | 'filter'
  showDistrict = false,
  required = false,
}) => {
  const { lang, t } = useLang();
  const [countries, setCountries] = useState([]);
  const [cities, setCities] = useState([]);

  useEffect(() => {
    let active = true;
    fetchCountries().then((list) => {
      if (!active) return;
      setCountries(list);
      if (mode === 'form' && !countryId && list.length > 0) {
        const uz = list.find((c) => c.code === 'UZ') || list[0];
        onChange?.({ countryId: uz.id, cityId: '', country: uz, city: null });
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!countryId) {
      setCities([]);
      return;
    }
    fetchCities(countryId).then((list) => {
      if (active) setCities(list);
    });
    return () => { active = false; };
  }, [countryId]);

  const selectedCountry = countries.find((c) => String(c.id) === String(countryId)) || null;
  const selectedCity = cities.find((c) => String(c.id) === String(cityId)) || null;
  const uzDistricts =
    showDistrict && selectedCountry?.code === 'UZ' && selectedCity?.name_uz
      ? REGIONS_DATA[selectedCity.name_uz] || []
      : [];

  const handleCountrySelect = (e) => {
    const val = e.target.value ? Number(e.target.value) : '';
    const countryObj = countries.find((c) => c.id === val) || null;
    onChange?.({ countryId: val, cityId: '', country: countryObj, city: null });
    onDistrictChange?.('');
  };

  const handleCitySelect = (e) => {
    const val = e.target.value ? Number(e.target.value) : '';
    const cityObj = cities.find((c) => c.id === val) || null;
    onChange?.({ countryId, cityId: val, country: selectedCountry, city: cityObj });
    onDistrictChange?.('');
  };

  return (
    <div className="space-y-2">
      {label && (
        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
          <span>{label}</span>
        </span>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          required={required}
          value={countryId || ''}
          onChange={handleCountrySelect}
          className="w-full text-xs sm:text-sm bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800"
        >
          {mode === 'filter' ? (
            <option value="">{t('allCountries')}</option>
          ) : (
            <option value="">{t('selectCountry')} *</option>
          )}
          {countries.map((c) => (
            <option key={c.id} value={c.id}>
              {COUNTRY_FLAGS[c.code] || ''} {pickLangName(c, lang)}
            </option>
          ))}
        </select>

        <select
          required={required}
          disabled={!countryId}
          value={cityId || ''}
          onChange={handleCitySelect}
          className="w-full text-xs sm:text-sm bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800 disabled:opacity-50"
        >
          {mode === 'filter' ? (
            <option value="">{t('allCities')}</option>
          ) : (
            <option value="">{t('brSelectRegion')}</option>
          )}
          {cities.map((ci) => (
            <option key={ci.id} value={ci.id}>
              {pickLangName(ci, lang)}
            </option>
          ))}
        </select>
      </div>

      {showDistrict && uzDistricts.length > 0 && (
        <select
          value={district}
          onChange={(e) => onDistrictChange?.(e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800"
        >
          <option value="">{t('brSelectDistrict')}</option>
          {uzDistricts.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      )}
    </div>
  );
};
