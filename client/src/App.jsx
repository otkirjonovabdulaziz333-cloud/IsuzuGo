import React, { useState } from 'react';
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
import { Truck, BookOpen } from 'lucide-react';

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
                <li>• Barcha viloyatlar bo‘yicha yangi yuklar</li>
                <li>• Broker raqamini bepul ko‘rish</li>
                <li>• Yukka taklif yuborish va reyting</li>
                <li>• O‘zbek (Lotin/Kirill) va Rus tillari</li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-white uppercase tracking-wider text-[11px]">{t('footerBrokers')}</p>
              <ul className="space-y-1.5">
                <li>• Cheklovlarsiz bepul e’lon joylashtirish</li>
                <li>• Tasdiqlangan haydovchilarni tanlash</li>
                <li>• Real vaqtda buyurtma holatini boshqarish</li>
                <li>• Reyting va xavfsizlik tizimi</li>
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
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <MainContent />
      </AuthProvider>
    </LanguageProvider>
  );
}
