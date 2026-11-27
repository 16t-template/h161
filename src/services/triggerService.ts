import { Note } from '../types/note';
import { Task } from '../types/task';
import { CashTransaction } from '../types/cashTransaction';
import { LearningEntry } from '../types/learning';
import { CalendarEvent } from '../types/calendar';
import { Trigger } from '../types/trigger';
import { generateId } from '../utils/idGenerator';
import { toLocalDateStr, toLocalTimeStr, formatDate } from '../utils/dateUtils';
import { calculateNextRunAt } from '../utils/triggerRepeat';
import { noteService } from './noteService';
import { taskService } from './taskService';
import { cashTransactionService } from './cashTransactionService';
import { learningService } from './learningService';
import { calendarService } from './calendarService';
import { notificationService } from './notificationService';

const STORAGE_KEY = 'erp_triggers';
const CHECK_INTERVAL_MS = 15000;

export const TRIGGERS_CHANGED_EVENT = 'erp:triggers-changed';
export const TRIGGER_FIRED_EVENT = 'erp:trigger-fired';
export const NOTES_CHANGED_EVENT = 'erp:notes-changed';

const nextNoteCode = (notes: Note[]): string => {
  const maxNum = notes.reduce((max, n) => {
    const m = (n.code || '').match(/NOTE-(\d+)/i);
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, 0);
  return `NOTE-${String(maxNum + 1).padStart(3, '0')}`;
};

const addNoteFromTrigger = async (trigger: Trigger): Promise<string> => {
  // Lấy danh sách mới nhất để mã ghi chú không trùng với dòng đã có trên Sheet
  const notes = await noteService.fetchFromSheet();
  const [noteDate, noteTime] = trigger.runAt.split('T');
  const now = new Date().toISOString();
  const note: Note = {
    id: generateId('note'),
    code: nextNoteCode(notes),
    title: trigger.title,
    content: trigger.content || trigger.title,
    category: 'Nhật ký & Hoạt động',
    status: 'published',
    isPinned: false,
    color: 'blue',
    noteDate: formatDate(noteDate),
    noteTime: noteTime || '09:00',
    tags: ['Trigger', ...(trigger.tags || [])],
    author: trigger.createdBy || 'Trigger tự động',
    createdAt: now,
    updatedAt: now,
  };
  noteService.saveToLocalCache([note, ...noteService.getInitialNotes()]);
  window.dispatchEvent(new Event(NOTES_CHANGED_EVENT));

  const synced = await noteService.appendToSheet(note);
  return synced
    ? `Đã thêm ghi chú ${note.code} vào Sheet`
    : `Đã lưu ghi chú ${note.code} trên máy, sẽ tự gửi lên Sheet khi đồng bộ`;
};

const notifyFromTrigger = async (trigger: Trigger): Promise<string> => {
  window.dispatchEvent(new CustomEvent<Trigger>(TRIGGER_FIRED_EVENT, { detail: trigger }));
  if (notificationService.getPermission() !== 'granted') {
    return 'Chỉ hiện trong web vì chưa cấp quyền thông báo';
  }
  const sent = await notificationService.sendNotification(`⏰ ${trigger.title}`, {
    body: trigger.content,
    url: '/trigger',
    tag: trigger.id,
  });
  return sent ? 'Đã gửi thông báo tới thiết bị' : 'Chỉ hiện trong web vì thiết bị không nhận thông báo';
};

const nextCodeByPrefix = (items: Array<{ code?: string }>, prefix: string, pad = 3): string => {
  const re = new RegExp(`${prefix}-(\\d+)`, 'i');
  const maxNum = items.reduce((max, item) => {
    const m = (item.code || '').match(re);
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, 0);
  return `${prefix}-${String(maxNum + 1).padStart(pad, '0')}`;
};

const addTaskFromTrigger = async (trigger: Trigger): Promise<string> => {
  const existing = taskService.getInitialTasks();
  const [dueDate] = (trigger.runAt || toLocalDateStr()).split('T');
  const now = new Date().toISOString();
  const code = nextCodeByPrefix(existing, 'TASK');
  const task: Task = {
    id: generateId('task'),
    code,
    title: trigger.title,
    description: trigger.content || trigger.title,
    status: 'todo',
    priority: trigger.priority || 'medium',
    dueDate: dueDate || toLocalDateStr(),
    startDate: dueDate || toLocalDateStr(),
    assigneeName: trigger.createdBy || 'Admin',
    assignerName: 'Trigger tự động',
    department: 'Chung',
    tags: ['Trigger', ...(trigger.tags || [])],
    progress: 0,
    subtasks: [],
    createdAt: now,
    updatedAt: now,
  };
  taskService.saveToCache([task, ...existing]);
  const synced = await taskService.appendToSheet(task);
  return synced
    ? `Đã tạo công việc ${task.code} trên Sheet`
    : `Đã tạo công việc ${task.code} trên máy`;
};

const addCashFromTrigger = async (trigger: Trigger): Promise<string> => {
  const existing = cashTransactionService.getInitialTransactions();
  const [datePart, timePart] = (trigger.runAt || `${toLocalDateStr()}T09:00`).split('T');
  const now = new Date().toISOString();
  const code = nextCodeByPrefix(existing, 'TC');
  const lowerTitle = (trigger.title + ' ' + (trigger.content || '')).toLowerCase();
  const isIncome = lowerTitle.includes('[thu]') || lowerTitle.startsWith('thu ');
  const tx: CashTransaction = {
    id: generateId('tx'),
    code,
    type: isIncome ? 'income' : 'expense',
    title: trigger.title,
    amount: 0,
    transactionDate: formatDate(datePart || toLocalDateStr()),
    transactionTime: timePart || '09:00',
    account: 'Quỹ tiền mặt',
    paymentMethod: 'cash',
    counterpartyType: 'other',
    counterpartyName: trigger.createdBy || 'Nội bộ',
    category: isIncome ? 'Thu khác' : 'Chi phí định kỳ',
    reason: trigger.content || trigger.title,
    note: trigger.note || `Tạo tự động từ Trigger ${trigger.code}`,
    status: 'pending',
    createdBy: trigger.createdBy || 'Trigger tự động',
    createdAt: now,
    updatedAt: now,
  };
  cashTransactionService.saveToLocalCache([tx, ...existing]);
  const synced = await cashTransactionService.appendToSheet(tx);
  return synced
    ? `Đã tạo phiếu ${tx.code} trong Tài chính`
    : `Đã tạo phiếu ${tx.code} trên máy`;
};

const addLearningFromTrigger = async (trigger: Trigger): Promise<string> => {
  const existing = learningService.getInitialEntries();
  const [datePart] = (trigger.runAt || toLocalDateStr()).split('T');
  const now = new Date().toISOString();
  const code = nextCodeByPrefix(existing, 'HOC');
  const entry: LearningEntry = {
    id: generateId('learn'),
    code,
    title: trigger.title,
    summary: trigger.note || '',
    content: trigger.content || trigger.title,
    category: 'Kiến thức chung',
    sourceType: 'Khác',
    links: [],
    images: [],
    masteryLevel: 'learning',
    difficulty: 'beginner',
    rating: 3,
    isPinned: false,
    tags: ['Trigger', ...(trigger.tags || [])],
    entryDate: formatDate(datePart || toLocalDateStr()),
    author: trigger.createdBy || 'Trigger tự động',
    createdAt: now,
    updatedAt: now,
  };
  learningService.saveToLocalCache([entry, ...existing]);
  const synced = await learningService.appendToSheet(entry);
  return synced
    ? `Đã tạo bài học ${entry.code} trên Sheet`
    : `Đã tạo bài học ${entry.code} trên máy`;
};

const addEventFromTrigger = async (trigger: Trigger): Promise<string> => {
  const [datePart, timePart] = (trigger.runAt || `${toLocalDateStr()}T09:00`).split('T');
  const event: CalendarEvent = {
    id: generateId('cal'),
    title: trigger.title,
    description: trigger.content || trigger.title,
    startDate: datePart || toLocalDateStr(),
    endDate: datePart || toLocalDateStr(),
    time: timePart || '09:00',
    categoryName: 'Sự kiện định kỳ',
    badgeColor: 'text-blue-600',
    badgeBg: 'bg-blue-500/10',
    badgeBorder: 'border-blue-500/20',
    source: 'custom',
    assigneeName: trigger.createdBy || 'Admin',
  };
  calendarService.addCustomEvent(event);
  return `Đã thêm sự kiện "${event.title}" vào Lịch biểu`;
};

const executeTriggerAction = async (trigger: Trigger): Promise<string> => {
  switch (trigger.action) {
    case 'add_note':
      return addNoteFromTrigger(trigger);
    case 'add_task':
      return addTaskFromTrigger(trigger);
    case 'add_cash':
      return addCashFromTrigger(trigger);
    case 'add_learning':
      return addLearningFromTrigger(trigger);
    case 'add_event':
      return addEventFromTrigger(trigger);
    case 'notify':
    default:
      return notifyFromTrigger(trigger);
  }
};

// Trên nhiều tab, chỉ một tab được chạy tại một thời điểm để trigger không chạy trùng
const withExclusiveLock = async (run: () => Promise<void>): Promise<void> => {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    await navigator.locks.request('erp_triggers_lock', run);
  } else {
    await run();
  }
};

export const triggerService = {
  // Lấy dữ liệu từ bộ nhớ đệm LocalStorage
  getAll(): Trigger[] {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.warn('Could not read triggers:', e);
      return [];
    }
  },

  // Lưu toàn bộ vào LocalStorage và phát event cập nhật UI
  saveAll(triggers: Trigger[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(triggers));
    } catch (e) {
      console.warn('Could not save triggers:', e);
    }
    window.dispatchEvent(new Event(TRIGGERS_CHANGED_EVENT));
  },

  // Thêm mới hoặc cập nhật 1 trigger trong cache
  upsert(trigger: Trigger): void {
    const others = this.getAll().filter((t) => t.id !== trigger.id && t.code !== trigger.code);
    this.saveAll([trigger, ...others]);
  },

  // Xóa trigger theo ID trong cache
  remove(id: string): void {
    this.saveAll(this.getAll().filter((t) => t.id !== id));
  },

  // Xóa nhiều trigger theo danh sách IDs trong cache
  removeMany(ids: string[]): void {
    const set = new Set(ids);
    this.saveAll(this.getAll().filter((t) => !set.has(t.id)));
  },

  // ==========================================
  // GOOGLE SHEETS API INTEGRATION
  // ==========================================

  // Tải danh sách triggers từ Google Sheet
  async fetchFromSheet(): Promise<Trigger[]> {
    try {
      const res = await fetch('/api/sheets/triggers');
      if (!res.ok) {
        throw new Error(`Fetch triggers failed: ${await res.text()}`);
      }
      const json = await res.json();
      if (json && json.success && Array.isArray(json.data)) {
        const triggers: Trigger[] = json.data;
        this.saveAll(triggers);
        return triggers;
      }
    } catch (err) {
      console.warn('Error fetching triggers from Google Sheet, falling back to cache:', err);
    }
    return this.getAll();
  },

  // Thêm 1 trigger vào Google Sheet
  async appendToSheet(trigger: Trigger): Promise<boolean> {
    try {
      const res = await fetch('/api/sheets/append-trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger }),
      });
      return res.ok;
    } catch (err) {
      console.warn('Error appending trigger to Google Sheet:', err);
      return false;
    }
  },

  // Cập nhật 1 trigger trên Google Sheet
  async updateInSheet(trigger: Trigger): Promise<boolean> {
    try {
      const res = await fetch('/api/sheets/update-trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger }),
      });
      return res.ok;
    } catch (err) {
      console.warn('Error updating trigger in Google Sheet:', err);
      return false;
    }
  },

  // Xóa 1 hoặc nhiều trigger khỏi Google Sheet
  async deleteFromSheet(identifiers: string | string[]): Promise<boolean> {
    try {
      const ids = Array.isArray(identifiers) ? identifiers : [identifiers];
      const res = await fetch('/api/sheets/delete-triggers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      return res.ok;
    } catch (err) {
      console.warn('Error deleting triggers from Google Sheet:', err);
      return false;
    }
  },

  // Lưu đồng bộ toàn bộ danh sách lên Google Sheet
  async saveAllToSheet(triggers: Trigger[]): Promise<boolean> {
    try {
      const res = await fetch('/api/sheets/save-all-triggers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ triggers }),
      });
      return res.ok;
    } catch (err) {
      console.warn('Error saving all triggers to Google Sheet:', err);
      return false;
    }
  },

  // Kích hoạt chạy trigger ngay lập tức (Manual run now)
  async runTriggerNow(triggerId: string): Promise<string> {
    const list = this.getAll();
    const trigger = list.find((t) => t.id === triggerId);
    if (!trigger) return 'Không tìm thấy trigger';

    let result = '';
    try {
      result = await executeTriggerAction(trigger);
    } catch (err: any) {
      console.error('Run trigger now error:', err);
      result = `Lỗi: ${err?.message || 'Không thể thực thi'}`;
    }

    const nextRunAt = calculateNextRunAt(trigger.runAt, trigger.repeat);
    const updated: Trigger = {
      ...trigger,
      status: nextRunAt ? 'pending' : 'done',
      runAt: nextRunAt || trigger.runAt,
      firedAt: new Date().toISOString(),
      result: `[Chạy thủ công] ${result}`,
      updatedAt: new Date().toISOString(),
    };

    this.upsert(updated);
    this.updateInSheet(updated).catch(() => {});
    return result;
  },

  // Chạy các trigger đã đến giờ hẹn
  async runDueTriggers(): Promise<void> {
    await withExclusiveLock(async () => {
      const nowStr = `${toLocalDateStr()}T${toLocalTimeStr()}`;
      const due = this.getAll().filter((t) => t.status === 'pending' && t.runAt <= nowStr);

      for (const trigger of due) {
        let result: string;
        try {
          result = await executeTriggerAction(trigger);
        } catch (err) {
          console.error('Trigger failed:', err);
          result = 'Lỗi khi chạy trigger';
        }

        const nextRunAt = calculateNextRunAt(trigger.runAt, trigger.repeat);
        const updated: Trigger = {
          ...trigger,
          status: nextRunAt ? 'pending' : 'done',
          runAt: nextRunAt || trigger.runAt,
          firedAt: new Date().toISOString(),
          result,
          updatedAt: new Date().toISOString(),
        };

        this.upsert(updated);
        this.updateInSheet(updated).catch(() => {});
      }
    });
  },

  // Bắt đầu kiểm tra định kỳ, trả về hàm dừng
  startScheduler(): () => void {
    const check = () => {
      this.runDueTriggers().catch((e) => console.warn('Trigger check failed:', e));
    };
    const handleVisible = () => {
      if (document.visibilityState === 'visible') check();
    };

    check();
    const timer = setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  },
};
