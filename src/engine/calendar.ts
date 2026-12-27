import type { Child, Day, DayKind } from './types';

export function dayOf(d: Date): Day {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
}
export function dateOf(day: Day): Date {
  const u = new Date(day * 864e5);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}
/** 0 الأحد … 6 السبت. اليوم صفر كان خميسًا. */
export const weekday = (day: Day) => (((day + 4) % 7) + 7) % 7;
/** رقم الأسبوع، ويبدأ السبت */
export const weekNo = (day: Day) => Math.floor((day + 5) / 7);

export function dayKind(child: Child, day: Day): DayKind {
  const k = child.week[weekday(day)]!;
  if (k === 'rest') return 'rest';
  return child.holidays.some((h) => day >= h.from && day <= h.to) ? 'holiday' : k;
}
/** إن وقع الموعد في يوم راحة انتقل إلى اليوم التالي */
export function skipRest(child: Child, day: Day): Day {
  for (let i = 0; i < 7 && dayKind(child, day) === 'rest'; i++) day++;
  return day;
}
export function ageOn(child: Child, day: Day): number {
  return dateOf(day).getFullYear() - child.birthYear;
}
