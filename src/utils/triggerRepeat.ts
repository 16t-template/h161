export type TriggerRepeatType = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ParsedTriggerRepeat {
  type: TriggerRepeatType;
  /** Số ngày lặp lại khi type === 'daily' (mặc định 1) */
  interval: number;
  /** Các thứ trong tuần (0=CN, 1=T2, ..., 6=T7) khi type === 'weekly' */
  weekdays: number[];
  /** Ngày trong tháng (1..31) khi type === 'monthly' */
  monthDay: number;
}

const WEEKDAY_LABELS: Record<number, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  0: 'CN',
};

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function parseTriggerRepeat(raw?: string, fallbackDateStr?: string): ParsedTriggerRepeat {
  const defaultDay = (() => {
    if (fallbackDateStr) {
      const d = new Date(fallbackDateStr);
      if (!isNaN(d.getTime())) return d.getDate();
    }
    return new Date().getDate();
  })();

  const defaultWeekday = (() => {
    if (fallbackDateStr) {
      const d = new Date(fallbackDateStr);
      if (!isNaN(d.getTime())) return d.getDay();
    }
    return new Date().getDay();
  })();

  if (!raw || raw === 'none') {
    return { type: 'none', interval: 1, weekdays: [defaultWeekday], monthDay: defaultDay };
  }

  const [head, param] = String(raw).trim().split(':');

  if (head === 'daily') {
    const interval = Math.max(1, parseInt(param || '1', 10) || 1);
    return { type: 'daily', interval, weekdays: [defaultWeekday], monthDay: defaultDay };
  }

  if (head === 'weekly') {
    const days = (param || '')
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n) && n >= 0 && n <= 6);
    return {
      type: 'weekly',
      interval: 1,
      weekdays: days.length > 0 ? Array.from(new Set(days)) : [defaultWeekday],
      monthDay: defaultDay,
    };
  }

  if (head === 'monthly') {
    const monthDay = Math.min(31, Math.max(1, parseInt(param || String(defaultDay), 10) || defaultDay));
    return { type: 'monthly', interval: 1, weekdays: [defaultWeekday], monthDay };
  }

  if (head === 'yearly') {
    return { type: 'yearly', interval: 1, weekdays: [defaultWeekday], monthDay: defaultDay };
  }

  return { type: 'none', interval: 1, weekdays: [defaultWeekday], monthDay: defaultDay };
}

export function formatTriggerRepeat(cfg: ParsedTriggerRepeat): string {
  switch (cfg.type) {
    case 'daily':
      return `daily:${Math.max(1, Math.round(cfg.interval || 1))}`;
    case 'weekly': {
      const sorted = Array.from(new Set(cfg.weekdays))
        .filter((n) => n >= 0 && n <= 6)
        .sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b));
      return sorted.length > 0 ? `weekly:${sorted.join(',')}` : 'weekly';
    }
    case 'monthly':
      return `monthly:${Math.min(31, Math.max(1, Math.round(cfg.monthDay || 1)))}`;
    case 'yearly':
      return 'yearly';
    case 'none':
    default:
      return 'none';
  }
}

export function describeTriggerRepeat(raw?: string): string {
  if (!raw || raw === 'none') return 'Không lặp';
  const parsed = parseTriggerRepeat(raw);
  switch (parsed.type) {
    case 'daily':
      return parsed.interval === 1 ? 'Hàng ngày' : `Mỗi ${parsed.interval} ngày`;
    case 'weekly': {
      const labels = [...parsed.weekdays]
        .sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b))
        .map((d) => WEEKDAY_LABELS[d])
        .filter(Boolean);
      return labels.length > 0 ? `Hàng tuần (${labels.join(', ')})` : 'Hàng tuần';
    }
    case 'monthly':
      return `Ngày ${parsed.monthDay} hàng tháng`;
    case 'yearly':
      return 'Hàng năm';
    default:
      return 'Không lặp';
  }
}

export function calculateNextRunAt(currentRunAt: string, repeat?: string): string | null {
  if (!repeat || repeat === 'none') return null;
  const d = new Date(currentRunAt);
  if (isNaN(d.getTime())) return null;

  const parsed = parseTriggerRepeat(repeat, currentRunAt);

  if (parsed.type === 'daily') {
    d.setDate(d.getDate() + Math.max(1, parsed.interval));
  } else if (parsed.type === 'weekly') {
    const validDays = new Set(parsed.weekdays);
    if (validDays.size === 0) {
      d.setDate(d.getDate() + 7);
    } else {
      for (let offset = 1; offset <= 7; offset++) {
        const candidate = new Date(d.getTime());
        candidate.setDate(candidate.getDate() + offset);
        if (validDays.has(candidate.getDay())) {
          d.setTime(candidate.getTime());
          break;
        }
      }
    }
  } else if (parsed.type === 'monthly') {
    const targetDay = parsed.monthDay;
    const nextMonth = d.getMonth() + 1;
    const targetYear = d.getFullYear() + Math.floor(nextMonth / 12);
    const normalizedMonth = nextMonth % 12;
    const maxDaysInTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    d.setFullYear(targetYear, normalizedMonth, Math.min(targetDay, maxDaysInTargetMonth));
  } else if (parsed.type === 'yearly') {
    const targetMonth = d.getMonth();
    const targetDay = d.getDate();
    const nextYear = d.getFullYear() + 1;
    const maxDays = new Date(nextYear, targetMonth + 1, 0).getDate();
    d.setFullYear(nextYear, targetMonth, Math.min(targetDay, maxDays));
  } else {
    return null;
  }

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}
