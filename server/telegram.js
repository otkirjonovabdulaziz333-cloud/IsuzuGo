// telegram.js — Telegram Bot orqali bepul OTP yuborish
require('dotenv').config();
const { get, run } = require('./db');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || '';

const isTelegramConfigured = () => Boolean(BOT_TOKEN && BOT_USERNAME);

const tgApi = async (method, body = {}) => {
  if (!BOT_TOKEN) return null;
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
};

const sendTelegramMessage = async (chatId, text) => {
  if (!BOT_TOKEN || !chatId) return false;
  try {
    const data = await tgApi('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    });
    return Boolean(data?.ok);
  } catch (e) {
    console.error('[TG] sendMessage error:', e.message);
    return false;
  }
};

// Foydalanuvchi botga /start otp_+998... yuborganda darhol OTP kodini jo'natamiz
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
          if (!msg || !msg.text) continue;

          const chatId = String(msg.chat.id);
          const text = msg.text.trim();

          // Deep link: /start otp_998901234567
          const match = text.match(/^\/start\s+otp_(\d{9,15})$/);
          if (match) {
            const cleanPhone = `+${match[1]}`;
            // Agar foydalanuvchi bor bo'lsa chat_id ni saqlaymiz
            await run('UPDATE users SET telegram_chat_id = ? WHERE phone = ?', [chatId, cleanPhone]).catch(() => {});

            const otp = await get(
              'SELECT * FROM otp_codes WHERE phone = ? AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1',
              [cleanPhone, Date.now()]
            );

            if (otp) {
              await sendTelegramMessage(
                chatId,
                `🚛 <b>IsuzuGo</b> tasdiqlash kodingiz:\n\n🔐 <code>${otp.code}</code>\n\n⏳ Kod 5 daqiqa amal qiladi. Hech kimga bermang!`
              );
            } else {
              await sendTelegramMessage(
                chatId,
                `🚛 <b>IsuzuGo</b> botiga xush kelibsiz!\n\nSaytda telefon raqamingizni kiritib "Kod olish" tugmasini bosing, shunda kod shu yerga keladi.`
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
