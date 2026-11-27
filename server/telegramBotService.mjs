import {
  SPREADSHEET_ID,
  getAccessToken,
  fetchFinanceAccountsFromSheet,
  fetchTransactionsFromSheet,
  appendTransactionToSheet,
  updateTransactionInSheet,
  deleteTransactionsFromSheet,
} from './sheetsService.mjs';

export const DEFAULT_BOT_TOKEN = (typeof process !== 'undefined' && process.env && process.env.TELEGRAM_BOT_TOKEN) || '';

/**
 * Format tiền tệ:
 * Theo quy ước của người dùng: số tiền giản bớt 3 số 0 ở sau (50 là 50, không phải 50.000).
 * Ví dụ: 50 -> "50 đ", 2017 -> "2.017 đ", 4000 -> "4.000 đ"
 */
export function formatMoneyVND(amount) {
  const num = Math.round(Number(amount || 0));
  return `${new Intl.NumberFormat('vi-VN').format(num)} đ`;
}

/**
 * Chuyển số thành chữ tiếng Việt (cho cột Bằng chữ trong ThuChi)
 */
export function numberToWordsVN(num) {
  const n = Math.abs(Math.round(Number(num || 0)));
  if (n === 0) return 'Không đồng chẵn';

  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ'];

  function readGroup(group, showZeroHundred = false) {
    const a = Math.floor(group / 100);
    const b = Math.floor((group % 100) / 10);
    const c = group % 10;
    let res = '';

    if (a > 0 || showZeroHundred) {
      res += `${digits[a]} trăm `;
    }

    if (b > 1) {
      res += `${digits[b]} mươi `;
      if (c === 1) res += 'mốt ';
      else if (c === 5) res += 'lăm ';
      else if (c > 0) res += `${digits[c]} `;
    } else if (b === 1) {
      res += 'mười ';
      if (c === 5) res += 'lăm ';
      else if (c > 0) res += `${digits[c]} `;
    } else if (c > 0) {
      if (a > 0 || showZeroHundred) res += 'lẻ ';
      res += `${digits[c]} `;
    }

    return res.trim();
  }

  const groups = [];
  let temp = n;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  let words = '';
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g > 0) {
      const showZero = i < groups.length - 1;
      const readG = readGroup(g, showZero);
      const unit = units[i];
      words += `${readG} ${unit} `;
    }
  }

  words = words.trim();
  const capitalized = words.charAt(0).toUpperCase() + words.slice(1);
  return `${capitalized} đồng chẵn`;
}

/**
 * Phân tích chuỗi số tiền từ tin nhắn (theo quy ước giản bớt 3 số 0):
 * - 50 -> 50
 * - 50k, 50k -> 50
 * - 1.5tr, 1tr5 -> 1500
 * - 50000 (nếu người dùng lỡ tay gõ đầy đủ 3 số 0 đuôi) -> tự động giản bớt thành 50
 */
export function parseAmount(str) {
  if (!str) return null;
  const clean = String(str).trim().toLowerCase().replace(/,/g, '.');

  // Khớp triệu: 1.5tr, 2 triệu, 10m -> 1500, 2000
  const trieuMatch = clean.match(/^([\d.]+)\s*(tr|trieu|triệu|m)$/);
  if (trieuMatch) {
    const val = parseFloat(trieuMatch[1]);
    if (!isNaN(val)) return Math.round(val * 1000);
  }

  // Khớp dạng 1tr5, 2tr8 -> 1500, 2800
  const trLeMatch = clean.match(/^(\d+)\s*tr\s*(\d+)$/);
  if (trLeMatch) {
    const tr = parseInt(trLeMatch[1], 10);
    const le = parseInt(trLeMatch[2], 10);
    const leNormalized = le < 10 ? le * 100 : le < 100 ? le * 10 : le;
    return tr * 1000 + leNormalized;
  }

  // Khớp nghìn: 50k, 50nghìn, 50ngan -> 50
  const nghinMatch = clean.match(/^([\d.]+)\s*(k|nghin|nghìn|ngan|ngàn)$/);
  if (nghinMatch) {
    const val = parseFloat(nghinMatch[1]);
    if (!isNaN(val)) return Math.round(val);
  }

  // Khớp số thuần: 50 (là 50). Nếu gõ >= 10000 và tròn nghìn thì giản bớt 3 số 0
  const rawNum = parseFloat(clean.replace(/\./g, ''));
  if (!isNaN(rawNum) && rawNum > 0) {
    if (rawNum >= 10000 && rawNum % 1000 === 0) {
      return Math.round(rawNum / 1000);
    }
    return Math.round(rawNum);
  }

  return null;
}

/**
 * Kiểm tra tài khoản trong giao dịch có khớp với tài khoản trong danh mục ERP hay không
 * (Đồng bộ chuẩn 100% với hàm isMatchingAccount trong FinanceAccountPage.tsx)
 */
export function isMatchingAccount(txAccount, acc) {
  if (!txAccount || !acc) return false;
  const tx = String(txAccount).trim().toLowerCase();
  const name = String(acc.accountName || '').trim().toLowerCase();
  const code = acc.code ? String(acc.code).trim().toLowerCase() : '';
  const num = acc.accountNumber ? String(acc.accountNumber).trim().toLowerCase() : '';
  const bank = acc.bankName ? String(acc.bankName).trim().toLowerCase() : '';
  const full = num ? `${name} (${num})` : name;

  return (
    tx === name ||
    tx === code ||
    tx === full ||
    (num && tx.includes(num)) ||
    (bank && tx.includes(bank)) ||
    tx.includes(name) ||
    name.includes(tx)
  );
}

/**
 * Tìm tài khoản phù hợp nhất dựa trên từ khóa trong tin nhắn
 */
export function detectAccountFromText(text, accounts = [], defaultAccount = null) {
  if (!text) return defaultAccount?.accountName || 'tb bank';
  const t = text.toLowerCase();

  // Nhận diện theo từ khóa phổ biến
  if (t.includes('momo') || t.includes('ví momo')) {
    const found = accounts.find((a) => (a.accountName || '').toLowerCase().includes('momo') || (a.code || '').toLowerCase().includes('vi'));
    if (found) return found.accountName;
  }
  if (t.includes('tiền mặt') || t.includes('tien mat') || t.includes('mặt') || t.includes('mat')) {
    const found = accounts.find((a) => (a.accountName || '').toLowerCase().includes('mặt') || (a.code || '').toLowerCase().includes('tm'));
    if (found) return found.accountName;
  }
  if (t.includes('mb bank') || t.includes('mbbank') || t.includes(' mb ') || t.endsWith(' mb') || t.startsWith('mb ')) {
    const found = accounts.find((a) => (a.accountName || '').toLowerCase().includes('mb'));
    if (found) return found.accountName;
  }
  if (
    t.includes('tb bank') ||
    t.includes('tbbank') ||
    t.includes('tp bank') ||
    t.includes('tpbank') ||
    t.includes('tiên phong') ||
    t.includes(' tb') ||
    t.includes(' tp')
  ) {
    const found = accounts.find(
      (a) =>
        (a.accountName || '').toLowerCase().includes('tb') ||
        (a.accountName || '').toLowerCase().includes('tp') ||
        (a.bankName || '').toLowerCase().includes('tp')
    );
    if (found) return found.accountName;
  }

  // Khớp tên bất kỳ trong danh mục tài khoản
  for (const acc of accounts) {
    const name = (acc.accountName || '').toLowerCase();
    const code = (acc.code || '').toLowerCase();
    const bank = (acc.bankName || '').toLowerCase();
    if (name && t.includes(name)) return acc.accountName;
    if (code && t.includes(code)) return acc.accountName;
    if (bank && t.includes(bank)) return acc.accountName;
  }

  return defaultAccount?.accountName || 'tb bank';
}

/**
 * Tự động nhận diện hạng mục thu chi
 */
export function detectCategory(text, type = 'Chi') {
  const t = text.toLowerCase();
  if (type === 'Thu') {
    if (t.includes('luong') || t.includes('lương') || t.includes('thưởng')) return 'Thu nhập từ lương';
    if (t.includes('ban') || t.includes('bán') || t.includes('khach') || t.includes('đơn')) return 'Doanh thu bán hàng';
    return 'Thu nhập khác';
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
    return 'Chi phí đi lại & Vận chuyển';
  }

  if (
    t.includes('dien') || t.includes('điện') || t.includes('nuoc') ||
    t.includes('wifi') || t.includes('net') || t.includes('nha') || t.includes('nhà') ||
    t.includes('thuoc') || t.includes('thuốc') || t.includes('kham') || t.includes('khám')
  ) {
    return 'Gia đình';
  }

  return 'Cá nhân';
}

/**
 * Lấy ngày và giờ hiện tại theo múi giờ Việt Nam (UTC+7)
 */
export function getVNTime() {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  const day = String(now.getUTCDate()).padStart(2, '0');
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const year = now.getUTCFullYear();
  const hours = String(now.getUTCHours()).padStart(2, '0');
  const minutes = String(now.getUTCMinutes()).padStart(2, '0');

  return {
    dateDDMMYYYY: `${day}/${month}/${year}`,
    timeHHmm: `${hours}:${minutes}`,
    isoDate: `${year}-${month}-${day}`,
  };
}

/**
 * Tính số dư trực tiếp của các tài khoản từ Sheet ERP (ThuChi & TaiKhoan)
 * Công thức khớp 100% với giao diện web ERP:
 * currentBalance = initialBalance + matchingInflow - matchingOutflow
 */
export async function calculateBalances() {
  const [accounts, transactions] = await Promise.all([
    fetchFinanceAccountsFromSheet(),
    fetchTransactionsFromSheet(),
  ]);

  const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0] || {
    accountName: 'tb bank',
    initialBalance: 2032,
  };

  const accountBalances = {};
  let totalBalance = 0;

  for (const acc of accounts) {
    const matchingInflow = transactions
      .filter(
        (t) =>
          t.status === 'completed' &&
          ((t.type === 'income' && isMatchingAccount(t.account, acc)) ||
            (t.type === 'transfer' && isMatchingAccount(t.destinationAccount, acc)))
      )
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const matchingOutflow = transactions
      .filter(
        (t) =>
          t.status === 'completed' &&
          ((t.type === 'expense' && isMatchingAccount(t.account, acc)) ||
            (t.type === 'transfer' && isMatchingAccount(t.account, acc)))
      )
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const initial = Number(acc.initialBalance) || 0;
    const current = initial + matchingInflow - matchingOutflow;

    accountBalances[acc.accountName] = current;
    totalBalance += current;
  }

  return {
    accounts,
    defaultAccount,
    transactions,
    balances: accountBalances,
    totalBalance,
  };
}

/**
 * Lấy danh sách giao dịch gần nhất từ Sheet ThuChi
 */
export async function getRecentTransactions(limit = 5) {
  const transactions = await fetchTransactionsFromSheet();
  const sorted = [...transactions].reverse();
  return sorted.slice(0, limit);
}

/**
 * Lấy báo cáo thu chi tài chính hôm nay và tháng này từ ThuChi
 */
export async function getFinancialSummary() {
  const { transactions, balances, totalBalance } = await calculateBalances();
  const { dateDDMMYYYY } = getVNTime();
  const currentMonthYear = dateDDMMYYYY.slice(3); // '11/2026'

  let todayIncome = 0;
  let todayExpense = 0;
  let monthIncome = 0;
  let monthExpense = 0;

  for (const t of transactions) {
    if (t.status !== 'completed') continue;
    const tDate = t.transactionDate || '';
    const amt = Number(t.amount) || 0;

    if (tDate === dateDDMMYYYY) {
      if (t.type === 'income') todayIncome += amt;
      else if (t.type === 'expense') todayExpense += amt;
    }

    if (tDate.endsWith(currentMonthYear)) {
      if (t.type === 'income') monthIncome += amt;
      else if (t.type === 'expense') monthExpense += amt;
    }
  }

  return {
    todayIncome,
    todayExpense,
    monthIncome,
    monthExpense,
    balances,
    totalBalance,
    todayStr: dateDDMMYYYY,
    currentMonthStr: currentMonthYear,
  };
}

/**
 * Tạo mã phiếu mới theo quy chuẩn ERP (PC-2026-xxx, PT-2026-xxx, LC-2026-xxx)
 */
export function generateTransactionCode(type = 'expense') {
  const prefix = type === 'income' ? 'PT' : type === 'transfer' ? 'LC' : 'PC';
  const year = new Date().getFullYear();
  const randomSuffix = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}-${year}-${randomSuffix}`;
}

/**
 * Thêm giao dịch thu chi / chuyển khoản mới vào Sheet ERP (ThuChi)
 */
export async function addTransactionToERP({
  type = 'expense', // 'income' | 'expense' | 'transfer'
  amount,
  accountName,
  destinationAccountName = '',
  category = 'Cá nhân',
  title = '',
}) {
  const { accounts, defaultAccount } = await calculateBalances();
  const { dateDDMMYYYY, timeHHmm, isoDate } = getVNTime();

  const finalAccount = accountName || defaultAccount.accountName || 'tb bank';
  const code = generateTransactionCode(type);
  const id = `tx_${code.toLowerCase().replace(/-/g, '_')}_${Date.now().toString(36)}`;
  const amountWords = numberToWordsVN(amount);

  const matchedAcc = accounts.find((a) => isMatchingAccount(finalAccount, a));
  const paymentMethod = matchedAcc?.type === 'cash' ? 'cash' : 'bank_transfer';

  const transaction = {
    id,
    code,
    type,
    title: title || (type === 'income' ? 'Thu nhập' : type === 'transfer' ? 'Chuyển tiền' : 'Chi tiêu'),
    amount: Number(amount) || 0,
    amountInWords: amountWords,
    transactionDate: dateDDMMYYYY,
    transactionTime: timeHHmm,
    category: category || 'Cá nhân',
    subCategory: '',
    account: finalAccount,
    destinationAccount: destinationAccountName || '',
    paymentMethod,
    counterpartyType: type === 'income' ? 'customer' : 'vendor',
    counterpartyName: 'Khách vãng lai',
    counterpartyPhone: '',
    counterpartyAddress: '',
    department: 'Ban Giám Đốc',
    refProposalCode: '',
    invoiceNumber: '',
    reason: title,
    note: title,
    attachments: [],
    status: 'completed',
    isPinned: false,
    createdBy: 'Telegram Bot',
    approvedBy: 'Lê Minh Công',
    createdAt: isoDate,
    updatedAt: isoDate,
  };

  await appendTransactionToSheet(transaction);

  // Tính lại số dư sau khi ghi nhận
  const updatedData = await calculateBalances();
  const newAccountBalance = updatedData.balances[finalAccount] ?? 0;

  return {
    transaction,
    newAccountBalance,
    allBalances: updatedData.balances,
    totalBalance: updatedData.totalBalance,
    date: dateDDMMYYYY,
    time: timeHHmm,
  };
}

/**
 * Gửi tin nhắn Telegram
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
 * Sửa tin nhắn Telegram (khi click Inline Button)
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
 * Trả lời Callback Query từ nút bấm Telegram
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
 * Tạo block hiển thị bảng số dư ví tài khoản
 */
export function buildBalanceBlock(balances = {}, totalBalance = 0) {
  const lines = [];
  for (const [name, bal] of Object.entries(balances)) {
    lines.push(`• <b>${name}</b>: <code>${formatMoneyVND(bal)}</code>`);
  }
  return `💳 <b>SỐ DƯ TÀI KHOẢN HIỆN TẠI:</b>\n${lines.join('\n') || 'Chưa có tài khoản'}\n━━━━━━━━━━━━━━━━━━━━\n💰 <b>TỔNG TÀI SẢN:</b> <b>${formatMoneyVND(totalBalance)}</b>`;
}

/**
 * Xử lý tin nhắn đến từ người dùng qua Telegram Bot
 */
export async function processTelegramMessage(message, token = DEFAULT_BOT_TOKEN) {
  const chatId = message.chat?.id;
  const rawText = (message.text || '').trim();
  if (!chatId || !rawText) return;

  const textLower = rawText.toLowerCase();

  // 1. LỆNH /START & /HELP
  if (textLower === '/start' || textLower === '/help' || textLower === 'help' || textLower === 'hdsd') {
    const helpMsg = `
🤖 <b>TRỢ LÝ QUẢN LÝ THU CHI ERP TELEGRAM</b>
<i>(Quy ước số tiền: Giản bớt 3 số 0. Điền 50 là 50, 800 là 800)</i>

💡 <b>CÁCH THÊM THU CHI NHANH:</b>
• <code>50 ăn</code> (hoặc <code>chi 50 ăn</code>, <code>ăn 50</code>, <code>cafe 35</code>)
• <code>chi 250 tiền điện momo</code> (chỉ định tài khoản)
• <code>thu 7553 lương</code> (hoặc <code>7553 lương</code>)
• <code>chuyen 500 tb bank sang momo</code>

✏️ <b>CÁCH SỬA & XÓA GIAO DỊCH:</b>
• <code>/ds</code> hoặc <code>/xem</code>: Xem 5 giao dịch mới nhất kèm nút bấm Sửa/Xóa.
• <code>/sua 1 tien 60</code>: Sửa số tiền của giao dịch gần nhất (#1) thành 60.
• <code>/sua 1 nd ăn trưa bún bò</code>: Sửa nội dung của giao dịch #1.
• <code>/xoa 1</code>: Xóa giao dịch gần nhất (#1).

📊 <b>TRA CỨU & BÁO CÁO:</b>
• <code>/sodu</code> hoặc <code>/vi</code>: Xem số dư các ví tài khoản thực tế trên ERP.
• <code>/baocao</code> hoặc <code>/thongke</code>: Báo cáo thu chi hôm nay & tháng này.
`;
    await sendTelegramMessage(chatId, helpMsg, { token });
    return;
  }

  // 2. LỆNH XEM SỐ DƯ: /sodu, /vi, sodu, vi, số dư
  if (textLower === '/sodu' || textLower === '/vi' || textLower === 'sodu' || textLower === 'vi' || textLower === 'số dư') {
    const { balances, totalBalance } = await calculateBalances();
    const balanceBlock = buildBalanceBlock(balances, totalBalance);

    await sendTelegramMessage(chatId, balanceBlock, {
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
📊 <b>BÁO CÁO TÀI CHÍNH THU CHI ERP</b>

📅 <b>HÔM NAY (${sum.todayStr}):</b>
• 🟢 Thu: <code>+${formatMoneyVND(sum.todayIncome)}</code>
• 🔴 Chi: <code>-${formatMoneyVND(sum.todayExpense)}</code>
• ⚖️ Chênh lệch: <b>${todayNet >= 0 ? '+' : ''}${formatMoneyVND(todayNet)}</b>

🗓️ <b>THÁNG ${sum.currentMonthStr}:</b>
• 🟢 Tổng thu: <code>+${formatMoneyVND(sum.monthIncome)}</code>
• 🔴 Tổng chi: <code>-${formatMoneyVND(sum.monthExpense)}</code>
• 📈 Dư tích lũy: <b>${monthNet >= 0 ? '+' : ''}${formatMoneyVND(monthNet)}</b>

━━━━━━━━━━━━━━━━━━━━
${buildBalanceBlock(sum.balances, sum.totalBalance)}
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
      await sendTelegramMessage(chatId, '📋 Chưa có giao dịch nào trong Sheet ThuChi.', { token });
      return;
    }

    let textList = `📋 <b>5 GIAO DỊCH MỚI NHẤT TRÊN ERP:</b>\n\n`;
    const keyboard = [];

    recent.forEach((item, idx) => {
      const stt = idx + 1;
      const isIncome = item.type === 'income' || item.type === 'Thu';
      const isTransfer = item.type === 'transfer' || item.type === 'Chuyển khoản';
      const sign = isIncome ? '+' : '-';
      const icon = isIncome ? '🟢' : isTransfer ? '🔄' : '🔴';
      const formatted = formatMoneyVND(item.amount);
      const displayType = isIncome ? 'Thu' : isTransfer ? 'Chuyển khoản' : 'Chi';

      textList += `<b>#${stt}</b> [${item.transactionDate}] ${icon} <b>${displayType}</b>: <code>${sign}${formatted}</code>\n`;
      textList += `   📝 <i>${item.title || item.note || 'Không có ghi chú'}</i> | 💳 ${item.account}${isTransfer ? ' ➔ ' + item.destinationAccount : ''}\n\n`;

      keyboard.push([
        { text: `✏️ Sửa #${stt}`, callback_data: `cb:edit_prompt:${item.code}:${stt}` },
        { text: `🗑️ Xóa #${stt}`, callback_data: `cb:del:${item.code}:${stt}` },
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
    if (parts.length < 4) {
      const errMsg = `
⚠️ <b>CÚ PHÁP SỬA GIAO DỊCH:</b>
• Sửa số tiền: <code>/sua &lt;STT&gt; tien &lt;số tiền mới&gt;</code>
  <i>Ví dụ:</i> <code>/sua 1 tien 60</code>
• Sửa nội dung: <code>/sua &lt;STT&gt; nd &lt;nội dung mới&gt;</code>
  <i>Ví dụ:</i> <code>/sua 1 nd ăn trưa bún bò</code>
`;
      await sendTelegramMessage(chatId, errMsg, { token });
      return;
    }

    const targetKey = parts[1]; // 1, 2, ... hoặc mã PC-2026-xxx
    const editField = parts[2].toLowerCase(); // 'tien' hoặc 'nd'
    const editValue = parts.slice(3).join(' ');

    const recent = await getRecentTransactions(10);
    let targetTx = null;

    const numIndex = parseInt(targetKey, 10);
    if (!isNaN(numIndex) && numIndex >= 1 && numIndex <= recent.length) {
      targetTx = recent[numIndex - 1];
    } else {
      targetTx = recent.find((t) => t.code.toLowerCase() === targetKey.toLowerCase());
    }

    if (!targetTx) {
      await sendTelegramMessage(chatId, `❌ Không tìm thấy giao dịch với STT hoặc mã "${targetKey}". Gõ <code>/ds</code> để xem danh sách.`, { token });
      return;
    }

    if (editField === 'tien' || editField === 'tiền' || editField === 'amount') {
      const parsed = parseAmount(editValue);
      if (!parsed) {
        await sendTelegramMessage(chatId, '❌ Số tiền không hợp lệ. Vui lòng nhập số như <code>50</code>, <code>60</code>, <code>1500</code>.', { token });
        return;
      }
      targetTx.amount = parsed;
      targetTx.amountInWords = numberToWordsVN(parsed);
    } else if (editField === 'nd' || editField === 'note' || editField === 'ghichu') {
      targetTx.title = editValue;
      targetTx.reason = editValue;
      targetTx.note = editValue;
    } else {
      await sendTelegramMessage(chatId, '❌ Trường cần sửa không đúng. Vui lòng dùng <code>tien</code> hoặc <code>nd</code>.', { token });
      return;
    }

    try {
      await updateTransactionInSheet(targetTx);
      const { balances, totalBalance } = await calculateBalances();

      const successMsg = `
✅ <b>ĐÃ CẬP NHẬT GIAO DỊCH THÀNH CÔNG!</b>
━━━━━━━━━━━━━━━━━━━━
• 🆔 Mã: <code>${targetTx.code}</code>
• 📅 Ngày: <b>${targetTx.transactionDate}</b>
• 💸 Số tiền: <b>${formatMoneyVND(targetTx.amount)}</b>
• 📝 Ghi chú: <b>${targetTx.title}</b>
• 💳 Tài khoản: <b>${targetTx.account}</b>
━━━━━━━━━━━━━━━━━━━━
${buildBalanceBlock(balances, totalBalance)}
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
    const recent = await getRecentTransactions(10);
    let targetTx = null;

    const numIndex = parseInt(targetKey, 10);
    if (!isNaN(numIndex) && numIndex >= 1 && numIndex <= recent.length) {
      targetTx = recent[numIndex - 1];
    } else {
      targetTx = recent.find((t) => t.code.toLowerCase() === targetKey.toLowerCase());
    }

    if (!targetTx) {
      await sendTelegramMessage(chatId, `❌ Không tìm thấy giao dịch "${targetKey}". Gõ <code>/ds</code> để xem.`, { token });
      return;
    }

    try {
      await deleteTransactionsFromSheet([targetTx.code]);
      const { balances, totalBalance } = await calculateBalances();

      const msg = `
🗑️ <b>ĐÃ XÓA GIAO DỊCH THÀNH CÔNG!</b>
• Mã phiếu: <code>${targetTx.code}</code>
• Số tiền: <b>${formatMoneyVND(targetTx.amount)}</b> (${targetTx.title})
━━━━━━━━━━━━━━━━━━━━
${buildBalanceBlock(balances, totalBalance)}
`;
      await sendTelegramMessage(chatId, msg, { token });
    } catch (err) {
      await sendTelegramMessage(chatId, `❌ Lỗi khi xóa: ${err.message}`, { token });
    }
    return;
  }

  // 7. LỆNH CHUYỂN KHOẢN: chuyen 500 tb bank sang momo (hoặc chuyen 500 tb qua momo)
  if (textLower.startsWith('/chuyen') || textLower.startsWith('chuyen ') || textLower.startsWith('chuyển ')) {
    let clean = rawText.replace(/^\/?(chuyen|chuyển)\s+/i, '');
    const tokens = clean.split(/\s+/);
    const amountVal = parseAmount(tokens[0]);

    if (!amountVal) {
      await sendTelegramMessage(chatId, '⚠️ Cú pháp chuyển tiền: <code>chuyen 500 tb bank sang momo</code>', { token });
      return;
    }

    const { accounts, defaultAccount } = await calculateBalances();
    let fromAcc = defaultAccount.accountName || 'tb bank';
    let toAcc = 'momo';

    if (clean.includes('sang') || clean.includes('qua') || clean.includes('đến') || clean.includes('->')) {
      const splitPair = clean.split(/sang|qua|đến|->/i);
      fromAcc = detectAccountFromText(splitPair[0], accounts, defaultAccount);
      toAcc = detectAccountFromText(splitPair[1], accounts, defaultAccount);
    }

    try {
      const res = await addTransactionToERP({
        type: 'transfer',
        amount: amountVal,
        accountName: fromAcc,
        destinationAccountName: toAcc,
        category: 'Chuyển tiền nội bộ',
        title: `Chuyển tiền ${fromAcc} ➔ ${toAcc}`,
      });

      const msg = `
🔄 <b>GHI NHẬN CHUYỂN TIỀN THÀNH CÔNG!</b>
━━━━━━━━━━━━━━━━━━━━
• 💸 Số tiền: <b>${formatMoneyVND(amountVal)}</b>
• 📤 Từ ví: <b>${fromAcc}</b>
• 📥 Đến ví: <b>${toAcc}</b>
• 📅 Ngày: <b>${res.date}</b> lúc ${res.time}
• 💰 Số dư ví ${fromAcc}: <b>${formatMoneyVND(res.allBalances[fromAcc] || 0)}</b>
• 💰 Số dư ví ${toAcc}: <b>${formatMoneyVND(res.allBalances[toAcc] || 0)}</b>
━━━━━━━━━━━━━━━━━━━━
${buildBalanceBlock(res.allBalances, res.totalBalance)}
`;
      await sendTelegramMessage(chatId, msg, {
        token,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '✏️ Sửa số tiền', callback_data: `cb:edit_prompt:${res.transaction.code}:1` },
              { text: '🗑️ Xóa giao dịch này', callback_data: `cb:del:${res.transaction.code}:1` },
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
  // Hỗ trợ đầy đủ:
  // - "50 ăn"
  // - "ăn 50"
  // - "chi 50 ăn"
  // - "thu 7553 lương"
  // - "7553 lương"
  // - "cafe 35"
  // - "đổ xăng 60 momo"
  let txType = null;
  let remainingText = rawText;

  if (/^\/?chi\b/i.test(remainingText)) {
    txType = 'expense';
    remainingText = remainingText.replace(/^\/?chi\s+/i, '');
  } else if (/^\/?thu\b/i.test(remainingText)) {
    txType = 'income';
    remainingText = remainingText.replace(/^\/?thu\s+/i, '');
  } else {
    // Nhận diện từ khóa thu nhập quen thuộc
    const incomeKeywords = ['lương', 'luong', 'thưởng', 'thuong', 'bán hàng', 'ban hang', 'thu '];
    for (const ikw of incomeKeywords) {
      if (textLower.includes(ikw)) {
        txType = 'income';
        break;
      }
    }

    if (!txType) {
      // Mặc định cho ghi chép sinh hoạt là chi tiêu
      txType = 'expense';
    }
  }

  // Tìm số tiền trong câu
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

  if (foundAmount !== null) {
    const noteWords = words.filter((_, idx) => idx !== amountIndex);
    const note = noteWords.join(' ').trim() || (txType === 'income' ? 'Thu nhập' : 'Chi tiêu');

    const { accounts, defaultAccount } = await calculateBalances();
    const account = detectAccountFromText(rawText, accounts, defaultAccount);
    const category = detectCategory(note, txType === 'income' ? 'Thu' : 'Chi');

    try {
      const res = await addTransactionToERP({
        type: txType,
        amount: foundAmount,
        accountName: account,
        category,
        title: note,
      });

      const icon = txType === 'income' ? '🟢' : '🔴';
      const sign = txType === 'income' ? '+' : '-';
      const displayTypeName = txType === 'income' ? 'THU' : 'CHI';

      const msg = `
${icon} <b>GHI NHẬN ${displayTypeName} THÀNH CÔNG!</b>
━━━━━━━━━━━━━━━━━━━━
• 💸 Số tiền: <b>${sign}${formatMoneyVND(foundAmount)}</b>
• 📝 Nội dung: <b>${note}</b>
• 🏷️ Hạng mục: <b>${category}</b>
• 💳 Tài khoản: <b>${account}</b>
• 📅 Ngày: <b>${res.date}</b> lúc ${res.time}
• 💰 Số dư ví ${account}: <b>${formatMoneyVND(res.newAccountBalance)}</b>
━━━━━━━━━━━━━━━━━━━━
${buildBalanceBlock(res.allBalances, res.totalBalance)}
`;

      await sendTelegramMessage(chatId, msg, {
        token,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '✏️ Sửa số tiền', callback_data: `cb:edit_prompt:${res.transaction.code}:1` },
              { text: '📝 Sửa ghi chú', callback_data: `cb:edit_note:${res.transaction.code}:1` },
            ],
            [
              { text: '🗑️ Xóa giao dịch này', callback_data: `cb:del:${res.transaction.code}:1` },
              { text: '💳 Xem số dư', callback_data: 'cb:balance' },
            ],
          ],
        },
      });
      return;
    } catch (err) {
      await sendTelegramMessage(chatId, `❌ Lỗi khi ghi Google Sheet ERP: ${err.message}`, { token });
      return;
    }
  }

  // 9. Phản hồi nếu không khớp lệnh nào
  const unknownMsg = `
❓ Tôi chưa hiểu yêu cầu: "<i>${rawText}</i>"

👉 <b>Ví dụ nhập nhanh:</b>
• <code>50 ăn</code> hoặc <code>chi 50 ăn</code>
• <code>thu 7553 lương</code>
• <code>cafe 35</code>
• <code>chuyen 500 tb bank sang momo</code>
• Gõ <code>/help</code> để xem tất cả lệnh.
`;
  await sendTelegramMessage(chatId, unknownMsg, { token });
}

/**
 * Xử lý khi người dùng bấm nút Inline Keyboard trên Telegram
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
    const { balances, totalBalance } = await calculateBalances();
    const balanceBlock = buildBalanceBlock(balances, totalBalance);
    await sendTelegramMessage(chatId, balanceBlock, { token });
    return;
  }

  // cb:report -> Báo cáo
  if (data === 'cb:report') {
    await answerCallbackQuery(queryId, 'Đang tải báo cáo...', false, token);
    const sum = await getFinancialSummary();
    const todayNet = sum.todayIncome - sum.todayExpense;
    const monthNet = sum.monthIncome - sum.monthExpense;
    const msg = `
📊 <b>BÁO CÁO TÀI CHÍNH THU CHI ERP</b>

📅 <b>HÔM NAY (${sum.todayStr}):</b>
• 🟢 Thu: <code>+${formatMoneyVND(sum.todayIncome)}</code>
• 🔴 Chi: <code>-${formatMoneyVND(sum.todayExpense)}</code>
• ⚖️ Chênh lệch: <b>${todayNet >= 0 ? '+' : ''}${formatMoneyVND(todayNet)}</b>

🗓️ <b>THÁNG ${sum.currentMonthStr}:</b>
• 🟢 Tổng thu: <code>+${formatMoneyVND(sum.monthIncome)}</code>
• 🔴 Tổng chi: <code>-${formatMoneyVND(sum.monthExpense)}</code>
• 📈 Dư tích lũy: <b>${monthNet >= 0 ? '+' : ''}${formatMoneyVND(monthNet)}</b>
━━━━━━━━━━━━━━━━━━━━
${buildBalanceBlock(sum.balances, sum.totalBalance)}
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

  // cb:del:<code>:<stt> -> Xóa giao dịch
  if (data.startsWith('cb:del:')) {
    const [, , targetCode, stt] = data.split(':');
    try {
      await answerCallbackQuery(queryId, 'Đang xóa giao dịch...', false, token);
      await deleteTransactionsFromSheet([targetCode]);
      const { balances, totalBalance } = await calculateBalances();
      const updateMsg = `🗑️ <b>ĐÃ XÓA GIAO DỊCH #${stt || '1'} (Mã: <code>${targetCode}</code>) THÀNH CÔNG!</b>\n━━━━━━━━━━━━━━━━━━━━\n${buildBalanceBlock(balances, totalBalance)}`;
      await editTelegramMessage(chatId, messageId, updateMsg, { token });
    } catch (err) {
      await answerCallbackQuery(queryId, `Lỗi: ${err.message}`, true, token);
    }
    return;
  }

  // cb:edit_prompt:<code>:<stt> -> Hướng dẫn sửa số tiền
  if (data.startsWith('cb:edit_prompt:')) {
    const [, , targetCode, stt] = data.split(':');
    await answerCallbackQuery(queryId, `Sửa số tiền cho #${stt}`, false, token);
    const prompt = `✏️ <b>Để sửa số tiền cho giao dịch #${stt} (Mã <code>${targetCode}</code>):</b>\n\nHãy nhắn tin theo cú pháp:\n<code>/sua ${stt} tien &lt;số tiền mới&gt;</code>\n\n<i>Ví dụ:</i> <code>/sua ${stt} tien 80</code>`;
    await sendTelegramMessage(chatId, prompt, { token });
    return;
  }

  // cb:edit_note:<code>:<stt> -> Hướng dẫn sửa ghi chú
  if (data.startsWith('cb:edit_note:')) {
    const [, , targetCode, stt] = data.split(':');
    await answerCallbackQuery(queryId, `Sửa ghi chú cho #${stt}`, false, token);
    const prompt = `📝 <b>Để sửa nội dung ghi chú cho giao dịch #${stt} (Mã <code>${targetCode}</code>):</b>\n\nHãy nhắn tin theo cú pháp:\n<code>/sua ${stt} nd &lt;nội dung mới&gt;</code>\n\n<i>Ví dụ:</i> <code>/sua ${stt} nd ăn trưa bún chả</code>`;
    await sendTelegramMessage(chatId, prompt, { token });
    return;
  }

  await answerCallbackQuery(queryId, '', false, token);
}

/**
 * Entry point tiếp nhận webhook update từ Cloudflare Worker hoặc Express
 */
export async function handleTelegramWebhook(update, token = DEFAULT_BOT_TOKEN) {
  if (!update) return;

  if (update.message) {
    await processTelegramMessage(update.message, token);
  } else if (update.callback_query) {
    await processTelegramCallbackQuery(update.callback_query, token);
  }
}
