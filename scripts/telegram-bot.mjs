import { handleTelegramWebhook } from '../server/telegramBotService.mjs';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

console.log('🤖 Đang khởi động Telegram Bot Thu Chi (Long Polling)...');

async function getMe() {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
  return res.json();
}

async function startPolling() {
  try {
    const me = await getMe();
    if (!me.ok) {
      console.error('❌ Lỗi xác thực Bot Telegram:', me);
      return;
    }
    console.log(`✅ Bot đã kết nối thành công: @${me.result.username} (${me.result.first_name})`);
    console.log('📡 Đang lắng nghe tin nhắn thu chi từ Telegram... Nhấn Ctrl+C để dừng.');

    let offset = 0;
    while (true) {
      try {
        const url = `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${offset}&timeout=25`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            offset = update.update_id + 1;
            try {
              await handleTelegramWebhook(update, BOT_TOKEN);
            } catch (err) {
              console.error('Lỗi xử lý tin nhắn Telegram:', err);
            }
          }
        }
      } catch (pollErr) {
        // Mạng chập chờn hoặc timeout thì đợi 2 giây rồi thử lại
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  } catch (err) {
    console.error('❌ Lỗi khởi động polling:', err);
  }
}

startPolling();
