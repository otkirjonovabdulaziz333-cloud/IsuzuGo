import React from 'react';
import { useLang } from '../context/LanguageContext';
import { X, Truck, Briefcase, CheckCircle2, ShieldCheck, PhoneCall, Search, PlusCircle, Send, Star } from 'lucide-react';

const GUIDE_CONTENT = {
  uz: {
    title: "IsuzuGo — Foydalanish Qo‘llanmasi",
    subtitle: "Haydovchilar va Brokerlar uchun to‘liq yo‘riqnoma",
    driverTitle: "1. Yuk tashuvchi (Haydovchi) uchun",
    driverSub: "Isuzu va yengil tijorat yuk mashinalari haydovchilari",
    driverSteps: [
      { icon: 'check', bold: "Ro‘yxatdan o‘tish (Telegram yoki Gmail):", text: "\"Ro‘yxatdan o‘tish\" tugmasini bosing, Yuk tashuvchi rolini tanlang. Gmailingiz bo‘lmasa ham Telegram (@IsuzuGo_bot) orqali telefon raqamingiz bilan 1 bosishda kod olib kirishingiz mumkin." },
      { icon: 'check', bold: "Profil va Verifikatsiya:", text: "Tepadagi \"Profil\" tugmasini bosib mashina rusumi, davlat raqami, yuk ko‘tarish hajmi va hujjat ma’lumotlarini kiriting. Tasdiqlangan haydovchilarga brokerlar ko‘proq ishonadi!" },
      { icon: 'search', bold: "Yuk qidirish:", text: "Qayerdan, Qayerga viloyatlari va Kuzov turi bo‘yicha o‘zingizga mos yukni toping." },
      { icon: 'send', bold: "Yukka taklif yuborish (\"Yukni olaman\"):", text: "Yoqqan yukka \"Yukni olaman (Taklif)\" tugmasini bosib narxingiz va izohingizni yuboring yoki \"Raqamni ko‘rish (bepul)\" orqali brokerga qo‘ng‘iroq qiling." },
      { icon: 'star', bold: "Baholash:", text: "Yuk yetkazilgandan so‘ng brokerga 1–5 yulduzli baho va sharh qoldiring." },
    ],
    brokerTitle: "2. Broker (Dispetcher) uchun",
    brokerSub: "Yuk egalari va dispetcherlar",
    brokerSteps: [
      { icon: 'check', bold: "Ro‘yxatdan o‘tish:", text: "Telegram yoki Gmail orqali \"Broker\" sifatida hisob oching." },
      { icon: 'plus', bold: "E’lon joylash:", text: "\"+ Yangi yuk qo‘shish\" bo‘limidan yo‘nalish, yuk nomi, vazni, kuzov turi, narxi va aloqa raqamingizni kiriting (cheklovsiz va bepul)." },
      { icon: 'check', bold: "Haydovchini tanlash:", text: "Yukingizga kelgan takliflar ichidan haydovchining reytingi, tasdiqlanganlik belgisi va mashina ma’lumotlarini ko‘rib, \"✓ Haydovchini tanlash\" tugmasini bosing." },
      { icon: 'star', bold: "Yakunlash va Baholash:", text: "Yuk manzilga yetib borgach \"Yetkazildi (Yakunlash)\" tugmasini bosing va haydovchiga baho bering." },
    ],
    safetyTitle: "Muhim xavfsizlik qoidalari:",
    safetyLines: [
      "• Bitta telefon raqami va bitta Gmail faqat bitta hisob uchun ishlatiladi.",
      "• Tasdiqlash kodini (Telegram yoki Gmail) hech kimga bermang!",
      "• Shubhali holatlarda \"Shikoyat\" tugmasidan foydalaning.",
    ],
    closeBtn: "Tushunarli, yopish",
  },
  uz_cyrl: {
    title: "IsuzuGo — Фойдаланиш Қўлланмаси",
    subtitle: "Ҳайдовчилар ва Брокерлар учун тўлиқ йўриқнома",
    driverTitle: "1. Юк ташувчи (Ҳайдовчи) учун",
    driverSub: "Isuzu ва енгил тижорат юк машиналари ҳайдовчилари",
    driverSteps: [
      { icon: 'check', bold: "Рўйхатдан ўтиш (Telegram ёки Gmail):", text: "\"Рўйхатдан ўтиш\" тугмасини босинг, Юк ташувчи ролини танланг. Gmail'ингиз бўлмаса ҳам Telegram (@IsuzuGo_bot) орқали телефон рақамингиз билан 1 босишда код олиб киришингиз мумкин." },
      { icon: 'check', bold: "Профил ва Верификация:", text: "Тепадаги \"Профил\" тугмасини босиб машина русуми, давлат рақами, юк кўтариш ҳажми ва ҳужжат маълумотларини киритинг. Тасдиқланган ҳайдовчиларга брокерлар кўпроқ ишонади!" },
      { icon: 'search', bold: "Юк қидириш:", text: "Қаердан, Қаерга вилоятлари ва Кузов тури бўйича ўзингизга мос юкни топинг." },
      { icon: 'send', bold: "Юкка таклиф юбориш (\"Юкни оламан\"):", text: "Ёққан юкка \"Юкни оламан (Таклиф)\" тугмасини босиб нархингиз ва изоҳингизни юборинг ёки \"Рақамни кўриш (бепул)\" орқали брокерга қўнғироқ қилинг." },
      { icon: 'star', bold: "Баҳолаш:", text: "Юк етказилгандан сўнг брокерга 1–5 юлдузли баҳо ва шарҳ қолдиринг." },
    ],
    brokerTitle: "2. Брокер (Диспетчер) учун",
    brokerSub: "Юк эгалари ва диспетчерлар",
    brokerSteps: [
      { icon: 'check', bold: "Рўйхатдан ўтиш:", text: "Telegram ёки Gmail орқали \"Брокер\" сифатида ҳисоб очинг." },
      { icon: 'plus', bold: "Эълон жойлаш:", text: "\"+ Янги юк қўшиш\" бўлимидан йўналиш, юк номи, вазни, кузов тури, нархи ва алоқа рақамингизни киритинг (чекловсиз ва бепул)." },
      { icon: 'check', bold: "Ҳайдовчини танлаш:", text: "Юкингизга келган таклифлар ичидан ҳайдовчининг рейтинги, тасдиқланганлик белгиси ва машина маълумотларини кўриб, \"✓ Ҳайдовчини танлаш\" тугмасини босинг." },
      { icon: 'star', bold: "Якунлаш ва Баҳолаш:", text: "Юк манзилга етиб боргач \"Етказилди (Якунлаш)\" тугмасини босинг ва ҳайдовчига баҳо беринг." },
    ],
    safetyTitle: "Муҳим хавфсизлик қоидалари:",
    safetyLines: [
      "• Битта телефон рақами ва битта Gmail фақат битта ҳисоб учун ишлатилади.",
      "• Тасдиқлаш кодини (Telegram ёки Gmail) ҳеч кимга берманг!",
      "• Шубҳали ҳолатларда \"Шикоят\" тугмасидан фойдаланинг.",
    ],
    closeBtn: "Тушунарли, ёпиш",
  },
  ru: {
    title: "IsuzuGo — Инструкция по использованию",
    subtitle: "Полное руководство для водителей и брокеров",
    driverTitle: "1. Для водителей (Перевозчиков)",
    driverSub: "Водители Isuzu и лёгкого коммерческого транспорта",
    driverSteps: [
      { icon: 'check', bold: "Регистрация (Telegram или Gmail):", text: "Нажмите \"Регистрация\" и выберите роль Перевозчика. Даже без Gmail вы можете за 1 клик получить код по номеру телефона через Telegram (@IsuzuGo_bot)." },
      { icon: 'check', bold: "Профиль и Верификация:", text: "В разделе \"Профиль\" укажите марку авто, госномер, грузоподъёмность и данные документов. Проверенным водителям брокеры доверяют больше!" },
      { icon: 'search', bold: "Поиск груза:", text: "Фильтруйте грузы по регионам (Откуда / Куда) и типу кузова." },
      { icon: 'send', bold: "Отклик на груз (\"Заберу груз\"):", text: "Отправьте предложение со своей ценой или нажмите \"Показать номер (бесплатно)\", чтобы позвонить брокеру напрямую." },
      { icon: 'star', bold: "Оценка:", text: "После доставки груза поставьте брокеру оценку от 1 до 5 звёзд и оставьте отзыв." },
    ],
    brokerTitle: "2. Для брокеров (Диспетчеров)",
    brokerSub: "Грузовладельцы и диспетчеры",
    brokerSteps: [
      { icon: 'check', bold: "Регистрация:", text: "Создайте аккаунт как \"Брокер\" через Telegram или Gmail." },
      { icon: 'plus', bold: "Публикация груза:", text: "Добавляйте объявления бесплатно и без ограничений: маршрут, груз, вес, кузов, цена и телефон." },
      { icon: 'check', bold: "Выбор водителя:", text: "Просматривайте отклики водителей с их рейтингом, статусом проверки и данными авто, и нажмите \"✓ Выбрать водителя\"." },
      { icon: 'star', bold: "Завершение и Оценка:", text: "После доставки нажмите \"Завершить\" и оцените работу водителя." },
    ],
    safetyTitle: "Важные правила безопасности:",
    safetyLines: [
      "• Один номер телефона и один Gmail привязываются только к одному аккаунту.",
      "• Никому не сообщайте код подтверждения (из Telegram или Gmail)!",
      "• При подозрительных действиях используйте кнопку \"Пожаловаться\".",
    ],
    closeBtn: "Понятно, закрыть",
  },
};

export const GuideModal = ({ isOpen, onClose }) => {
  const { lang } = useLang();
  if (!isOpen) return null;

  const g = GUIDE_CONTENT[lang] || GUIDE_CONTENT.uz;

  const renderIcon = (name, colorClass) => {
    if (name === 'search') return <Search className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    if (name === 'send') return <Send className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    if (name === 'star') return <Star className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    if (name === 'plus') return <PlusCircle className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    return <CheckCircle2 className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-black">{g.title}</h2>
            <p className="text-xs text-blue-100 mt-0.5">{g.subtitle}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 text-slate-700 text-xs sm:text-sm">
          {/* 1. Driver */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">{g.driverTitle}</h3>
                <p className="text-xs text-blue-700 font-medium">{g.driverSub}</p>
              </div>
            </div>
            <ul className="space-y-2.5 pt-1">
              {g.driverSteps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  {renderIcon(s.icon, 'text-blue-600')}
                  <span><b>{s.bold}</b> {s.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 2. Broker */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">{g.brokerTitle}</h3>
                <p className="text-xs text-indigo-700 font-medium">{g.brokerSub}</p>
              </div>
            </div>
            <ul className="space-y-2.5 pt-1">
              {g.brokerSteps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  {renderIcon(s.icon, 'text-indigo-600')}
                  <span><b>{s.bold}</b> {s.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Safety */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1 text-emerald-950">
              <p className="font-bold">{g.safetyTitle}</p>
              {g.safetyLines.map((line, i) => <p key={i}>{line}</p>)}
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            {g.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
