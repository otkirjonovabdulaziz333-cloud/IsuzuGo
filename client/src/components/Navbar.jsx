import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { Truck, LogOut, ShieldCheck, Menu, X, BookOpen, UserCheck, MessageCircle, Download } from 'lucide-react';

export const Navbar = ({ onOpenAuth, onOpenGuide, onOpenProfile, onOpenChat, onInstallApp, showInstallBtn = true, currentView, setView }) => {
  const { user, token, logout } = useAuth();
  const { lang, changeLang, t } = useLang();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!token || !user || user.role === 'admin') { setUnreadCount(0); return; }
    const loadUnread = async () => {
      try {
        const res = await fetch('/api/messages/unread-count', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await res.json();
        setUnreadCount(d.unread || 0);
      } catch {}
    };
    loadUnread();
    const timer = setInterval(loadUnread, 10000);
    return () => clearInterval(timer);
  }, [token, user]);

  const LangButtons = () => (
    <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
      {[
        { code: 'uz', label: 'UZ' },
        { code: 'ru', label: 'RU' },
        { code: 'en', label: 'EN' },
      ].map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => changeLang(l.code)}
          className={`px-2 py-1 rounded-md cursor-pointer transition-all ${
            lang === l.code ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div onClick={() => setView('home')} className="flex items-center gap-2 cursor-pointer group min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform shrink-0">
              <Truck className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center">
                <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">Isuzu</span>
                <span className="text-xl sm:text-2xl font-black tracking-tight text-blue-600">Go</span>
              </div>
              <p className="hidden sm:block text-[10px] font-medium text-slate-500 -mt-1 tracking-wider uppercase truncate">
                {t('brandSub')}
              </p>
            </div>
          </div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-3">
            <LangButtons />

            {showInstallBtn && (
              <button
                onClick={onInstallApp}
                title={t('installTitle')}
                className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t('installApp')}</span>
              </button>
            )}

            <button
              onClick={onOpenGuide}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              {t('guide')}
            </button>

            {user ? (
              <>
                {user.role !== 'admin' && (
                  <>
                    <button
                      onClick={onOpenChat}
                      className="relative flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Chat</span>
                      {unreadCount > 0 && (
                        <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                    <button
                      onClick={onOpenProfile}
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4 text-blue-600" />
                      <span>{t('profile')}</span>
                      {user.doc_status === 'verified' && (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                    </button>
                  </>
                )}

                {user.role === 'admin' && (
                  <button
                    onClick={() => setView(currentView === 'admin' ? 'home' : 'admin')}
                    className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                      currentView === 'admin'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                        : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {t('adminPanel')}
                  </button>
                )}

                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-800 leading-tight">{user.full_name}</p>
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                      {user.role === 'carrier' ? t('carrierRole') : user.role === 'broker' ? t('brokerRole') : t('adminRole')}
                    </span>
                  </div>
                  <button
                    onClick={logout}
                    title={t('logout')}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onOpenAuth('login')}
                  className="text-xs font-semibold text-slate-700 hover:text-blue-600 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  {t('login')}
                </button>
                <button
                  onClick={() => onOpenAuth('register')}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
                >
                  {t('register')}
                </button>
              </div>
            )}
          </div>

          {/* Mobile controls */}
          <div className="flex md:hidden items-center gap-1.5">
            {showInstallBtn && (
              <button
                onClick={onInstallApp}
                title={t('installTitle')}
                className="p-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            {user && user.role !== 'admin' && (
              <button
                onClick={onOpenChat}
                className="relative p-2 rounded-lg bg-blue-50 text-blue-600 cursor-pointer"
                title="Chat"
              >
                <MessageCircle className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}
            <LangButtons />
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-xl">
          <button
            onClick={() => { onOpenGuide(); setMobileMenuOpen(false); }}
            className="w-full flex items-center justify-center gap-2 bg-slate-100 text-slate-700 font-semibold py-2.5 rounded-xl text-sm"
          >
            <BookOpen className="w-4 h-4" />
            {t('guide')}
          </button>

          {user ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <p className="text-sm font-bold text-slate-900">{user.full_name}</p>
                  <p className="text-xs text-slate-500">{user.phone}</p>
                  <span className="inline-block mt-1 text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                    {user.role === 'carrier' ? t('carrierRole') : user.role === 'broker' ? t('brokerRole') : t('adminRole')}
                  </span>
                </div>
                <button
                  onClick={() => { logout(); setMobileMenuOpen(false); }}
                  className="flex items-center gap-1 text-xs text-red-600 font-medium bg-red-50 px-3 py-1.5 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {t('logout')}
                </button>
              </div>

              {user.role !== 'admin' && (
                <button
                  onClick={() => { onOpenProfile(); setMobileMenuOpen(false); }}
                  className="w-full flex items-center justify-center gap-2 bg-blue-50 text-blue-700 border border-blue-200 font-bold py-2.5 rounded-xl text-sm"
                >
                  <UserCheck className="w-4 h-4" />
                  {t('profile')} (Verifikatsiya)
                </button>
              )}

              {user.role === 'admin' && (
                <button
                  onClick={() => { setView(currentView === 'admin' ? 'home' : 'admin'); setMobileMenuOpen(false); }}
                  className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white font-medium py-2.5 rounded-xl text-sm"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {t('adminPanel')}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => { onOpenAuth('login'); setMobileMenuOpen(false); }}
                className="w-full text-center py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm"
              >
                {t('login')}
              </button>
              <button
                onClick={() => { onOpenAuth('register'); setMobileMenuOpen(false); }}
                className="w-full text-center py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm shadow-sm"
              >
                {t('register')}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
