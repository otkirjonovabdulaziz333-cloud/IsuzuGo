import React, { useState, useEffect } from 'react';
import { useLang } from '../context/LanguageContext';
import { TrendingUp } from 'lucide-react';

export const MarketRatesCard = ({ fromRegion = '', toRegion = '' }) => {
  const { lang, t } = useLang();
  const [data, setData] = useState({ matched: null, routes: [] });

  const fmtMln = (num) => {
    if (!num) return '—';
    const mlnWord = lang === 'ru' ? 'млн' : lang === 'uz_cyrl' ? 'млн' : 'mln';
    const mingWord = lang === 'ru' ? 'тыс' : lang === 'uz_cyrl' ? 'минг' : 'ming';
    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} ${mlnWord}`;
    }
    return `${Math.round(num / 1000)} ${mingWord}`;
  };

  const currency = lang === 'ru' ? 'сум' : lang === 'uz_cyrl' ? 'сўм' : 'so‘m';

  useEffect(() => {
    let url = '/api/market-rates';
    if (fromRegion && toRegion) {
      url += `?from_region=${encodeURIComponent(fromRegion)}&to_region=${encodeURIComponent(toRegion)}`;
    }
    fetch(url)
      .then(r => r.json())
      .then(d => setData(d))
      .catch(() => {});
  }, [fromRegion, toRegion]);

  if (!data.matched && (!data.routes || data.routes.length === 0)) return null;

  return (
    <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 border border-emerald-200 rounded-2xl p-4 space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <TrendingUp className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-xs sm:text-sm font-black text-slate-900">{t('marketTitle')}</h4>
          <p className="text-[11px] text-slate-500">{t('marketSub')}</p>
        </div>
      </div>

      {data.matched ? (
        <div className="bg-white rounded-xl p-3 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-800">
            {data.matched.from_region} → {data.matched.to_region}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-black text-emerald-700 text-sm">
              {fmtMln(data.matched.min_price)} — {fmtMln(data.matched.max_price)} {currency}
            </span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
              {t('marketAvg')} {fmtMln(data.matched.avg_price)} ({data.matched.count} {t('marketLoads')})
            </span>
          </div>
        </div>
      ) : (
        <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
          {data.routes.map((r, i) => (
            <div key={i} className="shrink-0 bg-white rounded-xl px-3 py-2 border border-emerald-100 text-xs space-y-0.5">
              <div className="font-bold text-slate-800 whitespace-nowrap">
                {r.from_region} → {r.to_region}
              </div>
              <div className="font-black text-emerald-700 whitespace-nowrap">
                {fmtMln(r.min_price)} — {fmtMln(r.max_price)} {currency}
              </div>
              <div className="text-[10px] text-slate-400">{t('marketAvg')} {fmtMln(r.avg_price)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
