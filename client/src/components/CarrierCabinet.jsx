import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { BODY_TYPES_FILTER, getOrderGeoLabel } from '../data/regions';
import { CountryCitySelector } from './CountryCitySelector';
import { UserTrustModal, SvetoforBadge } from './UserTrustModal';
import { MarketRatesCard } from './MarketRatesCard';
import { AgreementModal } from './AgreementModal';
import {
  Truck, Phone, PhoneCall, Filter, RotateCcw, Calendar,
  CheckCircle2, AlertTriangle, Search, Eye, Loader2, Send,
  Star, ShieldCheck, Flag, X, MessageCircle, Bookmark, StickyNote, FileText
} from 'lucide-react';

export const CarrierCabinet = ({ onOpenAuth, onOpenChat }) => {
  const { user, token } = useAuth();
  const { lang, t } = useLang();

  const [orders, setOrders] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'my_bids'
  const [loading, setLoading] = useState(true);

  // Filters
  const [fromCountryId, setFromCountryId] = useState('');
  const [fromCityId, setFromCityId] = useState('');
  const [fromRegion, setFromRegion] = useState('');
  const [toCountryId, setToCountryId] = useState('');
  const [toCityId, setToCityId] = useState('');
  const [toRegion, setToRegion] = useState('');
  const [bodyType, setBodyType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Revealed phones
  const [revealedPhones, setRevealedPhones] = useState({});
  const [revealing, setRevealing] = useState({});

  // Bid modal
  const [bidOrder, setBidOrder] = useState(null);
  const [proposedPrice, setProposedPrice] = useState('');
  const [bidNote, setBidNote] = useState('');
  const [submittingBid, setSubmittingBid] = useState(false);

  // Review / Report modal
  const [reviewOrder, setReviewOrder] = useState(null);
  const [ratingVal, setRatingVal] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reportTarget, setReportTarget] = useState(null); // { id, name }
  const [reportReason, setReportReason] = useState('');
  const [trustUserId, setTrustUserId] = useState(null);

  // Private note modal
  const [noteTarget, setNoteTarget] = useState(null); // { order_id, title, note }
  const [noteText, setNoteText] = useState('');
  const [agreementOrderId, setAgreementOrderId] = useState(null);

  const [toastMsg, setToastMsg] = useState(null);

  const showToast = (type, text) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      let url = `/api/orders?status=active`;
      if (fromCountryId) url += `&from_country_id=${encodeURIComponent(fromCountryId)}`;
      if (fromCityId) url += `&from_city_id=${encodeURIComponent(fromCityId)}`;
      if (toCountryId) url += `&to_country_id=${encodeURIComponent(toCountryId)}`;
      if (toCityId) url += `&to_city_id=${encodeURIComponent(toCityId)}`;
      if (bodyType && bodyType !== 'ALL' && bodyType !== 'Barchasi') url += `&body_type=${encodeURIComponent(bodyType)}`;

      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(url, { headers });
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadMyBids = async () => {
    if (!token || user?.role !== 'carrier') return;
    try {
      const res = await fetch('/api/carrier/my-bids', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) setMyBids(data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    loadOrders();
    if (token && user?.role === 'carrier') loadMyBids();
  }, [fromCountryId, fromCityId, toCountryId, toCityId, bodyType, token]);

  const handleResetFilters = () => {
    setFromCountryId('');
    setFromCityId('');
    setFromRegion('');
    setToCountryId('');
    setToCityId('');
    setToRegion('');
    setBodyType('ALL');
    setSearchQuery('');
  };

  const handleRevealPhone = async (order) => {
    if (!user) { onOpenAuth('login'); return; }
    if (user.role === 'broker') { showToast('error', 'Faqat haydovchi hisoblari raqamni ko\'ra oladi'); return; }
    if (revealedPhones[order.id]) return;

    setRevealing(prev => ({ ...prev, [order.id]: true }));
    try {
      const res = await fetch(`/api/orders/${order.id}/phone`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Xatolik');
      setRevealedPhones(prev => ({ ...prev, [order.id]: data.contact_phone }));
    } catch (err) { showToast('error', err.message); }
    finally { setRevealing(prev => ({ ...prev, [order.id]: false })); }
  };

  const handleSubmitBid = async (e) => {
    e.preventDefault();
    if (!bidOrder) return;
    setSubmittingBid(true);
    try {
      const res = await fetch(`/api/orders/${bidOrder.id}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ proposed_price: proposedPrice, note: bidNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Xatolik');
      showToast('success', data.message);
      setBidOrder(null);
      loadOrders();
      loadMyBids();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setSubmittingBid(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/orders/${reviewOrder.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ rating: ratingVal, comment: reviewComment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      showToast('success', data.message);
      setReviewOrder(null);
      setReviewComment('');
      loadMyBids();
    } catch (err) { showToast('error', err.message); }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ target_user_id: reportTarget.id, reason: reportReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      showToast('success', data.message);
      setReportTarget(null);
      setReportReason('');
    } catch (err) { showToast('error', err.message); }
  };

  const handleToggleFavorite = async (orderId) => {
    if (!user) { onOpenAuth('login'); return; }
    try {
      const res = await fetch(`/api/favorites/${orderId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, is_favorited: d.favorited } : o));
        showToast('success', d.favorited ? 'Sevimlilarga saqlandi ★' : 'Sevimlilardan olib tashlandi');
      }
    } catch {}
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!noteTarget) return;
    try {
      const res = await fetch('/api/notes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ target_type: 'order', target_id: noteTarget.order_id, note: noteText }),
      });
      const d = await res.json();
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === noteTarget.order_id ? { ...o, my_note: d.note } : o));
        setNoteTarget(null);
        showToast('success', d.note ? 'Shaxsiy eslatma saqlandi 📝' : 'Eslatma o‘chirildi');
      }
    } catch {}
  };

  const favoriteOrders = orders.filter(o => o.is_favorited);
  const sourceList = activeTab === 'all' ? orders : activeTab === 'favorites' ? favoriteOrders : myBids;
  const displayedOrders = sourceList.filter((ord) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      ord.cargo_title?.toLowerCase().includes(q) ||
      ord.from_region?.toLowerCase().includes(q) ||
      ord.to_region?.toLowerCase().includes(q) ||
      ord.from_city_uz?.toLowerCase().includes(q) ||
      ord.from_city_ru?.toLowerCase().includes(q) ||
      ord.from_city_en?.toLowerCase().includes(q) ||
      ord.to_city_uz?.toLowerCase().includes(q) ||
      ord.to_city_ru?.toLowerCase().includes(q) ||
      ord.to_city_en?.toLowerCase().includes(q) ||
      ord.from_country_uz?.toLowerCase().includes(q) ||
      ord.from_country_ru?.toLowerCase().includes(q) ||
      ord.from_country_en?.toLowerCase().includes(q) ||
      ord.to_country_uz?.toLowerCase().includes(q) ||
      ord.to_country_ru?.toLowerCase().includes(q) ||
      ord.to_country_en?.toLowerCase().includes(q) ||
      ord.body_type?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 p-4 rounded-2xl shadow-xl flex items-center gap-3 text-sm text-white font-semibold ${
          toastMsg.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
        }`}>
          {toastMsg.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 rounded-3xl p-5 sm:p-6 text-white shadow-xl">
        <div className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-blue-200 mb-3">
          <Truck className="w-3.5 h-3.5" />
          <span>{t('bannerTag')}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight">{t('bannerTitle')}</h2>
        <p className="text-xs sm:text-sm text-blue-200 mt-1">{t('bannerSub')}</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">{t('searchTitle')}</h3>
          </div>
          {(fromCountryId || fromCityId || toCountryId || toCityId || bodyType !== 'ALL' || searchQuery) && (
            <button onClick={handleResetFilters} className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" /> {t('clear')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <CountryCitySelector
              label={t('fromRegion')}
              dotColor="bg-emerald-500"
              mode="filter"
              countryId={fromCountryId}
              cityId={fromCityId}
              onChange={({ countryId, cityId, city }) => {
                setFromCountryId(countryId);
                setFromCityId(cityId);
                setFromRegion(city?.name_uz || '');
              }}
            />
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <CountryCitySelector
              label={t('toRegion')}
              dotColor="bg-blue-600"
              mode="filter"
              countryId={toCountryId}
              cityId={toCityId}
              onChange={({ countryId, cityId, city }) => {
                setToCountryId(countryId);
                setToCityId(cityId);
                setToRegion(city?.name_uz || '');
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('bodyType')}</label>
            <select value={bodyType} onChange={e => setBodyType(e.target.value)}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-slate-800">
              {BODY_TYPES_FILTER.map(b => (
                <option key={b} value={b}>{t(`bodyTypes.${b}`, { defaultValue: b })}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('searchLabel')}</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm" />
            </div>
          </div>
        </div>

        {user?.role === 'carrier' && (
          <div className="flex overflow-x-auto no-scrollbar items-center gap-2 pt-2 border-t border-slate-100">
            <button onClick={() => setActiveTab('all')}
              className={`shrink-0 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer ${
                activeTab === 'all' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
              }`}>
              {t('allActiveTab')} ({orders.length})
            </button>
            <button onClick={() => setActiveTab('favorites')}
              className={`shrink-0 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'favorites' ? 'bg-amber-500 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
              }`}>
              <Bookmark className="w-3.5 h-3.5" />
              {t('favoritesTab')} ({favoriteOrders.length})
            </button>
            <button onClick={() => setActiveTab('my_bids')}
              className={`shrink-0 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'my_bids' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
              }`}>
              <Send className="w-3.5 h-3.5" />
              {t('myBidsTab')} ({myBids.length})
            </button>
          </div>
        )}
      </div>

      {/* DAT One style 30-day Market Rates */}
      <MarketRatesCard fromRegion={fromRegion} toRegion={toRegion} />

      {/* Orders Grid */}
      {loading ? (
        <div className="text-center py-12">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-500">{t('loadingCargo')}</p>
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
          <Truck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h4 className="text-base font-bold text-slate-700">{t('noCargo')}</h4>
          <p className="text-xs text-slate-400 mt-1">{t('noCargoSub')}</p>
          <button onClick={handleResetFilters} className="mt-4 text-xs font-bold text-blue-600 hover:underline cursor-pointer">
            {t('showAllCargo')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedOrders.map((ord) => {
            const phone = revealedPhones[ord.id] || (activeTab === 'my_bids' && ord.bid_status === 'accepted' ? ord.contact_phone : null);
            const isLoading = revealing[ord.id];
            const isOwner = user && user.id === ord.broker_id;
            const myBid = ord.my_bid || (activeTab === 'my_bids' ? { status: ord.bid_status, proposed_price: ord.proposed_price } : null);

            return (
              <div key={`${activeTab}-${ord.id}`}
                className="bg-white rounded-2xl border border-slate-200 hover:border-blue-400 transition-all hover:shadow-lg flex flex-col justify-between overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="inline-block bg-blue-100 text-blue-800 font-bold text-[11px] px-2.5 py-0.5 rounded-md">
                      {t(`bodyTypes.${ord.body_type}`, { defaultValue: ord.body_type })}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium">
                        <Calendar className="w-3 h-3" />
                        {ord.created_at ? new Date(ord.created_at).toLocaleDateString('uz-UZ') : 'Bugun'}
                      </span>
                      {activeTab !== 'my_bids' && (
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(ord.id)}
                          title="Sevimlilarga saqlash"
                          className={`p-1 rounded-lg cursor-pointer transition-colors ${
                            ord.is_favorited ? 'text-amber-500 bg-amber-50' : 'text-slate-400 hover:text-amber-500'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${ord.is_favorited ? 'fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 mt-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                      <div className="truncate">
                        <span className="text-xs text-slate-400 block font-medium">{t('fromRegion')}</span>
                        <span className="text-sm font-bold text-slate-900">
                          {getOrderGeoLabel(ord, 'from', lang)}
                        </span>
                      </div>
                    </div>
                    <div className="w-0.5 h-3 bg-slate-300 ml-1" />
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-xs text-slate-400 block font-medium">{t('toRegion')}</span>
                        <span className="text-sm font-bold text-slate-900">
                          {getOrderGeoLabel(ord, 'to', lang)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-3 grow">
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-800 line-clamp-2">{ord.cargo_title}</h4>
                  {ord.notes && (
                    <p className="text-xs text-slate-500 line-clamp-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      "{ord.notes}"
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block font-medium">{t('weight')}</span>
                      <span className="font-bold text-slate-700">
                        {ord.cargo_weight}{ord.cargo_volume ? ` / ${ord.cargo_volume}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">{t('price')}</span>
                      <span className="font-extrabold text-emerald-600 text-sm">
                        {ord.price} {ord.currency && ord.currency !== 'UZS' ? ord.currency : (ord.currency || '')}
                      </span>
                    </div>
                  </div>
                  {(ord.payment_terms || ord.loading_date) && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 space-y-0.5">
                      {ord.payment_terms && <div>💳 {ord.payment_terms}</div>}
                      {ord.loading_date && <div>📅 {t('loadingTime')} {ord.loading_date}</div>}
                    </div>
                  )}

                  {/* Broker info + Svetofor + Trust badge + Rating (bosib sharhlarni ko'rish) */}
                  <div className="pt-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <button
                        type="button"
                        onClick={() => setTrustUserId(ord.broker_id)}
                        className="flex items-center gap-1.5 min-w-0 hover:text-blue-600 cursor-pointer text-left"
                      >
                        <span className="truncate">{t('broker')} <b className="text-slate-800 underline decoration-dotted">{ord.broker_name}</b></span>
                        {ord.broker_doc_status === 'verified' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" title={t('verifiedBadge')} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrustUserId(ord.broker_id)}
                        className="flex items-center gap-0.5 font-bold text-amber-600 shrink-0 cursor-pointer"
                      >
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{ord.broker_rating_count > 0 ? `${ord.broker_rating_avg} (${ord.broker_rating_count})` : t('reviewsWord')}</span>
                      </button>
                    </div>
                    {ord.broker_traffic_light && (
                      <button type="button" onClick={() => setTrustUserId(ord.broker_id)} className="cursor-pointer">
                        <SvetoforBadge light={ord.broker_traffic_light} size="xs" />
                      </button>
                    )}
                  </div>
                  {/* Private Note (faqat o'ziga ko'rinadi) */}
                  {user && activeTab !== 'my_bids' && (
                    <div className="pt-1">
                      {ord.my_note ? (
                        <button
                          type="button"
                          onClick={() => { setNoteTarget({ order_id: ord.id, title: ord.cargo_title }); setNoteText(ord.my_note); }}
                          className="w-full text-left bg-amber-50/80 border border-amber-200 rounded-xl px-2.5 py-1.5 text-[11px] text-amber-900 flex items-start gap-1.5 cursor-pointer hover:bg-amber-100/70"
                        >
                          <StickyNote className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span className="line-clamp-2"><b>{t('notePrefix')}</b> {ord.my_note}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setNoteTarget({ order_id: ord.id, title: ord.cargo_title }); setNoteText(''); }}
                          className="text-[11px] text-slate-400 hover:text-amber-700 flex items-center gap-1 cursor-pointer font-medium"
                        >
                          <StickyNote className="w-3 h-3" /> {t('addNoteBtn')}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="p-4 bg-slate-50/80 border-t border-slate-100 space-y-2">
                  {/* Bid status badge */}
                  {myBid && (
                    <div className={`text-[11px] font-bold px-3 py-1.5 rounded-xl text-center ${
                      myBid.status === 'accepted'
                        ? 'bg-emerald-100 text-emerald-800'
                        : myBid.status === 'rejected'
                        ? 'bg-red-50 text-red-600'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {myBid.status === 'accepted' ? `✓ ${t('bidAccepted')}`
                        : myBid.status === 'rejected' ? t('bidRejected')
                        : `⏳ ${t('bidSent')} (${myBid.proposed_price})`}
                    </div>
                  )}

                  {/* Phone reveal / call */}
                  {isOwner || phone ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                        <span className="text-xs text-emerald-800 font-medium flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" /> {t('phone')}
                        </span>
                        <span className="font-mono text-sm font-extrabold text-emerald-900">{phone || ord.contact_phone}</span>
                      </div>
                      <a href={`tel:${phone || ord.contact_phone}`}
                        className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm shadow-md">
                        <PhoneCall className="w-4 h-4" />
                        <span>{t('call')}</span>
                      </a>
                    </div>
                  ) : (
                    <>
                      <div className="relative overflow-hidden bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between select-none">
                        <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" /> {t('phone')}
                        </span>
                        <span className="font-mono text-sm font-black tracking-widest text-slate-500 blur-[5px]">
                          {ord.contact_phone}
                        </span>
                      </div>

                      {user?.role === 'carrier' ? (
                        <button onClick={() => handleRevealPhone(ord)} disabled={isLoading}
                          className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                          <span>{t('revealPhone')}</span>
                        </button>
                      ) : (
                        <button onClick={() => onOpenAuth('login')}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer">
                          <Eye className="w-4 h-4" />
                          <span>{t('loginToSeePhone')}</span>
                        </button>
                      )}
                    </>
                  )}

                  {/* Bid & Chat buttons for carriers */}
                  <div className="flex gap-2">
                    {user?.role === 'carrier' && ord.status === 'active' && !myBid && (
                      <button
                        onClick={() => { setBidOrder(ord); setProposedPrice(ord.price); setBidNote(''); }}
                        className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t('sendBid')}</span>
                      </button>
                    )}

                    <button
                      onClick={() =>
                        onOpenChat({
                          order_id: ord.id,
                          peer_id: ord.broker_id,
                          peer_name: ord.broker_name,
                          cargo_title: ord.cargo_title,
                          from_region: ord.from_region,
                          to_region: ord.to_region,
                        })
                      }
                      className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('chatBtn')}</span>
                    </button>
                  </div>

                  {/* Rate, Agreement & Report for assigned/completed orders */}
                  {activeTab === 'my_bids' && ord.bid_status === 'accepted' && (
                    <div className="space-y-2 pt-1">
                      <button
                        onClick={() => setAgreementOrderId(ord.id)}
                        className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> {t('agreementAndDispute')}
                      </button>
                      <div className="flex gap-2">
                        {!ord.my_review_count && (
                          <button onClick={() => { setReviewOrder(ord); setRatingVal(5); }}
                            className="flex-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1 cursor-pointer">
                            <Star className="w-3.5 h-3.5" /> {t('rateOrder')}
                          </button>
                        )}
                        <button onClick={() => setReportTarget({ id: ord.broker_id, name: ord.broker_name })}
                          className="px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1 cursor-pointer">
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bid Modal */}
      {bidOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">{t('sendBid')}</h3>
              <button onClick={() => setBidOrder(null)} className="p-1 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-slate-500">{bidOrder.from_region} → {bidOrder.to_region} · {bidOrder.cargo_title}</p>
            <form onSubmit={handleSubmitBid} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Taklif narxingiz:</label>
                <input type="text" required value={proposedPrice} onChange={e => setProposedPrice(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Izoh (ixtiyoriy):</label>
                <textarea rows={2} value={bidNote} onChange={e => setBidNote(e.target.value)}
                  placeholder="Masalan: Hozir yo'ldaman, 1 soatda yetib boraman..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs" />
              </div>
              <button type="submit" disabled={submittingBid}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm cursor-pointer">
                {submittingBid ? 'Yuborilmoqda...' : 'Taklif yuborish'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Brokerni baholash</h3>
              <button onClick={() => setReviewOrder(null)} className="p-1 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitReview} className="space-y-3">
              <div className="flex items-center justify-center gap-2 py-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" onClick={() => setRatingVal(n)} className="cursor-pointer">
                    <Star className={`w-8 h-8 ${n <= ratingVal ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                  </button>
                ))}
              </div>
              <textarea rows={2} value={reviewComment} onChange={e => setReviewComment(e.target.value)}
                placeholder="Sharh yozing (ixtiyoriy)..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs" />
              <button type="submit" className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm cursor-pointer">
                Baho yuborish
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-red-700">Shikoyat yuborish</h3>
              <button onClick={() => setReportTarget(null)} className="p-1 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-slate-600">Foydalanuvchi: <b>{reportTarget.name}</b></p>
            <form onSubmit={handleSubmitReport} className="space-y-3">
              <textarea required rows={3} value={reportReason} onChange={e => setReportReason(e.target.value)}
                placeholder="Muammo yoki firibgarlik sababini yozing..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs" />
              <button type="submit" className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer">
                Shikoyat yuborish
              </button>
            </form>
          </div>
        </div>
      )}
      <AgreementModal
        orderId={agreementOrderId}
        onClose={() => setAgreementOrderId(null)}
      />

      <UserTrustModal
        userId={trustUserId}
        onClose={() => setTrustUserId(null)}
        onBlocked={loadOrders}
      />

      {/* Private Note Modal */}
      {noteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-1.5">
                <StickyNote className="w-4 h-4 text-amber-500" /> {t('noteModalTitle')}
              </h3>
              <button onClick={() => setNoteTarget(null)} className="p-1 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-slate-500">{t('noteModalSub')} ({noteTarget.title})</p>
            <form onSubmit={handleSaveNote} className="space-y-3">
              <textarea
                rows={3}
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder={t('notePlaceholder')}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
              <button type="submit" className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm cursor-pointer">
                {t('saveBtn')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
