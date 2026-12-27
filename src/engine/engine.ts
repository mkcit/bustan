import { ages, capRamp, config as defaults, type Config } from './config';
import { ageOn, dayKind, skipRest, weekNo } from './calendar';
import { placement, transition } from './transition';
import type { AgeRow, AppEvent, Child, Content, Day, DayKind, Grade, LessonState } from './types';

export type ZeroReason =
  | 'placing' | 'rest' | 'review-day' | 'holiday' | 'light' | 'backlog' | 'stumbles' | 'reteach' | 'surah' | 'no-time' | 'paid-ahead' | 'done-today' | 'finished';
export type ReviewReason = 'yesterday' | 'again' | 'placed' | 'near' | 'mid' | 'strong' | 'late';

export interface PlanReview { lesson: LessonState; minutes: number; reason: ReviewReason; days: number; grade?: Grade }
export interface NewLesson {
  from: number; to: number; lines: number; minutes: number;
  /** آية أطول من مقدار اليوم: تُعلَّم على هذا العدد من الأيام، وتُسجَّل حين يقرؤها كاملة */
  days: number;
}
export interface Plan {
  day: Day;
  kind: DayKind;
  reviews: PlanReview[];
  /** مراجعات مستحقة لم يتسع لها اليوم */
  deferred: number;
  returning: boolean;
  /** الجديد مؤقت حتى تنتهي المراجعة */
  reviewsDone: boolean;
  allowedLines: number;
  learnedToday: LessonState[];
  next: NewLesson | null;
  zero: ZeroReason | null;
  reviewMinutes: number;
  newMinutes: number;
  maxMinutes: number;
  row: AgeRow;
}

const EPS = 1e-6;
const span = (c: Content, from: number, to: number) => {
  let l = 0;
  for (let i = from; i <= to; i++) l += c.verses[i]!.l;
  return l;
};

/** عدد الأيام التي تُعلَّم فيها آية واحدة أطول من مقدار اليوم */
const spread = (lines: number, row: AgeRow) => Math.max(1, Math.ceil(lines / row.cap - 0.5 - EPS));
/** ما يُعلَّم من الدرس في يوم واحد */
const todayLines = (lines: number, single: boolean, row: AgeRow) => (single && spread(lines, row) > 1 ? row.cap : lines);

/** يحسب حالة الطفل من أحداثه يومًا بعد يوم. لا يحفظ شيئًا ولا يعرف الشاشات. */
export class Engine {
  lessons = new Map<string, LessonState>();
  level = 0;
  private covered = new Set<number>();
  private frontier = 0;
  /** أسطر حفظها الطفل فوق سقف يومه، تُخصم من الأيام التالية. السالب رصيد له. */
  private debt = 0;
  private debtDay: Day | null = null;
  /** أيام جديد نشِطة لم يكتمل فيها درس، تُحسب للآية الطويلة */
  private pending = 0;
  private weeks: { no: number; ok: number; n: number }[] = [];
  private lastActive: Day | null = null;
  private returning = false;

  constructor(readonly content: Content, readonly child: Child, readonly c: Config = defaults) {}

  static replay(content: Content, child: Child, events: AppEvent[], before: Day, c: Config = defaults): Engine {
    const e = new Engine(content, child, c);
    const days = new Map<Day, AppEvent[]>();
    for (const x of live(events)) if (x.day < before) (days.get(x.day) ?? days.set(x.day, []).get(x.day)!).push(x);
    for (const d of [...days.keys()].sort((a, b) => a - b)) e.closeDay(d, days.get(d)!);
    // المحفوظ السابق يدخل من أول يوم تسجيله، حتى لا يُعرض عليه جديدًا
    e.place(live(events).filter((x) => x.day === before), before);
    return e;
  }

  row(day: Day): AgeRow {
    const age = Math.min(12, Math.max(5, ageOn(this.child, day)));
    const ramp = capRamp(ageOn(this.child, this.child.startDay));
    const cap = ramp[Math.min(this.level, ramp.length - 1)]!;
    return { ...ages[age]!, cap, ...this.child.override };
  }

  /** يثبّت أحداث يوم كامل في الحالة */
  closeDay(day: Day, events: AppEvent[]): void {
    this.place(events, day);
    this.enterWeek(day);
    const plan = this.plan(day, events);
    if (events.some((x) => x.type === 'recite' || x.type === 'learn')) {
      // رصيد الجديد: ما زاد اليوم عن سقفه يُخصم غدًا
      if (plan.learnedToday.length) {
        const learned = plan.learnedToday.reduce((n, l) => n + l.lines, 0);
        const earlier = spread(plan.learnedToday[0]!.lines, plan.row) > 1 ? this.pending * plan.row.cap : 0;
        const over = learned - earlier - this.capLeft(day, events, plan.row);
        // الرصيد فقط لما لم تتسع له آية كاملة، لا لما تُرك وهو معروض
        this.debt = over < 0 && plan.zero !== 'done-today' ? 0 : Math.max(-plan.row.cap / 2, over);
        this.debtDay = day;
        this.pending = 0;
      } else if (plan.next) this.pending++;
      if (this.lastActive !== null && day - this.lastActive >= this.c.returnGap) this.returning = true;
      this.lastActive = day;
    }
    // آخر حكم في اليوم هو النافذ إن سُمّع الدرس مرتين
    const grades = new Map<string, Grade>();
    for (const x of events) if (x.type === 'recite') grades.set(x.lesson, x.grade);
    for (const [id, g] of grades) this.recite(id, g, day);
    for (const x of events) if (x.type === 'learn') this.add(x.from, x.to, day);
    if (this.returning && ![...this.lessons.values()].some((l) => l.due <= day)) this.returning = false;
  }

  /** يوزّع قياس المحفوظ السابق على أسبوع */
  private place(events: AppEvent[], day: Day) {
    const p = events.filter((x) => x.type === 'place').sort((a, b) => a.from - b.from);
    p.forEach((x, i) => this.add(x.from, x.to, day, skipRest(this.child, day + Math.floor((i * this.c.placeDays) / p.length))));
  }

  private add(from: number, to: number, day: Day, placedDue?: Day) {
    // درس سُجّل على جهازين، أو نطاق خارج المحتوى: لا يُعاد
    if (this.covered.has(from) || this.covered.has(to) || to < from || to >= this.content.verses.length) return;
    const id = `${from}-${to}`;
    this.lessons.set(id, {
      id, from, to, lines: span(this.content, from, to), learnedDay: day, placed: placedDue !== undefined,
      stage: 'near', step: 0, streak: 0, due: placedDue ?? skipRest(this.child, day + this.c.nearDays[0]!),
    });
    for (let i = from; i <= to; i++) this.covered.add(i);
    while (this.covered.has(this.frontier)) this.frontier++;
  }

  private recite(id: string, grade: Grade, day: Day) {
    const l = this.lessons.get(id);
    if (!l) return;
    const w = this.weeks.at(-1)!;
    w.n++;
    if (grade !== 'stumble') w.ok++;
    // تسميع قبل الموعد: الإتقان لا يؤخر الموعد القادم، والتعثر يعيد المقطع إلى «قريب»
    if (l.due > day && grade !== 'stumble') return void Object.assign(l, { last: grade, lastDay: day });
    const t = l.placed && !l.last ? placement(grade, this.c) : transition(l, grade, this.c);
    Object.assign(l, { stage: t.stage, step: t.step, streak: t.streak, due: skipRest(this.child, day + t.gap), last: grade, lastDay: day });
  }

  /** عند دخول أسبوع جديد: ارفع السقف درجة إن ثبتت مراجعات آخر 4 أسابيع وسمح العمر */
  private enterWeek(day: Day) {
    const no = weekNo(day);
    if (this.weeks.at(-1)?.no === no) return;
    const last = this.weeks.filter((w) => w.no >= no - this.c.promoteWeeks);
    const n = last.reduce((s, w) => s + w.n, 0), ok = last.reduce((s, w) => s + w.ok, 0);
    const years = Math.floor((day - this.child.startDay) / 365);
    if (last.length >= this.c.promoteWeeks && n > 0 && ok / n >= this.c.promoteShare && this.level < years) this.level++;
    this.weeks = [...last, { no, ok: 0, n: 0 }];
  }

  /** أسطر الدروس الجديدة التي تعثرت اليوم، ويُعاد تعليمها */
  private reteachLines(events: AppEvent[]): number {
    let reteach = 0;
    for (const x of events) {
      const l = x.type === 'recite' && x.grade === 'stumble' ? this.lessons.get(x.lesson) : undefined;
      if (l && l.stage === 'near' && l.step === 0 && !l.placed) reteach += l.lines;
    }
    return reteach;
  }

  /** السقف بعد خصم درس الأمس المتعثر والدين السابق */
  private capLeft(day: Day, events: AppEvent[], row: AgeRow): number {
    let debt = this.debt;
    if (this.debtDay !== null) {
      let idle = 0;
      for (let d = this.debtDay + 1; d < day && idle * row.cap < debt + row.cap; d++) if (dayKind(this.child, d) === 'new') idle++;
      if (idle) debt = Math.max(0, debt - idle * row.cap);
    }
    return row.cap - this.reteachLines(events) - debt;
  }

  private reason(l: LessonState, day: Day): ReviewReason {
    if (l.placed && !l.last) return 'placed';
    if (l.last === 'stumble') return 'again';
    if (l.stage === 'near' && l.step === 0) return 'yesterday';
    if (day - l.due > this.c.nearDays[1]!) return 'late';
    return l.stage;
  }

  /** خطة يوم واحد. events هي أحداث اليوم نفسه، فتتغير خطة الجديد مع نتائج المراجعة. */
  plan(day: Day, all: AppEvent[] = []): Plan {
    this.enterWeek(day);
    const events = live(all).filter((x) => x.day === day);
    const kind = dayKind(this.child, day);
    const row = this.row(day);
    const maxMinutes = row.minutes * this.c.overrun;
    const grades = new Map<string, Grade>();
    for (const x of events) if (x.type === 'recite') grades.set(x.lesson, x.grade);
    const minutes = (lines: number) => (lines / this.c.linesPerPage) * row.pageMin;

    // 1) المراجعات المستحقة: القريبة أولًا ثم الأقدم موعدًا. وبعد انقطاع: الأحدث حفظًا أولًا
    const returning = this.returning || (this.lastActive !== null && day - this.lastActive >= this.c.returnGap);
    const due = kind === 'rest' ? [] : [...this.lessons.values()].filter((l) => l.due <= day);
    due.sort((a, b) => returning
      ? b.learnedDay - a.learnedDay || b.from - a.from
      : Number(a.stage !== 'near') - Number(b.stage !== 'near') || a.due - b.due || a.from - b.from);
    // بعد الانقطاع يوزَّع المتراكم ضمن الزمن المعتاد، لا الأقصى
    const limit = returning ? row.minutes : maxMinutes;
    const reviews: PlanReview[] = [];
    let reviewMinutes = 0, deferred = 0;
    for (const l of due) {
      const m = minutes(l.lines);
      if (reviewMinutes + m > limit + EPS) { deferred++; continue; }
      reviewMinutes += m;
      reviews.push({ lesson: l, minutes: m, reason: this.reason(l, day), days: day - l.learnedDay, grade: grades.get(l.id) });
    }

    // 2) الجديد يأخذ ما بقي
    const learned = events.filter((x) => x.type === 'learn');
    const learnedToday = learned.map((x) => ({ ...x, lines: span(this.content, x.from, x.to) }));
    const learnedLines = learnedToday.reduce((n, l) => n + l.lines, 0);
    const stumbles = [...grades.values()].filter((g) => g === 'stumble').length;
    const light = events.filter((x) => x.type === 'light').at(-1)?.on ?? false;
    const newMinutes = learnedToday.reduce((n, l) => n + todayLines(l.lines, l.from === l.to, row), 0) * row.lineMin;
    const timeLeft = maxMinutes - reviewMinutes - newMinutes;
    const capLeft = this.capLeft(day, events, row);
    let start = Math.max(this.frontier, ...learned.map((x) => x.to + 1));
    while (this.covered.has(start)) start++;

    let zero: ZeroReason | null = null;
    if (kind === 'rest') zero = 'rest';
    else if (kind === 'holiday') zero = 'holiday';
    else if (kind !== 'new') zero = 'review-day';
    else if (light) zero = 'light';
    else if (deferred > 0 || (returning && reviews.length > 0)) zero = 'backlog';
    else if (stumbles >= this.c.stumbleCount && stumbles / Math.max(1, reviews.length) > this.c.stumbleShare) zero = 'stumbles';
    // ما قيل إنه محفوظ يُختبر أولًا، ثم يبدأ الجديد
    else if (this.c.placeFirst && [...this.lessons.values()].some((l) => l.placed && !l.last && !grades.has(l.id))) zero = 'placing';
    else if (start >= this.content.verses.length) zero = 'finished';

    let next: NewLesson | null = null;
    if (!zero) {
      next = this.nextLesson(start, capLeft - learnedLines, timeLeft, row, learnedLines === 0);
      if (!next) {
        if (learnedLines > 0) zero = 'done-today';
        else if (this.reteachLines(events) > 0) zero = 'reteach';
        else if (capLeft <= EPS) zero = 'paid-ahead';
        else if (timeLeft < Math.min(row.cap, this.content.verses[start]!.l) * row.lineMin - EPS) zero = 'no-time';
        else zero = 'paid-ahead';
      } else if (this.surahBlocked(next.from, grades)) { next = null; zero = 'surah'; }
    }
    return {
      day, kind, reviews, deferred, returning, reviewsDone: reviews.every((r) => r.grade), allowedLines: zero && zero !== 'done-today' ? 0 : Math.max(0, capLeft),
      learnedToday: learned.map((x) => ({
        id: `${x.from}-${x.to}`, from: x.from, to: x.to, lines: span(this.content, x.from, x.to), learnedDay: day,
        placed: false, stage: 'near', step: 0, streak: 0, due: skipRest(this.child, day + this.c.nearDays[0]!),
      })),
      next, zero, reviewMinutes, newMinutes, maxMinutes, row,
    };
  }

  /** آيات كاملة متتالية داخل مقطع واحد. تُضاف الآية إن اتسع السقف لنصفها على الأقل واتسع لها الوقت. */
  private nextLesson(start: number, cap: number, time: number, row: AgeRow, first: boolean): NewLesson | null {
    const v = this.content.verses;
    let lines = 0, to = start - 1;
    for (let i = start; i < v.length && this.content.unitOf[i] === this.content.unitOf[start]; i++) {
      const l = v[i]!.l;
      const fitsCap = lines + l / 2 <= cap + EPS || (i === start && first && cap >= row.cap - EPS);
      if (!fitsCap || (i === start && first ? todayLines(l, true, row) : lines + l) * row.lineMin > time + EPS) break;
      if (lines > 0 && lines + l > this.c.maxLessonLines + 0.05) break;
      lines += l;
      to = i;
    }
    return to < start ? null : {
      from: start, to, lines, minutes: (first ? todayLines(lines, to === start, row) : lines) * row.lineMin,
      days: to === start && first ? spread(lines, row) : 1,
    };
  }

  /** لا تُفتح سورة جديدة ما دام في السورة السابقة مقطع متعثر */
  private surahBlocked(from: number, today: Map<string, Grade>): boolean {
    const v = this.content.verses;
    if (from === 0 || v[from]!.s === v[from - 1]!.s) return false;
    const prev = v[from - 1]!.s;
    return [...this.lessons.values()].some((l) => v[l.from]!.s === prev && (today.get(l.id) ?? l.last) === 'stumble');
  }
}

/** الأحداث النافذة بترتيبها بعد إسقاط ما تراجع عنه المستخدم */
export function live(events: AppEvent[]): Exclude<AppEvent, { type: 'undo' }>[] {
  const dead = new Set<string>();
  for (const e of events) if (e.type === 'undo') dead.add(e.target);
  return events
    .filter((e): e is Exclude<AppEvent, { type: 'undo' }> => e.type !== 'undo' && !dead.has(e.id))
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
}
