import { describe, expect, it } from 'vitest';
import {
  calculateNextRunAt,
  describeTriggerRepeat,
  formatTriggerRepeat,
  parseTriggerRepeat,
} from './triggerRepeat';

describe('triggerRepeat', () => {
  it('parses and formats daily, weekly, monthly, yearly configs', () => {
    expect(parseTriggerRepeat('daily:10')).toMatchObject({ type: 'daily', interval: 10 });
    expect(formatTriggerRepeat({ type: 'daily', interval: 10, weekdays: [1], monthDay: 1 })).toBe('daily:10');

    expect(parseTriggerRepeat('weekly:5,1,3')).toMatchObject({ type: 'weekly', weekdays: [5, 1, 3] });
    expect(formatTriggerRepeat({ type: 'weekly', interval: 1, weekdays: [0, 3, 1], monthDay: 1 })).toBe('weekly:1,3,0');

    expect(parseTriggerRepeat('monthly:20')).toMatchObject({ type: 'monthly', monthDay: 20 });
    expect(formatTriggerRepeat({ type: 'monthly', interval: 1, weekdays: [1], monthDay: 20 })).toBe('monthly:20');

    expect(parseTriggerRepeat('yearly')).toMatchObject({ type: 'yearly' });
    expect(formatTriggerRepeat({ type: 'yearly', interval: 1, weekdays: [1], monthDay: 1 })).toBe('yearly');
  });

  it('describes repeat rules in Vietnamese', () => {
    expect(describeTriggerRepeat('none')).toBe('Không lặp');
    expect(describeTriggerRepeat('daily:10')).toBe('Mỗi 10 ngày');
    expect(describeTriggerRepeat('weekly:1,3,0')).toBe('Hàng tuần (T2, T4, CN)');
    expect(describeTriggerRepeat('monthly:20')).toBe('Ngày 20 hàng tháng');
    expect(describeTriggerRepeat('yearly')).toBe('Hàng năm');
  });

  it('calculates next run for daily interval', () => {
    expect(calculateNextRunAt('2026-11-27T09:30', 'none')).toBeNull();
    expect(calculateNextRunAt('2026-11-27T09:30', 'daily:10')).toBe('2026-12-07T09:30');
  });

  it('calculates next run for selected weekdays', () => {
    // 2026-11-27 is Friday (day 5); next matching in [1 (T2), 5 (T6)] is Monday 2026-11-30
    expect(calculateNextRunAt('2026-11-27T08:15', 'weekly:1,5')).toBe('2026-11-30T08:15');
  });

  it('calculates next run for monthly day and clamps short months', () => {
    expect(calculateNextRunAt('2026-11-10T10:00', 'monthly:20')).toBe('2026-12-20T10:00');
    expect(calculateNextRunAt('2026-01-31T10:00', 'monthly:31')).toBe('2026-02-28T10:00');
  });

  it('calculates next run for yearly repeat including leap-day clamp', () => {
    expect(calculateNextRunAt('2026-11-27T14:00', 'yearly')).toBe('2027-11-27T14:00');
    expect(calculateNextRunAt('2024-02-29T14:00', 'yearly')).toBe('2025-02-28T14:00');
  });
});
