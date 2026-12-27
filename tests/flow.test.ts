import { describe, expect, it } from 'vitest';
import { ayahNumber } from '../src/app/audio';
import { advance, begin, chunks, faceOf, gather, joint, praise, selfReviews, settle, suggest, surahs, type Session } from '../src/app/flow';
import { juz30, meaning } from '../src/data/content';
import { Engine, type AppEvent, type Mistake } from '../src/engine';
import { SAT, child, fake, learn, place, planOn, recite } from './helpers';

const ones = (n: number) => Array<number>(n).fill(1);
const c = fake([ones(5), ones(5), ones(40)]);
const kid = child(8, { override: { cap: 3 } });
const walk = (s: Session, plan: ReturnType<typeof planOn>, face: 'young' | 'middle' | 'older') => {
  const seen = [s.step];
  for (let i = 0; i < 12 && s.step !== 'close'; i++) { s = advance(s, plan, c, face); seen.push(s.step); }
  return seen;
};

describe('الجلسة', () => {
  it('أول يوم: لا مراجعة ولا وصل، فيمر بست خطوات', () => {
    const plan = planOn(c, kid, [], SAT), s = begin(kid, SAT, plan, 0);
    expect(s.step).toBe('prep');
    const one = advance(s, plan, c, 'middle');
    expect(one).toMatchObject({ step: 'listen', lesson: { from: 0, to: 2 } });
    expect(advance({ ...one, step: 'recall' }, planOn(c, kid, [learn(SAT, 0, 2)], SAT), c, 'middle').step).toBe('close');
  });
  it('يوم كامل يمر بالخطوات الثماني بترتيبها', () => {
    const ev: AppEvent[] = [learn(SAT, 0, 2)];
    let plan = planOn(c, kid, ev, SAT + 1), s = begin(kid, SAT + 1, plan, 0);
    const seen = [s.step];
    const go = () => { s = advance(s, plan, c, 'middle'); seen.push(s.step); };
    go();
    ev.push(recite(SAT + 1, '0-2', 'perfect')); plan = planOn(c, kid, ev, SAT + 1);
    go(); go(); go(); go();
    ev.push(learn(SAT + 1, s.lesson!.from, s.lesson!.to)); plan = planOn(c, kid, ev, SAT + 1);
    go();
    expect(seen).toEqual(['prep', 'review', 'listen', 'repeat', 'gather', 'recall', 'join']);
    // بقي من السقف سطر، فيُعرض درس ثانٍ قصير من السورة التالية
    go();
    expect(s).toMatchObject({ step: 'listen', lesson: { from: 5 } });
  });
  it('المراجعة لا تُتجاوز قبل أن تنتهي', () => {
    const plan = planOn(c, kid, [learn(SAT, 0, 2)], SAT + 1);
    const s = begin(kid, SAT + 1, plan, 0, true);
    expect(s.step).toBe('review');
    expect(advance(s, plan, c, 'middle').step).toBe('review');
    expect(settle(s, planOn(c, kid, [learn(SAT, 0, 2), recite(SAT + 1, '0-2', 'good')], SAT + 1)).step).toBe('close');
  });
  it('يوم مراجعة: مراجعة ثم ختام', () => {
    const ev = [learn(SAT, 0, 2), recite(SAT + 4, '0-2', 'good')];
    expect(begin(kid, SAT + 4, planOn(c, kid, ev.slice(0, 1), SAT + 4), 0).step).toBe('review');
    expect(walk(begin(kid, SAT + 4, planOn(c, kid, ev, SAT + 4), 0), planOn(c, kid, ev, SAT + 4), 'middle')).toEqual(['close']);
  });
});

it('التجميع كما يفعل المحفّظ', () => {
  expect(gather([[0, 0], [1, 1], [2, 2]])).toEqual([[0, 0], [1, 1], [0, 1], [2, 2], [0, 2]]);
  expect(gather([[0, 3]])).toEqual([]);
});
it('الأجزاء تغطي كل درس بلا نقص ولا تداخل، وآية آية للصغير', () => {
  for (const f of ['young', 'middle', 'older'] as const) for (let from = 0; from < 560; from += 7) {
    const p = chunks(juz30, from, from + 3, f);
    expect(p[0]![0]).toBe(from);
    expect(p.at(-1)![1]).toBe(from + 3);
    p.slice(1).forEach((x, i) => expect(x[0]).toBe(p[i]![1] + 1));
    if (f === 'young') expect(p).toHaveLength(4);
  }
});
it('الوصل داخل السورة نفسها فقط', () => {
  expect(joint(c, 0)).toBeNull();
  expect(joint(c, 5)).toBeNull();
  expect(joint(c, 7)).toEqual([6, 7]);
});
it('التقدير المقترح: التجويد لا يُحسب', () => {
  const e = (kind: Mistake['kind']): Mistake => ({ verse: 0, word: 0, kind });
  expect(suggest([])).toBe('perfect');
  expect(suggest([e('tajweed'), e('tajweed')])).toBe('perfect');
  expect(suggest([e('forgot'), e('tajweed')])).toBe('good');
  expect(suggest([e('mix'), e('sense')])).toBe('stumble');
});
it('المراجعة الذاتية: من سن 10، للبعيد وحده، ويبقى درس للكبير', () => {
  const big = fake(Array.from({ length: 30 }, () => ones(5)));
  const ev: AppEvent[] = [...Array(30).keys()].map((i) => place(SAT, i * 5, i * 5 + 4));
  for (let d = SAT; d < SAT + 8; d++) for (const r of planOn(big, child(12), ev, d).reviews) ev.push(recite(d, r.lesson.id, 'perfect'));
  const p = Engine.replay(big, child(12), ev, SAT + 40).plan(SAT + 40);
  expect(p.reviews.length).toBeGreaterThan(16);
  const self = selfReviews(p, 'older');
  expect(p.reviews.length - self.size).toBe(Math.ceil(p.reviews.length / 15));
  expect(selfReviews(p, 'older')).toEqual(self);
  expect(selfReviews(p, 'middle').size).toBe(0);
});
it('السورة متقنة حين تُحفظ كلها ولا يبقى فيها متعثر', () => {
  const st = (ev: AppEvent[]) => surahs(c, Engine.replay(c, kid, ev, SAT + 9)).map((x) => x.state);
  const a = [learn(SAT, 0, 2), learn(SAT + 1, 3, 4)];
  expect(st(a)).toEqual(['part', 'none', 'none']);
  expect(st([...a, recite(SAT + 1, '0-2', 'good'), recite(SAT + 2, '3-4', 'perfect')])).toEqual(['done', 'none', 'none']);
  expect(st([...a, recite(SAT + 1, '0-2', 'good'), recite(SAT + 2, '3-4', 'stumble')])).toEqual(['part', 'none', 'none']);
});
it('الثناء على فعل حدث اليوم', () => {
  const n = () => 'الدرس';
  expect(praise([], n)).toBe('جلست اليوم مع القرآن');
  expect(praise([recite(SAT, '0-2', 'stumble')], n)).toBe('راجعت ولم تترك الدرس');
  expect(praise([recite(SAT, '0-2', 'good'), learn(SAT, 3, 4)], n)).toBe('حفظت الدرس');
  expect(praise([{ ...recite(SAT, '0-2', 'good'), errors: [{ verse: 0, word: 1, kind: 'forgot', self: true }] } as AppEvent], n)).toBe('صححت الكلمة بنفسك');
});
it('الواجهة حسب العمر، ويغيرها ولي الأمر', () => {
  expect([5, 6, 7, 9, 10, 13].map((a) => faceOf(child(a), SAT))).toEqual(['young', 'young', 'middle', 'middle', 'older', 'older']);
  expect(faceOf(child(10, { face: 'middle' }), SAT)).toBe('middle');
});
it('رقم كل آية في ملفات التلاوة صحيح: من 5673 إلى 6236', () => {
  const all = [...juz30.verses].sort((a, b) => a.s - b.s || a.a - b.a).map(ayahNumber);
  expect(all).toEqual(Array.from({ length: 564 }, (_, i) => 5673 + i));
});
it('لكل آية تفسير', () => {
  for (const v of juz30.verses) expect(meaning(v, v).map((m) => m.text.length > 5)).toEqual([true]);
});
