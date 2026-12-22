import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { X, ShieldCheck, Star, Flag, Ban, CheckCircle2, Truck, Briefcase } from 'lucide-react';

export const SvetoforBadge = ({ light = 'yellow', size = 'sm' }) => {
  const { t } = useLang();
  const cfg = {
    green: { dot: 'bg-emerald-500', bg: 'bg-emerald-50 border-emerald-200 text-emerald-800', label: t('svGreen') },
    yellow: { dot: 'bg-amber-400', bg: 'bg-amber-50 border-amber-200 text-amber-800', label: t('svYellow') },
    red: { dot: 'bg-red-500', bg: 'bg-red-50 border-red-200 text-red-800', label: t('svRed') },
  }[light] || { dot: 'bg-amber-400', bg: 'bg-amber-50 border-amber-200 text-amber-800', label: t('svYellow') };

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-full font-bold ${cfg.bg} ${
        size === 'xs' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
      }`}
      title={`ATI Svetofor: ${cfg.label}`}
    >
      <span className={`w-2 h-2 rounded-full ${cfg.dot} shrink-0`} />
      <span>{cfg.label}</span>
    </span>
  );
};

export const UserTrustModal = ({ userId, onClose, onBlocked }) => {
  const { user: currentUser, token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportText, setReportText] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    setMsg('');
    setShowReport(false);
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    fetch(`/api/users/${userId}/trust`, { headers })
      .then(r => r.json())
      .then(d => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId, token]);

  if (!userId) return null;

  const target = data?.user;
  const reviews = data?.reviews || [];

  const handleToggleBlock = async () => {
    if (!token || !target) return;
    const isBlocked = target.is_blocked_by_me;
    const res = await fetch(`/api/blocks/${target.id}`, {
      method: isBlocked ? 'DELETE' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: isBlocked ? undefined : JSON.stringify({ reason: 'Foydalanuvchi tomonidan bloklandi' }),
    });
    const d = await res.json();
    if (res.ok) {
      setData(prev => ({ ...prev, user: { ...prev.user, is_blocked_by_me: !isBlocked } }));
      setMsg(d.message);
      if (onBlocked) onBlocked();
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!token || !target) return;
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ target_user_id: target.id, reason: reportText }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(d.message);
      setShowReport(false);
      setReportText('');
    } else {
      setMsg(d.error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-100">
        <div className="sticky top-0 z-10 bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm sm:text-base font-black">Ishonch pasporti (Svetofor)</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          {loading ? (
            <p className="text-center py-8 text-slate-400">Yuklanmoqda...</p>
          ) : !target ? (
            <p className="text-center py-8 text-red-500">Ma’lumot topilmadi</p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-black text-base text-slate-900">
                      <span>{target.full_name}</span>
                      {target.doc_status === 'verified' && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" title="Tasdiqlangan" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      {target.role === 'carrier' ? <Truck className="w-3.5 h-3.5" /> : <Briefcase className="w-3.5 h-3.5" />}
                      <span>{target.role === 'carrier' ? 'Yuk tashuvchi (Haydovchi)' : 'Broker / Dispetcher'}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl font-black text-amber-700 text-xs shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{target.rating_count > 0 ? `${target.rating_avg} (${target.rating_count})` : 'Yangi'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <SvetoforBadge light={target.traffic_light} />
                  {target.doc_status === 'verified' && (
                    <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                      ✓ Tasdiqlangan
                    </span>
                  )}
                </div>
              </div>

              {(target.truck_model || target.truck_plate || target.doc_info) && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1">
                  {target.truck_model && <div>🚛 Mashina: <b>{target.truck_model}</b> ({target.truck_plate || '—'}) {target.truck_capacity}</div>}
                  {target.doc_info && <div>📄 Hujjat / YaTT: <b>{target.doc_info}</b></div>}
                </div>
              )}

              {msg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  {msg}
                </div>
              )}

              {/* Reviews */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Sharhlar ({reviews.length})
                </h4>
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-400 bg-slate-50 p-3 rounded-xl text-center">Hozircha sharhlar yo‘q</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {reviews.map(r => (
                      <div key={r.id} className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{r.from_user_name}</span>
                          <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {r.rating}
                          </span>
                        </div>
                        {r.comment && <p className="text-slate-600">{r.comment}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Block & Report */}
              {currentUser && currentUser.id !== target.id && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleToggleBlock}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
                        target.is_blocked_by_me
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-900 text-white border-slate-900'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{target.is_blocked_by_me ? 'Blokdan chiqarish' : 'Qora ro‘yxatga'}</span>
                    </button>
                    <button
                      onClick={() => setShowReport(!showReport)}
                      className="py-2.5 px-3 rounded-xl text-xs font-bold bg-red-50 text-red-700 border border-red-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Shikoyat qilish</span>
                    </button>
                  </div>

                  {showReport && (
                    <form onSubmit={handleReport} className="space-y-2 pt-1">
                      <textarea
                        required
                        rows={2}
                        value={reportText}
                        onChange={e => setReportText(e.target.value)}
                        placeholder="Firibgarlik yoki muammo sababini yozing..."
                        className="w-full p-2.5 border border-slate-200 rounded-xl text-xs"
                      />
                      <button type="submit" className="w-full py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer">
                        Adminga shikoyat yuborish
                      </button>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
