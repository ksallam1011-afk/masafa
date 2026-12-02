// التعامل الآمن مع localStorage — أي فشل بيرجّع نتيجة آمنة بدل ما يكسر الصفحة

import {
  DEFAULT_COLOR,
  DEFAULT_EMOJI,
  isDateKey,
  todayKey,
  type Habit,
} from './habits';

const STORAGE_KEY = 'masafa:habits:v1';
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** تنضيف أي عادة جاية من التخزين والتأكد إن شكلها سليم */
function sanitizeStoredHabit(value: unknown, index: number): Habit | null {
  if (!isRecord(value)) return null;

  const name = typeof value.name === 'string' ? value.name.trim().slice(0, 40) : '';
  if (!name) return null;

  const id =
    typeof value.id === 'string' && value.id.trim()
      ? value.id
      : `restored-${index}-${name.replace(/\s+/g, '-').slice(0, 20)}`;

  const emoji =
    typeof value.emoji === 'string' && value.emoji.trim()
      ? value.emoji.trim().slice(0, 16)
      : DEFAULT_EMOJI;

  const color =
    typeof value.color === 'string' && COLOR_PATTERN.test(value.color)
      ? value.color.toLowerCase()
      : DEFAULT_COLOR;

  const createdAt = isDateKey(value.createdAt) ? value.createdAt : todayKey();

  const records = Array.isArray(value.records)
    ? [...new Set(value.records.filter(isDateKey))].sort()
    : [];

  return { id, name, emoji, color, createdAt, records };
}

/** قراءة العادات — لو التخزين فاضي أو باظ بنرجّع مصفوفة فاضية */
export function loadHabits(): Habit[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item, index) => sanitizeStoredHabit(item, index))
      .filter((habit): habit is Habit => habit !== null);
  } catch (error) {
    console.warn('مسافة: تعذّر قراءة العادات من التخزين المحلي.', error);
    return [];
  }
}

/** حفظ العادات — بترجّع false لو التخزين ممتلئ أو متعطّل */
export function saveHabits(habits: Habit[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
    return true;
  } catch (error) {
    console.warn('مسافة: تعذّر حفظ العادات في التخزين المحلي.', error);
    return false;
  }
}

/** اختبار سريع إن المتصفح بيسمح بالتخزين أصلاً */
export function isStorageAvailable(): boolean {
  try {
    const testKey = `${STORAGE_KEY}:test`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}
