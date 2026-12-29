const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
require('dotenv').config();

const { query, run, get, transaction, initDB } = require('./db');
const { sendOtpEmail } = require('./mailer');
const {
  isTelegramConfigured,
  isGatewayConfigured,
  sendViaTelegramGateway,
  BOT_USERNAME,
  WEBHOOK_SECRET,
  handleTelegramUpdate,
  sendDirectOtpToChat,
  getVerifiedChatIdForPhone,
  startTelegramPolling,
} = require('./telegram');

const app = express();
const PORT = process.env.PORT || 5000;

// XAVFSIZLIK: JWT_SECRET .env dan majburiy o'qiladi (random fallback yo'q!)
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('\n❌ XATO: .env faylida JWT_SECRET ko\'rsatilmagan yoki juda qisqa (kamida 32 belgi)! Server to\'xtatildi.');
  process.exit(1);
}

// TRUST_PROXY: default false; Nginx/Render ortida .env da TRUST_PROXY=1 qilinadi
const rawTrustProxy = process.env.TRUST_PROXY;
let trustProxyValue = false;
if (rawTrustProxy === 'true') trustProxyValue = true;
else if (rawTrustProxy && /^\d+$/.test(rawTrustProxy.trim())) trustProxyValue = parseInt(rawTrustProxy.trim(), 10);
app.set('trust proxy', trustProxyValue);
app.disable('x-powered-by');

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
app.use(express.json({ limit: '4mb' })); // doc_image base64 uchun 4mb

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

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (v.resetAt <= now) rateBuckets.delete(k);
  }
}, 15 * 60 * 1000).unref();

app.use('/api', (req, res, next) => {
  const ip = req.ip || 'unknown';
  const rl = checkRateLimit(`api:${ip}`, 150, 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: `Juda ko'p so'rov. ${rl.retryAfterSec} soniyadan keyin urinib ko'ring.` });
  }
  next();
});

const adminLoginAttempts = new Map();
const MAX_ADMIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

// ============================================================
// INPUT VALIDATION & SANITIZATION
// ============================================================
const PHONE_RULES = {
  '+998': /^\+998\d{9}$/,
  '+7': /^\+7\d{10}$/,
  '+996': /^\+996\d{9}$/,
  '+992': /^\+992\d{9}$/,
  '+993': /^\+993\d{8}$/,
  '+90': /^\+90\d{10}$/,
  '+86': /^\+86\d{11}$/,
  '+971': /^\+971\d{9}$/,
  '+98': /^\+98\d{10}$/,
  '+994': /^\+994\d{9}$/,
  '+995': /^\+995\d{9}$/,
  '+375': /^\+375\d{9}$/,
  '+49': /^\+49\d{10,11}$/,
};

const normalizePhone = (raw, expectedPhoneCode = '') => {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '';

  if (!digits.startsWith('+')) {
    if (expectedPhoneCode && expectedPhoneCode.startsWith('+')) {
      const codeDigits = expectedPhoneCode.slice(1);
      digits = digits.startsWith(codeDigits) ? `+${digits}` : `${expectedPhoneCode}${digits}`;
    } else if (/^998\d{9}$/.test(digits)) {
      digits = `+${digits}`;
    } else {
      digits = `+${digits}`;
    }
  }

  if (expectedPhoneCode && PHONE_RULES[expectedPhoneCode]) {
    return PHONE_RULES[expectedPhoneCode].test(digits) ? digits : '';
  }

  for (const regex of Object.values(PHONE_RULES)) {
    if (regex.test(digits)) return digits;
  }

  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : '';
};

const validateEmail = (raw) => {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim().toLowerCase();
  if (!clean) return '';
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

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
};

const verifyPasswordHash = (password, storedHash) => {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
};

const verifyTelegramWidgetData = (authData) => {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
  if (!botToken || !authData || !authData.hash || !authData.id || !authData.auth_date) {
    return false;
  }
  const authAgeSec = Math.floor(Date.now() / 1000) - Number(authData.auth_date);
  if (!Number.isFinite(authAgeSec) || authAgeSec > 86400 || authAgeSec < -300) {
    return false;
  }
  const checkArr = Object.keys(authData)
    .filter((k) => k !== 'hash' && authData[k] !== undefined && authData[k] !== null && authData[k] !== '')
    .sort()
    .map((k) => `${k}=${authData[k]}`);
  const dataCheckString = checkArr.join('\n');
  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(String(authData.hash), 'hex'));
  } catch {
    return false;
  }
};

const formatUserPublic = (u) => ({
  id: u.id,
  full_name: u.full_name,
  phone: u.phone,
  email: u.email || '',
  role: u.role,
  ownership_type: u.ownership_type || 'owner',
  truck_model: u.truck_model || '',
  truck_plate: u.truck_plate || '',
  truck_capacity: u.truck_capacity || '',
  truck_dimensions: u.truck_dimensions || '',
  insurance_info: u.insurance_info || '',
  license_info: u.license_info || '',
  doc_status: u.doc_status || 'none',
  doc_info: u.doc_info || '',
  rating_avg: Number(u.rating_avg || 0),
  rating_count: Number(u.rating_count || 0),
});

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
// AUTH ROUTES (Gmail + Telegram OTP)
// ============================================================
app.get('/api/auth/channels', (req, res) => {
  res.json({
    gmail: true,
    telegram: isTelegramConfigured(),
    telegram_bot: BOT_USERNAME || null,
  });
});

app.post('/api/telegram/webhook', async (req, res) => {
  const tokenHeader = req.headers['x-telegram-bot-api-secret-token'];
  if (WEBHOOK_SECRET && tokenHeader !== WEBHOOK_SECRET) {
    return res.status(403).json({ ok: false });
  }
  res.json({ ok: true });
  handleTelegramUpdate(req.body).catch((e) => console.error('[TG WEBHOOK ERROR]', e.message));
});

app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const ip = req.ip || 'unknown';
    const ipRl = checkRateLimit(`otp-ip:${ip}`, 10, 10 * 60 * 1000);
    if (!ipRl.allowed) {
      return res.status(429).json({ error: `Juda ko'p urinish. ${Math.ceil(ipRl.retryAfterSec / 60)} daqiqadan keyin urining.` });
    }

    const { full_name, phone, phone_code, email, role, is_login, channel = 'gmail' } = req.body;
    const cleanPhone = normalizePhone(phone, phone_code || '');
    const cleanEmail = validateEmail(email || '');
    const useTelegram = channel === 'telegram';

    if (!cleanPhone) {
      return res.status(400).json({ error: 'Telefon raqamini tanlangan davlat formatida to\'g\'ri kiriting (masalan: +998 90 123 45 67)' });
    }
    if (!useTelegram && !cleanEmail) {
      return res.status(400).json({ error: 'To\'g\'ri Gmail manzilini kiriting' });
    }
    if (useTelegram && !isTelegramConfigured()) {
      return res.status(400).json({ error: 'Telegram bot hali sozlanmagan. Hozircha Gmail orqali kiring.' });
    }

    const targetRl = checkRateLimit(`otp-target:${cleanPhone}`, 4, 5 * 60 * 1000);
    if (!targetRl.allowed) {
      return res.status(429).json({ error: `Kod allaqachon yuborilgan. ${targetRl.retryAfterSec} soniyadan keyin qayta urining.` });
    }

    const existingUser = await get('SELECT * FROM users WHERE phone = ?', [cleanPhone]);

    // 2-marta ro'yxatdan o'tishga urinsa — tasdiqlash oynasiga o'tkazmay darhol Kirishga yo'naltiramiz
    if (!is_login && existingUser) {
      return res.status(400).json({
        error: 'Bu telefon raqam allaqachon ro\'yxatdan o\'tgan! Iltimos, "Kirish" bo\'limidan kiring.',
      });
    }

    let canProceed = true;

    if (!is_login && cleanEmail) {
      const existingEmail = await get('SELECT * FROM users WHERE LOWER(email) = ?', [cleanEmail]);
      if (existingEmail) {
        return res.status(400).json({
          error: 'Bu Gmail manzil allaqachon boshqa hisobga ulangan!',
        });
      }
    }

    if (is_login && !existingUser) {
      canProceed = false;
    }

    if (canProceed && is_login && existingUser) {
      if (existingUser.is_blocked) {
        canProceed = false;
      } else if (!useTelegram && (!existingUser.email || existingUser.email.toLowerCase() !== cleanEmail)) {
        canProceed = false;
      }
    }

    const safeRole = role === 'broker' ? 'broker' : 'carrier';
    const targetName = is_login && existingUser
      ? existingUser.full_name
      : sanitizeText(full_name, 80);
    const targetRole = is_login && existingUser ? existingUser.role : safeRole;

    if (!is_login && targetName.length < 2) {
      return res.status(400).json({ error: 'Ism va familiyangizni to\'liq kiriting' });
    }

    const neutralMsg = 'So\'rov qabul qilindi. Agar ma\'lumotlar to\'g\'ri bo\'lsa, tasdiqlash kodi yuborildi.';

    if (canProceed) {
      await run('UPDATE otp_codes SET is_used = 1 WHERE phone = ? AND is_used = 0', [cleanPhone]);

      const code = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 5 * 60 * 1000;

      // 1) Telegram Gateway ulangan bo'lsa -> START siz to'g'ridan-to'g'ri Telegram "Verification Codes" ga yuboramiz!
      if (useTelegram && isGatewayConfigured()) {
        const gwRes = await sendViaTelegramGateway(cleanPhone, code);
        if (gwRes.ok) {
          await run(
            'INSERT INTO otp_codes (email, phone, code, role, full_name, expires_at, tg_sent) VALUES (?, ?, ?, ?, ?, ?, 1)',
            [`tg-gateway:${cleanPhone}`, cleanPhone, code, targetRole, targetName || 'Foydalanuvchi', expiresAt]
          );
          return res.json({
            success: true,
            channel: 'telegram',
            sent_direct: true,
            gateway: true,
            message: 'Tasdiqlash kodi Telegramingizga to‘g‘ridan-to‘g‘ri yuborildi!',
          });
        }
      }

      const verifiedTgChatId = useTelegram
        ? (existingUser?.telegram_chat_id || await getVerifiedChatIdForPhone(cleanPhone))
        : '';

      const otpInsert = await run(
        'INSERT INTO otp_codes (email, phone, code, role, full_name, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        [verifiedTgChatId ? `tg:${verifiedTgChatId}` : (cleanEmail || ''), cleanPhone, code, targetRole, targetName || 'Foydalanuvchi', expiresAt]
      );

      // 2) Agar foydalanuvchi avval botda START + raqamini tasdiqlagan bo'lsa -> to'g'ridan-to'g'ri kod yuboramiz!
      if (useTelegram && verifiedTgChatId) {
        const sentDirect = await sendDirectOtpToChat(verifiedTgChatId, otpInsert.id, code);
        if (sentDirect) {
          return res.json({
            success: true,
            channel: 'telegram',
            sent_direct: true,
            message: 'Tasdiqlash kodi Telegramingizga to‘g‘ridan-to‘g‘ri yuborildi!',
          });
        }
      }

      if (!useTelegram) {
        const emailRes = await sendOtpEmail(cleanEmail, code, targetName);
        if (!emailRes.success) {
          console.error('sendOtpEmail failed:', emailRes.error);
        }
      }
    }

    if (useTelegram) {
      const phoneDigits = cleanPhone.replace('+', '');
      const botUrl = `https://t.me/${BOT_USERNAME}?start=otp_${phoneDigits}`;
      return res.json({
        success: true,
        channel: 'telegram',
        sent_direct: false,
        telegram_bot_url: botUrl,
        message: neutralMsg,
      });
    }

    res.json({
      success: true,
      channel: 'gmail',
      message: neutralMsg,
    });
  } catch (err) {
    console.error('send-otp error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { phone, phone_code, code, remember_me = true } = req.body;
    const cleanPhone = normalizePhone(phone, phone_code || '');
    const cleanCode = typeof code === 'string' ? code.trim() : '';

    if (!cleanPhone || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Telefon va 6 xonali kodni to\'g\'ri kiriting' });
    }

    const verifyRl = checkRateLimit(`verify:${cleanPhone}`, 5, 10 * 60 * 1000);
    if (!verifyRl.allowed) {
      await run('UPDATE otp_codes SET is_used = 1 WHERE phone = ? AND is_used = 0', [cleanPhone]);
      return res.status(429).json({ error: 'Juda ko\'p noto\'g\'ri urinish. Yangi kod so\'rang.' });
    }

    const otpRecord = await get(
      'SELECT * FROM otp_codes WHERE phone = ? AND code = ? AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1',
      [cleanPhone, cleanCode, Date.now()]
    );

    if (!otpRecord) {
      return res.status(400).json({ error: 'Kod noto\'g\'ri yoki muddati tugagan.' });
    }

    // Agar OTP uchun na Gmail, na tasdiqlangan Telegram kontakt (tg:...) bo'lsa — ruxsat bermaymiz!
    if (!otpRecord.email) {
      return res.status(400).json({
        error: 'Avval Telegram botda «📱 Telefon raqamimni tasdiqlash» tugmasini bosib haqiqiy raqamingizni tasdiqlang!',
      });
    }

    await run('UPDATE otp_codes SET is_used = 1 WHERE id = ?', [otpRecord.id]);

    let user = await get('SELECT * FROM users WHERE phone = ?', [cleanPhone]);

    if (!user) {
      const isTgOtp = typeof otpRecord.email === 'string' && (otpRecord.email.startsWith('tg:') || otpRecord.email.startsWith('tg-gateway:'));
      const tgChatId = otpRecord.email.startsWith('tg:') ? otpRecord.email.slice(3) : '';
      const realEmail = isTgOtp ? '' : (otpRecord.email || '');

      if (realEmail) {
        const existingEmail = await get('SELECT * FROM users WHERE LOWER(email) = ?', [realEmail.toLowerCase()]);
        if (existingEmail) {
          return res.status(400).json({
            error: 'Bu Gmail manzil allaqachon boshqa hisobga ulangan!',
          });
        }
      }
      const safeRole = otpRecord.role === 'broker' ? 'broker' : 'carrier';
      try {
        const result = await run(
          'INSERT INTO users (full_name, phone, email, role, is_verified, telegram_chat_id) VALUES (?, ?, ?, ?, ?, ?)',
          [otpRecord.full_name, cleanPhone, realEmail, safeRole, 1, tgChatId]
        );
        user = await get('SELECT * FROM users WHERE id = ?', [result.id]);
      } catch {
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

    rateBuckets.delete(`verify:${cleanPhone}`);
    updateOnlineSession(user.id);

    const token = jwt.sign(
      { id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: remember_me ? '30d' : '12h' }
    );

    res.json({
      success: true,
      token,
      user: formatUserPublic(user),
    });
  } catch (err) {
    console.error('verify-otp error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Admin parol tekshirish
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

app.post('/api/auth/register-password', async (req, res) => {
  try {
    const ip = req.ip || 'unknown';
    const rl = checkRateLimit(`reg-pass:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ error: `Juda ko'p urinish. ${Math.ceil(rl.retryAfterSec / 60)} daqiqadan keyin urining.` });
    }

    const { full_name, phone, phone_code, role, password, remember_me = true } = req.body;
    const cleanName = sanitizeText(full_name, 80);
    const cleanPhone = normalizePhone(phone, phone_code || '');
    const cleanPass = typeof password === 'string' ? password.trim() : '';

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Ism va familiyangizni to\'liq kiriting' });
    }
    if (!cleanPhone) {
      return res.status(400).json({ error: 'Telefon raqamini tanlangan davlat formatida to\'g\'ri kiriting' });
    }
    if (cleanPass.length < 4 || cleanPass.length > 64) {
      return res.status(400).json({ error: 'Parol kamida 4 ta belgidan iborat bo\'lishi kerak' });
    }

    const existing = await get('SELECT id FROM users WHERE phone = ?', [cleanPhone]);
    if (existing) {
      return res.status(400).json({ error: 'Bu telefon raqam allaqachon ro\'yxatdan o\'tgan! "Kirish" bo\'limidan kiring.' });
    }

    const safeRole = role === 'broker' ? 'broker' : 'carrier';
    const passHash = hashPassword(cleanPass);

    const ins = await run(
      `INSERT INTO users (full_name, phone, email, role, is_verified, password_hash) VALUES (?, ?, '', ?, 1, ?)`,
      [cleanName, cleanPhone, safeRole, passHash]
    );

    const user = await get('SELECT * FROM users WHERE id = ?', [ins.id]);
    const token = jwt.sign(
      { id: user.id, role: user.role, phone: user.phone },
      JWT_SECRET,
      { expiresIn: remember_me ? '30d' : '24h' }
    );

    res.json({ success: true, token, user: formatUserPublic(user) });
  } catch (err) {
    console.error('register-password error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/auth/login-password', async (req, res) => {
  try {
    const { phone, phone_code, password, remember_me = true } = req.body;
    const cleanPhone = normalizePhone(phone, phone_code || '');
    const cleanPass = typeof password === 'string' ? password.trim() : '';

    if (!cleanPhone || !cleanPass) {
      return res.status(400).json({ error: 'Telefon raqam va parolni kiriting' });
    }

    const rl = checkRateLimit(`login-pass:${cleanPhone}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ error: `Juda ko'p noto'g'ri urinish. ${Math.ceil(rl.retryAfterSec / 60)} daqiqadan keyin urining.` });
    }

    const user = await get('SELECT * FROM users WHERE phone = ?', [cleanPhone]);
    if (!user || !user.password_hash || !verifyPasswordHash(cleanPass, user.password_hash)) {
      return res.status(401).json({ error: 'Telefon raqam yoki parol noto\'g\'ri (yoki parol o\'rnatilmagan)' });
    }
    if (user.is_blocked) {
      return res.status(403).json({ error: 'Sizning hisobingiz bloklangan. Administratorga murojaat qiling.' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, phone: user.phone },
      JWT_SECRET,
      { expiresIn: remember_me ? '30d' : '24h' }
    );

    res.json({ success: true, token, user: formatUserPublic(user) });
  } catch (err) {
    console.error('login-password error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/auth/telegram-widget', async (req, res) => {
  try {
    const { tg_user, phone, phone_code, role, full_name, remember_me = true } = req.body;
    if (!verifyTelegramWidgetData(tg_user)) {
      return res.status(401).json({ error: 'Telegram tasdiqlash ma\'lumotlari noto\'g\'ri yoki eskirgan' });
    }

    const tgId = String(tg_user.id);
    let user = await get('SELECT * FROM users WHERE telegram_chat_id = ?', [tgId]);

    if (user) {
      if (user.is_blocked) {
        return res.status(403).json({ error: 'Sizning hisobingiz bloklangan.' });
      }
      const token = jwt.sign(
        { id: user.id, role: user.role, phone: user.phone },
        JWT_SECRET,
        { expiresIn: remember_me ? '30d' : '24h' }
      );
      return res.json({ success: true, token, user: formatUserPublic(user) });
    }

    // Agar yangi Telegram foydalanuvchisi hali telefon raqamini kiritmagan bo'lsa -> 1 qadamda so'raymiz
    const cleanPhone = normalizePhone(phone || '', phone_code || '');
    if (!cleanPhone) {
      const tgName = sanitizeText(
        [tg_user.first_name, tg_user.last_name].filter(Boolean).join(' ') || tg_user.username || '',
        80
      );
      return res.json({
        success: true,
        needs_registration: true,
        tg_name: tgName,
      });
    }

    const existingByPhone = await get('SELECT * FROM users WHERE phone = ?', [cleanPhone]);
    if (existingByPhone) {
      if (existingByPhone.is_blocked) {
        return res.status(403).json({ error: 'Sizning hisobingiz bloklangan.' });
      }
      await run('UPDATE users SET telegram_chat_id = ?, is_verified = 1 WHERE id = ?', [tgId, existingByPhone.id]);
      user = await get('SELECT * FROM users WHERE id = ?', [existingByPhone.id]);
    } else {
      const safeRole = role === 'broker' ? 'broker' : 'carrier';
      const targetName = sanitizeText(
        full_name || [tg_user.first_name, tg_user.last_name].filter(Boolean).join(' ') || 'Foydalanuvchi',
        80
      );
      const ins = await run(
        `INSERT INTO users (full_name, phone, email, role, is_verified, telegram_chat_id) VALUES (?, ?, '', ?, 1, ?)`,
        [targetName, cleanPhone, safeRole, tgId]
      );
      user = await get('SELECT * FROM users WHERE id = ?', [ins.id]);
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, phone: user.phone },
      JWT_SECRET,
      { expiresIn: remember_me ? '30d' : '24h' }
    );
    res.json({ success: true, token, user: formatUserPublic(user) });
  } catch (err) {
    console.error('telegram-widget error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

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
    res.json({ success: true, token, user: formatUserPublic(admin) });
  } catch (err) {
    console.error('admin-login error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  res.json(formatUserPublic(req.user));
});

// ============================================================
// PROFILE & TRUST / VERIFICATION ROUTES
// ============================================================
app.put('/api/profile', authenticate, async (req, res) => {
  try {
    const full_name = sanitizeText(req.body.full_name, 80) || req.user.full_name;
    const ownership_type = req.body.ownership_type === 'intermediary' ? 'intermediary' : 'owner';
    const truck_model = sanitizeText(req.body.truck_model, 60);
    const truck_plate = sanitizeText(req.body.truck_plate, 25).toUpperCase();
    const truck_capacity = sanitizeText(req.body.truck_capacity, 30);
    const truck_dimensions = sanitizeText(req.body.truck_dimensions, 60);
    const insurance_info = sanitizeText(req.body.insurance_info, 120);
    const license_info = sanitizeText(req.body.license_info, 120);
    const doc_info = sanitizeText(req.body.doc_info, 120);
    const doc_image = typeof req.body.doc_image === 'string' && req.body.doc_image.startsWith('data:image/')
      ? req.body.doc_image.slice(0, 2_500_000)
      : req.user.doc_image || '';

    let doc_status = req.user.doc_status || 'none';
    if ((doc_info && doc_info !== req.user.doc_info) || (req.body.doc_image && req.body.doc_image !== req.user.doc_image)) {
      doc_status = 'pending';
    }

    await run(
      `UPDATE users SET full_name = ?, ownership_type = ?, truck_model = ?, truck_plate = ?, truck_capacity = ?, truck_dimensions = ?, insurance_info = ?, license_info = ?, doc_info = ?, doc_image = ?, doc_status = ? WHERE id = ?`,
      [full_name, ownership_type, truck_model, truck_plate, truck_capacity, truck_dimensions, insurance_info, license_info, doc_info, doc_image, doc_status, req.user.id]
    );

    const updated = await get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({ success: true, user: formatUserPublic(updated) });
  } catch (err) {
    console.error('profile update error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

const computeTrafficLight = ({ doc_status, rating_avg, rating_count, is_blocked, open_reports = 0 }) => {
  if (is_blocked || Number(open_reports) >= 2 || (Number(rating_count) >= 2 && Number(rating_avg) < 3.0)) {
    return 'red';
  }
  if (doc_status === 'verified' && (Number(rating_count) === 0 || Number(rating_avg) >= 4.0) && Number(open_reports) === 0) {
    return 'green';
  }
  return 'yellow';
};

// ============================================================
// COUNTRIES & CITIES (MULTI-COUNTRY GEO API)
// ============================================================
app.get('/api/countries', async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, code, name_uz, name_ru, name_en, phone_code, default_currency, is_active
       FROM countries
       WHERE is_active = 1
       ORDER BY id ASC`
    );
    res.json(rows);
  } catch (err) {
    console.error('countries error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/countries/:id/cities', async (req, res) => {
  try {
    const countryId = parseInt(req.params.id, 10);
    if (!Number.isInteger(countryId) || countryId <= 0) {
      return res.status(400).json({ error: 'Noto\'g\'ri davlat ID' });
    }
    const rows = await query(
      `SELECT id, country_id, name_uz, name_ru, name_en, is_active
       FROM cities
       WHERE country_id = ? AND is_active = 1
       ORDER BY id ASC`,
      [countryId]
    );
    res.json(rows);
  } catch (err) {
    console.error('cities error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// ORDERS & WORKFLOW ROUTES
// ============================================================
app.get('/api/orders', optionalAuth, async (req, res) => {
  try {
    const {
      status = 'active',
      from_region,
      to_region,
      from_country_id,
      to_country_id,
      from_city_id,
      to_city_id,
      currency,
      body_type,
      my_only,
    } = req.query;

    let sql = `
      SELECT o.*,
        u.rating_avg as broker_rating_avg,
        u.rating_count as broker_rating_count,
        u.doc_status as broker_doc_status,
        u.is_blocked as broker_is_blocked,
        fc.code as from_country_code,
        fc.name_uz as from_country_uz,
        fc.name_ru as from_country_ru,
        fc.name_en as from_country_en,
        tc.code as to_country_code,
        tc.name_uz as to_country_uz,
        tc.name_ru as to_country_ru,
        tc.name_en as to_country_en,
        fci.name_uz as from_city_uz,
        fci.name_ru as from_city_ru,
        fci.name_en as from_city_en,
        tci.name_uz as to_city_uz,
        tci.name_ru as to_city_ru,
        tci.name_en as to_city_en,
        (SELECT COUNT(*) FROM reports r WHERE r.target_user_id = o.broker_id AND r.status = 'open') as broker_open_reports,
        (SELECT COUNT(*) FROM order_bids b WHERE b.order_id = o.id AND b.status = 'pending') as bids_count
      FROM orders o
      LEFT JOIN users u ON o.broker_id = u.id
      LEFT JOIN countries fc ON o.from_country_id = fc.id
      LEFT JOIN countries tc ON o.to_country_id = tc.id
      LEFT JOIN cities fci ON o.from_city_id = fci.id
      LEFT JOIN cities tci ON o.to_city_id = tci.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      sql += ` AND o.status = ?`;
      params.push(status);
      if (status === 'active') {
        sql += ` AND (o.expires_at IS NULL OR o.expires_at = 0 OR o.expires_at > ?)`;
        params.push(Date.now());
      }
    }
    if (from_country_id) {
      const fcid = parseInt(from_country_id, 10);
      if (Number.isInteger(fcid) && fcid > 0) { sql += ` AND o.from_country_id = ?`; params.push(fcid); }
    }
    if (to_country_id) {
      const tcid = parseInt(to_country_id, 10);
      if (Number.isInteger(tcid) && tcid > 0) { sql += ` AND o.to_country_id = ?`; params.push(tcid); }
    }
    if (from_city_id) {
      const fcityId = parseInt(from_city_id, 10);
      if (Number.isInteger(fcityId) && fcityId > 0) { sql += ` AND o.from_city_id = ?`; params.push(fcityId); }
    }
    if (to_city_id) {
      const tcityId = parseInt(to_city_id, 10);
      if (Number.isInteger(tcityId) && tcityId > 0) { sql += ` AND o.to_city_id = ?`; params.push(tcityId); }
    }
    if (currency) {
      sql += ` AND UPPER(COALESCE(o.currency, 'UZS')) = ?`;
      params.push(String(currency).toUpperCase().slice(0, 8));
    }
    if (from_region) { sql += ` AND o.from_region = ?`; params.push(from_region); }
    if (to_region) { sql += ` AND o.to_region = ?`; params.push(to_region); }
    if (body_type && body_type !== 'Barchasi' && body_type !== 'ALL') { sql += ` AND o.body_type = ?`; params.push(body_type); }
    if (my_only === 'true' && req.user) { sql += ` AND o.broker_id = ?`; params.push(req.user.id); }

    sql += ` ORDER BY o.created_at DESC`;

    const orders = await query(sql, params);

    // Shaxsiy qora ro'yxatdagi brokerlar e'lonlarini yashirish
    let blockedSet = new Set();
    if (req.user) {
      const blocks = await query('SELECT blocked_id FROM user_blocks WHERE blocker_id = ?', [req.user.id]);
      blocks.forEach(b => blockedSet.add(b.blocked_id));
    }

    // Agar haydovchi kirgan bo'lsa, qaysi e'lonlarga taklif yuborganini biriktiramiz
    let myBidsMap = {};
    let favSet = new Set();
    let orderNotesMap = {};
    if (req.user) {
      if (req.user.role === 'carrier') {
        const myBids = await query('SELECT order_id, status, proposed_price FROM order_bids WHERE carrier_id = ?', [req.user.id]);
        myBids.forEach(b => { myBidsMap[b.order_id] = b; });
      }
      const favs = await query('SELECT order_id FROM favorites WHERE user_id = ?', [req.user.id]);
      favs.forEach(f => favSet.add(f.order_id));
      const notes = await query("SELECT target_id, note FROM private_notes WHERE user_id = ? AND target_type = 'order'", [req.user.id]);
      notes.forEach(n => { orderNotesMap[n.target_id] = n.note; });
    }

    const result = orders
      .filter(o => !blockedSet.has(o.broker_id))
      .map(o => {
        const isOwnerOrAdmin = req.user && (req.user.id === o.broker_id || req.user.role === 'admin');
        const isAssignedCarrier = req.user && o.assigned_carrier_id === req.user.id;
        const myBid = myBidsMap[o.id] || null;
        const is_favorited = favSet.has(o.id);
        const my_note = orderNotesMap[o.id] || '';
        const broker_traffic_light = computeTrafficLight({
          doc_status: o.broker_doc_status,
          rating_avg: o.broker_rating_avg,
          rating_count: o.broker_rating_count,
          is_blocked: o.broker_is_blocked,
          open_reports: o.broker_open_reports,
        });

        if (isOwnerOrAdmin || isAssignedCarrier) {
          return { ...o, broker_traffic_light, phone_masked: false, my_bid: myBid, is_favorited, my_note };
        }
        const phone = o.contact_phone || '';
        const masked = phone.length > 6
          ? phone.slice(0, Math.min(7, phone.length)) + ' *** ' + phone.slice(-2)
          : '*** ****';
        return { ...o, broker_traffic_light, contact_phone: masked, phone_masked: true, my_bid: myBid, is_favorited, my_note };
      });

    res.json(result);
  } catch (err) {
    console.error('orders list error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Haydovchi o'z takliflari va biriktirilgan yuklarini ko'rishi
app.get('/api/carrier/my-bids', authenticate, async (req, res) => {
  try {
    if (req.user.role !== 'carrier') {
      return res.status(403).json({ error: 'Faqat haydovchilar uchun' });
    }
    const rows = await query(
      `SELECT b.id as bid_id, b.status as bid_status, b.proposed_price, b.note as bid_note, b.created_at as bid_created_at,
              o.id, o.broker_id, o.broker_name, o.from_region, o.from_district, o.to_region, o.to_district,
              o.cargo_title, o.cargo_weight, o.body_type, o.price, o.contact_phone, o.status, o.assigned_carrier_id,
              (SELECT COUNT(*) FROM reviews r WHERE r.order_id = o.id AND r.from_user_id = ?) as my_review_count
       FROM order_bids b
       JOIN orders o ON b.order_id = o.id
       WHERE b.carrier_id = ?
       ORDER BY b.created_at DESC`,
      [req.user.id, req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error('my-bids error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/orders/:id/phone', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    const isOwnerOrAdmin = req.user.id === order.broker_id || req.user.role === 'admin';
    if (!isOwnerOrAdmin && req.user.role !== 'carrier') {
      return res.status(403).json({ error: 'Faqat haydovchilar raqamni ko\'ra oladi' });
    }

    // E'lon egasi yoki admin o'z raqamini/e'lonni ochganda kalit yechilmaydi
    if (isOwnerOrAdmin) {
      return res.json({ contact_phone: order.contact_phone });
    }

    // Atomar tranzaksiya: bir xil e'lon qayta ochilsa 2 marta yechilmaydi, aks holda keys_balance >= 1 bo'lsa 1 ta yechiladi
    const txResult = await transaction(async (tx) => {
      const viewed = await tx.get(
        'SELECT id FROM order_phone_views WHERE user_id = ? AND order_id = ?',
        [req.user.id, orderId]
      );
      if (viewed) {
        const uRow = await tx.get('SELECT keys_balance FROM users WHERE id = ?', [req.user.id]);
        return { ok: true, already_viewed: true, keys_balance: Number(uRow?.keys_balance || 0) };
      }

      const upd = await tx.run(
        'UPDATE users SET keys_balance = keys_balance - 1 WHERE id = ? AND keys_balance >= 1',
        [req.user.id]
      );
      if (!upd.changes) {
        return { ok: false, status: 402 };
      }

      await tx.run(
        'INSERT INTO order_phone_views (user_id, order_id) VALUES (?, ?)',
        [req.user.id, orderId]
      );

      const uRow = await tx.get('SELECT keys_balance FROM users WHERE id = ?', [req.user.id]);
      return { ok: true, already_viewed: false, keys_balance: Number(uRow?.keys_balance || 0) };
    });

    if (!txResult.ok) {
      return res.status(402).json({
        error: 'Hisobingizda yetarli Key (kalit) mavjud emas',
        needs_recharge: true,
      });
    }

    res.json({
      contact_phone: order.contact_phone,
      keys_balance: txResult.keys_balance,
      already_viewed: txResult.already_viewed,
    });
  } catch (err) {
    console.error('phone reveal error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Haydovchi yukka taklif ("Olaman") yuborishi
app.post('/api/orders/:id/bid', authenticate, async (req, res) => {
  try {
    if (req.user.role !== 'carrier') {
      return res.status(403).json({ error: 'Faqat haydovchilar taklif yubora oladi' });
    }
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });
    if (order.status !== 'active') {
      return res.status(400).json({ error: 'Bu yuk allaqachon haydovchiga berilgan yoki yopilgan' });
    }

    const proposed_price = sanitizeText(req.body.proposed_price || order.price, 60);
    const note = sanitizeText(req.body.note || '', 250);

    const existing = await get('SELECT * FROM order_bids WHERE order_id = ? AND carrier_id = ?', [orderId, req.user.id]);
    if (existing) {
      await run(
        'UPDATE order_bids SET proposed_price = ?, note = ?, status = \'pending\' WHERE id = ?',
        [proposed_price, note, existing.id]
      );
    } else {
      await run(
        'INSERT INTO order_bids (order_id, carrier_id, carrier_name, carrier_phone, proposed_price, note) VALUES (?, ?, ?, ?, ?, ?)',
        [orderId, req.user.id, req.user.full_name, req.user.phone, proposed_price, note]
      );
    }

    res.json({ success: true, message: 'Taklifingiz brokerga yuborildi!' });
  } catch (err) {
    console.error('bid error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Broker o'z yukiga kelgan takliflarni ko'rishi
app.get('/api/orders/:id/bids', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });
    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    const bids = await query(
      `SELECT b.*, u.ownership_type, u.truck_model, u.truck_plate, u.truck_capacity, u.truck_dimensions, u.insurance_info, u.license_info, u.doc_status, u.rating_avg, u.rating_count, u.is_blocked,
              (SELECT COUNT(*) FROM reports r WHERE r.target_user_id = b.carrier_id AND r.status = 'open') as open_reports
       FROM order_bids b
       LEFT JOIN users u ON b.carrier_id = u.id
       WHERE b.order_id = ?
       ORDER BY b.created_at DESC`,
      [orderId]
    );
    const blocks = await query('SELECT blocked_id FROM user_blocks WHERE blocker_id = ?', [req.user.id]);
    const blockedSet = new Set(blocks.map(bl => bl.blocked_id));
    const driverNotes = await query("SELECT target_id, note FROM private_notes WHERE user_id = ? AND target_type = 'user'", [req.user.id]);
    const notesMap = {};
    driverNotes.forEach(n => { notesMap[n.target_id] = n.note; });
    res.json(
      bids
        .filter(b => !blockedSet.has(b.carrier_id))
        .map(b => ({
          ...b,
          traffic_light: computeTrafficLight(b),
          my_note: notesMap[b.carrier_id] || '',
        }))
    );
  } catch (err) {
    console.error('get bids error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Broker aynan bir haydovchini tanlab yukni biriktirishi
app.post('/api/orders/:id/assign', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const carrierId = parseInt(req.body.carrier_id, 10);
    if (!Number.isInteger(orderId) || !Number.isInteger(carrierId)) {
      return res.status(400).json({ error: 'Noto\'g\'ri ma\'lumot' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });
    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    const carrier = await get('SELECT * FROM users WHERE id = ? AND role = \'carrier\'', [carrierId]);
    if (!carrier) return res.status(404).json({ error: 'Haydovchi topilmadi' });

    const bid = await get('SELECT * FROM order_bids WHERE order_id = ? AND carrier_id = ?', [orderId, carrier.id]);
    const agreedPrice = bid?.proposed_price || order.price;
    const agreementCode = order.agreement_code || `IG-${new Date().getFullYear()}-${String(orderId).padStart(4, '0')}`;

    await run(
      `UPDATE orders SET status = 'assigned', assigned_carrier_id = ?, assigned_carrier_name = ?, agreement_code = ?, agreed_price = ?, assigned_at = ${process.env.DATABASE_URL ? 'NOW()' : 'CURRENT_TIMESTAMP'} WHERE id = ?`,
      [carrier.id, carrier.full_name, agreementCode, agreedPrice, orderId]
    );
    await run('UPDATE order_bids SET status = \'accepted\' WHERE order_id = ? AND carrier_id = ?', [orderId, carrier.id]);
    await run('UPDATE order_bids SET status = \'rejected\' WHERE order_id = ? AND carrier_id != ?', [orderId, carrier.id]);

    res.json({ success: true, agreement_code: agreementCode, message: `Yuk ${carrier.full_name} ga biriktirildi! Qaydnoma: ${agreementCode}` });
  } catch (err) {
    console.error('assign error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Elektron Kelishuv Qaydnomasi (faqat Broker, Biriktirilgan Haydovchi va Admin uchun)
app.get('/api/orders/:id/agreement', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'Buyurtma topilmadi' });

    if (req.user.id !== order.broker_id && req.user.id !== order.assigned_carrier_id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Bu qaydnoma faqat buyurtma qatnashchilari uchun ochiq' });
    }
    if (!order.assigned_carrier_id) {
      return res.status(400).json({ error: 'Bu yukka hali haydovchi biriktirilmagan' });
    }

    const broker = await get('SELECT id, full_name, phone, doc_status, doc_info, license_info, rating_avg, rating_count FROM users WHERE id = ?', [order.broker_id]);
    const carrier = await get('SELECT id, full_name, phone, ownership_type, truck_model, truck_plate, truck_capacity, truck_dimensions, insurance_info, license_info, doc_status, doc_info, rating_avg, rating_count FROM users WHERE id = ?', [order.assigned_carrier_id]);

    res.json({
      agreement_code: order.agreement_code || `IG-${new Date().getFullYear()}-${String(order.id).padStart(4, '0')}`,
      order: {
        id: order.id,
        from_region: order.from_region,
        from_district: order.from_district,
        to_region: order.to_region,
        to_district: order.to_district,
        cargo_title: order.cargo_title,
        cargo_weight: order.cargo_weight,
        cargo_volume: order.cargo_volume || '',
        body_type: order.body_type,
        agreed_price: order.agreed_price || order.price,
        payment_terms: order.payment_terms || 'Kelishuv asosida',
        loading_date: order.loading_date || 'Kelishilgan vaqtda',
        status: order.status,
        assigned_at: order.assigned_at || order.created_at,
      },
      broker,
      carrier,
    });
  } catch (err) {
    console.error('agreement error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Nizo / Arbitraj da'vosi ochish (7 kunlik reglament asosida)
app.post('/api/orders/:id/dispute', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const category = sanitizeText(req.body.category || 'other', 40);
    const description = sanitizeText(req.body.description || '', 600);
    if (!Number.isInteger(orderId) || description.length < 10) {
      return res.status(400).json({ error: 'Nizo sababini kamida 10 ta belgi bilan batafsil yozing' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order || !order.assigned_carrier_id) {
      return res.status(400).json({ error: 'Faqat haydovchi biriktirilgan buyurtmada nizo ochish mumkin' });
    }

    let againstId, againstName;
    if (req.user.id === order.broker_id) {
      againstId = order.assigned_carrier_id;
      againstName = order.assigned_carrier_name;
    } else if (req.user.id === order.assigned_carrier_id) {
      againstId = order.broker_id;
      againstName = order.broker_name;
    } else {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    const code = order.agreement_code || `IG-${new Date().getFullYear()}-${String(order.id).padStart(4, '0')}`;
    await run(
      'INSERT INTO disputes (order_id, agreement_code, opened_by_id, opened_by_name, against_user_id, against_user_name, category, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [orderId, code, req.user.id, req.user.full_name, againstId, againstName, category, description]
    );

    res.json({ success: true, message: 'Da’vo/nizo qayd etildi! Mediatsiya va admin ko‘rib chiqishi uchun yuborildi.' });
  } catch (err) {
    console.error('dispute error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Buyurtmani yakunlash ("Yetkazildi")
app.post('/api/orders/:id/complete', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });
    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    await run('UPDATE orders SET status = \'completed\' WHERE id = ?', [orderId]);
    res.json({ success: true, message: 'Buyurtma yakunlandi! Endi baho berishingiz mumkin.' });
  } catch (err) {
    console.error('complete error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/orders', authenticate, async (req, res) => {
  try {
    if (req.user.role !== 'broker') {
      return res.status(403).json({ error: 'Faqat brokerlar e\'lon qo\'sha oladi' });
    }

    // Spamga qarshi: 15 daqiqada ko'pi bilan 5 ta yangi e'lon
    const orderRl = checkRateLimit(`order:${req.user.id}`, 5, 15 * 60 * 1000);
    if (!orderRl.allowed) {
      return res.status(429).json({ error: `Juda ko'p e'lon joyladingiz. ${Math.ceil(orderRl.retryAfterSec / 60)} daqiqadan keyin urining.` });
    }

    let from_country_id = parseInt(req.body.from_country_id, 10) || null;
    let to_country_id = parseInt(req.body.to_country_id, 10) || null;
    let from_city_id = parseInt(req.body.from_city_id, 10) || null;
    let to_city_id = parseInt(req.body.to_city_id, 10) || null;

    let from_region = sanitizeText(req.body.from_region, 60);
    const from_district = sanitizeText(req.body.from_district, 60);
    let to_region = sanitizeText(req.body.to_region, 60);
    const to_district = sanitizeText(req.body.to_district, 60);

    if (from_city_id) {
      const fc = await get('SELECT id, country_id, name_uz FROM cities WHERE id = ?', [from_city_id]);
      if (fc) {
        if (!from_country_id) from_country_id = fc.country_id;
        if (!from_region) from_region = fc.name_uz;
      }
    }
    if (to_city_id) {
      const tc = await get('SELECT id, country_id, name_uz FROM cities WHERE id = ?', [to_city_id]);
      if (tc) {
        if (!to_country_id) to_country_id = tc.country_id;
        if (!to_region) to_region = tc.name_uz;
      }
    }
    if (!from_country_id) {
      const uz = await get("SELECT id FROM countries WHERE code = 'UZ'");
      if (uz) from_country_id = uz.id;
    }
    if (!to_country_id) {
      const uz = await get("SELECT id FROM countries WHERE code = 'UZ'");
      if (uz) to_country_id = uz.id;
    }
    if (!from_city_id && from_region && from_country_id) {
      const fc = await get('SELECT id FROM cities WHERE country_id = ? AND name_uz = ?', [from_country_id, from_region]);
      if (fc) from_city_id = fc.id;
    }
    if (!to_city_id && to_region && to_country_id) {
      const tc = await get('SELECT id FROM cities WHERE country_id = ? AND name_uz = ?', [to_country_id, to_region]);
      if (tc) to_city_id = tc.id;
    }

    const ALLOWED_CURRENCIES = ['UZS', 'USD', 'RUB', 'KZT', 'KGS', 'TJS', 'TMT', 'TRY', 'CNY', 'AED', 'AZN', 'GEL', 'BYN', 'EUR'];
    const rawCurrency = String(req.body.currency || 'UZS').trim().toUpperCase();
    const currency = ALLOWED_CURRENCIES.includes(rawCurrency) ? rawCurrency : 'UZS';

    const cargo_title = sanitizeText(req.body.cargo_title, 150);
    const cargo_weight = sanitizeText(req.body.cargo_weight, 40);
    const cargo_volume = sanitizeText(req.body.cargo_volume || '', 40);
    const body_type = sanitizeText(req.body.body_type, 40);
    const price = sanitizeText(req.body.price, 60);
    const payment_terms = sanitizeText(req.body.payment_terms || '', 80);
    const loading_date = sanitizeText(req.body.loading_date || '', 60);
    const phoneCodeHint = sanitizeText(req.body.phone_code || '', 10);
    const contact_phone = normalizePhone(req.body.contact_phone, phoneCodeHint);
    const notes = sanitizeText(req.body.notes, 500);

    if (!from_region || !to_region || !cargo_title || !cargo_weight || !body_type || !price) {
      return res.status(400).json({ error: 'Barcha majburiy maydonlarni to\'ldiring' });
    }
    if (!contact_phone) {
      return res.status(400).json({ error: 'Aloqa telefon raqamini tanlangan davlat formatida to\'liq kiriting' });
    }

    // Takroriy spam e'lonni cheklash
    const dup = await get(
      `SELECT id FROM orders WHERE broker_id = ? AND status = 'active' AND from_region = ? AND to_region = ? AND LOWER(cargo_title) = ?`,
      [req.user.id, from_region, to_region, cargo_title.toLowerCase()]
    );
    if (dup) {
      return res.status(400).json({ error: 'Bu yo‘nalish va yuk nomi bilan faol e’loningiz allaqachon mavjud!' });
    }

    // Amal qilish muddati: 24, 48 yoki 72 soat (sukut bo'yicha 72 soat)
    const rawTtl = parseInt(req.body.ttl_hours, 10);
    const ttlHours = [24, 48, 72].includes(rawTtl) ? rawTtl : 72;
    const expiresAt = Date.now() + ttlHours * 3600 * 1000;

    const result = await run(
      `INSERT INTO orders (broker_id, broker_name, from_country_id, to_country_id, from_city_id, to_city_id, from_region, from_district, to_region, to_district, cargo_title, cargo_weight, cargo_volume, body_type, price, currency, payment_terms, loading_date, contact_phone, notes, status, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      [req.user.id, req.user.full_name, from_country_id, to_country_id, from_city_id, to_city_id, from_region, from_district, to_region, to_district, cargo_title, cargo_weight, cargo_volume, body_type, price, currency, payment_terms, loading_date, contact_phone, notes, expiresAt]
    );

    res.json({ success: true, id: result.id });
  } catch (err) {
    console.error('create order error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.patch('/api/orders/:id/status', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    const { status } = req.body;
    if (!['active', 'closed', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Noto\'g\'ri holat' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    await run('UPDATE orders SET status = ? WHERE id = ?', [status, orderId]);
    res.json({ success: true, status });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.delete('/api/orders/:id', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    if (order.broker_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }

    await run('DELETE FROM orders WHERE id = ?', [orderId]);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// REVIEWS & REPORTS (Trust & Safety)
// ============================================================
app.post('/api/orders/:id/review', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const rating = parseInt(req.body.rating, 10);
    const comment = sanitizeText(req.body.comment || '', 300);

    if (!Number.isInteger(orderId) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: '1 dan 5 gacha baho tanlang' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });
    if (!order.assigned_carrier_id) {
      return res.status(400).json({ error: 'Bu buyurtmaga haydovchi biriktirilmagan' });
    }

    let targetUserId;
    if (req.user.id === order.broker_id) targetUserId = order.assigned_carrier_id;
    else if (req.user.id === order.assigned_carrier_id) targetUserId = order.broker_id;
    else return res.status(403).json({ error: 'Faqat buyurtma qatnashchilari baho bera oladi' });

    const existing = await get('SELECT * FROM reviews WHERE order_id = ? AND from_user_id = ?', [orderId, req.user.id]);
    if (existing) {
      return res.status(400).json({ error: 'Siz bu buyurtmaga allaqachon baho bergansiz' });
    }

    await run(
      'INSERT INTO reviews (order_id, from_user_id, from_user_name, to_user_id, rating, comment) VALUES (?, ?, ?, ?, ?, ?)',
      [orderId, req.user.id, req.user.full_name, targetUserId, rating, comment]
    );

    const stats = await get('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE to_user_id = ?', [targetUserId]);
    await run('UPDATE users SET rating_avg = ?, rating_count = ? WHERE id = ?', [
      Number((stats?.avg_r || 0).toFixed(1)),
      stats?.cnt || 0,
      targetUserId,
    ]);

    res.json({ success: true, message: 'Baho va sharhingiz saqlandi!' });
  } catch (err) {
    console.error('review error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/users/:id/reviews', async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    const rows = await query(
      'SELECT id, from_user_name, rating, comment, created_at FROM reviews WHERE to_user_id = ? ORDER BY created_at DESC LIMIT 20',
      [userId]
    );
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/reports', authenticate, async (req, res) => {
  try {
    const targetUserId = parseInt(req.body.target_user_id, 10);
    const reason = sanitizeText(req.body.reason || '', 400);
    if (!Number.isInteger(targetUserId) || reason.length < 5) {
      return res.status(400).json({ error: 'Shikoyat sababini batafsil yozing' });
    }
    const target = await get('SELECT * FROM users WHERE id = ?', [targetUserId]);
    if (!target) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });

    await run(
      'INSERT INTO reports (reporter_id, reporter_name, target_user_id, target_user_name, reason) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, req.user.full_name, target.id, target.full_name, reason]
    );

    res.json({ success: true, message: 'Shikoyatingiz adminga yuborildi' });
  } catch (err) {
    console.error('report error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Foydalanuvchi ishonch pasporti (Svetofor + sharhlar)
app.get('/api/users/:id/trust', optionalAuth, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const u = await get(
      'SELECT id, full_name, role, truck_model, truck_capacity, doc_status, doc_info, license_info, rating_avg, rating_count, is_blocked, created_at FROM users WHERE id = ?',
      [userId]
    );
    if (!u) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });

    const isOwner = Boolean(req.user && req.user.id === userId);
    const isAdmin = Boolean(req.user && req.user.role === 'admin');
    let hasActiveDeal = false;
    if (req.user && !isOwner && !isAdmin) {
      const activeOrder = await get(
        `SELECT id FROM orders
         WHERE status IN ('assigned', 'completed')
           AND ((broker_id = ? AND assigned_carrier_id = ?) OR (broker_id = ? AND assigned_carrier_id = ?))
         LIMIT 1`,
        [req.user.id, userId, userId, req.user.id]
      );
      hasActiveDeal = Boolean(activeOrder);
    }
    const canViewSensitiveDocs = isOwner || isAdmin || hasActiveDeal;

    const repRow = await get('SELECT COUNT(*) as cnt FROM reports WHERE target_user_id = ? AND status = \'open\'', [userId]);
    const openReports = Number(repRow?.cnt || 0);
    const reviews = await query(
      'SELECT id, from_user_name, rating, comment, created_at FROM reviews WHERE to_user_id = ? ORDER BY created_at DESC LIMIT 20',
      [userId]
    );

    let isBlockedByMe = false;
    if (req.user) {
      const b = await get('SELECT id FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?', [req.user.id, userId]);
      isBlockedByMe = Boolean(b);
    }

    const publicUser = {
      id: u.id,
      full_name: u.full_name,
      role: u.role,
      truck_model: u.truck_model || '',
      truck_capacity: u.truck_capacity || '',
      doc_status: u.doc_status || 'none',
      rating_avg: Number(u.rating_avg || 0),
      rating_count: Number(u.rating_count || 0),
      open_reports: openReports,
      traffic_light: computeTrafficLight({ ...u, open_reports: openReports }),
      is_blocked_by_me: isBlockedByMe,
      created_at: u.created_at,
    };

    if (canViewSensitiveDocs) {
      publicUser.doc_info = u.doc_info || '';
      publicUser.license_info = u.license_info || '';
    }

    res.json({
      user: publicUser,
      reviews,
    });
  } catch (err) {
    console.error('trust error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// Shaxsiy qora ro'yxat (Block / Unblock)
app.get('/api/blocks', authenticate, async (req, res) => {
  try {
    const rows = await query(
      `SELECT b.id, b.blocked_id, b.reason, b.created_at, u.full_name, u.role
       FROM user_blocks b
       JOIN users u ON b.blocked_id = u.id
       WHERE b.blocker_id = ?
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/blocks/:id', authenticate, async (req, res) => {
  try {
    const blockedId = parseInt(req.params.id, 10);
    if (!Number.isInteger(blockedId) || blockedId === req.user.id) {
      return res.status(400).json({ error: 'Noto\'g\'ri foydalanuvchi' });
    }
    const reason = sanitizeText(req.body?.reason || '', 200);
    if (process.env.DATABASE_URL) {
      await run(
        'INSERT INTO user_blocks (blocker_id, blocked_id, reason) VALUES (?, ?, ?) ON CONFLICT (blocker_id, blocked_id) DO NOTHING',
        [req.user.id, blockedId, reason]
      );
    } else {
      await run(
        'INSERT OR IGNORE INTO user_blocks (blocker_id, blocked_id, reason) VALUES (?, ?, ?)',
        [req.user.id, blockedId, reason]
      );
    }
    res.json({ success: true, message: 'Foydalanuvchi qora ro\'yxatingizga qo\'shildi' });
  } catch (err) {
    console.error('block error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.delete('/api/blocks/:id', authenticate, async (req, res) => {
  try {
    const blockedId = parseInt(req.params.id, 10);
    await run('DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?', [req.user.id, blockedId]);
    res.json({ success: true, message: 'Qora ro\'yxatdan chiqarildi' });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// CHAT / MESSAGES ROUTES (Broker <-> Haydovchi jonli yozishuv)
// ============================================================
app.get('/api/messages/unread-count', authenticate, async (req, res) => {
  try {
    const row = await get(
      'SELECT COUNT(*) as cnt FROM messages WHERE receiver_id = ? AND is_read = 0',
      [req.user.id]
    );
    res.json({ unread: Number(row?.cnt || 0) });
  } catch {
    res.json({ unread: 0 });
  }
});

app.get('/api/chat/conversations', authenticate, async (req, res) => {
  try {
    const rows = await query(
      `SELECT m.*, o.cargo_title, o.from_region, o.to_region, o.price, o.broker_id
       FROM messages m
       JOIN orders o ON m.order_id = o.id
       WHERE m.sender_id = ? OR m.receiver_id = ?
       ORDER BY m.created_at DESC`,
      [req.user.id, req.user.id]
    );

    const convMap = new Map();
    for (const m of rows) {
      const peerId = m.sender_id === req.user.id ? m.receiver_id : m.sender_id;
      const key = `${m.order_id}:${peerId}`;
      if (!convMap.has(key)) {
        const peer = await get('SELECT id, full_name, role, truck_model, truck_plate, doc_status FROM users WHERE id = ?', [peerId]);
        convMap.set(key, {
          order_id: m.order_id,
          cargo_title: m.cargo_title,
          from_region: m.from_region,
          to_region: m.to_region,
          price: m.price,
          peer_id: peerId,
          peer_name: peer?.full_name || 'Foydalanuvchi',
          peer_role: peer?.role || '',
          peer_truck: peer?.truck_model ? `${peer.truck_model} (${peer.truck_plate || ''})` : '',
          peer_verified: peer?.doc_status === 'verified',
          last_message: m.body,
          last_at: m.created_at,
          unread: 0,
        });
      }
      if (m.receiver_id === req.user.id && m.is_read === 0) {
        convMap.get(key).unread += 1;
      }
    }

    res.json(Array.from(convMap.values()));
  } catch (err) {
    console.error('conversations error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/orders/:id/messages', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    const peerId = req.user.id === order.broker_id
      ? parseInt(req.query.peer_id, 10)
      : order.broker_id;

    if (!Number.isInteger(peerId) || peerId <= 0) {
      return res.status(400).json({ error: 'Suhbatdosh tanlanmagan' });
    }

    const messages = await query(
      `SELECT * FROM messages
       WHERE order_id = ? AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))
       ORDER BY created_at ASC`,
      [orderId, req.user.id, peerId, peerId, req.user.id]
    );

    // O'qilgan deb belgilash
    await run(
      'UPDATE messages SET is_read = 1 WHERE order_id = ? AND sender_id = ? AND receiver_id = ? AND is_read = 0',
      [orderId, peerId, req.user.id]
    );

    res.json(messages);
  } catch (err) {
    console.error('get messages error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/orders/:id/messages', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const body = sanitizeText(req.body.body || '', 500);
    if (!Number.isInteger(orderId) || !body) {
      return res.status(400).json({ error: 'Xabar matnini yozing' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'E\'lon topilmadi' });

    const receiverId = req.user.id === order.broker_id
      ? parseInt(req.body.receiver_id, 10)
      : order.broker_id;

    if (!Number.isInteger(receiverId) || receiverId <= 0 || receiverId === req.user.id) {
      return res.status(400).json({ error: 'Qabul qiluvchi noto\'g\'ri' });
    }

    const blk = await get(
      'SELECT id FROM user_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)',
      [req.user.id, receiverId, receiverId, req.user.id]
    );
    if (blk) {
      return res.status(403).json({ error: 'Ushbu foydalanuvchi bilan yozishuv bloklangan' });
    }

    const result = await run(
      'INSERT INTO messages (order_id, sender_id, sender_name, sender_role, receiver_id, body) VALUES (?, ?, ?, ?, ?, ?)',
      [orderId, req.user.id, req.user.full_name, req.user.role, receiverId, body]
    );

    const saved = await get('SELECT * FROM messages WHERE id = ?', [result.id]);
    res.json({ success: true, message: saved });
  } catch (err) {
    console.error('post message error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// FAVORITES, PRIVATE NOTES & MARKET RATES (DAT One / ATI.SU)
// ============================================================
app.post('/api/favorites/:orderId', authenticate, async (req, res) => {
  try {
    const orderId = parseInt(req.params.orderId, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });

    const existing = await get('SELECT id FROM favorites WHERE user_id = ? AND order_id = ?', [req.user.id, orderId]);
    if (existing) {
      await run('DELETE FROM favorites WHERE id = ?', [existing.id]);
      return res.json({ favorited: false });
    }
    await run('INSERT INTO favorites (user_id, order_id) VALUES (?, ?)', [req.user.id, orderId]);
    res.json({ favorited: true });
  } catch (err) {
    console.error('fav toggle error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.put('/api/notes', authenticate, async (req, res) => {
  try {
    const targetType = req.body.target_type === 'user' ? 'user' : 'order';
    const targetId = parseInt(req.body.target_id, 10);
    const note = sanitizeText(req.body.note || '', 300);

    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    }

    if (!note) {
      await run('DELETE FROM private_notes WHERE user_id = ? AND target_type = ? AND target_id = ?', [req.user.id, targetType, targetId]);
      return res.json({ success: true, note: '' });
    }

    if (process.env.DATABASE_URL) {
      await run(
        `INSERT INTO private_notes (user_id, target_type, target_id, note, updated_at)
         VALUES (?, ?, ?, ?, NOW())
         ON CONFLICT (user_id, target_type, target_id) DO UPDATE SET note = ?, updated_at = NOW()`,
        [req.user.id, targetType, targetId, note, note]
      );
    } else {
      await run(
        `INSERT OR REPLACE INTO private_notes (user_id, target_type, target_id, note, updated_at)
         VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [req.user.id, targetType, targetId, note]
      );
    }

    res.json({ success: true, note });
  } catch (err) {
    console.error('save note error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

const parsePriceValue = (raw) => {
  if (typeof raw !== 'string') return 0;
  const lower = raw.toLowerCase().replace(/,/g, '.');
  const numMatch = lower.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return 0;
  let val = parseFloat(lower.replace(/\s+/g, '').match(/(\d+(?:\.\d+)?)/)?.[1] || '0');
  if (lower.includes('mln') || lower.includes('млн')) {
    if (val < 1000) val *= 1_000_000;
  } else {
    const digitsOnly = lower.replace(/[^\d]/g, '');
    if (digitsOnly.length >= 5) val = parseInt(digitsOnly, 10);
  }
  if (val < 100_000 || val > 100_000_000) return 0;
  return Math.round(val);
};

app.get('/api/market-rates', async (req, res) => {
  try {
    const { from_region, to_region } = req.query;
    const sql = process.env.DATABASE_URL
      ? `SELECT from_region, to_region, price FROM orders WHERE created_at > NOW() - INTERVAL '30 days'`
      : `SELECT from_region, to_region, price FROM orders WHERE created_at > datetime('now', '-30 days')`;

    const rows = await query(sql);
    const map = new Map();

    for (const r of rows) {
      const p = parsePriceValue(r.price);
      if (!p) continue;
      const key = `${r.from_region}|||${r.to_region}`;
      if (!map.has(key)) map.set(key, { from_region: r.from_region, to_region: r.to_region, prices: [] });
      map.get(key).prices.push(p);
    }

    const routes = Array.from(map.values())
      .map(item => {
        const min = Math.min(...item.prices);
        const max = Math.max(...item.prices);
        const avg = Math.round(item.prices.reduce((a, b) => a + b, 0) / item.prices.length);
        return {
          from_region: item.from_region,
          to_region: item.to_region,
          count: item.prices.length,
          min_price: min,
          max_price: max,
          avg_price: avg,
        };
      })
      .sort((a, b) => b.count - a.count);

    let matched = null;
    if (from_region && to_region) {
      matched = routes.find(r => r.from_region === from_region && r.to_region === to_region) || null;
    }

    res.json({ matched, routes: routes.slice(0, 6) });
  } catch (err) {
    console.error('market-rates error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

// ============================================================
// SETTINGS & ADMIN ROUTES
// ============================================================
app.get('/api/settings', async (req, res) => {
  try {
    const rows = await query('SELECT key, value FROM settings WHERE key != \'admin_password_hash\'');
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/admin/stats', authenticate, requireAdmin, async (req, res) => {
  try {
    const totalUsers = await get('SELECT COUNT(*) as cnt FROM users WHERE role != \'admin\'');
    const totalBrokers = await get('SELECT COUNT(*) as cnt FROM users WHERE role = \'broker\'');
    const totalCarriers = await get('SELECT COUNT(*) as cnt FROM users WHERE role = \'carrier\'');
    const totalOrders = await get('SELECT COUNT(*) as cnt FROM orders');
    const activeOrders = await get('SELECT COUNT(*) as cnt FROM orders WHERE status = \'active\'');
    const pendingDocs = await get('SELECT COUNT(*) as cnt FROM users WHERE doc_status = \'pending\'');
    const openReports = await get('SELECT COUNT(*) as cnt FROM reports WHERE status = \'open\'');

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
      pending_docs: pendingDocs?.cnt || 0,
      open_reports: openReports?.cnt || 0,
    });
  } catch (err) {
    console.error('admin stats error:', err);
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/admin/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const users = await query(
      'SELECT id, full_name, phone, email, role, is_verified, is_blocked, truck_model, truck_plate, truck_capacity, doc_status, doc_info, doc_image, rating_avg, rating_count, blacklist_reason, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(users);
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.post('/api/admin/verifications/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { status } = req.body;
    if (!Number.isInteger(userId) || !['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Noto\'g\'ri so\'rov' });
    }
    await run('UPDATE users SET doc_status = ? WHERE id = ?', [status, userId]);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/admin/reports', authenticate, requireAdmin, async (req, res) => {
  try {
    const rows = await query('SELECT * FROM reports ORDER BY created_at DESC');
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.get('/api/admin/disputes', authenticate, requireAdmin, async (req, res) => {
  try {
    const rows = await query('SELECT * FROM disputes ORDER BY created_at DESC');
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.patch('/api/admin/disputes/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = ['mediation', 'admin_review', 'resolved'].includes(req.body.status) ? req.body.status : 'resolved';
    const resolution_note = sanitizeText(req.body.resolution_note || '', 300);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    await run('UPDATE disputes SET status = ?, resolution_note = ? WHERE id = ?', [status, resolution_note, id]);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.patch('/api/admin/reports/:id/resolve', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    await run('UPDATE reports SET status = \'resolved\' WHERE id = ?', [id]);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.patch('/api/admin/users/:id/block', authenticate, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    const { is_blocked, reason = '' } = req.body;
    await run(
      'UPDATE users SET is_blocked = ?, blacklist_reason = ? WHERE id = ? AND role != \'admin\'',
      [is_blocked ? 1 : 0, is_blocked ? sanitizeText(reason, 200) : '', userId]
    );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.delete('/api/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    await run('DELETE FROM users WHERE id = ? AND role != \'admin\'', [userId]);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

app.delete('/api/admin/orders/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) return res.status(400).json({ error: 'Noto\'g\'ri ID' });
    await run('DELETE FROM orders WHERE id = ?', [orderId]);
    res.json({ success: true });
  } catch {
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
  } catch {
    res.status(500).json({ error: 'Server xatosi' });
  }
});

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

// Admin: 1-bosishda to'liq baza zaxira nusxasi (JSON Backup)
app.get('/api/admin/backup', authenticate, requireAdmin, async (req, res) => {
  try {
    const [users, orders, reviews, reports, settings] = await Promise.all([
      query('SELECT id, full_name, phone, email, role, is_verified, is_blocked, truck_model, truck_plate, truck_capacity, doc_status, doc_info, rating_avg, rating_count, created_at FROM users'),
      query('SELECT * FROM orders'),
      query('SELECT * FROM reviews'),
      query('SELECT * FROM reports'),
      query("SELECT key, value FROM settings WHERE key != 'admin_password_hash'"),
    ]);
    const payload = { exported_at: new Date().toISOString(), users, orders, reviews, reports, settings };
    res.setHeader('Content-Disposition', `attachment; filename="isuzugo-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(payload);
  } catch (err) {
    console.error('backup error:', err);
    res.status(500).json({ error: 'Backup yaratishda xato' });
  }
});

app.get('/api/health', async (req, res) => {
  try {
    await get('SELECT 1 as ok');
    res.json({ ok: true, status: 'alive', db: 'connected', time: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, status: 'db_error', error: err.message });
  }
});

// ============================================================
// FRONTEND
// ============================================================
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
  app.get(/(.*)/, (req, res) => {
    if (req.path.startsWith('/assets/') || req.path.startsWith('/api/')) {
      return res.status(404).end();
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Muddati tugagan e'lonlarni yopish + eski OTP larni tozalash (disk/baza to'lmasligi uchun)
const runMaintenance = async () => {
  try {
    const now = Date.now();
    await run("UPDATE orders SET status = 'closed' WHERE status = 'active' AND expires_at > 0 AND expires_at < ?", [now]);
    await run('DELETE FROM otp_codes WHERE expires_at < ?', [now - 24 * 3600 * 1000]);
  } catch (e) {
    console.error('[MAINTENANCE]', e.message);
  }
};

// Kutilmagan webhook/promise xatolari serverni yiqitmasligi uchun
process.on('unhandledRejection', (err) => {
  console.error('[UNHANDLED REJECTION]', err?.message || err);
});
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err?.message || err);
});

const start = async () => {
  await initDB();
  await runMaintenance();
  setInterval(runMaintenance, 30 * 60 * 1000).unref();
  startTelegramPolling();

  const server = app.listen(PORT, () => {
    console.log(`\n🚛 IsuzuGo server: http://localhost:${PORT}`);
    console.log(`🔐 Admin paroli: .env → ADMIN_SECRET\n`);
  });
  // Nginx / Load-balancer 502 Bad Gateway oldini olish uchun
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
};

start();
