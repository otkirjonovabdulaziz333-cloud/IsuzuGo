// telegram.js — Telegram Bot orqali xavfsiz OTP yuborish (haqiqiy telefon raqam tekshiruvi bilan)
require('dotenv').config();
const { get, run } = require('./db');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || '';

const isTelegramConfigured = () => Boolean(BOT_TOKEN && BOT_USERNAME);

// chatId -> { phone, expiresAt }
const pendingTgAuth = new Map();

const normalizeTgPhone = (raw) => {
  if (!raw) return '';
  const digits = String(raw).replace(/[^\d]/g, '');
  if (digits.startsWith('998') && digits.length === 12) return `+${digits}`;
  return `+${digits}`;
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

const sendTelegramMessage = async (chatId, text, extra = {}) => {
  if (!BOT_TOKEN || !chatId) return false;
  try {
    const data = await tgApi('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      ...extra,
    });
    return Boolean(data?.ok);
  } catch (e) {
    console.error('[TG] sendMessage error:', e.message);
    return false;
  }
};

const deliverOtpToChat = async (chatId, cleanPhone) => {
  const otp = await get(
    'SELECT * FROM otp_codes WHERE phone = ? AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1',
    [cleanPhone, Date.now()]
  );

  if (otp) {
    await sendTelegramMessage(
      chatId,
      `🚛 <b>IsuzuGo</b> tasdiqlash kodingiz:\n\n🔐 <code>${otp.code}</code>\n\n⏳ Kod 5 daqiqa amal qiladi. Hech kimga bermang!`,
      { reply_markup: { remove_keyboard: true } }
    );
  } else {
    await sendTelegramMessage(
      chatId,
      `🚛 <b>IsuzuGo</b> botiga xush kelibsiz!\n\nSaytda telefon raqamingizni kiritib "Tasdiqlash kodini olish" tugmasini bosing, shunda kod shu yerga keladi.`,
      { reply_markup: { remove_keyboard: true } }
    );
  }
};

let lastUpdateId = 0;
const startTelegramPolling = () => {
  if (!isTelegramConfigured()) {
    console.log('ℹ️  Telegram OTP o\'chirilgan (.env da TELEGRAM_BOT_TOKEN yo\'q)');
    return;
  }

  console.log(`🤖 Telegram OTP Bot faol: @${BOT_USERNAME}`);

  const poll = async () => {
    try {
      const data = await tgApi('getUpdates', {
        offset: lastUpdateId + 1,
        timeout: 20,
        allowed_updates: ['message'],
      });

      if (data?.ok && Array.isArray(data.result)) {
        for (const upd of data.result) {
          lastUpdateId = upd.update_id;
          const msg = upd.message;
          if (!msg) continue;

          const chatId = String(msg.chat.id);
          const fromUserId = msg.from?.id;

          // 1) Foydalanuvchi "Telefon raqamimni tasdiqlash" tugmasi orqali kontakt yuborganda:
          if (msg.contact) {
            if (!msg.contact.user_id || msg.contact.user_id !== fromUserId) {
              await sendTelegramMessage(
                chatId,
                `❌ Faqat o‘zingizning Telegram kontaktingizni yuboring! Boshqa odamning kontaktini yuborish mumkin emas.`
              );
              continue;
            }

            const contactPhone = normalizeTgPhone(msg.contact.phone_number);
            const pending = pendingTgAuth.get(chatId);
            const expectedPhone = pending && pending.expiresAt > Date.now() ? pending.phone : null;

            if (expectedPhone && contactPhone !== expectedPhone) {
              await sendTelegramMessage(
                chatId,
                `❌ <b>Raqam mos kelmadi!</b>\n\nSaytda siz <code>${expectedPhone}</code> raqamini kiritgansiz, lekin Telegram hisobingiz <code>${contactPhone}</code> raqamiga ochilgan.\n\nIltimos, saytda o‘zingizning haqiqiy Telegram raqamingizni kiriting!`,
                { reply_markup: { remove_keyboard: true } }
              );
              pendingTgAuth.delete(chatId);
              continue;
            }

            // Bitta Telegram akkaunt bilan 2 ta boshqa telefon raqamiga ulanib ketishining oldini olish
            const boundOther = await get(
              'SELECT phone FROM users WHERE telegram_chat_id = ? AND phone != ?',
              [chatId, contactPhone]
            );
            if (boundOther) {
              await sendTelegramMessage(
                chatId,
                `❌ Bu Telegram hisobi allaqachon <code>${boundOther.phone}</code> raqamiga ulangan!`,
                { reply_markup: { remove_keyboard: true } }
              );
              continue;
            }

            // Raqam tasdiqlandi! Bazada saqlaymiz (yoki yangi ro'yxatdan o'tishda verify-otp bog'laydi)
            await run('UPDATE users SET telegram_chat_id = ? WHERE phone = ?', [chatId, contactPhone]).catch(() => {});
            await run('UPDATE otp_codes SET email = ? WHERE phone = ? AND is_used = 0', [`tg:${chatId}`, contactPhone]).catch(() => {});
            pendingTgAuth.delete(chatId);

            await deliverOtpToChat(chatId, contactPhone);
            continue;
          }

          if (!msg.text) continue;
          const text = msg.text.trim();

          // 2) Deep link: /start otp_998901234567
          const match = text.match(/^\/start\s+otp_(\d{9,15})$/);
          if (match) {
            const requestedPhone = `+${match[1]}`;

            // Agar bu Telegram chatId avval aynan shu raqam bilan tasdiqlangan bo'lsa, darhol kod beramiz
            const verifiedUser = await get(
              'SELECT * FROM users WHERE phone = ? AND telegram_chat_id = ?',
              [requestedPhone, chatId]
            );

            if (verifiedUser) {
              await deliverOtpToChat(chatId, requestedPhone);
            } else {
              // Aks holda — Telegram kontaktni majburiy so'raymiz (boshqa odam raqamiga kod bermaymiz!)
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
            }
          } else if (text === '/start') {
            await sendTelegramMessage(
              chatId,
              `🚛 <b>IsuzuGo</b> rasmiy boti.\nSaytdan kirishda "Telegram orqali kod olish" tugmasini bosing.`
            );
          }
        }
      }
    } catch (e) {
      // silent retry
    }
    setTimeout(poll, 1500);
  };

  poll();
};

module.exports = {
  isTelegramConfigured,
  BOT_USERNAME,
  sendTelegramMessage,
  startTelegramPolling,
};
