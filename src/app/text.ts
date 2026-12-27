import type { Content, DayKind, ErrorKind, Grade, Plan, PlanReview, Stage } from '../engine';

export function count(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  return n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
}
export const days = (n: number) => count(n, 'يوم واحد', 'يومين', 'أيام', 'يومًا');
export const minutes = (m: number) => { const n = Math.max(1, Math.round(m)); return count(n, 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'); };
export const digits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);

export const gradeName: Record<Grade, string> = { perfect: 'متقن', good: 'جيد', stumble: 'متعثر' };
export const gradeHint: Record<Grade, string> = { perfect: 'بلا خطأ', good: 'خطأ واحد', stumble: 'نعيده قريبًا' };
export const kindOf: Record<ErrorKind, string> = { forgot: 'نسيان', mix: 'خلط بموضع آخر', sense: 'تغيير المعنى', tajweed: 'تجويد فقط' };
export const surahCount = (n: number) => count(n, 'سورة واحدة', 'سورتان', 'سور', 'سورة');
export const treeCount = (n: number) => count(n, 'شجرة واحدة', 'شجرتان', 'شجرات', 'شجرة');
export const stageName: Record<Stage, string> = { near: 'قريب', mid: 'بعيد متوسط', strong: 'بعيد قوي' };
export const kindName: Record<DayKind, string> = { new: 'يوم حفظ ومراجعة', review: 'يوم مراجعة', recite: 'يوم تسميع', rest: 'يوم راحة', holiday: 'إجازة' };

export function range(c: Content, from: number, to: number): string {
  const a = c.verses[from]!, b = c.verses[to]!;
  const whole = a.a === 1 && c.verses[to + 1]?.s !== b.s;
  const n = c.surahName[a.s];
  if (whole) return `سورة ${n}`;
  return a.a === b.a ? `${n}، الآية ${a.a}` : b.a === a.a + 1 ? `${n}، الآيتان ${a.a} و${b.a}` : `${n}، الآيات ${a.a}–${b.a}`;
}

/** سبب ظهور كل مراجعة اليوم، بجملة يفهمها ولي الأمر */
export function whyReview(r: PlanReview): string {
  const ago = r.days === 1 ? 'أمس' : `قبل ${days(r.days)}`;
  switch (r.reason) {
    case 'placed': return 'محفوظ قبل التطبيق، ونقيس الآن ثباته.';
    case 'again': return 'فيه تعثر في المرة الماضية، فيعود سريعًا.';
    case 'yesterday': return `درس ${ago}، وهذه أول مراجعة تثبّته.`;
    case 'late': return `تأخر عن موعده، وتاريخ حفظه ${ago}.`;
    case 'near': return `درس ${ago}. تتباعد المراجعة مع كل إتقان.`;
    case 'mid': return 'أتمّ شهر المراجعة القريبة، ويعود كل 3 أسابيع.';
    case 'strong': return 'ثابت، ويعود كل شهر ونصف حتى لا يُنسى.';
  }
}

export function whyNoNew(p: Plan, prevSurah: string): string {
  switch (p.zero) {
    case 'placing': return 'نختبر المحفوظ السابق أولًا خلال أسبوع، ثم يبدأ الجديد.';
    case 'rest': return 'اليوم راحة. لا حفظ ولا مراجعة.';
    case 'review-day': return p.kind === 'recite' ? 'اليوم للتسميع، بلا جديد.' : 'اليوم للمراجعة وحدها، بلا جديد.';
    case 'holiday': return 'أيام إجازة: مراجعة قصيرة بلا جديد.';
    case 'light': return 'اخترت يومًا خفيفًا: مراجعة بلا جديد.';
    case 'backlog': return p.returning
      ? 'هذه عودة بعد انقطاع، فنسترجع المحفوظ أولًا ثم يعود الجديد.'
      : `بقي ${count(p.deferred, 'درس واحد', 'درسان', 'دروس', 'درسًا')} لم يتسع لها اليوم، فتتقدم على الجديد.`;
    case 'stumbles': return 'تعثر أكثر من درس اليوم، فنثبّت القديم قبل الجديد.';
    case 'reteach': return 'وقت الجديد اليوم لإعادة تعليم الدرس المتعثر.';
    case 'surah': return `في سورة ${prevSurah} درس متعثر. نثبّته قبل فتح سورة جديدة.`;
    case 'no-time': return 'أخذت المراجعة وقت اليوم كله.';
    case 'paid-ahead': return 'كان الدرس السابق أطول من المقدار، فاليوم للتثبيت.';
    case 'done-today': return 'تمّ جديد اليوم.';
    case 'finished': return 'تمّ حفظ جزء عمّ كله. تبقى المراجعة وحدها.';
    case null: return '';
  }
}
