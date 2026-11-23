import { getAccessToken } from './sheetsService.mjs';

const DEFAULT_BOT_TOKEN = '';
const DEFAULT_SPREADSHEET_ID = '16eWBBZOcFzrpoU66r3Ma3DM5ngX7JqMPtXxasggyS-s';
const TAB_NAME = 'CHI_TIEU';

/**
 * Format tiền tệ:
 * Theo quy ước của người dùng, số tiền giản bớt 3 số 0 ở sau (50 là 50, không phải 50.000).
 * Ví dụ: 50 -> "50", 800 -> "800", 2941 -> "2.941"
 */
export function formatMoneyVND(amount) {
  const num = Math.round(Number(amount || 0));
  return new Intl.NumberFormat('vi-VN').format(num);
}

/**
 * Chuyển đổi chuỗi số tiền từ tin nhắn sang số tiền giản bớt 3 số 0 (50 là 50):
 * - Nhập 50 -> 50
 * - Nhập 50k -> 50
 * - Nhập 1.5tr hoặc 1tr5 -> 1500
 * - Nếu lỡ gõ 50000 (đầy đủ 3 số 0) -> tự động giản bớt 3 số 0 thành 50
 */
export function parseAmount(str) {
  if (!str) return null;
  const clean = String(str).trim().toLowerCase().replace(/,/g, '.');

  // Khớp triệu: 1.5tr, 2 triệu, 10m -> 1500, 2000
  const trieuMatch = clean.match(/^([\d.]+)\s*(tr|trieu|triệu|m)$/);
  if (trieuMatch) {
    const val = parseFloat(trieuMatch[1]);
    if (!isNaN(val)) return Math.round(val * 1000); // 1.5tr = 1500
  }

  // Khớp dạng 1tr5, 2tr8 -> 1500, 2800
  const trLeMatch = clean.match(/^(\d+)\s*tr\s*(\d+)$/);
  if (trLeMatch) {
    const tr = parseInt(trLeMatch[1]);
    const le = parseInt(trLeMatch[2]);
    const leNormalized = le < 10 ? le * 100 : (le < 100 ? le * 10 : le);
    return tr * 1000 + leNormalized;
  }

  // Khớp nghìn: 50k, 50nghìn, 50ngan -> 50
  const nghinMatch = clean.match(/^([\d.]+)\s*(k|nghin|nghìn|ngan|ngàn)$/);
  if (nghinMatch) {
    const val = parseFloat(nghinMatch[1]);
    if (!isNaN(val)) return val; // 50k = 50
  }

  // Khớp số thuần: 50 (là 50), nếu người dùng lỡ tay gõ 50000 thì tự động giản bớt 3 số 0 thành 50
  const rawNum = parseFloat(clean.replace(/\./g, ''));
  if (!isNaN(rawNum)) {
    if (rawNum >= 10000) {
      return Math.round(rawNum / 1000); // 50000 -> 50
    }
    return rawNum; // 50 -> 50
  }

  return null;
}

/**
 * Tự động nhận diện tài khoản nguồn
 */
export function detectAccount(text) {
  const t = text.toLowerCase();
  if (t.includes('momo')) return 'Momo';
  if (t.includes('vcb') || t.includes('vietcombank')) return 'Vietcombank';
  if (t.includes('tech') || t.includes('tcb')) return 'Techcombank';
  if (t.includes('tien mat') || t.includes('tiền mặt')) return 'Tiền mặt';
  if (t.includes('tp') || t.includes('tpbank')) return 'Tp';
  return 'Tp'; // Mặc định tài khoản phổ biến nhất
}

/**
 * Tự động nhận diện hạng mục thu chi dựa trên từ khóa tiếng Việt
 */
export function detectCategory(text, type = 'Chi') {
  const t = text.toLowerCase();
  if (type === 'Thu') {
    if (t.includes('luong') || t.includes('lương') || t.includes('thưởng')) return 'Lương';
    if (t.includes('ban') || t.includes('bán') || t.includes('khach') || t.includes('đơn')) return 'Bán hàng';
    return 'Thu khác';
  }

  if (
    t.includes('ăn') || t.includes('an ') || t.includes('com') || t.includes('cơm') ||
    t.includes('pho') || t.includes('phở') || t.includes('bun') || t.includes('bún') ||
    t.includes('cafe') || t.includes('cà phê') || t.includes('tra') || t.includes('trà') ||
    t.includes('lau') || t.includes('lẩu') || t.includes('nhau') || t.includes('nhậu') ||
    t.includes('banh') || t.includes('bánh') || t.includes('nuoc') || t.includes('nước')
  ) {
    return 'Cá nhân';
  }

  if (
    t.includes('xang') || t.includes('xăng') || t.includes('xe') ||
    t.includes('grab') || t.includes('taxi') || t.includes('gui xe') || t.includes('gửi xe')
  ) {
    return 'Cá nhân';
  }

  if (
    t.includes('dien') || t.includes('điện') || t.includes('nuoc') || t.includes('nước sinh hoạt') ||
    t.includes('wifi') || t.includes('net') || t.includes('nha') || t.includes('nhà') ||
    t.includes('thuoc') || t.includes('thuốc') || t.includes('kham') || t.includes('khám')
  ) {
    return 'Gia đình';
  }

  return 'Cá nhân';
}

/**
 * Chuẩn hóa ngày hôm nay dạng DD/MM/YYYY
 */
export function getTodayVN() {
  const d = new Date(Date.now() + 7 * 3600 * 1000); // Giờ Việt Nam (UTC+7)
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Gửi tin nhắn qua Telegram Bot API
 */
export async function sendTelegramMessage(chatId, text, options = {}) {
  const token = options.token || process.env.TELEGRAM_BOT_TOKEN || DEFAULT_BOT_TOKEN;
  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  const payload = {
    chat_id: chatId,
    text,
    parse_mode: options.parse_mode || 'HTML',
    ...options,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  return res.json();
}

/**
 * Sửa tin nhắn đã gửi (dành cho inline button)
 */
export async function editTelegramMessage(chatId, messageId, text, options = {}) {
  const token = options.token || process.env.TELEGRAM_BOT_TOKEN || DEFAULT_BOT_TOKEN;
  const url = `https://api.telegram.org/bot${token}/editMessageText`;

  const payload = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: options.parse_mode || 'HTML',
    ...options,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  return res.json();
}

/**
 * Trả lời callback query từ Inline Button
 */
export async function answerCallbackQuery(callbackQueryId, text = '', showAlert = false, token = DEFAULT_BOT_TOKEN) {
  const url = `https://api.telegram.org/bot${token}/answerCallbackQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      text,
      show_alert: showAlert,
    }),
  });
  return res.json();
}

/**
 * Đọc tất cả các dòng trong Sheet CHI_TIEU
 */
export async function getSheetRows(spreadsheetId = DEFAULT_SPREADSHEET_ID) {
  const token = await getAccessToken();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${TAB_NAME}!A1:K1500`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return data.values || [];
}

/**
 * Tính toán số dư các tài khoản hiện tại từ toàn bộ lịch sử Sheet
 */
export async function calculateBalances(spreadsheetId = DEFAULT_SPREADSHEET_ID) {
  const rows = await getSheetRows(spreadsheetId);
  if (rows.length <= 1) return {};

  const balances = {};
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row[0]) continue;
    const type = row[2]; // Thu / Chi / Chuyển khoản
    const acc = row[3]; // tai_khoan
    const amount = parseFloat(String(row[4] || 0).replace(/,/g, '')) || 0;
    const targetAcc = row[6]; // tai_khoan_nhan

    if (acc) {
      if (!balances[acc]) balances[acc] = 0;
      if (type === 'Thu') balances[acc] += amount;
      else if (type === 'Chi' || type === 'Chuyển khoản') balances[acc] -= amount;
    }

    if (type === 'Chuyển khoản' && targetAcc) {
      if (!balances[targetAcc]) balances[targetAcc] = 0;
      balances[targetAcc] += amount;
    }
  }

  return balances;
}

/**
 * Thêm một khoản thu chi mới vào Sheet CHI_TIEU
 */
export async function addExpenseToSheet({
  type = 'Chi',
  amount,
  account = 'Tp',
  category = 'Cá nhân',
  note = '',
  targetAccount = '',
  hashtag = '#tele',
  spreadsheetId = DEFAULT_SPREADSHEET_ID,
}) {
  const token = await getAccessToken();
  const today = getTodayVN();
  const id = `ID-${Date.now()}`;

  // Tính số dư ảo trước đó của tài khoản này
  const balancesBefore = await calculateBalances(spreadsheetId);
  const currentAccBal = balancesBefore[account] || 0;
  let newAccBal = currentAccBal;
  if (type === 'Thu') newAccBal += amount;
  else if (type === 'Chi' || type === 'Chuyển khoản') newAccBal -= amount;

  let soDuAo = String(newAccBal);
  if (type === 'Chuyển khoản' && targetAccount) {
    const targetBal = (balancesBefore[targetAccount] || 0) + amount;
    soDuAo = `${newAccBal}|${targetBal}`;
  }

  const rowData = [
    id,
    today,
    type,
    account,
    String(amount),
    category,
    targetAccount || '',
    note || '',
    soDuAo,
    hashtag,
    note || '',
  ];

  const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${TAB_NAME}!A:K:append?valueInputOption=USER_ENTERED`;
  const res = await fetch(appendUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values: [rowData] }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Sheets append error: ${errText}`);
  }

  return {
    id,
    date: today,
    type,
    account,
    amount,
    category,
    note,
    targetAccount,
    newBalance: newAccBal,
  };
}

/**
 * Lấy danh sách giao dịch gần nhất
 */
export async function getRecentTransactions(limit = 5, spreadsheetId = DEFAULT_SPREADSHEET_ID) {
  const rows = await getSheetRows(spreadsheetId);
  if (rows.length <= 1) return [];

  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[0]) continue;
    list.push({
      sheetRowIndex: i + 1, // Dòng 1-based trong Sheet
      id: r[0],
      date: r[1] || '',
      type: r[2] || 'Chi',
      account: r[3] || 'Tp',
      amount: parseFloat(String(r[4] || 0).replace(/,/g, '')) || 0,
      category: r[5] || '',
      targetAccount: r[6] || '',
      note: r[7] || r[10] || '',
      soDuAo: r[8] || '',
    });
  }

  // Đảo ngược để lấy mới nhất trước
  list.reverse();
  return list.slice(0, limit);
}

/**
 * Sửa giao dịch (theo ID hoặc theo STT gần nhất: 1, 2, 3...)
 */
export async function updateExpenseInSheet(idOrIndex, updates = {}, spreadsheetId = DEFAULT_SPREADSHEET_ID) {
  const rows = await getSheetRows(spreadsheetId);
  if (rows.length <= 1) throw new Error('Không có dữ liệu trong Sheet');

  let targetRowIndex = -1;
  let targetRowData = null;

  // Nếu idOrIndex là số nhỏ (1, 2, 3...) -> hiểu là STT giao dịch gần nhất
  const numIndex = parseInt(String(idOrIndex).trim());
  if (!isNaN(numIndex) && numIndex >= 1 && numIndex <= 30 && !String(idOrIndex).startsWith('ID-')) {
    const recent = await getRecentTransactions(numIndex, spreadsheetId);
    if (recent.length >= numIndex) {
      const item = recent[numIndex - 1];
      targetRowIndex = item.sheetRowIndex;
      targetRowData = rows[targetRowIndex - 1];
    }
  } else {
    // Tìm theo ID chính xác
    const searchId = String(idOrIndex).trim();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i] && rows[i][0] === searchId) {
        targetRowIndex = i + 1;
        targetRowData = rows[i];
        break;
      }
    }
  }

  if (targetRowIndex === -1 || !targetRowData) {
    throw new Error(`Không tìm thấy giao dịch với mã hoặc STT: "${idOrIndex}"`);
  }

  // Cập nhật các trường
  const updatedRow = [...targetRowData];
  while (updatedRow.length < 11) updatedRow.push('');

  if (updates.amount !== undefined) updatedRow[4] = String(updates.amount);
  if (updates.note !== undefined) {
    updatedRow[7] = updates.note;
    updatedRow[10] = updates.note;
  }
  if (updates.category !== undefined) updatedRow[5] = updates.category;
  if (updates.account !== undefined) updatedRow[3] = updates.account;
  if (updates.type !== undefined) updatedRow[2] = updates.type;

  const token = await getAccessToken();
  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${TAB_NAME}!A${targetRowIndex}:K${targetRowIndex}?valueInputOption=USER_ENTERED`;

  const res = await fetch(updateUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values: [updatedRow] }),
  });

  if (!res.ok) {
    throw new Error(`Lỗi cập nhật Google Sheet: ${await res.text()}`);
  }

  return {
    sheetRowIndex: targetRowIndex,
    id: updatedRow[0],
    date: updatedRow[1],
    type: updatedRow[2],
    account: updatedRow[3],
    amount: parseFloat(String(updatedRow[4] || 0).replace(/,/g, '')) || 0,
    category: updatedRow[5],
    note: updatedRow[7],
  };
}

/**
 * Xóa giao dịch trong Sheet (theo ID hoặc STT)
 */
export async function deleteExpenseFromSheet(idOrIndex, spreadsheetId = DEFAULT_SPREADSHEET_ID) {
  const rows = await getSheetRows(spreadsheetId);
  if (rows.length <= 1) throw new Error('Không có dữ liệu trong Sheet');

  let targetRowIndex = -1;
  let targetRowData = null;

  const numIndex = parseInt(String(idOrIndex).trim());
  if (!isNaN(numIndex) && numIndex >= 1 && numIndex <= 30 && !String(idOrIndex).startsWith('ID-')) {
    const recent = await getRecentTransactions(numIndex, spreadsheetId);
    if (recent.length >= numIndex) {
      const item = recent[numIndex - 1];
      targetRowIndex = item.sheetRowIndex;
      targetRowData = rows[targetRowIndex - 1];
    }
  } else {
    const searchId = String(idOrIndex).trim();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i] && rows[i][0] === searchId) {
        targetRowIndex = i + 1;
        targetRowData = rows[i];
        break;
      }
    }
  }

  if (targetRowIndex === -1 || !targetRowData) {
    throw new Error(`Không tìm thấy giao dịch với mã hoặc STT: "${idOrIndex}"`);
  }

  const token = await getAccessToken();
  // Xóa nội dung dòng đó
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${TAB_NAME}!A${targetRowIndex}:K${targetRowIndex}:clear`;
  const res = await fetch(clearUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Lỗi xóa trên Google Sheet: ${await res.text()}`);
  }

  return {
    deletedId: targetRowData[0],
    type: targetRowData[2],
    amount: parseFloat(String(targetRowData[4] || 0).replace(/,/g, '')) || 0,
    note: targetRowData[7] || targetRowData[10],
  };
}

/**
 * Báo cáo tổng thu, tổng chi và số dư
 */
export async function getFinancialSummary(spreadsheetId = DEFAULT_SPREADSHEET_ID) {
  const rows = await getSheetRows(spreadsheetId);
  const todayStr = getTodayVN();
  const currentMonthStr = todayStr.substring(3); // '11/2026'

  let todayIncome = 0;
  let todayExpense = 0;
  let monthIncome = 0;
  let monthExpense = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[0]) continue;
    const date = String(r[1] || '').trim();
    const type = r[2];
    const amount = parseFloat(String(r[4] || 0).replace(/,/g, '')) || 0;

    if (type === 'Thu') {
      if (date === todayStr) todayIncome += amount;
      if (date.endsWith(currentMonthStr)) monthIncome += amount;
    } else if (type === 'Chi') {
      if (date === todayStr) todayExpense += amount;
      if (date.endsWith(currentMonthStr)) monthExpense += amount;
    }
  }

  const balances = await calculateBalances(spreadsheetId);
  return {
    todayIncome,
    todayExpense,
    monthIncome,
    monthExpense,
    balances,
    todayStr,
    currentMonthStr,
  };
}

/**
 * Xử lý tin nhắn đến từ Telegram Webhook hoặc Long Polling
 */
export async function processTelegramMessage(message, token = DEFAULT_BOT_TOKEN) {
  const chatId = message.chat?.id;
  const rawText = (message.text || '').trim();
  if (!chatId || !rawText) return;

  const textLower = rawText.toLowerCase();

  // 1. LỆNH /START & /HELP
  if (textLower === '/start' || textLower === '/help' || textLower === 'help' || textLower === 'hdsd') {
    const helpMsg = `
🤖 <b>TRỢ LÝ QUẢN LÝ THU CHI TELEGRAM</b>
<i>(Quy ước số tiền: Giản bớt 3 số 0. Điền 50 là 50, 800 là 800)</i>

💡 <b>CÁCH THÊM THU CHI NHANH:</b>
• <code>chi 50 ăn trưa</code> (hoặc <code>cafe 35</code>, <code>đổ xăng 60</code>)
• <code>chi 250 tiền điện vcb</code> (chỉ định tài khoản)
• <code>thu 7553 tiền lương</code>
• <code>chuyen 500 tp sang momo</code>

✏️ <b>CÁCH SỬA & XÓA GIAO DỊCH:</b>
• <code>/ds</code> hoặc <code>/xem</code>: Xem 5 giao dịch mới nhất kèm nút bấm Sửa/Xóa.
• <code>/sua 1 tien 60</code>: Sửa số tiền của giao dịch gần nhất (#1) thành 60.
• <code>/sua 1 nd ăn trưa bún bò</code>: Sửa nội dung của giao dịch #1.
• <code>/xoa 1</code>: Xóa giao dịch gần nhất (#1).

📊 <b>TRA CỨU & BÁO CÁO:</b>
• <code>/sodu</code> hoặc <code>/vi</code>: Xem số dư các ví tài khoản.
• <code>/baocao</code> hoặc <code>/thongke</code>: Báo cáo thu chi hôm nay & tháng này.
`;
    await sendTelegramMessage(chatId, helpMsg, { token });
    return;
  }

  // 2. LỆNH XEM SỐ DƯ: /sodu, /vi, sodu, vi
  if (textLower === '/sodu' || textLower === '/vi' || textLower === 'sodu' || textLower === 'vi' || textLower === 'số dư') {
    const balances = await calculateBalances();
    let total = 0;
    let detailLines = [];

    for (const [acc, bal] of Object.entries(balances)) {
      total += bal;
      detailLines.push(`• <b>${acc}</b>: <code>${formatMoneyVND(bal)}</code>`);
    }

    const msg = `
💳 <b>SỐ DƯ TÀI KHOẢN HIỆN TẠI:</b>
${detailLines.join('\n') || 'Chưa có tài khoản nào'}
━━━━━━━━━━━━━━━━━━━━
💰 <b>TỔNG TÀI SẢN:</b> <b>${formatMoneyVND(total)}</b>
`;
    await sendTelegramMessage(chatId, msg, {
      token,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '📋 Xem 5 giao dịch gần nhất', callback_data: 'cb:list' },
            { text: '📊 Báo cáo tháng', callback_data: 'cb:report' },
          ],
        ],
      },
    });
    return;
  }

  // 3. LỆNH BÁO CÁO / THỐNG KÊ: /baocao, /thongke
  if (textLower === '/baocao' || textLower === '/thongke' || textLower === 'baocao' || textLower === 'thongke') {
    const sum = await getFinancialSummary();
    const todayNet = sum.todayIncome - sum.todayExpense;
    const monthNet = sum.monthIncome - sum.monthExpense;

    const msg = `
📊 <b>BÁO CÁO TÀI CHÍNH THU CHI</b>

📅 <b>HÔM NAY (${sum.todayStr}):</b>
• 🟢 Thu: <code>+${formatMoneyVND(sum.todayIncome)}</code>
• 🔴 Chi: <code>-${formatMoneyVND(sum.todayExpense)}</code>
• ⚖️ Chênh lệch: <b>${todayNet >= 0 ? '+' : ''}${formatMoneyVND(todayNet)}</b>

🗓️ <b>THÁNG ${sum.currentMonthStr}:</b>
• 🟢 Tổng thu: <code>+${formatMoneyVND(sum.monthIncome)}</code>
• 🔴 Tổng chi: <code>-${formatMoneyVND(sum.monthExpense)}</code>
• 📈 Dư tích lũy: <b>${monthNet >= 0 ? '+' : ''}${formatMoneyVND(monthNet)}</b>
`;
    await sendTelegramMessage(chatId, msg, {
      token,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '💳 Xem số dư các ví', callback_data: 'cb:balance' },
            { text: '📋 Danh sách gần nhất', callback_data: 'cb:list' },
          ],
        ],
      },
    });
    return;
  }

  // 4. LỆNH XEM DANH SÁCH: /ds, /xem, ds, xem
  if (textLower === '/ds' || textLower === '/xem' || textLower === 'ds' || textLower === 'xem') {
    const recent = await getRecentTransactions(5);
    if (recent.length === 0) {
      await sendTelegramMessage(chatId, '📋 Chưa có giao dịch nào được ghi nhận.', { token });
      return;
    }

    let textList = `📋 <b>5 GIAO DỊCH MỚI NHẤT:</b>\n\n`;
    const keyboard = [];

    recent.forEach((item, idx) => {
      const stt = idx + 1;
      const isIncome = item.type === 'Thu';
      const isTransfer = item.type === 'Chuyển khoản';
      const sign = isIncome ? '+' : '-';
      const icon = isIncome ? '🟢' : (isTransfer ? '🔄' : '🔴');
      const formatted = formatMoneyVND(item.amount);

      textList += `<b>#${stt}</b> [${item.date}] ${icon} <b>${item.type}</b>: <code>${sign}${formatted}</code>\n`;
      textList += `   📝 <i>${item.note || 'Không có ghi chú'}</i> | 💳 ${item.account}${isTransfer ? ' ➔ ' + item.targetAccount : ''}\n\n`;

      keyboard.push([
        { text: `✏️ Sửa #${stt}`, callback_data: `cb:edit_prompt:${item.id}:${stt}` },
        { text: `🗑️ Xóa #${stt}`, callback_data: `cb:del:${item.id}:${stt}` },
      ]);
    });

    keyboard.push([
      { text: '💳 Xem số dư', callback_data: 'cb:balance' },
      { text: '📊 Báo cáo tháng', callback_data: 'cb:report' },
    ]);

    await sendTelegramMessage(chatId, textList, {
      token,
      reply_markup: { inline_keyboard: keyboard },
    });
    return;
  }

  // 5. LỆNH SỬA GIAO DỊCH: /sua <id_or_stt> [tien <số>] [nd <nội dung>]
  if (textLower.startsWith('/sua') || textLower.startsWith('sua ')) {
    const parts = rawText.split(/\s+/);
    // Ví dụ: /sua 1 tien 60k
    // hoặc: /sua 1 nd ăn trưa phở bò
    if (parts.length < 4) {
      const errMsg = `
⚠️ <b>CÚ PHÁP SỬA GIAO DỊCH:</b>
• Sửa số tiền: <code>/sua &lt;STT&gt; tien &lt;số tiền mới&gt;</code>
  <i>Ví dụ:</i> <code>/sua 1 tien 60k</code>
• Sửa nội dung: <code>/sua &lt;STT&gt; nd &lt;nội dung mới&gt;</code>
  <i>Ví dụ:</i> <code>/sua 1 nd ăn trưa bún bò</code>
`;
      await sendTelegramMessage(chatId, errMsg, { token });
      return;
    }

    const targetKey = parts[1]; // 1 hoặc ID-xxx
    const editField = parts[2].toLowerCase(); // 'tien' hoặc 'nd' hoặc 'note'
    const editValue = parts.slice(3).join(' ');

    const updates = {};
    if (editField === 'tien' || editField === 'tiền' || editField === 'amount') {
      const parsed = parseAmount(editValue);
      if (!parsed) {
        await sendTelegramMessage(chatId, '❌ Số tiền không hợp lệ. Vui lòng nhập ví dụ: <code>60</code>, <code>100</code>, <code>1500</code>', { token });
        return;
      }
      updates.amount = parsed;
    } else if (editField === 'nd' || editField === 'note' || editField === 'ghichu') {
      updates.note = editValue;
    } else {
      await sendTelegramMessage(chatId, '❌ Trường cần sửa không đúng. Vui lòng dùng <code>tien</code> hoặc <code>nd</code>.', { token });
      return;
    }

    try {
      const updated = await updateExpenseInSheet(targetKey, updates);
      const successMsg = `
✅ <b>ĐÃ CẬP NHẬT GIAO DỊCH THÀNH CÔNG!</b>
━━━━━━━━━━━━━━━━━━━━
• 🆔 Mã: <code>${updated.id}</code>
• 📅 Ngày: <b>${updated.date}</b>
• 📌 Loại: <b>${updated.type}</b>
• 💸 Số tiền: <b>${formatMoneyVND(updated.amount)}</b>
• 📝 Ghi chú: <b>${updated.note}</b>
• 💳 Tài khoản: <b>${updated.account}</b>
`;
      await sendTelegramMessage(chatId, successMsg, { token });
    } catch (err) {
      await sendTelegramMessage(chatId, `❌ Lỗi khi sửa giao dịch: ${err.message}`, { token });
    }
    return;
  }

  // 6. LỆNH XÓA GIAO DỊCH: /xoa <id_or_stt>
  if (textLower.startsWith('/xoa') || textLower.startsWith('xoa ')) {
    const parts = rawText.split(/\s+/);
    if (parts.length < 2) {
      await sendTelegramMessage(chatId, '⚠️ Vui lòng cung cấp STT hoặc mã giao dịch để xóa. Ví dụ: <code>/xoa 1</code> hoặc <code>/ds</code> để xem danh sách.', { token });
      return;
    }

    const targetKey = parts[1];
    try {
      const del = await deleteExpenseFromSheet(targetKey);
      const msg = `
🗑️ <b>ĐÃ XÓA GIAO DỊCH THÀNH CÔNG!</b>
• Giao dịch: <code>${del.deletedId}</code>
• Số tiền: <b>${formatMoneyVND(del.amount)}</b> (${del.note})
`;
      await sendTelegramMessage(chatId, msg, { token });
    } catch (err) {
      await sendTelegramMessage(chatId, `❌ Lỗi khi xóa: ${err.message}`, { token });
    }
    return;
  }

  // 7. LỆNH CHUYỂN KHOẢN: /chuyen 500k vcb sang momo (hoặc chuyen 500k từ vcb qua momo)
  if (textLower.startsWith('/chuyen') || textLower.startsWith('chuyen ') || textLower.startsWith('chuyển ')) {
    let clean = rawText.replace(/^\/?(chuyen|chuyển)\s+/i, '');
    const tokens = clean.split(/\s+/);
    const amountVal = parseAmount(tokens[0]);

    if (!amountVal) {
      await sendTelegramMessage(chatId, '⚠️ Cú pháp chuyển tiền: <code>chuyen 500k từ vcb sang momo</code>', { token });
      return;
    }

    let fromAcc = 'Tp';
    let toAcc = 'Momo';

    if (clean.includes('sang') || clean.includes('qua') || clean.includes('đến') || clean.includes('->')) {
      const splitPair = clean.split(/sang|qua|đến|->/i);
      fromAcc = detectAccount(splitPair[0]);
      toAcc = detectAccount(splitPair[1]);
    }

    try {
      const res = await addExpenseToSheet({
        type: 'Chuyển khoản',
        amount: amountVal,
        account: fromAcc,
        targetAccount: toAcc,
        category: 'Chuyển tiền',
        note: `Chuyển từ ${fromAcc} sang ${toAcc}`,
      });

      const msg = `
🔄 <b>GHI NHẬN CHUYỂN KHOẢN THÀNH CÔNG!</b>
━━━━━━━━━━━━━━━━━━━━
• 💸 Số tiền: <b>${formatMoneyVND(amountVal)}</b>
• 📤 Từ ví: <b>${fromAcc}</b>
• 📥 Đến ví: <b>${toAcc}</b>
• 📅 Ngày: <b>${res.date}</b>
• 💰 Số dư ví ${fromAcc}: <b>${formatMoneyVND(res.newBalance)}</b>
`;
      await sendTelegramMessage(chatId, msg, {
        token,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '✏️ Sửa số tiền', callback_data: `cb:edit_prompt:${res.id}:1` },
              { text: '🗑️ Xóa giao dịch này', callback_data: `cb:del:${res.id}:1` },
            ],
          ],
        },
      });
    } catch (err) {
      await sendTelegramMessage(chatId, `❌ Lỗi khi ghi chuyển khoản: ${err.message}`, { token });
    }
    return;
  }

  // 8. TỰ ĐỘNG NHẬN DIỆN THU / CHI TỰ NHIÊN:
  // Ví dụ:
  // "chi 50k ăn trưa"
  // "thu 15tr tiền lương"
  // "cafe 35k"
  // "đổ xăng 70k"
  let txType = null;
  let remainingText = rawText;

  if (/^\/?chi\b/i.test(remainingText)) {
    txType = 'Chi';
    remainingText = remainingText.replace(/^\/?chi\s+/i, '');
  } else if (/^\/?thu\b/i.test(remainingText)) {
    txType = 'Thu';
    remainingText = remainingText.replace(/^\/?thu\s+/i, '');
  } else {
    // Nhận diện từ khóa chi tiêu quen thuộc
    const expenseKeywords = ['cafe', 'cà phê', 'ăn', 'cơm', 'phở', 'bún', 'xăng', 'mua', 'đổ xăng', 'gửi xe', 'siêu thị'];
    for (const kw of expenseKeywords) {
      if (textLower.includes(kw)) {
        txType = 'Chi';
        break;
      }
    }
  }

  if (txType) {
    // Tìm cụm số tiền trong chuỗi
    // Các dạng: 50k, 1.5tr, 50.000, 50000, 35
    const words = remainingText.split(/\s+/);
    let foundAmount = null;
    let amountIndex = -1;

    for (let i = 0; i < words.length; i++) {
      const testVal = parseAmount(words[i]);
      if (testVal !== null && testVal > 0) {
        foundAmount = testVal;
        amountIndex = i;
        break;
      }
    }

    if (foundAmount) {
      // Bỏ từ số tiền ra khỏi ghi chú
      const noteWords = words.filter((_, idx) => idx !== amountIndex);
      const note = noteWords.join(' ').trim() || (txType === 'Chi' ? 'Chi tiêu' : 'Thu nhập');
      const account = detectAccount(rawText);
      const category = detectCategory(note, txType);

      try {
        const res = await addExpenseToSheet({
          type: txType,
          amount: foundAmount,
          account,
          category,
          note,
        });

        const icon = txType === 'Thu' ? '🟢' : '🔴';
        const sign = txType === 'Thu' ? '+' : '-';

        const msg = `
${icon} <b>GHI NHẬN ${txType.toUpperCase()} THÀNH CÔNG!</b>
━━━━━━━━━━━━━━━━━━━━
• 💸 Số tiền: <b>${sign}${formatMoneyVND(foundAmount)}</b>
• 📝 Nội dung: <b>${note}</b>
• 🏷️ Hạng mục: <b>${category}</b>
• 💳 Tài khoản: <b>${account}</b>
• 📅 Ngày: <b>${res.date}</b>
• 💰 Số dư ví ${account}: <b>${formatMoneyVND(res.newBalance)}</b>
`;
        await sendTelegramMessage(chatId, msg, {
          token,
          reply_markup: {
            inline_keyboard: [
              [
                { text: '✏️ Sửa số tiền', callback_data: `cb:edit_prompt:${res.id}:1` },
                { text: '📝 Sửa ghi chú', callback_data: `cb:edit_note:${res.id}:1` },
              ],
              [
                { text: '🗑️ Xóa giao dịch này', callback_data: `cb:del:${res.id}:1` },
                { text: '💳 Xem số dư', callback_data: 'cb:balance' },
              ],
            ],
          },
        });
        return;
      } catch (err) {
        await sendTelegramMessage(chatId, `❌ Lỗi khi ghi Google Sheet: ${err.message}`, { token });
        return;
      }
    }
  }

  // 9. Phản hồi nếu không khớp lệnh nào
  const unknownMsg = `
❓ Tôi chưa hiểu yêu cầu: "<i>${rawText}</i>"

👉 <b>Ví dụ nhập nhanh:</b>
• <code>chi 50k ăn trưa</code>
• <code>thu 15tr tiền lương</code>
• <code>cafe 35k</code>
• Gõ <code>/help</code> để xem tất cả lệnh.
`;
  await sendTelegramMessage(chatId, unknownMsg, { token });
}

/**
 * Xử lý khi người dùng nhấn nút Inline Keyboard trên Telegram
 */
export async function processTelegramCallbackQuery(callbackQuery, token = DEFAULT_BOT_TOKEN) {
  const queryId = callbackQuery.id;
  const data = callbackQuery.data || '';
  const message = callbackQuery.message;
  const chatId = message?.chat?.id;
  const messageId = message?.message_id;

  if (!data || !chatId) return;

  // cb:balance -> Xem số dư
  if (data === 'cb:balance') {
    await answerCallbackQuery(queryId, 'Đang tải số dư...', false, token);
    const balances = await calculateBalances();
    let total = 0;
    let detailLines = [];
    for (const [acc, bal] of Object.entries(balances)) {
      total += bal;
      detailLines.push(`• <b>${acc}</b>: <code>${formatMoneyVND(bal)}</code>`);
    }
    const msg = `
💳 <b>SỐ DƯ TÀI KHOẢN HIỆN TẠI:</b>
${detailLines.join('\n') || 'Chưa có tài khoản nào'}
━━━━━━━━━━━━━━━━━━━━
💰 <b>TỔNG TÀI SẢN:</b> <b>${formatMoneyVND(total)}</b>
`;
    await sendTelegramMessage(chatId, msg, { token });
    return;
  }

  // cb:report -> Báo cáo
  if (data === 'cb:report') {
    await answerCallbackQuery(queryId, 'Đang tải báo cáo...', false, token);
    const sum = await getFinancialSummary();
    const todayNet = sum.todayIncome - sum.todayExpense;
    const monthNet = sum.monthIncome - sum.monthExpense;
    const msg = `
📊 <b>BÁO CÁO TÀI CHÍNH THU CHI</b>

📅 <b>HÔM NAY (${sum.todayStr}):</b>
• 🟢 Thu: <code>+${formatMoneyVND(sum.todayIncome)}</code>
• 🔴 Chi: <code>-${formatMoneyVND(sum.todayExpense)}</code>
• ⚖️ Chênh lệch: <b>${todayNet >= 0 ? '+' : ''}${formatMoneyVND(todayNet)}</b>

🗓️ <b>THÁNG ${sum.currentMonthStr}:</b>
• 🟢 Tổng thu: <code>+${formatMoneyVND(sum.monthIncome)}</code>
• 🔴 Tổng chi: <code>-${formatMoneyVND(sum.monthExpense)}</code>
• 📈 Dư tích lũy: <b>${monthNet >= 0 ? '+' : ''}${formatMoneyVND(monthNet)}</b>
`;
    await sendTelegramMessage(chatId, msg, { token });
    return;
  }

  // cb:list -> Danh sách 5 giao dịch gần nhất
  if (data === 'cb:list') {
    await answerCallbackQuery(queryId, 'Tải danh sách...', false, token);
    await processTelegramMessage({ chat: { id: chatId }, text: '/ds' }, token);
    return;
  }

  // cb:del:<id>:<stt> -> Xóa giao dịch
  if (data.startsWith('cb:del:')) {
    const [, , targetId, stt] = data.split(':');
    try {
      await answerCallbackQuery(queryId, 'Đang xóa giao dịch...', false, token);
      const del = await deleteExpenseFromSheet(targetId);
      const updateMsg = `🗑️ <b>ĐÃ XÓA GIAO DỊCH #${stt || '1'}:</b>\n• Số tiền: <b>${formatMoneyVND(del.amount)}</b> (${del.note})`;
      await editTelegramMessage(chatId, messageId, updateMsg, { token });
    } catch (err) {
      await answerCallbackQuery(queryId, `Lỗi: ${err.message}`, true, token);
    }
    return;
  }

  // cb:edit_prompt:<id>:<stt> -> Hướng dẫn sửa số tiền
  if (data.startsWith('cb:edit_prompt:')) {
    const [, , targetId, stt] = data.split(':');
    await answerCallbackQuery(queryId, `Sửa số tiền cho #${stt}`, false, token);
    const prompt = `✏️ <b>Để sửa số tiền cho giao dịch #${stt}:</b>\n\nHãy nhắn tin theo cú pháp:\n<code>/sua ${stt} tien &lt;số tiền mới&gt;</code>\n\n<i>Ví dụ:</i> <code>/sua ${stt} tien 80</code>`;
    await sendTelegramMessage(chatId, prompt, { token });
    return;
  }

  // cb:edit_note:<id>:<stt> -> Hướng dẫn sửa ghi chú
  if (data.startsWith('cb:edit_note:')) {
    const [, , targetId, stt] = data.split(':');
    await answerCallbackQuery(queryId, `Sửa ghi chú cho #${stt}`, false, token);
    const prompt = `📝 <b>Để sửa nội dung ghi chú cho giao dịch #${stt}:</b>\n\nHãy nhắn tin theo cú pháp:\n<code>/sua ${stt} nd &lt;nội dung mới&gt;</code>\n\n<i>Ví dụ:</i> <code>/sua ${stt} nd ăn trưa bún chả</code>`;
    await sendTelegramMessage(chatId, prompt, { token });
    return;
  }

  await answerCallbackQuery(queryId, '', false, token);
}

/**
 * Xử lý webhook update chung (nhận từ Cloudflare Worker hoặc Express)
 */
export async function handleTelegramWebhook(update, token = DEFAULT_BOT_TOKEN) {
  if (!update) return;

  if (update.message) {
    await processTelegramMessage(update.message, token);
  } else if (update.callback_query) {
    await processTelegramCallbackQuery(update.callback_query, token);
  }
}
