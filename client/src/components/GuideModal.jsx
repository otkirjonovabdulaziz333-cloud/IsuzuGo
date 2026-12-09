import React from 'react';
import { useLang } from '../context/LanguageContext';
import {
  X, Truck, Briefcase, CheckCircle2, ShieldCheck, Search,
  PlusCircle, Send, Star, MessageCircle, Bookmark, TrendingUp
} from 'lucide-react';

const GUIDE_CONTENT = {
  uz: {
    title: "IsuzuGo — Foydalanish Qo‘llanmasi",
    subtitle: "Haydovchilar va Brokerlar uchun to‘liq yo‘riqnoma",
    driverTitle: "1. Yuk tashuvchi (Haydovchi) uchun",
    driverSub: "Isuzu va yengil tijorat yuk mashinalari haydovchilari",
    driverSteps: [
      { icon: 'check', bold: "Ro‘yxatdan o‘tish (Telegram yoki Gmail):", text: "Gmailingiz bo‘lmasa ham Telegram (@IsuzuGo_bot) orqali telefon raqamingiz bilan 1 bosishda tasdiqlash kodini olib kirishingiz mumkin." },
      { icon: 'check', bold: "Profil va Yashil Galochka:", text: "\"Profil\" bo‘limida mashina rusumi, davlat raqami, yuk hajmi va tex-pasport/prava rasmini yuklang — tasdiqlangach profilingizda ✓ yashil galochka va 🟢 Yashil Svetofor chiqadi." },
      { icon: 'trend', bold: "Bozor narxlari va Qidiruv:", text: "Viloyat va kuzov turi bo‘yicha yuk qidiring; tepada esa oxirgi 30 kunlik o‘rtacha bozor narxlari (masalan, Buxoro → Toshkent) ko‘rsatiladi." },
      { icon: 'fav', bold: "Sevimlilar (★) va Shaxsiy eslatma (📝):", text: "Yoqqan yukni keyinroq qo‘ng‘iroq qilish uchun ★ belgisiga bosib saqlang va faqat o‘zingizga ko‘rinadigan eslatma yozib qo‘ying." },
      { icon: 'chat', bold: "Jonli Chat, Taklif va Baholash:", text: "\"Yozishish (Chat)\" orqali broker bilan narxni kelishing, \"Yukni olaman (Taklif)\" ni bosing, yuk yetkazilgach 1–5 ★ baho qoldiring." },
    ],
    brokerTitle: "2. Broker (Dispetcher) uchun",
    brokerSub: "Yuk egalari va dispetcherlar",
    brokerSteps: [
      { icon: 'check', bold: "Ro‘yxatdan o‘tish va Firma/YaTT galochkasi:", text: "Telegram yoki Gmail bilan kiring. \"Profil\" da Firma/YaTT ma’lumoti va hujjatini yuklasangiz, profilingizda ✓ yashil galochka chiqadi." },
      { icon: 'plus', bold: "E’lon joylash va Bozor narxi:", text: "\"+ Yangi yuk qo‘shish\" da yo‘nalishni tanlaganingizda o‘sha yo‘nalishning oxirgi 30 kunlik o‘rtacha bozor narxi ko‘rinadi." },
      { icon: 'chat', bold: "Takliflar, Svetofor va Jonli Chat:", text: "Haydovchilarning 🟢/🟡/🔴 Svetofor holatini, sharhlarini ko‘ring, Chatda gaplashing, haydovchi haqida shaxsiy eslatma yozing va \"✓ Haydovchini tanlash\" ni bosing." },
      { icon: 'star', bold: "Yakunlash va Baholash:", text: "Yuk yetkazilgach \"Yetkazildi (Yakunlash)\" tugmasini bosing va haydovchiga 1–5 ★ baho bering." },
    ],
    safetyTitle: "Ishonch va Xavfsizlik (Svetofor & Qora ro‘yxat):",
    safetyLines: [
      "• Istalgan broker yoki haydovchi ismining ustiga bosib uning Svetofor holatini va sharhlarini ko‘rishingiz mumkin.",
      "• Ishonchsiz foydalanuvchini shaxsiy Qora ro‘yxatga (Bloklash) qo‘shsangiz, uning e’lonlari va xabarlari sizga ko‘rinmaydi.",
      "• Tasdiqlash kodini (Telegram yoki Gmail) hech kimga bermang!",
    ],
    closeBtn: "Tushunarli, yopish",
  },
  uz_cyrl: {
    title: "IsuzuGo — Фойдаланиш Қўлланмаси",
    subtitle: "Ҳайдовчилар ва Брокерлар учун тўлиқ йўриқнома",
    driverTitle: "1. Юк ташувчи (Ҳайдовчи) учун",
    driverSub: "Isuzu ва енгил тижорат юк машиналари ҳайдовчилари",
    driverSteps: [
      { icon: 'check', bold: "Рўйхатдан ўтиш (Telegram ёки Gmail):", text: "Gmail'ингиз бўлмаса ҳам Telegram (@IsuzuGo_bot) орқали телефон рақамингиз билан 1 босишда код олиб киришингиз мумкин." },
      { icon: 'check', bold: "Профил ва Яшил Галочка:", text: "\"Профил\" бўлимида машина русуми, давлат рақами, юк ҳажми ва тех-паспорт/права расмини юкланг — тасдиқлангач профилингизда ✓ яшил галочка ва 🟢 Яшил Светофор чиқади." },
      { icon: 'trend', bold: "Бозор нархлари ва Қидирув:", text: "Вилоят ва кузов тури бўйича юк қидиринг; тепада эса охирги 30 кунлик ўртача бозор нархлари кўрсатилади." },
      { icon: 'fav', bold: "Севимлилар (★) ва Шахсий эслатма (📝):", text: "Ёққан юкни кейинроқ қўнғироқ қилиш учун ★ белгисига босиб сақланг ва фақат ўзингизга кўринадиган эслатма ёзинг." },
      { icon: 'chat', bold: "Жонли Чат, Таклиф ва Баҳолаш:", text: "\"Ёзишиш (Chat)\" орқали брокер билан нархни келишинг, \"Юкни оламан (Таклиф)\" ни босинг, юк етказилгач 1–5 ★ баҳо қолдиринг." },
    ],
    brokerTitle: "2. Брокер (Диспетчер) учун",
    brokerSub: "Юк эгалари ва диспетчерлар",
    brokerSteps: [
      { icon: 'check', bold: "Рўйхатдан ўтиш ва Фирма/ЯТТ галочкаси:", text: "Telegram ёки Gmail билан киринг. \"Профил\" да Фирма/ЯТТ маълумотини юкласангиз, ✓ яшил галочка чиқади." },
      { icon: 'plus', bold: "Эълон жойлаш ва Бозор нархи:", text: "\"+ Янги юк қўшиш\" да йўналишни танлаганингизда охирги 30 кунлик ўртача бозор нархи кўринади." },
      { icon: 'chat', bold: "Таклифлар, Светофор ва Жонли Чат:", text: "Ҳайдовчиларнинг 🟢/🟡/🔴 Светофор ҳолатини кўринг, Чатда ёзишинг, шахсий эслатма ёзинг ва \"✓ Ҳайдовчини танлаш\" ни босинг." },
      { icon: 'star', bold: "Якунлаш ва Баҳолаш:", text: "Юк етказилгач \"Етказилди (Якунлаш)\" тугмасини босинг ва ҳайдовчига 1–5 ★ баҳо беринг." },
    ],
    safetyTitle: "Ишонч ва Хавфсизлик (Светофор & Қора рўйхат):",
    safetyLines: [
      "• Исталган брокер ёки ҳайдовчи исмининг устига босиб Светофор ҳолатини ва шарҳларини кўришингиз мумкин.",
      "• Ишончсиз фойдаланувчини шахсий Қора рўйхатга (Блоклаш) қўшсангиз, унинг эълонлари ва хабарлари кўринмайди.",
      "• Тасдиқлаш кодини (Telegram ёки Gmail) ҳеч кимга берманг!",
    ],
    closeBtn: "Тушунарли, ёпиш",
  },
  ru: {
    title: "IsuzuGo — Инструкция по использованию",
    subtitle: "Полное руководство для водителей и брокеров",
    driverTitle: "1. Для водителей (Перевозчиков)",
    driverSub: "Водители Isuzu и лёгкого коммерческого транспорта",
    driverSteps: [
      { icon: 'check', bold: "Вход (Telegram или Gmail):", text: "Даже без Gmail вы можете за 1 клик получить код по номеру телефона через Telegram (@IsuzuGo_bot)." },
      { icon: 'check', bold: "Профиль и Зелёная галочка:", text: "Загрузите в \"Профиле\" данные авто и фото техпаспорта/прав — после проверки появится ✓ зелёная галочка и 🟢 Зелёный Светофор." },
      { icon: 'trend', bold: "Рыночные цены и Поиск:", text: "Ищите грузы по регионам и кузову; сверху автоматически показывается средняя рыночная цена за последние 30 дней." },
      { icon: 'fav', bold: "Избранное (★) и Личные заметки (📝):", text: "Сохраняйте нужные грузы в Избранное (★) и оставляйте личные заметки, видимые только вам." },
      { icon: 'chat', bold: "Живой Чат, Отклик и Оценка:", text: "Обсуждайте цену в Чате внутри сайта, отправляйте отклик \"Заберу груз\" и ставьте оценку 1–5 ★ после доставки." },
    ],
    brokerTitle: "2. Для брокеров (Диспетчеров)",
    brokerSub: "Грузовладельцы и диспетчеры",
    brokerSteps: [
      { icon: 'check', bold: "Регистрация и галочка Фирмы/ИП:", text: "Войдите через Telegram или Gmail. Загрузите данные Фирмы/ИП в \"Профиле\" для получения ✓ зелёной галочки." },
      { icon: 'plus', bold: "Публикация и Рыночная цена:", text: "При выборе маршрута в форме добавления груза сразу отображается средняя цена рынка за 30 дней." },
      { icon: 'chat', bold: "Отклики, Светофор и Чат:", text: "Проверяйте 🟢/🟡/🔴 Светофор водителей, общайтесь в Чате, сохраняйте заметки и нажимайте \"✓ Выбрать водителя\"." },
      { icon: 'star', bold: "Завершение и Оценка:", text: "После доставки нажмите \"Завершить\" и поставьте водителю оценку 1–5 ★." },
    ],
    safetyTitle: "Доверие и Безопасность (Светофор и Чёрный список):",
    safetyLines: [
      "• Нажмите на имя любого брокера или водителя, чтобы увидеть его Светофор и отзывы.",
      "• Добавьте ненадёжного пользователя в личный Чёрный список — его грузы и сообщения будут скрыты.",
      "• Никому не сообщайте код подтверждения из Telegram или Gmail!",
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
    if (name === 'chat') return <MessageCircle className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    if (name === 'fav') return <Bookmark className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    if (name === 'trend') return <TrendingUp className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
    return <CheckCircle2 className={`w-4 h-4 ${colorClass} shrink-0 mt-0.5`} />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-100">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-blue-700 to-indigo-700 px-5 sm:px-6 py-4 sm:py-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-xl font-black">{g.title}</h2>
            <p className="text-xs text-blue-100 mt-0.5">{g.subtitle}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 text-slate-700 text-xs sm:text-sm">
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">{g.driverTitle}</h3>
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

          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">{g.brokerTitle}</h3>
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
