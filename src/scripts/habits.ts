// منطق العادات والتواريخ — دوال نقية بترجّع نسخة جديدة من المصفوفة
// ملاحظة: كل التواريخ بتتخزن YYYY-MM-DD بالتوقيت المحلي (مش UTC)

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  createdAt: string; // YYYY-MM-DD
  records: string[]; // أيام التسجيل YYYY-MM-DD
}

export interface HabitInput {
  name: string;
  emoji: string;
  color: string;
}

export const DEFAULT_EMOJI = '🌱';
export const DEFAULT_COLOR = '#0d9488';
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** تحويل تاريخ محلي لصيغة YYYY-MM-DD بدون أي تدخل من UTC */
export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** مفتاح اليوم الحالي بالتوقيت المحلي */
export function todayKey(): string {
  return toDateKey(new Date());
}

/** تحويل YYYY-MM-DD لتاريخ محلي عند منتصف الليل */
export function parseDateKey(key: string): Date | null {
  if (!DATE_PATTERN.test(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  // التأكد إن اليوم موجود فعلاً (مثلاً ٣١ فبراير مرفوض)
  return toDateKey(date) === key ? date : null;
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && parseDateKey(value) !== null;
}

/** إضافة أيام لتاريخ محلي مع الحفاظ على التوقيت المحلي */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

const numberFormatter = new Intl.NumberFormat('ar-EG');

/** أرقام عربية-هندية للعرض */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** صياغة عربية بسيطة لعدد الأيام */
export function formatDays(count: number): string {
  if (count === 0) return 'مفيش أيام';
  if (count === 1) return 'يوم واحد';
  if (count === 2) return 'يومين';
  if (count <= 10) return `${formatNumber(count)} أيام`;
  return `${formatNumber(count)} يوم`;
}

function sanitizeColor(color: string): string {
  return COLOR_PATTERN.test(color) ? color.toLowerCase() : DEFAULT_COLOR;
}

function sanitizeEmoji(emoji: string): string {
  const trimmed = emoji.trim();
  return trimmed ? trimmed.slice(0, 16) : DEFAULT_EMOJI;
}

function sanitizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 40);
}

function createHabitId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `habit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** إضافة عادة جديدة — بترجّع مصفوفة جديدة */
export function addHabit(habits: Habit[], input: HabitInput, now: Date = new Date()): Habit[] {
  const name = sanitizeName(input.name);
  if (!name) return habits;

  const habit: Habit = {
    id: createHabitId(),
    name,
    emoji: sanitizeEmoji(input.emoji),
    color: sanitizeColor(input.color),
    createdAt: toDateKey(now),
    records: [],
  };

  return [...habits, habit];
}

/** تعديل عادة موجودة — الحقول اللي مش مبعوتة بتفضل زي ما هي */
export function updateHabit(habits: Habit[], id: string, patch: Partial<HabitInput>): Habit[] {
  return habits.map((habit) => {
    if (habit.id !== id) return habit;

    const name = typeof patch.name === 'string' ? sanitizeName(patch.name) : habit.name;
    return {
      ...habit,
      name: name || habit.name,
      emoji: typeof patch.emoji === 'string' ? sanitizeEmoji(patch.emoji) : habit.emoji,
      color: typeof patch.color === 'string' ? sanitizeColor(patch.color) : habit.color,
    };
  });
}

/** حذف عادة */
export function deleteHabit(habits: Habit[], id: string): Habit[] {
  return habits.filter((habit) => habit.id !== id);
}

/** تسجيل/التراجع عن يوم معين (اليوم افتراضياً) */
export function toggleDay(habits: Habit[], id: string, date: string = todayKey()): Habit[] {
  if (!isDateKey(date)) return habits;

  return habits.map((habit) => {
    if (habit.id !== id) return habit;

    const exists = habit.records.includes(date);
    const records = exists
      ? habit.records.filter((record) => record !== date)
      : [...habit.records, date].sort();

    return { ...habit, records };
  });
}

/** السلسلة الحالية: لو النهارده مش مسجّل بنحسب من إمبارح عشان اليوم ما يتكسرش */
export function currentStreak(records: string[], today: Date = new Date()): number {
  const done = new Set(records);
  let cursor = startOfLocalDay(today);

  if (!done.has(toDateKey(cursor))) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  while (done.has(toDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** أطول سلسلة في تاريخ العادة */
export function longestStreak(records: string[]): number {
  const days = [...new Set(records)].filter(isDateKey).sort();
  let best = 0;
  let run = 0;
  let previous: Date | null = null;

  for (const key of days) {
    const date = parseDateKey(key);
    if (!date) continue;

    if (previous && toDateKey(addDays(previous, 1)) === key) {
      run += 1;
    } else {
      run = 1;
    }

    best = Math.max(best, run);
    previous = date;
  }

  return best;
}

/** نسبة الالتزام خلال آخر ٣٠ يوم (١٠٠ = كل الأيام) */
export function adherenceRate(records: string[], today: Date = new Date(), windowDays = 30): number {
  const done = new Set(records);
  const base = startOfLocalDay(today);
  let hits = 0;

  for (let index = 0; index < windowDays; index += 1) {
    if (done.has(toDateKey(addDays(base, -index)))) hits += 1;
  }

  return Math.round((hits / windowDays) * 100);
}

/** رسالة تشجيع حسب طول السلسلة وحالة اليوم */
export function getEncouragement(streak: number, doneToday: boolean): string {
  if (!doneToday) {
    if (streak === 0) return 'كل مسافة بتبدأ بخطوة… سجّل النهارده وابدأ.';
    return `سلسلتك مستمرة من ${formatDays(streak)} — سجّل النهارده وكمّلها.`;
  }

  if (streak <= 1) return 'أول خطوة! بكرة هتبقى أسهل.';
  if (streak <= 3) return 'السلسلة بدأت… خلّيها تكبر يوم ورا يوم.';
  if (streak <= 6) return 'إنت كده بتبني عادة حقيقية. كمّل!';
  if (streak <= 13) return 'أسبوع كامل من الاستمرار — إنجاز جميل!';
  if (streak <= 29) return 'أسبوعين متواصلين… المسافة بتقصر.';
  if (streak <= 59) return 'شهر كامل! ده مش صغير خالص.';
  if (streak <= 99) return 'شهرين من الالتزام — العادة بقت جزء منك.';
  return '١٠٠ يوم وأكتر! إنت بجد أسطورة.';
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapDay {
  key: string;
  date: Date;
  recorded: boolean;
  level: HeatLevel;
  isToday: boolean;
  isFuture: boolean;
}

/** درجة اللون حسب طول السلسلة لحد اليوم ده */
function streakLevel(done: Set<string>, date: Date): HeatLevel {
  let count = 0;
  let cursor = date;

  // بنقف عند ١٤ يوم لأن أغمق درجة مش محتاجة أكتر من كده
  while (count < 14 && done.has(toDateKey(cursor))) {
    count += 1;
    cursor = addDays(cursor, -1);
  }

  if (count >= 14) return 4;
  if (count >= 7) return 3;
  if (count >= 3) return 2;
  return 1;
}

/**
 * بناء خريطة ١٢ أسبوع (٨٤ يوم) المنتهية بالأسبوع الحالي.
 * الأسبوع يبدأ الأحد، والأعمدة بترجع من الأقدم للأحدث.
 */
export function buildHeatmap(habit: Habit, today: Date = new Date(), weeks = 12): HeatmapDay[][] {
  const base = startOfLocalDay(today);
  const endOfWeek = addDays(base, 6 - base.getDay());
  const start = addDays(endOfWeek, -(weeks * 7 - 1));
  const done = new Set(habit.records);
  const todayToken = toDateKey(base);
  const result: HeatmapDay[][] = [];

  for (let weekIndex = 0; weekIndex < weeks; weekIndex += 1) {
    const week: HeatmapDay[] = [];

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const date = addDays(start, weekIndex * 7 + dayIndex);
      const key = toDateKey(date);
      const recorded = done.has(key);

      week.push({
        key,
        date,
        recorded,
        level: recorded ? streakLevel(done, date) : 0,
        isToday: key === todayToken,
        isFuture: date.getTime() > base.getTime(),
      });
    }

    result.push(week);
  }

  return result;
}
