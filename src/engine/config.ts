import type { AgeRow, DayKind } from './types';

/** كل أرقام الخطة هنا، ولا رقم منها داخل قواعد المحرك. */
export const config = {
  nearDays: [1, 3, 7, 14, 21, 28],
  midGap: 21,
  strongGap: 45,
  /** عدد مرات الإتقان المتتالية للانتقال من متوسط إلى قوي */
  midStreak: 2,
  /** يُلغى الجديد إن تعثر الطفل في هذا العدد أو أكثر، وتجاوزت نسبته الحد */
  stumbleCount: 2,
  stumbleShare: 0.15,
  /** الحد الأقصى لليوم = الزمن المعتاد × هذا الرقم */
  overrun: 1.25,
  promoteWeeks: 4,
  promoteShare: 0.85,
  returnGap: 7,
  /** يوزَّع قياس ما حفظه الطفل قبل التطبيق على هذا العدد من الأيام */
  placeDays: 7,
  /** لا جديد حتى يُختبر كل ما قيل إنه محفوظ */
  placeFirst: true,
  maxLessonLines: 5,
  linesPerPage: 15,
};
export type Config = typeof config;

const row = (cap: number, minutes: number, lineMin: number, pageMin: number): AgeRow => ({ cap, minutes, lineMin, pageMin });
export const ages: Record<number, AgeRow> = {
  5: row(1, 8, 5, 4),
  6: row(2, 15, 4.5, 3.5),
  7: row(4, 25, 3.5, 3),
  8: row(6, 35, 3, 2.7),
  9: row(8, 45, 2.5, 2.4),
  10: row(10, 55, 2.2, 2.2),
  11: row(12, 65, 2, 2),
  12: row(15, 75, 1.8, 2),
};

/** سقف الجديد في كل سنة من سنوات الخطة، حسب سن البداية */
export function capRamp(startAge: number): number[] {
  if (startAge <= 6) return [1, 2, 4, 6, 8, 10, 12, 15].slice(Math.max(0, startAge - 5));
  if (startAge <= 8) return [3, 5, 8, 10, 12, 15].slice(startAge - 7);
  return [5, 8, 12, 15];
}

/** الأحد إلى السبت: السبت إلى الثلاثاء جديد، والأربعاء مراجعة، والخميس تسميع، والجمعة راحة */
export const defaultWeek: DayKind[] = ['new', 'new', 'new', 'review', 'recite', 'rest', 'new'];
