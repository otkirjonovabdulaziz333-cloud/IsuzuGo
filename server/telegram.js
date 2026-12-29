// telegram.js — Telegram Bot orqali xavfsiz OTP (Webhook + DB atomar dublikatsiz himoya)
require('dotenv').config();
const crypto = require('crypto');
const { get, run } = require('./db');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || '';
const GATEWAY_TOKEN = process.env.TELEGRAM_GATEWAY_TOKEN || '';

const isTelegramConfigured = () => Boolean((BOT_TOKEN && BOT_USERNAME) || GATEWAY_TOKEN);
const isGatewayConfigured = () => Boolean(GATEWAY_TOKEN);

// Telegram Gateway API: START bosmasdan to'g'ridan-to'g'ri "Verification Codes / service notifications" ga kod yuboradi
const sendViaTelegramGateway = async (phoneNumber, code) => {
  if (!GATEWAY_TOKEN || !phoneNumber || !code) return { ok: false, error: 'not_configured' };
  try {
    const res = await fetch('https://gatewayapi.telegram.org/sendVerificationMessage', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${GATEWAY_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone_number: phoneNumber,
        code: String(code),
        ttl: 300,
      }),
    });
    const data = await res.json();
    if (data?.ok) {
      return { ok: true, request_id: data.result?.request_id || '' };
    }
    console.error('[TG GATEWAY]', data?.error || res.status);
    return { ok: false, error: data?.error || 'gateway_error' };
  } catch (e) {
    console.error('[TG GATEWAY] fetch error:', e.message);
    return { ok: false, error: e.message };
  }
};

const WEBHOOK_SECRET = BOT_TOKEN
  ? crypto.createHmac('sha256', BOT_TOKEN).update('isuzugo-tg-webhook').digest('hex').slice(0, 32)
  : '';

// chatId -> { phone, expiresAt }
const pendingTgAuth = new Map();
const processedUpdateIds = new Set();
const recentChatCommands = new Map(); // `${chatId}:${key}` -> timestamp
const botBootSec = Math.floor(Date.now() / 1000);

const normalizeTgPhone = (raw) => {
  if (!raw) return '';
  const digits = String(raw).replace(/[^\d]/g, '');
  return digits ? `+${digits}` : '';
};

const isDebounced = (chatId, key, windowMs = 3000) => {
  const k = `${chatId}:${key}`;
  const now = Date.now();
  const prev = recentChatCommands.get(k) || 0;
  if (now - prev < windowMs) return true;
  recentChatCommands.set(k, now);
  if (recentChatCommands.size > 2000) recentChatCommands.clear();
  return false;
};

const tgApi = async (method, body = {}) => {
  if (!BOT_TOKEN) return null;
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
};

const clearBrokenChatId = async (chatId) => {
  if (!chatId) return;
  await run("UPDATE users SET telegram_chat_id = '' WHERE telegram_chat_id = ?", [String(chatId)]).catch(() => {});
  await run('DELETE FROM telegram_contacts WHERE chat_id = ?', [String(chatId)]).catch(() => {});
};

const sendTelegramMessage = async (chatId, text, extra = {}) => {
  if (!BOT_TOKEN || !chatId) return false;
  try {
    const data = await tgApi('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      ...extra,
    });
    if (data?.ok) return true;

    // Foydalanuvchi botni o'chirib/bloklab tashlagan bo'lsa -> bazadan chat_id ni tozalaymiz
    const errCode = data?.error_code;
    const desc = String(data?.description || '').toLowerCase();
    if (errCode === 403 || desc.includes('blocked') || desc.includes('chat not found') || desc.includes('deactivated')) {
      await clearBrokenChatId(chatId);
    } else {
      console.error('[TG] sendMessage rejected:', data?.description || errCode);
    }
    return false;
  } catch (e) {
    console.error('[TG] sendMessage error:', e.message);
    return false;
  }
};

const saveVerifiedTgContact = async (phone, chatId) => {
  if (!phone || !chatId) return;
  const existing = await get('SELECT phone FROM telegram_contacts WHERE phone = ?', [phone]).catch(() => null);
  if (existing) {
    await run('UPDATE telegram_contacts SET chat_id = ? WHERE phone = ?', [String(chatId), phone]).catch(() => {});
  } else {
    await run('INSERT INTO telegram_contacts (phone, chat_id) VALUES (?, ?)', [phone, String(chatId)]).catch(() => {});
  }
  await run('UPDATE users SET telegram_chat_id = ? WHERE phone = ?', [String(chatId), phone]).catch(() => {});
};

const getVerifiedChatIdForPhone = async (phone) => {
  if (!phone) return '';
  const userRow = await get('SELECT telegram_chat_id FROM users WHERE phone = ?', [phone]).catch(() => null);
  if (userRow?.telegram_chat_id) return String(userRow.telegram_chat_id);
  const contactRow = await get('SELECT chat_id FROM telegram_contacts WHERE phone = ?', [phone]).catch(() => null);
  return contactRow?.chat_id ? String(contactRow.chat_id) : '';
};

// Atomar himoya: bitta OTP kodi hech qachon 2 marta yuborilmaydi!
const sendDirectOtpToChat = async (chatId, otpId, code) => {
  if (!chatId || !otpId || !code) return false;
  const claim = await run('UPDATE otp_codes SET tg_sent = 1 WHERE id = ? AND tg_sent = 0', [otpId]).catch(() => ({ changes: 0 }));
  if (!claim || claim.changes === 0) {
    return true; // Allaqachon yuborilgan
  }

  const ok = await sendTelegramMessage(
    chatId,
    `🚛 <b>IsuzuGo</b> tasdiqlash kodingiz:\n\n🔐 <code>${code}</code>\n\n⏳ Kod 5 daqiqa amal qiladi. Hech kimga bermang!`,
    { reply_markup: { remove_keyboard: true } }
  );
  if (!ok) {
    await run('UPDATE otp_codes SET tg_sent = 0 WHERE id = ?', [otpId]).catch(() => {});
  }
  return ok;
};

const deliverOtpToChat = async (chatId, cleanPhone) => {
  const otp = await get(
    'SELECT * FROM otp_codes WHERE phone = ? AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1',
    [cleanPhone, Date.now()]
  );

  if (otp) {
    if (otp.tg_sent) return; // Allaqachon yuborilgan — qayta yubormaymiz
    await sendDirectOtpToChat(chatId, otp.id, otp.code);
  } else {
    if (isDebounced(chatId, `verified:${cleanPhone}`, 5000)) return;
    await sendTelegramMessage(
      chatId,
      `✅ Raqamingiz tasdiqlandi: <code>${cleanPhone}</code>\n\nEndi saytda shu raqamni kiritib "Tasdiqlash kodini olish" tugmasini bosing — kod darhol shu yerga keladi.`,
      { reply_markup: { remove_keyboard: true } }
    );
  }
};

let lastUpdateId = 0;

const handleTelegramUpdate = async (upd) => {
  if (!upd || !upd.update_id) return;
  if (upd.update_id <= lastUpdateId || processedUpdateIds.has(upd.update_id)) {
    return;
  }
  lastUpdateId = upd.update_id;
  processedUpdateIds.add(upd.update_id);
  if (processedUpdateIds.size > 5000) processedUpdateIds.clear();

  const msg = upd.message;
  if (!msg) return;

  // 60 soniyadan eski xabarlarni o'tkazib yuboramiz
  if (msg.date && (Date.now() / 1000 - msg.date) > 60) {
    return;
  }

  const chatId = String(msg.chat.id);
  const fromUserId = msg.from?.id;

  // 1) Foydalanuvchi haqiqiy Telegram kontaktini yuborganda
  if (msg.contact) {
    if (isDebounced(chatId, 'contact', 2500)) return;

    if (!msg.contact.user_id || msg.contact.user_id !== fromUserId) {
      await sendTelegramMessage(
        chatId,
        `❌ Faqat o‘zingizning Telegram kontaktingizni yuboring! Boshqa odamning kontaktini yuborish taqiqlangan.`
      );
      return;
    }

    const contactPhone = normalizeTgPhone(msg.contact.phone_number);
    const pending = pendingTgAuth.get(chatId);
    const expectedPhone = pending && pending.expiresAt > Date.now() ? pending.phone : null;

    if (!expectedPhone) {
      await sendTelegramMessage(
        chatId,
        `⚠️ Avval saytdagi <b>"Telegram botdan kodni olish (START)"</b> tugmasini bosib kiring.`,
        { reply_markup: { remove_keyboard: true } }
      );
      return;
    }

    if (contactPhone !== expectedPhone) {
      pendingTgAuth.delete(chatId);
      await sendTelegramMessage(
        chatId,
        `❌ <b>Raqam mos kelmadi!</b>\n\nSaytda kiritgan raqamingiz: <code>${expectedPhone}</code>\nTelegram raqamingiz: <code>${contactPhone}</code>\n\nSaytga qaytib, aynan o‘zingizning Telegram raqamingizni (<code>${contactPhone}</code>) kiriting!`,
        { reply_markup: { remove_keyboard: true } }
      );
      return;
    }

    const boundOther = await get(
      'SELECT phone FROM users WHERE telegram_chat_id = ? AND phone != ?',
      [chatId, contactPhone]
    );
    if (boundOther) {
      pendingTgAuth.delete(chatId);
      await sendTelegramMessage(
        chatId,
        `❌ Bu Telegram hisobi allaqachon <code>${boundOther.phone}</code> raqamiga ulangan!`,
        { reply_markup: { remove_keyboard: true } }
      );
      return;
    }

    await saveVerifiedTgContact(contactPhone, chatId);
    await run('UPDATE otp_codes SET email = ? WHERE phone = ? AND is_used = 0', [`tg:${chatId}`, contactPhone]).catch(() => {});
    pendingTgAuth.delete(chatId);

    await deliverOtpToChat(chatId, contactPhone);
    return;
  }

  if (!msg.text) return;
  const text = msg.text.trim();

  // 2) Deep link: /start otp_998901234567
  const match = text.match(/^\/start\s+otp_(\d{8,15})$/);
  if (match) {
    const requestedPhone = `+${match[1]}`;
    if (isDebounced(chatId, `start:${requestedPhone}`, 3000)) return;

    const knownChatId = await getVerifiedChatIdForPhone(requestedPhone);
    if (knownChatId && knownChatId === chatId) {
      await saveVerifiedTgContact(requestedPhone, chatId);
      await run('UPDATE otp_codes SET email = ? WHERE phone = ? AND is_used = 0', [`tg:${chatId}`, requestedPhone]).catch(() => {});
      await deliverOtpToChat(chatId, requestedPhone);
      return;
    }

    const boundOther = await get(
      'SELECT phone FROM users WHERE telegram_chat_id = ? AND phone != ?',
      [chatId, requestedPhone]
    );
    if (boundOther) {
      await sendTelegramMessage(
        chatId,
        `❌ Bu Telegram hisobi allaqachon <code>${boundOther.phone}</code> raqamiga ulangan! Saytda «Kirish» bo‘limidan shu raqam bilan kiring.`,
        { reply_markup: { remove_keyboard: true } }
      );
      return;
    }

    pendingTgAuth.set(chatId, {
      phone: requestedPhone,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    await sendTelegramMessage(
      chatId,
      `🔐 <b>Xavfsizlik tekshiruvi</b>\n\nSaytda kiritilgan raqam: <code>${requestedPhone}</code>\n\nBu raqam sizning Telegramingizga tegishli ekanini tasdiqlash uchun pastdagi <b>"📱 Telefon raqamimni tasdiqlash"</b> tugmasini bosing:`,
      {
        reply_markup: {
          keyboard: [[{ text: '📱 Telefon raqamimni tasdiqlash', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }
    );
  } else if (text === '/start') {
    if (isDebounced(chatId, 'start_plain', 4000)) return;
    await sendTelegramMessage(
      chatId,
      `🚛 <b>IsuzuGo</b> rasmiy boti.\nSaytdan kirishda "Telegram botdan kodni olish (START)" tugmasini bosing.`,
      { reply_markup: { remove_keyboard: true } }
    );
  }
};

let pollingStarted = false;

const startTelegramPolling = async () => {
  if (!isTelegramConfigured()) {
    console.log('ℹ️  Telegram OTP o\'chirilgan (.env da TELEGRAM_BOT_TOKEN yo\'q)');
    return;
  }

  // Production muhitida Webhook o'rnatamiz — dublikat xabar va polling to'qnashuvini 100% yo'qotadi!
  const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL || (process.env.NODE_ENV === 'production' ? 'https://isuzugo.uz/api/telegram/webhook' : '');
  if (webhookUrl) {
    try {
      const res = await tgApi('setWebhook', {
        url: webhookUrl,
        secret_token: WEBHOOK_SECRET,
        drop_pending_updates: true,
        allowed_updates: ['message'],
      });
      if (res?.ok) {
        console.log(`🤖 Telegram OTP Bot (Webhook faol): @${BOT_USERNAME} -> ${webhookUrl}`);
        return;
      }
      console.error('[TG] setWebhook xatosi, polling rejimiga o‘tilmoqda:', res?.description);
    } catch (e) {
      console.error('[TG] setWebhook xatosi:', e.message);
    }
  }

  if (pollingStarted) return;
  pollingStarted = true;
  await tgApi('deleteWebhook', { drop_pending_updates: false }).catch(() => {});
  console.log(`🤖 Telegram OTP Bot (Polling faol): @${BOT_USERNAME}`);

  const poll = async () => {
    let nextDelay = 1200;
    try {
      const data = await tgApi('getUpdates', {
        offset: lastUpdateId + 1,
        timeout: 20,
        allowed_updates: ['message'],
      });

      if (data && !data.ok && data.error_code === 409) {
        nextDelay = 5000;
      } else if (data?.ok && Array.isArray(data.result)) {
        for (const upd of data.result) {
          if (upd.message?.date && upd.message.date < botBootSec - 15) {
            if (upd.update_id > lastUpdateId) lastUpdateId = upd.update_id;
            continue;
          }
          await handleTelegramUpdate(upd);
        }
      }
    } catch {
      nextDelay = 3000;
    }
    setTimeout(poll, nextDelay);
  };

  poll();
};

module.exports = {
  isTelegramConfigured,
  isGatewayConfigured,
  sendViaTelegramGateway,
  BOT_USERNAME,
  WEBHOOK_SECRET,
  handleTelegramUpdate,
  sendTelegramMessage,
  sendDirectOtpToChat,
  getVerifiedChatIdForPhone,
  startTelegramPolling,
};
