const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
require('dotenv').config();

const { query, run, get, initDB } = require('./db');
const { sendOtpEmail } = require('./mailer');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');

// Render / reverse-proxy ortida haqiqiy IP ni olish uchun
app.set('trust proxy', 1);
app.disable('x-powered-by');

// XAVFSIZLIK: Admin paroli faqat .env dan
const ADMIN_SECRET = process.env.ADMIN_SECRET;
if (!ADMIN_SECRET) {
  console.error('\n❌ XATO: .env faylida ADMIN_SECRET ko\'rsatilmagan! Server to\'xtatildi.');
  process.exit(1);
}

// ============================================================
// SECURITY HEADERS & RATE LIMITING
// ============================================================
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Sliding-window rate limiter (xotirada)
const rateBuckets = new Map();
const checkRateLimit = (key, maxHits, windowMs) => {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (entry.count >= maxHits) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true };
};

// Har 15 daqiqada eskirgan rate limit yozuvlarini tozalash
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (v.resetAt <= now) rateBuckets.delete(k);
  }
}, 15 * 60 * 1000).unref();

// Umumiy API rate limit: 120 so'rov / daqiqa
app.use('/api', (req, res, next) => {
  const ip = req.ip || 'unknown';
  const rl = checkRateLimit(`api:${ip}`, 120, 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: `Juda ko'p so'rov yuborildi. ${rl.retryAfterSec} soniyadan keyin urinib ko'ring.` });
  }
  next();
});

// Brute-force himoyasi
const adminLoginAttempts = new Map();
const MAX_ADMIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

// ============================================================
// INPUT VALIDATION & SANITIZATION HELPERS
// ============================================================
const normalizePhone = (raw) => {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^\+998\d{9}$/.test(digits)) return digits;
  if (/^998\d{9}$/.test(digits)) return `+${digits}`;
  return '';
};

const validateEmail = (raw) => {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim().toLowerCase();
  if (clean.length > 100) return '';
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(clean)) return '';
  return clean;
};

const sanitizeText = (raw, maxLen = 150) => {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
};

// Online session tracker
const updateOnlineSession = async (userId) => {
  try {
    if (process.env.DATABASE_URL) {
      await run(
        `INSERT INTO online_sessions (user_id, last_seen) VALUES (?, NOW()) ON CONFLICT (user_id) DO UPDATE SET last_seen = NOW()`,
        [userId]
      );
    } else {
      await run(
        `INSERT OR REPLACE INTO online_sessions (user_id, last_seen) VALUES (?, strftime('%s','now'))`,
        [userId]
      );
    }
  } catch (e) { /* silent */ }
};

// ============================================================
// AUTH MIDDLEWARE
// ============================================================
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Avtorizatsiyadan o\'tilmagan' });
  }
  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    if (!decoded || typeof decoded.id !== 'number') {
      return res.status(401).json({ error: 'Yaroqsiz token' });
    }
    const user = await get('SELECT * FROM users WHERE id = ?', [decoded.id]);
    if (!user) return res.status(401).json({ error: 'Foydalanuvchi topilmadi' });
    if (user.is_blocked) return res.status(403).json({ error: 'Hisobingiz bloklangan' });
    req.user = user;
    updateOnlineSession(user.id);
    next();
  } catch {
    return res.status(401).json({ error: 'Yaroqsiz yoki muddati tugagan token' });
  }
};

const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
      if (decoded && typeof decoded.id === 'number') {
        const user = await get('SELECT * FROM users WHERE id = ?', [decoded.id]);
        if (user && !user.is_blocked) {
          req.user = user;
          updateOnlineSession(user.id);
        }
      }
    } catch { /* silent */ }
  }
  next();
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Ruxsat yo\'q' });
  }
  next();
};

// ============================================================
// AUTH ROUTES
// ============================================================

// Send OTP
app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const ip = req.ip || 'unknown';
    const ipRl = checkRateLimit(`otp-ip:${ip}`, 8, 10 * 60 * 1000);
    if (!ipRl.allowed) {
      return res.status(429).json({ error: `Juda ko'p urinish. ${Math.ceil(ipRl.retryAfterSec / 60)} daqiqadan keyin urinib ko'ring.` });
    }

    const { full_name, phone, email, role, is_login } = req.body;
    const cleanPhone = normalizePhone(phone);
    const cleanEmail = validateEmail(email);

    if (!cleanPhone) {
      return res.status(400).json({ error: 'Telefon raqamni to\'liq kiriting: +998 XX XXX XX XX' });
    }
    if (!cleanEmail) {
      return res.status(400).json({ error: 'To\'g\'ri Gmail manzilini kiriting' });
    }

    const targetRl = checkRateLimit(`otp-target:${cleanPhone}:${cleanEmail}`, 3, 5 * 60 * 1000);
    if (!targetRl.allowed) {
      return res.status(429).json({ error: `Kod allaqachon yuborilgan. ${targetRl.retryAfterSec} soniyadan keyin qayta urining.` });
    }

    const existingUser = await get('SELECT * FROM users WHERE phone = ?', [cleanPhone]);

    if (!is_login && existingUser) {
      return res.status(400).json({
        error: 'Bu telefon raqam allaqachon ro\'yxatdan o\'tgan. Iltimos, "Kirish" bo\'limidan foydalaning.',
        is_registered: true,
      });
    }

    if (!is_login) {
      const existingEmail = await get('SELECT * FROM users WHERE LOWER(email) = ?', [cleanEmail]);
      if (existingEmail) {
        return res.status(400).json({
          error: 'Bu Gmail manzil allaqachon boshqa hisobga ulangan! Bitta Gmail bilan faqat bitta hisob ochish mumkin.',
          is_registered: true,
        });
      }
    }

    if (is_login && !existingUser) {
      return res.status(400).json({
        error: 'Bu raqam bilan ro\'yxatdan o\'tilgan akkaunt topilmadi. Avval ro\'yxatdan o\'ting.',
        not_registered: true,
      });
    }

    if (is_login && existingUser) {
      if (existingUser.email.toLowerCase() !== cleanEmail) {
        return res.status(400).json({
          error: 'Ushbu telefon raqamiga bu Gmail manzil bog\'lanmagan! Ro\'yxatdan o\'tgan asl Gmail manzilingizni kiriting.',
        });
      }
      if (existingUser.is_blocked) {
        return res.status(403).json({ error: 'Hisobingiz bloklangan' });
      }
    }

    // Ro'yxatdan o'tishda faqat 'carrier' yoki 'broker' ruxsat etiladi (hech qachon 'admin' emas!)
    const safeRole = role === 'broker' ? 'broker' : 'carrier';
    const targetName = is_login && existingUser
      ? existingUser.full_name
      : (sanitizeText(full_name, 80) || 'Foydalanuvchi');
    const targetRole = is_login && existingUser ? existingUser.role : safeRole;

    if (!is_login && targetName.length < 2) {
      return res.status(400).json({ error: 'Ism va familiyangizni to\'liq kiriting' });
    }

    // Eski ishlatilmagan OTP kodlarni bekor qilish
    await run('UPDATE otp_codes SET is_used = 1 WHERE phone = ? AND is_used = 0', [cleanPhone]);

    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000;

    await run(
      'INSERT INTO otp_codes (email, phone, code, role, full_name, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      [cleanEmail, cleanPhone, code, targetRole, targetName, expiresAt]
    );

    const emailRes = await sendOtpEmail(cleanEmail, code, targetName);
    if (!emailRes.success) {
      return res.status(500).json({
        error: 'Gmailga tasdiqlash kodini yuborib bo\'lmadi. Keyinroq urinib ko\'ring.',
      });
    }

    res.json({
      success: true,
      message: `Tasdiqlash kodi ${cleanEmail} manziliga yuborildi`,
    });
  } catch (err) {
    console.error('send-otp error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Verify OTP (brute-force himoyasi bilan)
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { phone, code } = req.body;
    const cleanPhone = normalizePhone(phone);
    const cleanCode = typeof code === 'string' ? code.trim() : '';

    if (!cleanPhone || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Telefon va 6 xonali kodni to\'g\'ri kiriting' });
    }

    const verifyRl = checkRateLimit(`verify:${cleanPhone}`, 5, 10 * 60 * 1000);
    if (!verifyRl.allowed) {
      // 5 marta xato kiritilsa faol kodlarni o'chiramiz
      await run('UPDATE otp_codes SET is_used = 1 WHERE phone = ? AND is_used = 0', [cleanPhone]);
      return res.status(429).json({ error: 'Juda ko\'p noto\'g\'ri urinish. Yangi kod so\'rang.' });
    }

    const otpRecord = await get(
      'SELECT * FROM otp_codes WHERE phone = ? AND code = ? AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1',
      [cleanPhone, cleanCode, Date.now()]
    );

    if (!otpRecord) {
      return res.status(400).json({ error: 'Kod noto\'g\'ri yoki muddati tugagan. Qayta yuborish tugmasini bosing.' });
    }

    await run('UPDATE otp_codes SET is_used = 1 WHERE id = ?', [otpRecord.id]);

    let user = await get('SELECT * FROM users WHERE phone = ?', [cleanPhone]);

    if (!user) {
      const existingEmail = await get('SELECT * FROM users WHERE LOWER(email) = ?', [otpRecord.email.toLowerCase()]);
      if (existingEmail) {
        return res.status(400).json({
          error: 'Bu Gmail manzil allaqachon boshqa hisobga ulangan! Bitta Gmail bilan faqat bitta hisob ochish mumkin.',
        });
      }
      const safeRole = otpRecord.role === 'broker' ? 'broker' : 'carrier';
      try {
        const result = await run(
          'INSERT INTO users (full_name, phone, email, role, is_verified) VALUES (?, ?, ?, ?, ?)',
          [otpRecord.full_name, cleanPhone, otpRecord.email, safeRole, 1]
        );
        user = await get('SELECT * FROM users WHERE id = ?', [result.id]);
      } catch (dbErr) {
        return res.status(400).json({
          error: 'Bu telefon raqam yoki Gmail allaqachon ro\'yxatdan o\'tgan.',
        });
      }
    } else {
      if (user.is_blocked) {
        return res.status(403).json({ error: 'Hisobingiz bloklangan' });
      }
      await run('UPDATE users SET is_verified = 1 WHERE id = ?', [user.id]);
      user = await get('SELECT * FROM users WHERE id = ?', [user.id]);
    }

    // Muvaffaqiyatli kirilganda limitni tozalaymiz
    rateBuckets.delete(`verify:${cleanPhone}`);
    updateOnlineSession(user.id);

    const token = jwt.sign(
      { id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('verify-otp error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Admin parolini tekshirish (avval bazadagi hash, bo'lmasa .env ADMIN_SECRET)
const verifyAdminPassword = async (plain) => {
  const row = await get('SELECT value FROM settings WHERE key = ?', ['admin_password_hash']);
  if (row && row.value && row.value.includes(':')) {
    const [salt, storedHex] = row.value.split(':');
    const derived = crypto.scryptSync(plain, salt, 64);
    const stored = Buffer.from(storedHex, 'hex');
    return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
  }
  const bufA = Buffer.from(plain);
  const bufB = Buffer.from(ADMIN_SECRET);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

// Admin Login
app.post('/api/auth/admin-login', async (req, res) => {
  try {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const attempts = adminLoginAttempts.get(ip) || { count: 0, lockedUntil: 0 };

    if (attempts.lockedUntil > now) {
      const remaining = Math.ceil((attempts.lockedUntil - now) / 60000);
      return res.status(429).json({ error: `Juda ko'p urinish. ${remaining} daqiqadan keyin qayta urining.` });
    }

    const { password } = req.body;
    if (typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Parol kiritilmagan' });
    }

    const isValid = await verifyAdminPassword(password);

    if (!isValid) {
      attempts.count += 1;
      if (attempts.count >= MAX_ADMIN_ATTEMPTS) {
        attempts.lockedUntil = now + LOCKOUT_MS;
        attempts.count = 0;
      }
      adminLoginAttempts.set(ip, attempts);
      return res.status(401).json({ error: 'Parol noto\'g\'ri' });
    }

    adminLoginAttempts.delete(ip);

    const admin = await get('SELECT * FROM users WHERE role = \'admin\' LIMIT 1');
    if (!admin) return res.status(500).json({ error: 'Admin akkaunt topilmadi' });

    const token = jwt.sign({ id: admin.id, role: 'admin' }, JWT_SECRET, { expiresIn: '12h' });
    res.json({
      success: true,
      token,
      user: { id: admin.id, full_name: admin.full_name, role: 'admin', phone: admin.phone, email: admin.email },
    });
  } catch (err) {
    console.error('admin-login error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Get current user
app.get('/api/auth/me', authenticate, async (req, res) => {
  res.json({
    id: req.user.id,
    full_name: req.user.full_name,
    phone: req.user.phone,
    email: req.user.email,
    role: req.user.role,
  });
});

// ============================================================
// ORDERS ROUTES
// ============================================================

// Get orders list (real phone NEVER leaked to non-owners!)
app.get('/api/orders', optionalAuth, async (req, res) => {
  try {
    const { status = 'active', from_region, to_region, body_type, my_only } = req.query;

    let sql = `SELECT * FROM orders WHERE 1=1`;
    const params = [];

    if (status && status !== 'all') {
      sql += ` AND status = ?`;
      params.push(status);
    }
    if (from_region) { sql += ` AND from_region = ?`; params.push(from_region); }
    if (to_region) { sql += ` AND to_region = ?`; params.push(to_region); }
    if (body_type && body_type !== 'Barchasi') { sql += ` AND body_type = ?`; params.push(body_type); }
    if (my_only === 'true' && req.user) { sql += ` AND broker_id = ?`; params.push(req.user.id); }

    sql += ` ORDER BY created_at DESC`;

    const orders = await query(sql, params);

    const result = orders.map(o => {
      if (req.user && (req.user.id === o.broker_id || req.user.role === 'admin')) {
        return { ...o, phone_masked: false };
      }
      const phone = o.contact_phone || '';
      const masked = phone.length > 6
        ? phone.slice(0, Math.min(7, phone.length)) + ' *** ' + phone.slice(-2)
        : '*** ****';
      return { ...o, contact_phone: masked, phone_masked: true };
    });

    res.json(result);
  } catch (err) {
    console.error('orders list error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Reveal phone (faqat tizimga kirgan haydovchi yoki admin uchun)
app.get('/api/orders/:id/phone', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    }
    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    if (req.user.role !== 'carrier' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Faqat haydovchilar raqamni ko\'ra oladi' });
    }

    res.json({ contact_phone: order.contact_phone });
  } catch (err) {
    console.error('reveal phone error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Create order (broker only)
app.post('/api/orders', authenticate, async (req, res) => {
  try {
    if (req.user.role !== 'broker') {
      return res.status(403).json({ error: 'Faqat brokerlar e\'lon qo\'sha oladi' });
    }

    const from_region = sanitizeText(req.body.from_region, 60);
    const from_district = sanitizeText(req.body.from_district, 60);
    const to_region = sanitizeText(req.body.to_region, 60);
    const to_district = sanitizeText(req.body.to_district, 60);
    const cargo_title = sanitizeText(req.body.cargo_title, 150);
    const cargo_weight = sanitizeText(req.body.cargo_weight, 40);
    const body_type = sanitizeText(req.body.body_type, 40);
    const price = sanitizeText(req.body.price, 60);
    const contact_phone = sanitizeText(req.body.contact_phone, 30);
    const notes = sanitizeText(req.body.notes, 500);

    if (!from_region || !to_region || !cargo_title || !cargo_weight || !body_type || !price || !contact_phone) {
      return res.status(400).json({ error: 'Barcha majburiy maydonlarni to\'ldiring' });
    }

    const result = await run(
      `INSERT INTO orders (broker_id, broker_name, from_region, from_district, to_region, to_district, cargo_title, cargo_weight, body_type, price, contact_phone, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [req.user.id, req.user.full_name, from_region, from_district, to_region, to_district, cargo_title, cargo_weight, body_type, price, contact_phone, notes]
    );

    res.json({ success: true, id: result.id });
  } catch (err) {
    console.error('create order error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Update order status
app.patch('/api/orders/:id/status', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    }
    const { status } = req.body;
    if (!['active', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'Noto\'g\'ri holat' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    await run('UPDATE orders SET status = ? WHERE id = ?', [status, orderId]);
    res.json({ success: true, status });
  } catch (err) {
    console.error('update status error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Delete order
app.delete('/api/orders/:id', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    }
    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    await run('DELETE FROM orders WHERE id = ?', [orderId]);
    res.json({ success: true });
  } catch (err) {
    console.error('delete order error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// SETTINGS
// ============================================================
app.get('/api/settings', async (req, res) => {
  try {
    const rows = await query('SELECT key, value FROM settings');
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// ADMIN ROUTES
// ============================================================
app.get('/api/admin/stats', authenticate, requireAdmin, async (req, res) => {
  try {
    const totalUsers = await get('SELECT COUNT(*) as cnt FROM users WHERE role != \'admin\'');
    const totalBrokers = await get('SELECT COUNT(*) as cnt FROM users WHERE role = \'broker\'');
    const totalCarriers = await get('SELECT COUNT(*) as cnt FROM users WHERE role = \'carrier\'');
    const totalOrders = await get('SELECT COUNT(*) as cnt FROM orders');
    const activeOrders = await get('SELECT COUNT(*) as cnt FROM orders WHERE status = \'active\'');

    let onlineCnt;
    if (process.env.DATABASE_URL) {
      onlineCnt = await get(`SELECT COUNT(*) as cnt FROM online_sessions WHERE last_seen > NOW() - INTERVAL '10 minutes'`);
    } else {
      onlineCnt = await get(`SELECT COUNT(*) as cnt FROM online_sessions WHERE last_seen > strftime('%s','now') - 600`);
    }

    res.json({
      total_users: totalUsers?.cnt || 0,
      total_brokers: totalBrokers?.cnt || 0,
      total_carriers: totalCarriers?.cnt || 0,
      total_orders: totalOrders?.cnt || 0,
      active_orders: activeOrders?.cnt || 0,
      online_now: onlineCnt?.cnt || 0,
    });
  } catch (err) {
    console.error('admin stats error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/admin/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const users = await query('SELECT id, full_name, phone, email, role, is_verified, is_blocked, created_at FROM users ORDER BY created_at DESC');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.patch('/api/admin/users/:id/block', authenticate, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    const { is_blocked } = req.body;
    await run('UPDATE users SET is_blocked = ? WHERE id = ? AND role != \'admin\'', [is_blocked ? 1 : 0, userId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.delete('/api/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    await run('DELETE FROM users WHERE id = ? AND role != \'admin\'', [userId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.delete('/api/admin/orders/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    await run('DELETE FROM orders WHERE id = ?', [orderId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.put('/api/admin/settings', authenticate, requireAdmin, async (req, res) => {
  try {
    const support_phone = sanitizeText(req.body.support_phone, 30);
    if (support_phone) {
      await run(
        process.env.DATABASE_URL
          ? 'INSERT INTO settings (key, value) VALUES (\'support_phone\', ?) ON CONFLICT (key) DO UPDATE SET value = ?'
          : 'INSERT OR REPLACE INTO settings (key, value) VALUES (\'support_phone\', ?)',
        process.env.DATABASE_URL ? [support_phone, support_phone] : [support_phone]
      );
    }
    res.json({ success: true, message: 'Sozlamalar yangilandi' });
  } catch (err) {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Faqat Admin: sayt ichidan parolni o'zgartirish (scrypt hash bilan bazada saqlanadi)
app.put('/api/admin/change-password', authenticate, requireAdmin, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    if (typeof current_password !== 'string' || typeof new_password !== 'string') {
      return res.status(400).json({ error: 'Parollar to\'g\'ri kiritilmagan' });
    }
    if (new_password.length < 8 || new_password.length > 100) {
      return res.status(400).json({ error: 'Yangi parol kamida 8 ta belgidan iborat bo\'lishi kerak' });
    }

    const isValid = await verifyAdminPassword(current_password);
    if (!isValid) {
      return res.status(401).json({ error: 'Joriy admin paroli noto\'g\'ri' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(new_password, salt, 64).toString('hex');
    const stored = `${salt}:${hash}`;

    await run(
      process.env.DATABASE_URL
        ? 'INSERT INTO settings (key, value) VALUES (\'admin_password_hash\', ?) ON CONFLICT (key) DO UPDATE SET value = ?'
        : 'INSERT OR REPLACE INTO settings (key, value) VALUES (\'admin_password_hash\', ?)',
      process.env.DATABASE_URL ? [stored, stored] : [stored]
    );

    res.json({ success: true, message: 'Admin paroli muvaffaqiyatli o\'zgartirildi!' });
  } catch (err) {
    console.error('change-password error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, status: 'alive', time: new Date().toISOString() });
});

// ============================================================
// FRONTEND
// ============================================================
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/(.*)/, (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const start = async () => {
  await initDB();
  app.listen(PORT, () => {
    console.log(`\n🚛 IsuzuGo server: http://localhost:${PORT}`);
    console.log(`🔐 Admin paroli: .env → ADMIN_SECRET\n`);
  });
};

start();
