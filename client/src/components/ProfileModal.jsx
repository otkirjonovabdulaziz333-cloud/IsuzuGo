import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { X, Truck, ShieldCheck, Upload, CheckCircle2, Clock, AlertTriangle, Star } from 'lucide-react';

export const ProfileModal = ({ isOpen, onClose }) => {
  const { user, token, setUserData } = useAuth();
  const [fullName, setFullName] = useState('');
  const [ownershipType, setOwnershipType] = useState('owner');
  const [truckModel, setTruckModel] = useState('');
  const [truckPlate, setTruckPlate] = useState('');
  const [truckCapacity, setTruckCapacity] = useState('');
  const [truckDimensions, setTruckDimensions] = useState('');
  const [insuranceInfo, setInsuranceInfo] = useState('');
  const [licenseInfo, setLicenseInfo] = useState('');
  const [docInfo, setDocInfo] = useState('');
  const [docImage, setDocImage] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (isOpen && user) {
      setFullName(user.full_name || '');
      setOwnershipType(user.ownership_type || 'owner');
      setTruckModel(user.truck_model || '');
      setTruckPlate(user.truck_plate || '');
      setTruckCapacity(user.truck_capacity || '');
      setTruckDimensions(user.truck_dimensions || '');
      setInsuranceInfo(user.insurance_info || '');
      setLicenseInfo(user.license_info || '');
      setDocInfo(user.doc_info || '');
      setDocImage('');
      setMsg(null);
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.8 * 1024 * 1024) {
      setMsg({ type: 'error', text: 'Rasm hajmi 1.8 MB dan oshmasligi kerak' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDocImage(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: fullName,
          ownership_type: ownershipType,
          truck_model: truckModel,
          truck_plate: truckPlate,
          truck_capacity: truckCapacity,
          truck_dimensions: truckDimensions,
          insurance_info: insuranceInfo,
          license_info: licenseInfo,
          doc_info: docInfo,
          doc_image: docImage || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Saqlashda xatolik');
      if (setUserData) setUserData(data.user);
      setMsg({ type: 'success', text: 'Profil ma\'lumotlari saqlandi!' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black">Mening Profilim va Verifikatsiya</h2>
            <div className="flex items-center gap-2 text-xs text-blue-100 mt-1">
              <span className="flex items-center gap-1 font-bold text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-300" />
                {user.rating_avg ? `${user.rating_avg} (${user.rating_count})` : 'Yangi'}
              </span>
              <span>•</span>
              <span>{user.phone}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4 text-xs sm:text-sm">
          {/* Doc status banner */}
          <div className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-bold ${
            user.doc_status === 'verified'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : user.doc_status === 'pending'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : user.doc_status === 'rejected'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}>
            {user.doc_status === 'verified' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              : user.doc_status === 'pending' ? <Clock className="w-5 h-5 text-amber-600 shrink-0" />
              : user.doc_status === 'rejected' ? <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              : <ShieldCheck className="w-5 h-5 text-slate-400 shrink-0" />}
            <span>
              {user.doc_status === 'verified' && 'Hisobingiz hujjatlar bilan tasdiqlangan ✓'}
              {user.doc_status === 'pending' && 'Hujjatlaringiz admin tekshiruvida (kutilmoqda)'}
              {user.doc_status === 'rejected' && 'Hujjat rad etildi. Iltimos, aniqroq ma\'lumot yuboring.'}
              {(!user.doc_status || user.doc_status === 'none') && 'Ishonch nishonini olish uchun mashina va hujjat ma\'lumotlarini kiriting'}
            </span>
          </div>

          {msg && (
            <div className={`p-3 rounded-xl text-xs font-bold ${
              msg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {msg.text}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Ism va Familiya:</label>
            <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500" />
          </div>

          {user.role === 'carrier' && (
            <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-black text-blue-900">
                <Truck className="w-4 h-4 text-blue-600" />
                <span>Yuk mashinasi va Tashuvchi maqomi</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setOwnershipType('owner')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    ownershipType === 'owner' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}>
                  🚛 O‘z mashinam (Haqiqiy)
                </button>
                <button type="button" onClick={() => setOwnershipType('intermediary')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    ownershipType === 'intermediary' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}>
                  🤝 Vositachi / Ekspeditor
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Mashina rusumi:</label>
                  <input type="text" value={truckModel} onChange={e => setTruckModel(e.target.value)}
                    placeholder="Masalan: Isuzu NPR 75"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Davlat raqami:</label>
                  <input type="text" value={truckPlate} onChange={e => setTruckPlate(e.target.value)}
                    placeholder="01 A 777 AA"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white uppercase font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Yuk ko‘tarish hajmi:</label>
                  <input type="text" value={truckCapacity} onChange={e => setTruckCapacity(e.target.value)}
                    placeholder="Masalan: 5 tonna"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Kuzov o‘lchami / hajmi:</label>
                  <input type="text" value={truckDimensions} onChange={e => setTruckDimensions(e.target.value)}
                    placeholder="Masalan: 4.2x2.1x2.0m / 18 m³"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Sug‘urta (OSAGO / Yuk sug‘urtasi):</label>
                <input type="text" value={insuranceInfo} onChange={e => setInsuranceInfo(e.target.value)}
                  placeholder="Masalan: OSAGO amalda (2027-yilgacha)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Transport litsenziyasi / STIR holati:</label>
            <input type="text" value={licenseInfo} onChange={e => setLicenseInfo(e.target.value)}
              placeholder="Masalan: Litsenziya № 004512 (faol)"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {user.role === 'carrier'
                ? 'Haydovchilik guvohnomasi (prava) / Texpasport seriyasi:'
                : 'Firma / YaTT nomi va STIR (INN) raqami:'}
            </label>
            <input type="text" value={docInfo} onChange={e => setDocInfo(e.target.value)}
              placeholder={user.role === 'carrier' ? 'Masalan: Prava AA 1234567' : 'Masalan: YaTT Alimov / STIR 123456789'}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {user.role === 'carrier'
                ? 'Tex-pasport yoki prava rasmini yuklang (yashil galochka uchun):'
                : 'Firma / YaTT guvohnomasi rasmini yuklang (yashil galochka uchun):'}
            </label>
            <label className="flex items-center justify-center gap-2 w-full py-3 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-blue-500 hover:bg-blue-50/40 transition-all text-xs font-bold text-slate-600">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>{docImage ? 'Rasm tanlandi ✓' : 'Rasm yuklash'}</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          <button type="submit" disabled={saving}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md cursor-pointer disabled:opacity-60">
            {saving ? 'Saqlanmoqda...' : 'Saqlash va Verifikatsiyaga yuborish'}
          </button>
        </form>
      </div>
    </div>
  );
};
