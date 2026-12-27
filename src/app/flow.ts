import { ageOn, live, type AppEvent, type Child, type Content, type Day, type Engine, type Face, type Grade, type Mistake, type Plan, type PlanReview } from '../engine';

/** خطوات الجلسة الثماني بترتيبها */
export const steps = ['prep', 'review', 'listen', 'repeat', 'gather', 'recall', 'join', 'close'] as const;
export type Step = (typeof steps)[number];

/** موضع الطفل في جلسته. يُحفظ مع كل لمسة، فيعود إليه بعد مكالمة أو نفاد بطارية. */
export interface Session {
  childId: string;
  day: Day;
  start: number;
  step: Step;
  /** مراجعة وحدها، بلا جديد */
  only?: boolean;
  /** الموضع داخل الخطوة: الجزء، ثم عدد المرات */
  part: number;
  count: number;
  /** أخطاء متتالية في التسميع */
  miss: number;
  lesson?: { from: number; to: number; days: number };
  /** في الواجهة الكبرى يسترجع الطفل وحده قبل أن يسمّع */
  alone?: boolean;
  reason: 'done' | 'enough';
}

export const faceOf = (c: Child, day: Day): Face => c.face ?? (ageOn(c, day) <= 6 ? 'young' : ageOn(c, day) <= 9 ? 'middle' : 'older');

/** أجزاء الدرس للتلقين: آيات كاملة، وكل جزء بقدر ما يردده هذا العمر دفعة واحدة */
export function chunks(c: Content, from: number, to: number, face: Face): [number, number][] {
  const size = face === 'young' ? 0 : face === 'middle' ? 1 : 2;
  const out: [number, number][] = [];
  let start = from, l = 0;
  for (let i = from; i <= to; i++) {
    l += c.verses[i]!.l;
    if (l > size - 0.25 || i === to) { out.push([start, i]); start = i + 1; l = 0; }
  }
  // لا يبقى في الآخر جزء ضئيل وحده
  const a = out.at(-1)!, b = out.at(-2);
  if (b && size > 0 && a[0] === a[1] && c.verses[a[0]]!.l < 0.4) { b[1] = a[1]; out.pop(); }
  return out;
}
/** التجميع: 1، ثم 2، ثم 1 و2، ثم 3، ثم من 1 إلى 3 */
export function gather(parts: [number, number][]): [number, number][] {
  if (parts.length < 2) return [];
  return parts.flatMap((p, i): [number, number][] => (i === 0 ? [p] : [p, [parts[0]![0], p[1]]]));
}
/** الوصل: آخر آية قبل الدرس مع أولى آياته، داخل السورة نفسها */
export function joint(c: Content, from: number): [number, number] | null {
  return from > 0 && c.verses[from - 1]!.s === c.verses[from]!.s ? [from - 1, from] : null;
}

export const suggest = (errors: Mistake[]): Grade => {
  const n = errors.filter((e) => e.kind !== 'tajweed').length;
  return n === 0 ? 'perfect' : n === 1 ? 'good' : 'stumble';
};

/** من سن 10 يراجع الطفل البعيد وحده، إلا درسًا واحدًا عشوائيًا من كل 5 صفحات يسمعه الكبير */
export function selfReviews(p: Plan, face: Face): Set<string> {
  const far = p.reviews.filter((r) => r.lesson.stage !== 'near');
  if (face !== 'older') return new Set();
  const self = new Set(far.map((r) => r.lesson.id));
  let block: PlanReview[] = [], lines = 0;
  const pick = () => { if (block.length) self.delete(block[(p.day * 7919 + block[0]!.lesson.from) % block.length]!.lesson.id); block = []; lines = 0; };
  for (const r of far) { block.push(r); lines += r.lesson.lines; if (lines >= 75) pick(); }
  pick();
  return self;
}

export type SurahState = 'done' | 'part' | 'none';
/** أتقن السورة إذا حفظها كلها وكان آخر تسميع لكل درس فيها متقنًا أو جيدًا */
export function surahs(c: Content, e: Engine): { s: number; state: SurahState }[] {
  const seen = new Map<number, { all: number; have: number; ok: boolean }>();
  c.verses.forEach((v) => { const x = seen.get(v.s) ?? { all: 0, have: 0, ok: true }; x.all++; seen.set(v.s, x); });
  for (const l of e.lessons.values()) {
    const x = seen.get(c.verses[l.from]!.s)!;
    x.have += l.to - l.from + 1;
    if (!l.last || l.last === 'stumble') x.ok = false;
  }
  return [...seen].map(([s, x]) => ({ s, state: x.have === 0 ? 'none' : x.have === x.all && x.ok ? 'done' : 'part' }));
}

export function begin(child: Child, day: Day, plan: Plan, now: number, only = false): Session {
  const s: Session = { childId: child.id, day, start: now, step: 'prep', part: 0, count: 0, miss: 0, reason: 'done', ...(only ? { only } : {}) };
  if (only || !plan.next) s.step = 'review';
  return settle(s, plan);
}
/** الخطوة التي بعد هذه. الخطة تُحسب من جديد بعد كل تسميع، فقد يقل الجديد أو يُلغى. */
export function advance(s: Session, plan: Plan, content: Content, face: Face): Session {
  const to = (step: Step): Session => ({ ...s, step, part: 0, count: 0, miss: 0, alone: step === 'recall' && face === 'older' });
  switch (s.step) {
    case 'prep': return settle(to('review'), plan);
    case 'review': return settle(s, plan);
    case 'listen': return to('repeat');
    case 'repeat': return gather(chunks(content, s.lesson!.from, s.lesson!.to, face)).length ? to('gather') : to('recall');
    case 'gather': return to('recall');
    case 'recall': return joint(content, s.lesson!.from) ? to('join') : settle(to('review'), plan);
    case 'join': return settle(to('review'), plan);
    case 'close': return s;
  }
}
/** يتجاوز المراجعة إن انتهت: إلى الجديد إن بقي، وإلا فإلى الختام */
export function settle(s: Session, plan: Plan): Session {
  if (s.step !== 'review' || !plan.reviewsDone) return s;
  if (plan.next && !s.only) return { ...s, step: 'listen', part: 0, count: 0, miss: 0, lesson: { from: plan.next.from, to: plan.next.to, days: plan.next.days } };
  return { ...s, step: 'close', part: 0, count: 0, miss: 0 };
}
export const enough = (s: Session): Session => ({ ...s, step: 'close', part: 0, count: 0, miss: 0, reason: 'enough' });

/** ثناء على شيء فعله الطفل اليوم، لا على الذكاء ولا السرعة */
export function praise(events: AppEvent[], name: (from: number, to: number) => string): string {
  const today = live(events);
  if (today.some((e) => e.type === 'recite' && e.errors?.some((x) => x.self))) return 'صححت الكلمة بنفسك';
  const l = today.filter((e) => e.type === 'learn').at(-1);
  if (l?.type === 'learn') return `حفظت ${name(l.from, l.to)}`;
  const good = today.filter((e) => e.type === 'recite' && e.grade !== 'stumble').at(-1);
  if (good?.type === 'recite') { const [a, b] = good.lesson.split('-').map(Number); return `ما زلت تحفظ ${name(a!, b!)}`; }
  return today.some((e) => e.type === 'recite') ? 'راجعت ولم تترك الدرس' : 'جلست اليوم مع القرآن';
}
