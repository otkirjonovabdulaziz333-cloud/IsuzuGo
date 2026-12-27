import React, { useEffect, useState } from 'react';
import { fetchCountries, FALLBACK_COUNTRIES } from '../data/geoApi';
import { COUNTRY_FLAGS } from '../data/regions';

const PLACEHOLDERS = {
  '+998': '90 123 45 67',
  '+7': '701 123 45 67',
  '+996': '555 123 456',
  '+992': '900 123 456',
  '+993': '65 12 34 56',
  '+90': '532 123 45 67',
  '+86': '138 0013 8000',
  '+971': '50 123 4567',
  '+98': '912 345 6789',
  '+994': '50 123 45 67',
  '+995': '599 12 34 56',
  '+375': '29 123 45 67',
  '+49': '151 23456789',
};

export const PhoneInput = ({
  value = '',
  onChange,
  required = false,
  className = '',
}) => {
  const [countries, setCountries] = useState(FALLBACK_COUNTRIES);
  const [phoneCode, setPhoneCode] = useState('+998');
  const [localNumber, setLocalNumber] = useState('');

  useEffect(() => {
    fetchCountries().then((list) => {
      if (Array.isArray(list) && list.length > 0) setCountries(list);
    });
  }, []);

  useEffect(() => {
    const clean = String(value || '').trim();
    if (!clean) {
      setLocalNumber('');
      return;
    }
    const sortedCodes = [...new Set(countries.map((c) => c.phone_code))].sort((a, b) => b.length - a.length);
    const matched = sortedCodes.find((code) => clean.startsWith(code));
    if (matched) {
      setPhoneCode(matched);
      setLocalNumber(clean.slice(matched.length).trim());
    } else {
      setLocalNumber(clean.replace(/^\+/, ''));
    }
  }, [value, countries]);

  const emitChange = (code, local) => {
    const digitsOnly = local.replace(/[^\d\s-]/g, '');
    const compact = `${code}${digitsOnly.replace(/\D/g, '')}`;
    onChange?.(compact, code);
  };

  const handleCodeChange = (e) => {
    const nextCode = e.target.value;
    setPhoneCode(nextCode);
    emitChange(nextCode, localNumber);
  };

  const handleLocalChange = (e) => {
    const nextLocal = e.target.value.replace(/[^\d\s-]/g, '');
    setLocalNumber(nextLocal);
    emitChange(phoneCode, nextLocal);
  };

  // Deduplicate countries sharing +7? Keep distinct flags so user sees KZ +7 and RU +7 clearly
  return (
    <div className={`flex items-stretch gap-1.5 ${className}`}>
      <select
        value={phoneCode}
        onChange={handleCodeChange}
        aria-label="Country phone code"
        className="shrink-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
      >
        {countries.map((c) => (
          <option key={c.code} value={c.phone_code}>
            {COUNTRY_FLAGS[c.code] || ''} {c.code} ({c.phone_code})
          </option>
        ))}
      </select>
      <input
        type="tel"
        required={required}
        value={localNumber}
        onChange={handleLocalChange}
        placeholder={PLACEHOLDERS[phoneCode] || '90 123 45 67'}
        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );
};
