import React from 'react';
import { X, Truck, Briefcase, CheckCircle2, ShieldCheck, PhoneCall, Search, PlusCircle } from 'lucide-react';

export const GuideModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-black">IsuzuGo — Foydalanish Qo‘llanmasi</h2>
            <p className="text-xs text-blue-100 mt-0.5">
              Haydovchilar va Brokerlar uchun qisqa va tushunarli yo‘riqnoma
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 text-slate-700 text-xs sm:text-sm">
          {/* 1. Yuk tashuvchi (Haydovchi) */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">1. Yuk tashuvchi (Haydovchi) uchun</h3>
                <p className="text-xs text-blue-700 font-medium">Isuzu va yengil tijorat yuk mashinalari haydovchilari</p>
              </div>
            </div>

            <ul className="space-y-2.5 pt-1">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <b>Ro‘yxatdan o‘tish:</b> "Ro‘yxatdan o‘tish" tugmasini bosing, <b>Yuk tashuvchi</b> rolini tanlang,
                  ismingiz, telefon raqamingiz (+998 XX XXX XX XX) va Gmail manzilingizni kiriting. Gmailga kelgan 6 xonali kodni tasdiqlang.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Search className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <b>Yuk qidirish:</b> Yuqoridagi filtrlar orqali <b>Qayerdan</b>, <b>Qayerga</b> viloyatlari va <b>Kuzov turi</b> (Tentli, Furgon, Bortli, Muzlatkichli va h.k.) bo‘yicha o‘zingizga mos yukni toping.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <PhoneCall className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <b>Broker bilan bog‘lanish:</b> Yuk kartochkasidagi <b>"Raqamni ko‘rish (bepul)"</b> tugmasini bosing — brokerning to‘liq raqami ochiladi va darhol qo‘ng‘iroq qilishingiz mumkin.
                </span>
              </li>
            </ul>
          </div>

          {/* 2. Broker (Dispetcher) */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">2. Broker (Dispetcher) uchun</h3>
                <p className="text-xs text-indigo-700 font-medium">Yuk egalari va dispetcherlar</p>
              </div>
            </div>

            <ul className="space-y-2.5 pt-1">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <b>Ro‘yxatdan o‘tish:</b> "Ro‘yxatdan o‘tish" oynasida <b>Broker</b> rolini tanlang va telefon + Gmail orqali hisob oching.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <PlusCircle className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <b>E’lon joylash:</b> Kabinetingizda <b>"+ Yangi yuk qo‘shish"</b> bo‘limiga kirib, yuk yo‘nalishi (viloyat/tuman), yuk nomi, vazni, kuzov turi, narxi va aloqa raqamingizni kiriting. E’lon joylash cheklovsiz va bepul.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <b>Holatni boshqarish:</b> Yukka mashina topilganda <b>"Mening e’lonlarim"</b> bo‘limidan e’lon holatini <b>"Yopish"</b> ga o‘zgartiring — shunda haydovchilar endi bezovta qilmaydi.
                </span>
              </li>
            </ul>
          </div>

          {/* 3. Xavfsizlik qoidalari */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1 text-emerald-950">
              <p className="font-bold">Muhim xavfsizlik qoidalari:</p>
              <p>
                • Bitta Gmail manzil va bitta telefon raqami faqat <b>bitta hisob</b> uchun ishlatiladi.<br />
                • Keyingi safar kirishda ro‘yxatdan o‘tgan aynan o‘sha telefon raqami va Gmail manzilingizdan foydalaning.<br />
                • Gmailga kelgan 6 xonali tasdiqlash kodini hech kimga bermang!
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Tushunarli, yopish
          </button>
        </div>
      </div>
    </div>
  );
};
