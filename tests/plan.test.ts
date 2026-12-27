import { describe, expect, it } from 'vitest';
import { Engine, capRamp, dateOf, dayKind, dayOf, skipRest, weekNo, weekday } from '../src/engine';
import { SAT, child, fake, learn, light, place, planOn, recite, undo } from './helpers';

const ones = (n: number) => Array<number>(n).fill(1);
const book = fake([ones(5), ones(5), ones(20), ones(200)]);
const cap = (c: number, more = {}) => child(7, { override: { cap: c, ...more } });

describe('التقويم', () => {
  it('الأسبوع والراحة', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => dayKind(child(), SAT + i))).toEqual(['new', 'new', 'new', 'new', 'review', 'recite', 'rest']);
    expect(weekday(SAT)).toBe(6);
    expect(weekNo(SAT + 6)).toBe(weekNo(SAT));
    expect(weekNo(SAT + 7)).toBe(weekNo(SAT) + 1);
    expect(skipRest(child(), SAT + 6)).toBe(SAT + 7);
    expect(skipRest(child(), SAT + 5)).toBe(SAT + 5);
  });
  it('رقم اليوم لا يتأثر بالساعة ولا بالتوقيت الصيفي', () => {
    for (let m = 0; m < 12; m++) for (const h of [0, 1, 12, 23]) {
      const d = new Date(2026, m, 28, h, 59);
      expect(dateOf(dayOf(d)).getDate()).toBe(28);
    }
  });
  it('سقف السنوات حسب سن البداية', () => {
    expect(capRamp(5)).toEqual([1, 2, 4, 6, 8, 10, 12, 15]);
    expect(capRamp(7)).toEqual([3, 5, 8, 10, 12, 15]);
    expect(capRamp(9)).toEqual([5, 8, 12, 15]);
  });
});

describe('جديد اليوم', () => {
  it('مثال الوثيقة: سقف 4، والمراجعة 11 دقيقة، ودرس من سطرين تعثر ← سطران جديدان', () => {
    // 55 سطرًا مستحقة × 0.2 دقيقة = 11 دقيقة
    const c = fake([ones(2), ones(53), ones(20)]);
    const ev = [place(SAT - 7, 2, 28), place(SAT - 7, 29, 54), learn(SAT - 1, 0, 1)];
    const e = Engine.replay(c, child(), ev, SAT);
    const today = [recite(SAT, '0-1', 'stumble')];
    const p = e.plan(SAT, today);
    // انقطاع أقل من 7 أيام، فالخطة عادية
    expect(p.returning).toBe(false);
    expect(p.maxMinutes).toBeCloseTo(31.25);
    expect(p.reviewMinutes).toBeCloseTo(11);
    expect(p.row.cap).toBe(3); // من يبدأ في السابعة يبدأ بثلاثة أسطر
    const p4 = planOn(c, cap(4), [...ev, ...today], SAT);
    expect(p4.next).toMatchObject({ lines: 2 });
    expect(p4.allowedLines).toBeCloseTo(2);
  });
  it('أول يوم: لا مراجعة، والجديد بقدر السقف', () => {
    const p = planOn(book, cap(4), [], SAT);
    expect(p.reviews).toEqual([]);
    expect(p.next).toMatchObject({ from: 0, to: 3, lines: 4, days: 1 });
    expect(p.zero).toBeNull();
  });
  it('الدرس لا يعبر حدود المقطع، وما بقي من السقف يُعرض درسًا ثانيًا', () => {
    const ev = [learn(SAT, 0, 3), learn(SAT + 1, 4, 4)];
    expect(planOn(book, cap(4), ev.slice(0, 1), SAT + 1).next).toMatchObject({ from: 4, to: 4 });
    expect(planOn(book, cap(4), ev, SAT + 1).next).toMatchObject({ from: 5, to: 7 });
  });
  it('الوقت يقطع الجديد قبل السقف', () => {
    const p = planOn(book, cap(5, { minutes: 8, lineMin: 5 }), [], SAT); // الحد 10 دقائق
    expect(p.next).toMatchObject({ lines: 2 });
  });
  it('آيات بأطوال كسرية: متوسط الجديد لا يتجاوز السقف', () => {
    const c = fake([Array<number>(60).fill(0.7)]);
    const k = cap(2);
    const ev = [];
    let lines = 0, days = 0;
    for (let d = SAT; d < SAT + 28; d++) {
      const p = planOn(c, k, ev, d);
      for (const r of p.reviews) ev.push(recite(d, r.lesson.id, 'perfect'));
      let q = planOn(c, k, ev, d);
      if (dayKind(k, d) === 'new') days++;
      while (q.next) { ev.push(learn(d, q.next.from, q.next.to)); lines += q.next.lines; q = planOn(c, k, ev, d); }
    }
    expect(lines / days).toBeGreaterThan(1.8);
    expect(lines / days).toBeLessThanOrEqual(2.05);
  });
  it('آية أطول من السقف: تُوزَّع على أيام، ولا يُخصم ثمنها مرتين', () => {
    const c = fake([[3, 1, 1, 1]]);
    const k = cap(1);
    const p = planOn(c, k, [], SAT);
    expect(p.next).toMatchObject({ from: 0, to: 0, days: 3, minutes: 3.5 });
    // سُجّلت في يومها الأول: يومان بلا جديد
    const fast = [learn(SAT, 0, 0)];
    expect(planOn(c, k, [...fast, recite(SAT + 1, '0-0', 'perfect')], SAT + 1).zero).toBe('paid-ahead');
    // تعلّمها على ثلاثة أيام وعمل في كل يوم: يبدأ غيرها في الرابع
    const old = [place(SAT - 1, 1, 1)];
    const slow = [...old, recite(SAT, '1-1', 'perfect'), recite(SAT + 1, '1-1', 'perfect'), learn(SAT + 2, 0, 0), recite(SAT + 3, '0-0', 'perfect')];
    expect(planOn(c, k, slow, SAT + 3).next).toMatchObject({ from: 2 });
  });
});

describe('المحفوظ قبل التطبيق', () => {
  const c = fake(Array.from({ length: 30 }, () => ones(5)));
  const ev = [...Array(21).keys()].map((i) => place(SAT, i * 5, i * 5 + 4));
  it('لا يُعرض جديدًا من يومه الأول، ويُقاس كله خلال أسبوع بالتساوي', () => {
    expect(planOn(c, cap(4), ev, SAT, true)).toMatchObject({ next: null, zero: 'placing' });
    const all = [...ev], perDay = [];
    for (let d = SAT; d < SAT + 8; d++) {
      const p = planOn(c, cap(4), all, d, true);
      perDay.push(p.reviews.length);
      for (const r of p.reviews) { expect(r.reason).toBe('placed'); all.push(recite(d, r.lesson.id, 'perfect')); }
    }
    expect(perDay).toEqual([3, 3, 3, 3, 3, 3, 0, 3]); // الجمعة راحة
    expect(planOn(c, cap(4), all, SAT + 8, true).next).toMatchObject({ from: 105 });
  });
});

describe('سور محفوظة متفرقة', () => {
  it('الجديد يقفز فوق ما يحفظه', () => {
    const c = fake([ones(2), ones(3), ones(2), ones(9)]);
    const a = place(SAT - 7, 2, 4), t = recite(SAT, '2-4', 'good');
    expect(planOn(c, cap(6), [a, t], SAT).next).toMatchObject({ from: 0, to: 1 });
    expect(planOn(c, cap(6), [a, t, learn(SAT, 0, 1)], SAT).next).toMatchObject({ from: 5 });
  });
});

describe('كل حالة تجعل الجديد صفرًا', () => {
  const l = learn(SAT, 0, 3);
  it('يوم راحة: لا جديد ولا مراجعة', () => {
    const p = planOn(book, cap(4), [learn(SAT + 5, 0, 3)], SAT + 6);
    expect(p).toMatchObject({ zero: 'rest', next: null, reviews: [] });
  });
  it('يوم مراجعة، ويوم تسميع', () => {
    expect(planOn(book, cap(4), [l], SAT + 4).zero).toBe('review-day');
    expect(planOn(book, cap(4), [l], SAT + 5).zero).toBe('review-day');
  });
  it('إجازة: مراجعة بلا جديد', () => {
    const k = { ...cap(4), holidays: [{ from: SAT + 1, to: SAT + 8 }] };
    const p = planOn(book, k, [l], SAT + 1);
    expect(p.zero).toBe('holiday');
    expect(p.reviews).toHaveLength(1);
  });
  it('يوم خفيف، ويمكن الرجوع عنه', () => {
    const a = light(SAT + 1);
    expect(planOn(book, cap(4), [l, a], SAT + 1).zero).toBe('light');
    expect(planOn(book, cap(4), [l, a, light(SAT + 1, false)], SAT + 1).zero).toBeNull();
    expect(planOn(book, cap(4), [l, a, undo(SAT + 1, a.id)], SAT + 1).zero).toBeNull();
  });
  it('مراجعة لم يتسع لها اليوم', () => {
    const c = fake([ones(5), ones(300)]);
    const ev = [place(SAT, 5, 204), place(SAT, 205, 300)];
    const p = planOn(c, cap(4), ev, SAT + 1); // 40 دقيقة ثم 19 دقيقة، والحد 31
    expect(p).toMatchObject({ zero: 'backlog', deferred: 1, next: null });
    expect(p.reviewMinutes).toBeLessThanOrEqual(p.maxMinutes);
  });
  it('تعثران وأكثر من 15%', () => {
    const c = fake([ones(5), ones(5), ones(5), ones(5), ones(50)]);
    const ev = [0, 1, 2, 3].map((i) => place(SAT, i * 5, i * 5 + 4));
    const one = [...ev, recite(SAT + 1, '0-4', 'stumble')];
    expect(planOn(c, cap(4), one, SAT + 1).zero).toBeNull();
    expect(planOn(c, cap(4), [...one, recite(SAT + 1, '5-9', 'stumble')], SAT + 1).zero).toBe('stumbles');
  });
  it('تعثران من عشرين: أقل من 15%، فالجديد باقٍ', () => {
    const c = fake([ones(20), ones(50)]);
    const ev = [...Array(20).keys()].map((i) => place(SAT - 7, 20 + i, 20 + i));
    const two = [...ev, recite(SAT + 1, '20-20', 'stumble'), recite(SAT + 1, '21-21', 'stumble')];
    expect(planOn(c, cap(4), two, SAT + 1).zero).toBeNull();
    expect(planOn(c, cap(4), [...two, recite(SAT + 1, '22-22', 'stumble')], SAT + 1).zero).toBeNull();
    expect(planOn(c, cap(4), [...two, recite(SAT + 1, '22-22', 'stumble'), recite(SAT + 1, '23-23', 'stumble')], SAT + 1).zero).toBe('stumbles');
  });
  it('درس الأمس كله تعثر ويساوي السقف: يومه لإعادة التعليم', () => {
    const c = fake([ones(20)]);
    expect(planOn(c, cap(4), [l, recite(SAT + 1, '0-3', 'stumble')], SAT + 1).zero).toBe('reteach');
  });
  it('تعثر في السورة السابقة: لا تُفتح سورة جديدة حتى يُقرأ المقطع صحيحًا', () => {
    const ev = [learn(SAT, 0, 1), learn(SAT + 1, 2, 4), recite(SAT + 1, '0-1', 'good'), recite(SAT + 2, '0-1', 'stumble'), recite(SAT + 2, '2-4', 'good')];
    expect(planOn(book, cap(6), ev, SAT + 2).zero).toBe('surah');
    expect(planOn(book, cap(6), [...ev, recite(SAT + 3, '0-1', 'good')], SAT + 3).next).toMatchObject({ from: 5 });
  });
  it('المراجعة أخذت اليوم كله', () => {
    const c = fake([ones(5), ones(148), ones(10)]);
    const p = planOn(c, cap(4), [place(SAT, 5, 152)], SAT + 1); // 29.6 من 31.25
    expect(p).toMatchObject({ zero: 'no-time', next: null, deferred: 0 });
  });
  it('أنهى جديد اليوم، وأنهى المحتوى', () => {
    expect(planOn(fake([ones(20)]), cap(4), [l], SAT).zero).toBe('done-today');
    expect(planOn(fake([ones(4)]), cap(4), [l], SAT + 1).zero).toBe('finished');
  });
});

describe('العودة بعد انقطاع', () => {
  const c = fake(Array.from({ length: 60 }, () => ones(5)));
  const k = cap(4);
  const ev = [...Array(40).keys()].map((i) => place(SAT - 60 + i, i * 5, i * 5 + 4));
  const worked = [...ev, recite(SAT - 10, '0-4', 'good')];
  it('الأحدث حفظًا أولًا، ضمن الزمن المعتاد، ولا جديد حتى ينتهي المتراكم', () => {
    const all = [...worked];
    let day = SAT, first = true, freshOn = 0;
    for (; day < SAT + 21; day++) {
      const p = planOn(c, k, all, day);
      if (p.kind === 'rest') continue;
      if (first) {
        first = false;
        expect(p.returning).toBe(true);
        expect(p.reviews[0]!.lesson.id).toBe('195-199');
        const ages = p.reviews.map((r) => r.lesson.learnedDay);
        expect(ages).toEqual([...ages].sort((a, b) => b - a));
      }
      if (p.returning) { expect(p.reviewMinutes).toBeLessThanOrEqual(p.row.minutes); expect(p.next).toBeNull(); }
      for (const r of p.reviews) all.push(recite(day, r.lesson.id, 'perfect'));
      if (!p.returning && p.next) { freshOn = day; break; }
    }
    expect(freshOn).toBeGreaterThan(SAT);
    expect(freshOn).toBeLessThanOrEqual(SAT + 7);
  });
  it('انقطاع 6 أيام ليس عودة', () => {
    expect(planOn(c, k, worked, SAT - 10 + 6).returning).toBe(false);
    expect(planOn(c, k, worked, SAT - 10 + 7).returning).toBe(true);
  });
});

describe('السجل', () => {
  it('المتابعة يومًا بيوم تساوي إعادة قراءة السجل كله', () => {
    const c = fake(Array.from({ length: 12 }, () => ones(7))), k = cap(3), e = new Engine(c, k), all = [];
    for (let d = SAT; d < SAT + 80; d++) {
      expect(planOn(c, k, all, d)).toEqual(e.plan(d));
      const ev = e.plan(d).reviews.map((r, i) => recite(d, r.lesson.id, (['perfect', 'good', 'perfect', 'stumble', 'perfect'] as const)[(d + i) % 5]!));
      const n = e.plan(d, ev).next;
      if (n) ev.push(learn(d, n.from, n.to));
      e.closeDay(d, ev);
      all.push(...ev);
    }
  });
  const a = learn(SAT, 0, 3), g = recite(SAT + 1, '0-3', 'stumble');
  it('التراجع يعيد الحالة كما كانت', () => {
    expect(planOn(book, cap(4), [a, g, undo(SAT + 1, g.id)], SAT + 1)).toEqual(planOn(book, cap(4), [a], SAT + 1));
  });
  it('ترتيب وصول الأحداث لا يغيّر النتيجة، والدرس المكرر من جهازين لا يُعاد', () => {
    const ev = [a, g, recite(SAT + 2, '0-3', 'perfect'), learn(SAT + 2, 4, 4)];
    expect(planOn(book, cap(4), [...ev].reverse(), SAT + 3)).toEqual(planOn(book, cap(4), ev, SAT + 3));
    const again = Engine.replay(book, cap(4), [...ev, learn(SAT + 3, 0, 3)], SAT + 4);
    expect(again.lessons.get('0-3')!.learnedDay).toBe(SAT);
  });
  it('تسميع قبل الموعد: الإتقان لا يؤخر الموعد، والتعثر يقرّبه', () => {
    const ev = [a, recite(SAT + 1, '0-3', 'perfect')]; // الموعد التالي SAT+3
    const due = (x: 'perfect' | 'stumble') => Engine.replay(book, cap(4), [...ev, recite(SAT + 2, '0-3', x)], SAT + 3).lessons.get('0-3')!;
    expect(due('perfect').due).toBe(SAT + 3);
    expect(due('stumble')).toMatchObject({ stage: 'near', step: 0, due: SAT + 3 });
  });
});

describe('رفع السقف', () => {
  const c = fake([ones(300)]);
  const run = (grade: 'good' | 'stumble', age: number, days: number) => {
    const k = child(age), e = new Engine(c, k);
    for (let d = SAT; d < SAT + days; d++) {
      const p = e.plan(d), ev = p.reviews.map((r) => recite(d, r.lesson.id, grade));
      const q = e.plan(d, ev);
      if (q.next) ev.push(learn(d, q.next.from, q.next.to));
      e.closeDay(d, ev);
    }
    return e.level;
  };
  it('لا يرتفع قبل مرور سنة، ويرتفع درجة واحدة بعدها إن ثبت الحفظ', () => {
    expect(run('good', 7, 360)).toBe(0);
    expect(run('good', 7, 380)).toBe(1);
  });
  it('لا يرتفع مع التعثر', () => expect(run('stumble', 7, 420)).toBe(0));
});
