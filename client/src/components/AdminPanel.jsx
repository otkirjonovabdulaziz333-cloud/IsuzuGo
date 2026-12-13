import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  ShieldCheck, Users, Settings, RotateCw, CheckCircle2, XCircle,
  TrendingUp, Truck, Briefcase, Activity, Trash2, UserX, UserCheck, Package, Lock, Eye, EyeOff,
  FileCheck, Flag, Scale
} from 'lucide-react';

export const AdminPanel = () => {
  const { token } = useAuth();

  const [activeTab, setActiveTab] = useState('stats'); // 'stats' | 'users' | 'orders' | 'verifications' | 'reports' | 'settings'
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reports, setReports] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [settings, setSettings] = useState({ support_phone: '' });
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  // Admin password change states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const showMsg = (type, text) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  };

  const loadStats = async () => {
    try {
      const res = await fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setStats(data);
    } catch (e) { console.error(e); }
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders?status=all', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      setSettings(data);
    } catch (e) { console.error(e); }
  };

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/reports', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setReports(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadDisputes = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/disputes', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setDisputes(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    loadStats();
    if (activeTab === 'users' || activeTab === 'verifications') loadUsers();
    else if (activeTab === 'orders') loadOrders();
    else if (activeTab === 'reports') loadReports();
    else if (activeTab === 'disputes') loadDisputes();
    else if (activeTab === 'settings') loadSettings();
  }, [activeTab, token]);

  // Auto-refresh stats every 30 seconds
  useEffect(() => {
    const interval = setInterval(loadStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleBlockUser = async (userId, currentBlocked) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/block`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ is_blocked: !currentBlocked }),
      });
      if (res.ok) { showMsg('success', currentBlocked ? 'Foydalanuvchi blokdan chiqarildi' : 'Foydalanuvchi bloklandi'); loadUsers(); }
    } catch (e) { showMsg('error', 'Xatolik yuz berdi'); }
    finally { setActionLoading(false); }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm('Bu foydalanuvchini o\'chirmoqchimisiz?')) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) { showMsg('success', 'O\'chirildi'); loadUsers(); }
    } catch (e) { showMsg('error', 'Xatolik'); }
    finally { setActionLoading(false); }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!confirm('Bu e\'lonni o\'chirmoqchimisiz?')) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) { showMsg('success', 'E\'lon o\'chirildi'); loadOrders(); loadStats(); }
    } catch (e) { showMsg('error', 'Xatolik'); }
    finally { setActionLoading(false); }
  };

  const handleVerifyDoc = async (userId, status) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/verifications/${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        showMsg('success', status === 'verified' ? 'Foydalanuvchi tasdiqlandi ✓' : 'Hujjat rad etildi');
        loadUsers();
        loadStats();
      }
    } catch (e) { showMsg('error', 'Xatolik'); }
    finally { setActionLoading(false); }
  };

  const handleResolveDispute = async (id, status) => {
    const note = prompt('Arbitraj qarori / izoh (ixtiyoriy):') || '';
    try {
      const res = await fetch(`/api/admin/disputes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, resolution_note: note }),
      });
      if (res.ok) { showMsg('success', 'Nizo holati yangilandi'); loadDisputes(); }
    } catch { showMsg('error', 'Xatolik'); }
  };

  const handleResolveReport = async (reportId) => {
    try {
      const res = await fetch(`/api/admin/reports/${reportId}/resolve`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) { showMsg('success', 'Shikoyat ko‘rib chiqildi'); loadReports(); loadStats(); }
    } catch (e) { showMsg('error', 'Xatolik'); }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Backup xatosi');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `isuzugo-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showMsg('success', 'Baza zaxira nusxasi (JSON) yuklab olindi!');
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      showMsg('success', 'Sozlamalar yangilandi');
    } catch (err) { showMsg('error', err.message); }
    finally { setActionLoading(false); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showMsg('error', 'Yangi parol kamida 8 ta belgidan iborat bo\'lishi kerak');
      return;
    }
    if (newPassword !== confirmPassword) {
      showMsg('error', 'Yangi parol va tasdiqlash paroli mos kelmadi');
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Parolni o\'zgartirishda xatolik');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showMsg('success', data.message);
    } catch (err) {
      showMsg('error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const StatCard = ({ icon: Icon, label, value, color }) => (
    <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-xs flex items-center gap-3 sm:gap-4">
      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">{label}</p>
        <p className="text-xl sm:text-2xl font-black text-slate-900">{value ?? '—'}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-800 via-indigo-900 to-purple-900 rounded-3xl p-6 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-purple-200">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-black">IsuzuGo Administrator Paneli</h2>
            <p className="text-xs text-purple-200">Foydalanuvchilar, e'lonlar va sayt statistikasi</p>
          </div>
        </div>
        <button onClick={() => { loadStats(); if (activeTab === 'users') loadUsers(); }}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-all">
          <RotateCw className="w-4 h-4" />
          Yangilash
        </button>
      </div>

      {/* Alert */}
      {msg && (
        <div className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-sm ${
          msg.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {msg.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-red-500" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex overflow-x-auto no-scrollbar items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'stats', label: 'Statistika', icon: TrendingUp },
          { key: 'users', label: 'Foydalanuvchilar', icon: Users },
          { key: 'verifications', label: `Verifikatsiya (${stats?.pending_docs || 0})`, icon: FileCheck },
          { key: 'reports', label: `Shikoyatlar (${stats?.open_reports || 0})`, icon: Flag },
          { key: 'disputes', label: 'Nizolar / Arbitraj', icon: Scale },
          { key: 'orders', label: 'E\'lonlar', icon: Package },
          { key: 'settings', label: 'Sozlamalar', icon: Settings },
        ].map(tab => (
          <button key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`shrink-0 flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-purple-700 text-white shadow-md'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}>
            <tab.icon className="w-4 h-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* STATS TAB */}
      {activeTab === 'stats' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <StatCard icon={Users} label="Jami foydalanuvchilar" value={stats?.total_users} color="bg-blue-100 text-blue-700" />
            <StatCard icon={Briefcase} label="Brokerlar" value={stats?.total_brokers} color="bg-indigo-100 text-indigo-700" />
            <StatCard icon={Truck} label="Haydovchilar" value={stats?.total_carriers} color="bg-sky-100 text-sky-700" />
            <StatCard icon={Package} label="Faol e'lonlar" value={stats?.active_orders} color="bg-emerald-100 text-emerald-700" />
            <StatCard icon={Activity} label="Hozir online (10 min)" value={stats?.online_now} color="bg-green-100 text-green-700" />
            <StatCard icon={TrendingUp} label="Jami e'lonlar" value={stats?.total_orders} color="bg-purple-100 text-purple-700" />
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200">
            <p className="text-xs text-slate-500 font-medium">
              🟢 "Hozir online" — oxirgi 10 daqiqa ichida saytda harakatlanganlar soni (haqiqiy).
            </p>
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">
            Ro'yxatdan o'tgan foydalanuvchilar ({users.filter(u => u.role !== 'admin').length} ta)
          </h3>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {users.filter(u => u.role !== 'admin').map(u => (
              <div key={u.id} className={`bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2 ${u.is_blocked ? 'bg-red-50/40' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 text-sm truncate">{u.full_name}</div>
                    <div className="text-xs text-slate-500 font-mono">{u.phone}</div>
                    <div className="text-[11px] text-slate-400 truncate">{u.email}</div>
                  </div>
                  <span className={`font-semibold text-[10px] px-2 py-0.5 rounded uppercase shrink-0 ${
                    u.role === 'carrier' ? 'bg-blue-100 text-blue-700' : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    {u.role === 'carrier' ? 'Haydovchi' : 'Broker'}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">{new Date(u.created_at).toLocaleDateString('uz-UZ')}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => handleBlockUser(u.id, u.is_blocked)} disabled={actionLoading}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                        u.is_blocked ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'
                      }`}>
                      {u.is_blocked ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                      <span>{u.is_blocked ? 'Ochish' : 'Bloklash'}</span>
                    </button>
                    <button onClick={() => handleDeleteUser(u.id)} disabled={actionLoading}
                      className="p-1.5 rounded-lg bg-red-50 text-red-700 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold">
                  <tr>
                    <th className="p-3.5">Ism</th>
                    <th className="p-3.5">Telefon</th>
                    <th className="p-3.5">Rol</th>
                    <th className="p-3.5">Sana</th>
                    <th className="p-3.5 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.filter(u => u.role !== 'admin').map(u => (
                    <tr key={u.id} className={u.is_blocked ? 'bg-red-50/40' : ''}>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-800">{u.full_name}</div>
                        <div className="text-[11px] text-slate-400">{u.email}</div>
                      </td>
                      <td className="p-3.5 font-mono text-slate-600">{u.phone}</td>
                      <td className="p-3.5">
                        <span className={`font-semibold text-[11px] px-2 py-0.5 rounded uppercase ${
                          u.role === 'carrier' ? 'bg-blue-100 text-blue-700' : 'bg-indigo-100 text-indigo-700'
                        }`}>
                          {u.role === 'carrier' ? 'Haydovchi' : 'Broker'}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-500">
                        {new Date(u.created_at).toLocaleDateString('uz-UZ')}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button onClick={() => handleBlockUser(u.id, u.is_blocked)}
                            disabled={actionLoading}
                            className={`p-1.5 rounded-lg cursor-pointer transition-all ${
                              u.is_blocked
                                ? 'bg-green-50 text-green-700 hover:bg-green-100'
                                : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
                            }`}
                            title={u.is_blocked ? 'Blokdan chiqarish' : 'Bloklash'}>
                            {u.is_blocked ? <UserCheck className="w-4 h-4" /> : <UserX className="w-4 h-4" />}
                          </button>
                          <button onClick={() => handleDeleteUser(u.id)}
                            disabled={actionLoading}
                            className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                            title="O'chirish">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">Barcha e'lonlar ({orders.length} ta)</h3>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {orders.map(o => (
              <div key={o.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 text-sm truncate">{o.cargo_title}</div>
                    <div className="text-xs text-slate-600">{o.from_region} → {o.to_region}</div>
                    <div className="text-[11px] text-slate-400">{o.body_type} · {o.cargo_weight} · {o.broker_name}</div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    o.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {o.status === 'active' ? 'Faol' : 'Yopilgan'}
                  </span>
                </div>
                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <button onClick={() => handleDeleteOrder(o.id)} disabled={actionLoading}
                    className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>O'chirish</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold">
                  <tr>
                    <th className="p-3.5">Yuk</th>
                    <th className="p-3.5">Yo'nalish</th>
                    <th className="p-3.5">Broker</th>
                    <th className="p-3.5">Holat</th>
                    <th className="p-3.5 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map(o => (
                    <tr key={o.id}>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-800 max-w-[150px] truncate">{o.cargo_title}</div>
                        <div className="text-[11px] text-slate-400">{o.body_type} · {o.cargo_weight}</div>
                      </td>
                      <td className="p-3.5 text-slate-600">
                        {o.from_region} → {o.to_region}
                      </td>
                      <td className="p-3.5 text-slate-600">{o.broker_name}</td>
                      <td className="p-3.5">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          o.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {o.status === 'active' ? 'Faol' : 'Yopilgan'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button onClick={() => handleDeleteOrder(o.id)}
                          disabled={actionLoading}
                          className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                          title="O'chirish">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VERIFICATIONS TAB */}
      {activeTab === 'verifications' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">Hujjat va mashina verifikatsiyasi so‘rovlari</h3>
          {users.filter(u => u.doc_status === 'pending' || u.doc_info || u.truck_plate).length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
              Hozircha verifikatsiya so‘rovlari yo‘q
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {users.filter(u => u.doc_status !== 'none' || u.doc_info || u.truck_plate).map(u => (
                <div key={u.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3 text-xs">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{u.full_name}</div>
                      <div className="font-mono text-slate-500">{u.phone}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      u.doc_status === 'verified' ? 'bg-emerald-100 text-emerald-700'
                        : u.doc_status === 'pending' ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {u.doc_status}
                    </span>
                  </div>
                  {(u.truck_model || u.truck_plate) && (
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      🚛 {u.truck_model} · <b>{u.truck_plate}</b> · {u.truck_capacity}
                    </div>
                  )}
                  {u.doc_info && <div>Hujjat: <b>{u.doc_info}</b></div>}
                  {u.doc_image && (
                    <img src={u.doc_image} alt="Hujjat" className="w-full max-h-48 object-contain rounded-xl border border-slate-200 bg-slate-50" />
                  )}
                  <div className="flex gap-2">
                    <button onClick={() => handleVerifyDoc(u.id, 'verified')} disabled={actionLoading}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
                      ✓ Tasdiqlash
                    </button>
                    <button onClick={() => handleVerifyDoc(u.id, 'rejected')} disabled={actionLoading}
                      className="flex-1 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold cursor-pointer">
                      ✕ Rad etish
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORTS / BLACKLIST TAB */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">Shikoyatlar va Qora ro‘yxat ({reports.length})</h3>
          {reports.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
              Hozircha shikoyatlar yo‘q
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map(r => (
                <div key={r.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div>
                      <b>{r.reporter_name}</b> → <b className="text-red-700">{r.target_user_name}</b> ustidan shikoyat
                    </div>
                    <p className="text-slate-600 bg-red-50/60 p-2 rounded-lg border border-red-100">{r.reason}</p>
                    <span className="text-[10px] text-slate-400">{new Date(r.created_at).toLocaleString('uz-UZ')}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => handleBlockUser(r.target_user_id, false)}
                      className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer">
                      Bloklash (Qora ro‘yxat)
                    </button>
                    {r.status === 'open' && (
                      <button onClick={() => handleResolveReport(r.id)}
                        className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 cursor-pointer">
                        Yopish
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DISPUTES / ARBITRATION TAB */}
      {activeTab === 'disputes' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">Nizolar va Arbitraj ({disputes.length})</h3>
          {disputes.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
              Hozircha ochilgan nizolar yo‘q
            </div>
          ) : (
            <div className="space-y-3">
              {disputes.map(d => (
                <div key={d.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-blue-700 mr-2">{d.agreement_code}</span>
                      <b>{d.opened_by_name}</b> → <b className="text-red-700">{d.against_user_name}</b>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      d.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {d.status} ({d.category})
                    </span>
                  </div>
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100">{d.description}</p>
                  {d.resolution_note && (
                    <p className="text-emerald-800 bg-emerald-50 p-2 rounded-lg"><b>Qaror:</b> {d.resolution_note}</p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {d.status !== 'resolved' && (
                      <button onClick={() => handleResolveDispute(d.id, 'resolved')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                        ✓ Hal qilindi (Yopish)
                      </button>
                    )}
                    <button onClick={() => handleBlockUser(d.against_user_id, false)}
                      className="px-3 py-1.5 rounded-xl bg-red-600 text-white font-bold cursor-pointer">
                      Bloklash
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {/* Qo'llab-quvvatlash sozlamalari */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
            <h3 className="text-base font-black text-slate-900 mb-4">Sayt sozlamalari</h3>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Qo'llab-quvvatlash telefon raqami:
                </label>
                <input type="text"
                  value={settings.support_phone || ''}
                  onChange={e => setSettings({ ...settings, support_phone: e.target.value })}
                  placeholder="+998 71 200 45 45"
                  className="w-full text-sm px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500" />
              </div>
              <button type="submit" disabled={actionLoading}
                className="w-full bg-purple-700 hover:bg-purple-800 text-white font-bold py-3 rounded-xl text-sm shadow-md cursor-pointer transition-all">
                {actionLoading ? 'Saqlanmoqda...' : 'Sozlamalarni saqlash'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-slate-700">Baza zaxira nusxasi (Backup):</p>
              <button type="button" onClick={handleDownloadBackup}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-sm cursor-pointer">
                📥 Barcha ma’lumotlarni yuklab olish (JSON Backup)
              </button>
            </div>
          </div>

          {/* Admin parolini o'zgartirish */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-purple-700" />
                <h3 className="text-base font-black text-slate-900">Admin parolini o‘zgartirish</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg cursor-pointer"
                title={showPasswords ? 'Yashirish' : 'Ko‘rsatish'}
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <form onSubmit={handleChangePassword} autoComplete="off" className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Joriy parol:</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  placeholder="Hozirgi admin paroli"
                  className="w-full text-sm px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Yangi parol (kamida 8 belgi):</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Yangi kuchli parol"
                  className="w-full text-sm px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Yangi parolni tasdiqlang:</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Yangi parolni qayta yozing"
                  className="w-full text-sm px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <button type="submit" disabled={actionLoading}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl text-sm shadow-md cursor-pointer transition-all">
                {actionLoading ? 'Yangilanmoqda...' : 'Parolni yangilash'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
