import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { REGIONS_DATA, BODY_TYPES_FILTER } from '../data/regions';
import {
  Truck, Phone, PhoneCall, Filter, RotateCcw,
  Calendar, CheckCircle2, AlertTriangle, Search, Eye, EyeOff, Loader2
} from 'lucide-react';

export const CarrierCabinet = ({ onOpenAuth }) => {
  const { user, token } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [fromRegion, setFromRegion] = useState('');
  const [toRegion, setToRegion] = useState('');
  const [bodyType, setBodyType] = useState('Barchasi');
  const [searchQuery, setSearchQuery] = useState('');

  // Revealed phones: { orderId: phone }
  const [revealedPhones, setRevealedPhones] = useState({});
  const [revealing, setRevealing] = useState({}); // orderId: true/false (loading)

  const [toastMsg, setToastMsg] = useState(null);
  const regionNames = Object.keys(REGIONS_DATA);

  const showToast = (type, text) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      let url = `/api/orders?status=active`;
      if (fromRegion) url += `&from_region=${encodeURIComponent(fromRegion)}`;
      if (toRegion) url += `&to_region=${encodeURIComponent(toRegion)}`;
      if (bodyType && bodyType !== 'Barchasi') url += `&body_type=${encodeURIComponent(bodyType)}`;

      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(url, { headers });
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [fromRegion, toRegion, bodyType, token]);

  const handleResetFilters = () => {
    setFromRegion('');
    setToRegion('');
    setBodyType('Barchasi');
    setSearchQuery('');
  };

  // Reveal phone on click
  const handleRevealPhone = async (order) => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    if (user.role === 'broker') {
      showToast('error', 'Faqat haydovchi hisoblari raqamni ko\'ra oladi');
      return;
    }
    // Already revealed
    if (revealedPhones[order.id]) return;

    setRevealing(prev => ({ ...prev, [order.id]: true }));
    try {
      const res = await fetch(`/api/orders/${order.id}/phone`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Xatolik');
      setRevealedPhones(prev => ({ ...prev, [order.id]: data.contact_phone }));
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setRevealing(prev => ({ ...prev, [order.id]: false }));
    }
  };

  const displayedOrders = orders.filter((ord) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      ord.cargo_title?.toLowerCase().includes(q) ||
      ord.from_region?.toLowerCase().includes(q) ||
      ord.to_region?.toLowerCase().includes(q) ||
      ord.body_type?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl shadow-xl flex items-center gap-3 text-sm text-white font-semibold animate-in slide-in-from-bottom duration-300 ${
          toastMsg.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
        }`}>
          {toastMsg.type === 'success'
            ? <CheckCircle2 className="w-5 h-5 shrink-0" />
            : <AlertTriangle className="w-5 h-5 shrink-0" />}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Header banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 rounded-3xl p-5 sm:p-6 text-white shadow-xl">
        <div className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-blue-200 mb-3">
          <Truck className="w-3.5 h-3.5" />
          <span>Isuzu va Yengil tijorat haydovchilari uchun</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight">
          O'zbekiston bo'ylab eng so'nggi yuklar
        </h2>
        <p className="text-xs sm:text-sm text-blue-200 mt-1">
          Yuk toping, broker raqamiga bosing va darhol bog'laning — bepul!
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">Qidiruv va Filtrlar</h3>
          </div>
          {(fromRegion || toRegion || bodyType !== 'Barchasi' || searchQuery) && (
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tozalash
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Qayerdan:</label>
            <select value={fromRegion} onChange={e => setFromRegion(e.target.value)}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Barcha viloyatlar</option>
              {regionNames.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Qayerga:</label>
            <select value={toRegion} onChange={e => setToRegion(e.target.value)}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Barcha viloyatlar</option>
              {regionNames.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kuzov turi:</label>
            <select value={bodyType} onChange={e => setBodyType(e.target.value)}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
              {BODY_TYPES_FILTER.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Qidirish:</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder="Yuk nomi..."
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Orders */}
      {loading ? (
        <div className="text-center py-12">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-500">Yuklar yuklanmoqda...</p>
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
          <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Truck className="w-7 h-7" />
          </div>
          <h4 className="text-base font-bold text-slate-700">Yuklar topilmadi</h4>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Tanlangan parametrlar bo'yicha hozircha e'lon mavjud emas.
          </p>
          <button onClick={handleResetFilters}
            className="mt-4 text-xs font-bold text-blue-600 hover:underline cursor-pointer">
            Barcha yuklarni ko'rsatish
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedOrders.map((ord) => {
            const phone = revealedPhones[ord.id];
            const isLoading = revealing[ord.id];
            const isOwner = user && user.id === ord.broker_id;

            return (
              <div key={ord.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-blue-400 transition-all hover:shadow-lg flex flex-col justify-between overflow-hidden">

                {/* Route */}
                <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="inline-block bg-blue-100 text-blue-800 font-bold text-[11px] px-2.5 py-0.5 rounded-md">
                      {ord.body_type}
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3" />
                      {ord.created_at ? new Date(ord.created_at).toLocaleDateString('uz-UZ') : 'Bugun'}
                    </span>
                  </div>
                  <div className="space-y-2 mt-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                      <div className="truncate">
                        <span className="text-xs text-slate-400 block font-medium">Qayerdan:</span>
                        <span className="text-sm font-bold text-slate-900">
                          {ord.from_region}{ord.from_district && ` (${ord.from_district})`}
                        </span>
                      </div>
                    </div>
                    <div className="w-0.5 h-3 bg-slate-300 ml-1" />
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-xs text-slate-400 block font-medium">Qayerga:</span>
                        <span className="text-sm font-bold text-slate-900">
                          {ord.to_region}{ord.to_district && ` (${ord.to_district})`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Details */}
                <div className="p-4 sm:p-5 space-y-3 grow">
                  <div>
                    <h4 className="font-extrabold text-sm sm:text-base text-slate-800 line-clamp-2">
                      {ord.cargo_title}
                    </h4>
                    {ord.notes && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                        "{ord.notes}"
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block font-medium">Vazni:</span>
                      <span className="font-bold text-slate-700">{ord.cargo_weight}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Narxi:</span>
                      <span className="font-extrabold text-emerald-600 text-sm">{ord.price}</span>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    Broker: <span className="font-bold text-slate-700">{ord.broker_name || 'Dispetcher'}</span>
                  </div>
                </div>

                {/* Phone section */}
                <div className="p-4 bg-slate-50/80 border-t border-slate-100">
                  {/* Owner sees full phone always */}
                  {isOwner || phone ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                        <span className="text-xs text-emerald-800 font-medium flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          Telefon:
                        </span>
                        <span className="font-mono text-sm font-extrabold text-emerald-900">
                          {phone || ord.contact_phone}
                        </span>
                      </div>
                      <a href={`tel:${phone || ord.contact_phone}`}
                        className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm shadow-md transition-all cursor-pointer">
                        <PhoneCall className="w-4 h-4" />
                        <span>Qo'ng'iroq qilish</span>
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Blurred phone */}
                      <div className="relative overflow-hidden bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between select-none">
                        <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" /> Telefon:
                        </span>
                        <span className="font-mono text-sm font-black tracking-widest text-slate-500 blur-[5px]">
                          {ord.contact_phone}
                        </span>
                      </div>

                      {/* Reveal button */}
                      {user && user.role === 'carrier' ? (
                        <button
                          onClick={() => handleRevealPhone(ord)}
                          disabled={isLoading}
                          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-98 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                        >
                          {isLoading
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <Eye className="w-4 h-4" />}
                          <span>{isLoading ? 'Yuklanmoqda...' : 'Raqamni ko\'rish (bepul)'}</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onOpenAuth('login')}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Raqamni ko'rish uchun kiring</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
