// telegram.js — Telegram Bot orqali xavfsiz OTP (dublikatsiz va qayta tasdiqlashsiz)
require('dotenv').config();
const { get, run } = require('./db');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || '';

const isTelegramConfigured = () => Boolean(BOT_TOKEN && BOT_USERNAME);

// chatId -> { phone, expiresAt }
const pendingTgAuth = new Map();
const processedUpdateIds = new Set();
const deliveredOtpIds = new Set();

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
    if (deliveredOtpIds.has(`${chatId}:${otp.id}`)) return;
    deliveredOtpIds.add(`${chatId}:${otp.id}`);
    if (deliveredOtpIds.size > 5000) deliveredOtpIds.clear();

    await sendTelegramMessage(
      chatId,
      `🚛 <b>IsuzuGo</b> tasdiqlash kodingiz:\n\n🔐 <code>${otp.code}</code>\n\n⏳ Kod 5 daqiqa amal qiladi. Hech kimga bermang!`,
      { reply_markup: { remove_keyboard: true } }
    );
  } else {
    await sendTelegramMessage(
      chatId,
      `✅ Raqamingiz tasdiqlandi: <code>${cleanPhone}</code>\n\nEndi saytda shu raqamni kiritib "Tasdiqlash kodini olish" tugmasini bosing — kod darhol shu yerga keladi.`,
      { reply_markup: { remove_keyboard: true } }
    );
  }
};

let lastUpdateId = 0;
let pollingStarted = false;

const startTelegramPolling = () => {
  if (!isTelegramConfigured()) {
    console.log('ℹ️  Telegram OTP o\'chirilgan (.env da TELEGRAM_BOT_TOKEN yo\'q)');
    return;
  }
  if (pollingStarted) return;
  pollingStarted = true;

  console.log(`🤖 Telegram OTP Bot faol: @${BOT_USERNAME}`);

  const poll = async () => {
    let nextDelay = 1200;
    try {
      const data = await tgApi('getUpdates', {
        offset: lastUpdateId + 1,
        timeout: 20,
        allowed_updates: ['message'],
      });

      if (data && !data.ok && data.error_code === 409) {
        // Boshqa instance deploy paytida polling qilayotgan bo'lsa biroz kutamiz
        nextDelay = 5000;
      } else if (data?.ok && Array.isArray(data.result)) {
        for (const upd of data.result) {
          if (upd.update_id <= lastUpdateId || processedUpdateIds.has(upd.update_id)) {
            continue;
          }
          lastUpdateId = upd.update_id;
          processedUpdateIds.add(upd.update_id);
          if (processedUpdateIds.size > 5000) processedUpdateIds.clear();

          const msg = upd.message;
          if (!msg) continue;

          // Eski (90 soniyadan oldingi) xabarlarni qayta ishlamaymiz
          if (msg.date && (Date.now() / 1000 - msg.date) > 90) {
            continue;
          }

          const chatId = String(msg.chat.id);
          const fromUserId = msg.from?.id;

          // 1) Foydalanuvchi haqiqiy Telegram kontaktini yuborganda
          if (msg.contact) {
            if (!msg.contact.user_id || msg.contact.user_id !== fromUserId) {
              await sendTelegramMessage(
                chatId,
                `❌ Faqat o‘zingizning Telegram kontaktingizni yuboring! Boshqa odamning kontaktini yuborish taqiqlangan.`
              );
              continue;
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
              continue;
            }

            if (contactPhone !== expectedPhone) {
              pendingTgAuth.delete(chatId);
              await sendTelegramMessage(
                chatId,
                `❌ <b>Raqam mos kelmadi!</b>\n\nSaytda kiritgan raqamingiz: <code>${expectedPhone}</code>\nTelegram raqamingiz: <code>${contactPhone}</code>\n\nSaytga qaytib, aynan o‘zingizning Telegram raqamingizni (<code>${contactPhone}</code>) kiriting!`,
                { reply_markup: { remove_keyboard: true } }
              );
              continue;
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
              continue;
            }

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

            // Agar shu chatId allaqachon aynan shu raqam bilan tasdiqlangan bo'lsa -> qayta kontakt so'ramaymiz!
            const verifiedUser = await get(
              'SELECT id FROM users WHERE phone = ? AND telegram_chat_id = ?',
              [requestedPhone, chatId]
            );
            if (verifiedUser) {
              await run('UPDATE otp_codes SET email = ? WHERE phone = ? AND is_used = 0', [`tg:${chatId}`, requestedPhone]).catch(() => {});
              await deliverOtpToChat(chatId, requestedPhone);
              continue;
            }

            // Agar shu Telegram akkaunt boshqa raqam bilan allaqachon ro'yxatdan o'tgan bo'lsa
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
              continue;
            }

            // Faqat yangi (tasdiqlanmagan) foydalanuvchidan kontakt so'raymiz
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
            await sendTelegramMessage(
              chatId,
              `🚛 <b>IsuzuGo</b> rasmiy boti.\nSaytdan kirishda "Telegram botdan kodni olish (START)" tugmasini bosing.`,
              { reply_markup: { remove_keyboard: true } }
            );
          }
        }
      }
    } catch (e) {
      nextDelay = 3000;
    }
    setTimeout(poll, nextDelay);
  };

  poll();
};

module.exports = {
  isTelegramConfigured,
  BOT_USERNAME,
  sendTelegramMessage,
  startTelegramPolling,
};
