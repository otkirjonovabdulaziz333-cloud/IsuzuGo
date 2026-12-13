import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { X, FileText, ShieldAlert, CheckCircle2, Printer, Scale, Truck, Briefcase } from 'lucide-react';

export const AgreementModal = ({ orderId, onClose }) => {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showDispute, setShowDispute] = useState(false);
  const [category, setCategory] = useState('non_payment');
  const [description, setDescription] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!orderId || !token) return;
    setLoading(true);
    setMsg('');
    setShowDispute(false);
    fetch(`/api/orders/${orderId}/agreement`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderId, token]);

  if (!orderId) return null;

  const handleOpenDispute = async (e) => {
    e.preventDefault();
    const res = await fetch(`/api/orders/${orderId}/dispute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ category, description }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(d.message);
      setShowDispute(false);
      setDescription('');
    } else {
      setMsg(d.error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[92dvh] overflow-y-auto shadow-2xl border border-slate-100">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-sm sm:text-base font-black">Elektron Kelishuv Qaydnomasi</h3>
              {data?.agreement_code && (
                <p className="text-[11px] text-slate-300 font-mono">№ {data.agreement_code}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => window.print()} className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer" title="Chop etish">
              <Printer className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          {loading ? (
            <p className="text-center py-10 text-slate-400">Qaydnoma yuklanmoqda...</p>
          ) : !data?.order ? (
            <p className="text-center py-10 text-red-500">{data?.error || 'Ma’lumot topilmadi'}</p>
          ) : (
            <>
              {/* Anti-fraud warning ("Uchinchi shaxs" sxemasiga qarshi) */}
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-black">Yuklash oldi tekshiruv (3-shaxs firibgarligiga qarshi):</p>
                  <p>
                    Yukni ortishdan oldin haydovchi guvohnomasi va mashina davlat raqamini (<b>{data.carrier?.truck_plate || 'kiritilmagan'}</b>)
                    aynan shu qaydnomadagi bilan solishtiring. Oxirgi daqiqada tushirish manzilini o‘zgartirish va tekshirilmagan shaxsga oldindan pul o‘tkazish xavfli!
                  </p>
                </div>
              </div>

              {msg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  {msg}
                </div>
              )}

              {/* Order Summary */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-black text-slate-900 text-sm">
                  {data.order.from_region} {data.order.from_district && `(${data.order.from_district})`} → {data.order.to_region} {data.order.to_district && `(${data.order.to_district})`}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div><span className="text-slate-400">Yuk:</span> <b>{data.order.cargo_title}</b></div>
                  <div><span className="text-slate-400">Vazn / Hajm:</span> <b>{data.order.cargo_weight} {data.order.cargo_volume && `/ ${data.order.cargo_volume}`}</b></div>
                  <div><span className="text-slate-400">Kuzov:</span> <b>{data.order.body_type}</b></div>
                  <div><span className="text-slate-400">Kelishilgan narx:</span> <b className="text-emerald-700">{data.order.agreed_price}</b></div>
                  <div><span className="text-slate-400">To‘lov sharti:</span> <b>{data.order.payment_terms}</b></div>
                  <div><span className="text-slate-400">Yuklash vaqti:</span> <b>{data.order.loading_date}</b></div>
                </div>
              </div>

              {/* Broker & Carrier Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-black text-indigo-800">
                    <Briefcase className="w-4 h-4" />
                    <span>Broker / Buyurtmachi</span>
                    {data.broker?.doc_status === 'verified' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  </div>
                  <div className="font-bold text-slate-900">{data.broker?.full_name}</div>
                  <div className="font-mono text-slate-600">{data.broker?.phone}</div>
                  {data.broker?.doc_info && <div className="text-slate-500">Firma/YaTT: <b>{data.broker.doc_info}</b></div>}
                  {data.broker?.license_info && <div className="text-slate-500">Litsenziya/STIR: {data.broker.license_info}</div>}
                </div>

                <div className="border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-black text-blue-800">
                    <Truck className="w-4 h-4" />
                    <span>Tashuvchi (Haydovchi)</span>
                    {data.carrier?.doc_status === 'verified' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  </div>
                  <div className="font-bold text-slate-900">{data.carrier?.full_name}</div>
                  <div className="text-[11px] font-bold text-emerald-700">
                    {data.carrier?.ownership_type === 'intermediary' ? '🤝 Vositachi / Ekspeditor' : '✓ Haqiqiy tashuvchi (O‘z mashinasi)'}
                  </div>
                  <div className="font-mono text-slate-600">{data.carrier?.phone}</div>
                  <div className="text-slate-600">
                    Mashina: <b>{data.carrier?.truck_model || '—'}</b> · <b className="font-mono">{data.carrier?.truck_plate || '—'}</b>
                  </div>
                  {data.carrier?.truck_dimensions && <div className="text-slate-500">O‘lchami: {data.carrier.truck_dimensions}</div>}
                  {data.carrier?.insurance_info && <div className="text-slate-500">Sug‘urta: {data.carrier.insurance_info}</div>}
                  {data.carrier?.license_info && <div className="text-slate-500">Litsenziya: {data.carrier.license_info}</div>}
                </div>
              </div>

              {/* Dispute / Arbitration */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDispute(!showDispute)}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Scale className="w-4 h-4" />
                  <span>Nizo / Da’vo ochish (Mediatsiya va Arbitraj — 7 kunlik reglament)</span>
                </button>

                {showDispute && (
                  <form onSubmit={handleOpenDispute} className="mt-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Nizo turi:</label>
                      <select value={category} onChange={e => setCategory(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white">
                        <option value="non_payment">To‘lov qilinmadi / Kechiktirildi</option>
                        <option value="damage">Yuk buzildi / Kamomad chiqdi</option>
                        <option value="delay">Kechikish / Turib qolish (Demurrage)</option>
                        <option value="docs_mismatch">Hujjat / Vazn tafovuti</option>
                        <option value="fraud">Firibgarlik / Manzil o‘zgarishi</option>
                      </select>
                    </div>
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                      placeholder="Holatni, sana va dalillarni batafsil yozing (avval mediatsiya, keyin arbitraj tartibida ko‘rib chiqiladi)..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                    />
                    <button type="submit" className="w-full py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer">
                      Da’voni ro‘yxatdan o‘tkazish
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
