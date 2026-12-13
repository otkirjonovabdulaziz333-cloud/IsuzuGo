import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  X, Mail, Phone, User, Key, CheckCircle2, ShieldAlert, ArrowRight,
  RotateCw, Truck, Briefcase, Lock, Eye, EyeOff, Send
} from 'lucide-react';

export const AuthModal = ({ isOpen, onClose, initialMode = 'register' }) => {
  const { login } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState(1);
  const [channel, setChannel] = useState('gmail'); // 'gmail' | 'telegram'
  const [channelsInfo, setChannelsInfo] = useState({ gmail: true, telegram: false, telegram_bot: null });

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('carrier');

  // Admin
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);

  // OTP
  const [otpCode, setOtpCode] = useState('');
  const [telegramBotUrl, setTelegramBotUrl] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep(1);
      setFullName('');
      setPhone('+998 ');
      setEmail('');
      setRole('carrier');
      setAdminPassword('');
      setShowAdminPass(false);
      setOtpCode('');
      setTelegramBotUrl('');
      setError('');
      setSuccessMsg('');
      fetch('/api/auth/channels')
        .then(r => r.json())
        .then(d => {
          setChannelsInfo(d);
          if (d.telegram) setChannel('telegram');
        })
        .catch(() => {});
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const resetAll = () => {
    setStep(1);
    setFullName('');
    setPhone('+998 ');
    setEmail('');
    setRole('carrier');
    setOtpCode('');
    setTelegramBotUrl('');
    setAdminPassword('');
    setError('');
    setSuccessMsg('');
  };

  const handlePhoneChange = (e) => {
    let val = e.target.value;
    if (!val.startsWith('+998')) val = '+998 ';
    setPhone(val);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          phone,
          email: channel === 'gmail' ? email : '',
          role,
          channel,
          is_login: mode === 'login',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Xatolik yuz berdi');

      setTelegramBotUrl(data.telegram_bot_url || '');
      setSuccessMsg(data.message);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: otpCode, remember_me: rememberMe }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kod noto‘g‘ri');

      login(data.token, data.user, rememberMe);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Parol noto‘g‘ri');

      login(data.token, data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="relative bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-6 text-white text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center mx-auto mb-3 shadow-inner">
            <Truck className="w-7 h-7 text-white" />
          </div>

          <h2 className="text-xl font-black tracking-tight">
            {mode === 'admin'
              ? 'Administrator Kirishi'
              : mode === 'login'
              ? 'Tizimga kirish'
              : 'IsuzuGo hisobini yaratish'}
          </h2>
          <p className="text-xs text-blue-100 mt-1">
            {mode === 'admin'
              ? 'Boshqaruv paneliga kirish'
              : 'Telegram yoki Gmail orqali xavfsiz tasdiqlash'}
          </p>
        </div>

        <div className="p-6">
          {/* Mode Tabs */}
          {mode !== 'admin' && step === 1 && (
            <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
              {['register', 'login'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setMode(m); resetAll(); }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    mode === m
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {m === 'register' ? 'Ro‘yxatdan o‘tish' : 'Kirish'}
                </button>
              ))}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Success */}
          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* ADMIN LOGIN */}
          {mode === 'admin' ? (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Administrator paroli:
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showAdminPass ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Admin parolini kiriting"
                    className="w-full pl-10 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass(!showAdminPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !adminPassword}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm shadow-md transition-all cursor-pointer"
              >
                {loading ? <RotateCw className="w-4 h-4 animate-spin mx-auto" /> : 'Kirish'}
              </button>

              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setAdminPassword(''); }}
                className="w-full text-center text-xs text-slate-400 hover:text-slate-600 mt-1"
              >
                ← Oddiy foydalanuvchi sifatida kirish
              </button>
            </form>

          ) : step === 1 ? (
            <form onSubmit={handleSendOtp} autoComplete="off" className="space-y-4">
              {/* Channel selector: Telegram vs Gmail */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Kod olish usuli:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setChannel('telegram')}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      channel === 'telegram'
                        ? 'border-sky-500 bg-sky-50 text-sky-800 ring-2 ring-sky-500/20'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 text-sky-600" />
                    <span>Telegram {channelsInfo.telegram ? '(Tez)' : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('gmail')}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      channel === 'gmail'
                        ? 'border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-500/20'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    <span>Gmail</span>
                  </button>
                </div>
                {channel === 'telegram' && !channelsInfo.telegram && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2">
                    Telegram bot hali ulanmagan (admin tomonidan `TELEGRAM_BOT_TOKEN` qo‘shilishi kerak). Hozircha <b>Gmail</b> orqali kiring.
                  </p>
                )}
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Ism va Familiya:</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Masalan: Jamshid Aliyev"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Rol:</label>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        {
                          value: 'carrier',
                          icon: <Truck className="w-4 h-4" />,
                          title: 'Yuk tashuvchi',
                          sub: 'Isuzu / yuk mashinasi haydovchisi',
                          badge: 'Bepul foydalanish',
                          badgeColor: 'text-amber-700 bg-amber-100',
                        },
                        {
                          value: 'broker',
                          icon: <Briefcase className="w-4 h-4" />,
                          title: 'Broker',
                          sub: 'Dispetcher / Yuk egasi',
                          badge: 'E\'lon bepul',
                          badgeColor: 'text-slate-600 bg-slate-100',
                        },
                      ].map((r) => (
                        <div
                          key={r.value}
                          onClick={() => setRole(r.value)}
                          className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                            role === r.value
                              ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className={role === r.value ? 'text-blue-600' : 'text-slate-500'}>{r.icon}</span>
                            <span className="text-xs font-black text-slate-900">{r.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-tight">{r.sub}</p>
                          <span className={`mt-1.5 inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${r.badgeColor}`}>
                            {r.badge}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Telefon raqam:</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="+998 90 123 45 67"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {channel === 'gmail' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Gmail manzil (OTP kod shu yerga keladi):
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="misol@gmail.com"
                      className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (channel === 'telegram' && !channelsInfo.telegram)}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {loading ? (
                  <RotateCw className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <span>Tasdiqlash kodini olish</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => { setMode('admin'); resetAll(); }}
                  className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  Administrator kirishi
                </button>
              </div>
            </form>

          ) : (
            /* STEP 2: OTP kiritish */
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {telegramBotUrl && (
                <a
                  href={telegramBotUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-600 text-white font-bold py-3 rounded-xl text-sm shadow-md transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>Telegram botdan kodni olish (START)</span>
                </a>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  6 xonali tasdiqlash kodini kiriting:
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="______"
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-center text-2xl font-black tracking-[0.5em] text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                </div>
                <p className="text-[11px] text-slate-400 text-center mt-2">
                  {channel === 'telegram'
                    ? 'Telegram botda START bosing va «📱 Telefon raqamimni tasdiqlash» tugmasini bosing — kod keladi'
                    : `${email} pochtaga yuborildi (Spam papkasini ham tekshiring)`}
                </p>
              </div>

              <label className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Meni 1 oy (30 kun) eslab qolish — qayta kod kiritmaslik uchun
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || otpCode.length < 6}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm shadow-md transition-all cursor-pointer"
              >
                {loading ? <RotateCw className="w-5 h-5 animate-spin mx-auto" /> : 'Tasdiqlash va Kirish'}
              </button>

              <button
                type="button"
                onClick={() => { setStep(1); setOtpCode(''); setError(''); setSuccessMsg(''); }}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-700 font-medium cursor-pointer"
              >
                ← Orqaga qaytish
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
