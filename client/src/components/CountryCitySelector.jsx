import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '../context/LanguageContext';
import { fetchCountries, fetchCities } from '../data/geoApi';
import { COUNTRY_FLAGS, REGIONS_DATA, pickLangName } from '../data/regions';
import { Search, ChevronDown, X } from 'lucide-react';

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
  const [cityOpen, setCityOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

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

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setCityOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (cityOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setCitySearch('');
    }
  }, [cityOpen]);

  const selectedCountry = countries.find((c) => String(c.id) === String(countryId)) || null;
  const selectedCity = cities.find((c) => String(c.id) === String(cityId)) || null;
  const uzDistricts =
    showDistrict && selectedCountry?.code === 'UZ' && selectedCity?.name_uz
      ? REGIONS_DATA[selectedCity.name_uz] || []
      : [];

  // Qidiruv: boshlanish harfi bo'yicha birinchi o'ringa chiqarib filtrlaydi
  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return cities;
    const startsWith = [];
    const contains = [];
    for (const ci of cities) {
      const names = [
        pickLangName(ci, lang),
        ci.name_uz || '',
        ci.name_ru || '',
        ci.name_en || '',
      ].map((n) => n.toLowerCase());
      if (names.some((n) => n.startsWith(q))) {
        startsWith.push(ci);
      } else if (names.some((n) => n.includes(q))) {
        contains.push(ci);
      }
    }
    return [...startsWith, ...contains];
  }, [cities, citySearch, lang]);

  const handleCountrySelect = (e) => {
    const val = e.target.value ? Number(e.target.value) : '';
    const countryObj = countries.find((c) => c.id === val) || null;
    setCityOpen(false);
    setCitySearch('');
    onChange?.({ countryId: val, cityId: '', country: countryObj, city: null });
    onDistrictChange?.('');
  };

  const handleCityPick = (cityObj) => {
    onChange?.({
      countryId,
      cityId: cityObj ? cityObj.id : '',
      country: selectedCountry,
      city: cityObj || null,
    });
    onDistrictChange?.('');
    setCityOpen(false);
    setCitySearch('');
  };

  const cityPlaceholder = mode === 'filter' ? t('allCities') : t('brSelectRegion');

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

        {/* Searchable City Picker */}
        <div className="relative" ref={dropdownRef}>
          {/* Hidden input for native HTML5 required validation in form mode */}
          {required && (
            <input
              tabIndex={-1}
              aria-hidden="true"
              required
              value={cityId || ''}
              onChange={() => {}}
              className="sr-only"
            />
          )}

          <button
            type="button"
            disabled={!countryId}
            onClick={() => countryId && setCityOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 text-left text-xs sm:text-sm bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800 disabled:opacity-50 cursor-pointer hover:border-blue-400 transition-colors"
          >
            <span className={`truncate ${selectedCity ? 'text-slate-900 font-semibold' : 'text-slate-500'}`}>
              {selectedCity ? pickLangName(selectedCity, lang) : cityPlaceholder}
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${cityOpen ? 'rotate-180' : ''}`} />
          </button>

          {cityOpen && countryId && (
            <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
              <div className="p-2 border-b border-slate-100 bg-slate-50">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={citySearch}
                    onChange={(e) => setCitySearch(e.target.value)}
                    placeholder={t('searchCityPh')}
                    className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {citySearch && (
                    <button
                      type="button"
                      onClick={() => setCitySearch('')}
                      className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto py-1">
                {mode === 'filter' && !citySearch.trim() && (
                  <button
                    type="button"
                    onClick={() => handleCityPick(null)}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition-colors cursor-pointer ${
                      !cityId ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600'
                    }`}
                  >
                    {t('allCities')}
                  </button>
                )}

                {filteredCities.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-400 text-center">
                    {t('noCityFound')}
                  </div>
                ) : (
                  filteredCities.map((ci) => {
                    const isSelected = String(ci.id) === String(cityId);
                    return (
                      <button
                        key={ci.id}
                        type="button"
                        onClick={() => handleCityPick(ci)}
                        className={`w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition-colors cursor-pointer flex items-center justify-between ${
                          isSelected ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-800'
                        }`}
                      >
                        <span>{pickLangName(ci, lang)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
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
