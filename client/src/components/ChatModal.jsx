import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { X, Send, MessageCircle, ArrowLeft, ShieldCheck, Truck } from 'lucide-react';

export const ChatModal = ({ isOpen, onClose, initialChat = null }) => {
  // initialChat: { order_id, peer_id, peer_name, cargo_title, from_region, to_region }
  const { user, token } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(initialChat);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setActiveChat(initialChat);
      loadConversations();
    }
  }, [isOpen, initialChat]);

  const loadConversations = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/chat/conversations', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) setConversations(data);
    } catch (e) { console.error(e); }
  };

  const loadMessages = async () => {
    if (!token || !activeChat) return;
    try {
      const res = await fetch(
        `/api/orders/${activeChat.order_id}/messages?peer_id=${activeChat.peer_id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setMessages(data);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (!isOpen || !activeChat) return;
    setLoading(true);
    loadMessages();
    const timer = setInterval(loadMessages, 3000);
    return () => clearInterval(timer);
  }, [isOpen, activeChat?.order_id, activeChat?.peer_id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!isOpen || !user) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activeChat || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/orders/${activeChat.order_id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          receiver_id: activeChat.peer_id,
          body: text.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages(prev => [...prev, data.message]);
        setText('');
        loadConversations();
      }
    } catch (e) { console.error(e); }
    finally { setSending(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white w-full h-[100dvh] sm:h-[620px] sm:max-w-lg sm:rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-3.5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeChat && (
              <button
                onClick={() => { setActiveChat(null); loadConversations(); }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer shrink-0"
                title="Barcha suhbatlar"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black truncate">
                {activeChat ? activeChat.peer_name : 'Xabarlar (Chat)'}
              </h3>
              <p className="text-[11px] text-blue-100 truncate">
                {activeChat
                  ? `${activeChat.from_region} → ${activeChat.to_region} · ${activeChat.cargo_title}`
                  : 'Broker va haydovchilar bilan jonli yozishuv'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {!activeChat ? (
          <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50">
            {conversations.length === 0 ? (
              <div className="text-center py-16 px-4">
                <MessageCircle className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-700">Hozircha yozishmalar yo‘q</p>
                <p className="text-xs text-slate-400 mt-1">
                  Yuk kartochkasidagi "Yozishish (Chat)" tugmasini bosib suhbat boshlashingiz mumkin.
                </p>
              </div>
            ) : (
              conversations.map((c) => (
                <button
                  key={`${c.order_id}-${c.peer_id}`}
                  onClick={() => setActiveChat(c)}
                  className="w-full text-left bg-white hover:bg-blue-50/50 border border-slate-200 rounded-2xl p-3.5 flex items-start justify-between gap-3 transition-all cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-slate-900 truncate">{c.peer_name}</span>
                      {c.peer_verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    </div>
                    <div className="text-[11px] font-semibold text-blue-600 truncate">
                      {c.from_region} → {c.to_region} · {c.cargo_title}
                    </div>
                    {c.peer_truck && (
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Truck className="w-3 h-3" /> {c.peer_truck}
                      </div>
                    )}
                    <p className="text-xs text-slate-500 truncate">{c.last_message}</p>
                  </div>
                  {c.unread > 0 && (
                    <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shrink-0">
                      {c.unread}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-100/70">
              {loading && messages.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Yuklanmoqda...</p>
              ) : messages.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-400">
                  Suhbatni boshlash uchun birinchi xabarni yozing (masalan: narx, yuklash vaqti, manzil).
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm shadow-2xs ${
                          mine
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <span className={`block text-[10px] mt-1 text-right ${mine ? 'text-blue-100' : 'text-slate-400'}`}>
                          {new Date(m.created_at).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Xabar yozing..."
                className="flex-1 px-4 py-2.5 bg-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="p-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white cursor-pointer transition-all shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
