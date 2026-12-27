import React, { Component, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLang } from './context/LanguageContext';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { CarrierCabinet } from './components/CarrierCabinet';
import { BrokerCabinet } from './components/BrokerCabinet';
import { AdminPanel } from './components/AdminPanel';
import { GuideModal } from './components/GuideModal';
import { ProfileModal } from './components/ProfileModal';
import { ChatModal } from './components/ChatModal';
import { Truck, BookOpen, Download, X, Smartphone, RotateCw } from 'lucide-react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-6 max-w-sm w-full text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto">
              <Truck className="w-6 h-6" />
            </div>
            <h2 className="text-base font-black text-slate-900">IsuzuGo</h2>
            <p className="text-xs text-slate-500">
              Sahifa yangilandi. Davom etish uchun quyidagi tugmani bosing.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              <span>Sahifani yangilash</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const MainContent = () => {
  const { user, loading } = useAuth();
  const { t } = useLang();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('register');
  const [guideOpen, setGuideOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState(null);
  const [view, setView] = useState('home');

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [isInstalled, setIsInstalled] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true)
  );

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallModalOpen(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') setDeferredPrompt(null);
      } catch {}
    } else {
      setInstallModalOpen(true);
    }
  };

  const openChat = (target = null) => {
    if (!user) {
      openAuth('login');
      return;
    }
    setChatTarget(target);
    setChatOpen(true);
  };

  const openAuth = (mode = 'register') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-500 tracking-wider uppercase">IsuzuGo...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      <div>
        <Navbar
          onOpenAuth={openAuth}
          onOpenGuide={() => setGuideOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenChat={() => openChat(null)}
          onInstallApp={handleInstallApp}
          showInstallBtn={!isInstalled}
          currentView={view}
          setView={setView}
        />

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {view === 'admin' && user?.role === 'admin' ? (
            <AdminPanel />
          ) : user?.role === 'broker' ? (
            <BrokerCabinet onOpenChat={openChat} />
          ) : (
            <CarrierCabinet onOpenAuth={openAuth} onOpenChat={openChat} />
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-10 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-8 border-b border-slate-800 text-xs">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-lg font-black text-white tracking-tight">
                  Isuzu<span className="text-blue-500">Go</span>
                </span>
              </div>
              <p className="text-slate-400 leading-relaxed">{t('footerDesc')}</p>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-white uppercase tracking-wider text-[11px]">{t('footerDrivers')}</p>
              <ul className="space-y-1.5">
                <li>{t('fd1')}</li>
                <li>{t('fd2')}</li>
                <li>{t('fd3')}</li>
                <li>{t('fd4')}</li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-white uppercase tracking-wider text-[11px]">{t('footerBrokers')}</p>
              <ul className="space-y-1.5">
                <li>{t('fb1')}</li>
                <li>{t('fb2')}</li>
                <li>{t('fb3')}</li>
                <li>{t('fb4')}</li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
            <p>© {new Date().getFullYear()} IsuzuGo. {t('footerRights')}</p>
            <button
              onClick={() => setGuideOpen(true)}
              className="flex items-center gap-1.5 text-slate-300 hover:text-blue-400 font-semibold cursor-pointer transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t('guide')}</span>
            </button>
            <p className="text-slate-400">
              Copyrighted by{' '}
              <span className="text-blue-400 font-semibold">Abdulaziz Otkirjonov</span>
            </p>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authMode}
      />

      <GuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      <ChatModal isOpen={chatOpen} onClose={() => setChatOpen(false)} initialChat={chatTarget} />

      {/* PWA Install Guide Modal */}
      {installModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="/icon.svg" alt="IsuzuGo" className="w-11 h-11 rounded-2xl shadow-md bg-white/10" />
                <div>
                  <h3 className="font-black text-base">{t('installTitle')}</h3>
                  <p className="text-[11px] text-blue-100 mt-0.5">{t('installSub')}</p>
                </div>
              </div>
              <button
                onClick={() => setInstallModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{t('installAndroid')}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <Download className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>{t('installIos')}</span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                {t('installTgNote')}
              </div>
              <button
                onClick={() => setInstallModalOpen(false)}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm cursor-pointer"
              >
                {t('installClose')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <MainContent />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
