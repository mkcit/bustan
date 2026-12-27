import raw from './ayah-lines.json';
import { Engine, dayKind, type AppEvent, type Content, type Grade, type Stage } from '../src/engine';
import { buildContent } from '../src/data/content';
import { SAT, child, learn, recite } from './helpers';

/** القرآن كاملًا بأطوال آياته الحقيقية، بلا نص */
export function wholeQuran(): Content {
  const verses: Content['verses'] = [], units: number[][] = [];
  (raw as number[][]).forEach((ls, i) => {
    let from = 1, sum = 0;
    ls.forEach((l, j) => {
      verses.push({ s: i + 1, a: j + 1, p: 0, l, t: '' });
      if (j && sum + l > 5.05) { units.push([i + 1, from, j]); from = j + 1; sum = 0; }
      sum += l;
    });
    units.push([i + 1, from, ls.length]);
  });
  // unitOf بالبحث المباشر بطيء على 6236 آية، فنرقّم المقاطع مرة واحدة
  const c = buildContent(verses, [], {});
  const id = new Map<string, number>();
  units.forEach(([s, a, b], n) => { for (let x = a!; x <= b!; x++) id.set(`${s}:${x}`, n); });
  c.unitOf = c.verses.map((v) => id.get(`${v.s}:${v.a}`)!);
  return c;
}
/** احتمالا «متقن» و«جيد» لكل حالة. افتراضات تُستبدل بها أرقام التجربة. */
export const kids: Record<string, Record<Stage, [number, number]>> = {
  سريع: { near: [0.85, 0.11], mid: [0.88, 0.09], strong: [0.92, 0.06] },
  متوسط: { near: [0.78, 0.15], mid: [0.82, 0.12], strong: [0.87, 0.09] },
  بطيء: { near: [0.68, 0.2], mid: [0.72, 0.17], strong: [0.78, 0.13] },
};
function rng(a: number) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function live(content: Content, age: number, kid: string, seed: number, maxAge = 26) {
  const holidays = Array.from({ length: 25 }, (_, y) => ({ from: SAT + y * 364 + 308, to: SAT + y * 364 + 363 }));
  const k = child(age, { holidays }), e = new Engine(content, k), R = rng(seed), p = kids[kid]!;
  const zero: Record<string, number> = {};
  let day = SAT, load = 0, work = 0, stuck = 0, maxStuck = 0;
  for (; day < SAT + 365 * (maxAge - age); day++) {
    const plan = e.plan(day), ev: AppEvent[] = [];
    if (plan.kind === 'rest') continue;
    for (const r of plan.reviews) {
      const x = R(), [a, b] = p[r.lesson.stage], g: Grade = x < a ? 'perfect' : x < a + b ? 'good' : 'stumble';
      ev.push(recite(day, r.lesson.id, g));
    }
    let q = e.plan(day, ev), learned = 0;
    if (q.zero) zero[q.zero] = (zero[q.zero] ?? 0) + 1;
    while (q.next) {
      if (q.next.days > 1 && ++work < q.next.days) break;
      work = 0;
      ev.push(learn(day, q.next.from, q.next.to)); learned++;
      q = e.plan(day, ev);
    }
    load = Math.max(load, (q.reviewMinutes + q.newMinutes) / q.maxMinutes);
    stuck = learned ? 0 : stuck + (dayKind(k, day) === 'new' ? 1 : 0);
    maxStuck = Math.max(maxStuck, stuck);
    e.closeDay(day, ev);
    if (q.zero === 'finished' || e.plan(day + 1).zero === 'finished') break;
  }
  return { finish: age + (day - SAT) / 365, load, zero, maxStuck, lessons: e.lessons.size };
}
