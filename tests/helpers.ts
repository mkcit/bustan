import { Engine, config, dayOf, defaultWeek, type AppEvent, type Child, type Content, type Day, type Grade } from '../src/engine';
import { buildContent } from '../src/data/content';
import type { Verse } from '../src/engine';

export const SAT: Day = dayOf(new Date(2026, 0, 3)); // السبت 3 يناير 2026
export const child = (age = 7, over: Partial<Child> = {}): Child => ({
  id: 'c', name: 'ليان', birthYear: 2026 - age, startDay: SAT, week: defaultWeek, holidays: [], ...over,
});
/** محتوى اصطناعي: سور كل منها عدد من الآيات بطول محدد */
export function fake(surahs: number[][]): Content {
  const verses: Verse[] = [], units: number[][] = [], names: Record<string, string> = {};
  surahs.forEach((ls, k) => {
    const s = 114 - k;
    names[s] = `سورة ${s}`;
    let from = 1, sum = 0;
    ls.forEach((l, i) => {
      verses.push({ s, a: i + 1, p: 1, l, t: '' });
      if (i > 0 && sum + l > 5.05) { units.push([s, from, i]); from = i + 1; sum = 0; }
      sum += l;
    });
    units.push([s, from, ls.length]);
  });
  return buildContent(verses, units, names);
}
let n = 0;
const base = (day: Day) => ({ id: `e${String(++n).padStart(7, '0')}`, childId: 'c', at: day * 864e5 + (n % 1e6), day, device: 't' });
export const learn = (day: Day, from: number, to: number): AppEvent => ({ ...base(day), type: 'learn', from, to });
export const place = (day: Day, from: number, to: number): AppEvent => ({ ...base(day), type: 'place', from, to });
export const recite = (day: Day, lesson: string, grade: Grade): AppEvent => ({ ...base(day), type: 'recite', lesson, grade });
export const light = (day: Day, on = true): AppEvent => ({ ...base(day), type: 'light', on });
export const undo = (day: Day, target: string): AppEvent => ({ ...base(day), type: 'undo', target });
/** المحفوظ السابق في هذه الاختبارات وسيلة لملء جدول المراجعة، فلا نشترط قياسه أولًا إلا حيث نختبر ذلك */
export const planOn = (c: Content, k: Child, ev: AppEvent[], day: Day, placeFirst = false) =>
  Engine.replay(c, k, ev, day, { ...config, placeFirst }).plan(day, ev.filter((e) => e.day === day));
