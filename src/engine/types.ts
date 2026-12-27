/** رقم اليوم: عدد الأيام منذ 1970-01-01 بالتقويم المحلي للجهاز. */
export type Day = number;

/** واجهات 5–6 و7–9 و10–13 */
export type Face = 'young' | 'middle' | 'older';
/** نسيها، خلطها بموضع آخر، غيّر المعنى، تجويد فقط */
export type ErrorKind = 'forgot' | 'mix' | 'sense' | 'tajweed';
export interface Mistake { verse: number; word: number; kind: ErrorKind; self?: boolean }

/** متقن، جيد، متعثر */
export type Grade = 'perfect' | 'good' | 'stumble';

/** قريب، بعيد متوسط، بعيد قوي. أما «جديد» فهو ما لم يُسجَّل له حدث حفظ بعد. */
export type Stage = 'near' | 'mid' | 'strong';

export type DayKind = 'new' | 'review' | 'recite' | 'rest' | 'holiday';

export interface Verse { s: number; a: number; p: number; l: number; t: string }

/** المحتوى الثابت: آيات بترتيب الحفظ، ومقاطع لا يتجاوزها درس واحد. */
export interface Content {
  verses: Verse[];
  /** رقم المقطع لكل آية في verses */
  unitOf: number[];
  surahName: Record<number, string>;
}

export interface Child {
  id: string;
  name: string;
  birthYear: number;
  /** لصيغة الخطاب فقط: ابدأ أو ابدئي */
  girl?: boolean;
  /** واجهة الطفل. يختارها ولي الأمر، وإلا فحسب العمر */
  face?: Face;
  /** عدد مرات تكرار الآيات المختارة، يضبطه ولي الأمر ويغيره الطفل أثناء الاستماع */
  repeat?: number;
  startDay: Day;
  /** نوع كل يوم، من الأحد (0) إلى السبت (6) */
  week: DayKind[];
  holidays: { from: Day; to: Day }[];
  /** ما يضبطه المحفّظ أو القياس الفعلي يغلب جدول الأعمار */
  override?: Partial<AgeRow>;
}

interface Base { id: string; childId: string; at: number; day: Day; device: string }
/** حفظ درس جديد: سمّعه الطفل 3 مرات صحيحة متتالية في الجلسة نفسها */
export interface LearnEvent extends Base { type: 'learn'; from: number; to: number }
/** ما كان الطفل يحفظه قبل استخدام التطبيق */
export interface PlaceEvent extends Base { type: 'place'; from: number; to: number }
export interface ReciteEvent extends Base {
  type: 'recite';
  lesson: string;
  grade: Grade;
  /** من سمع: كبير، أو الطفل نفسه في المراجعة البعيدة من سن 10 */
  listener?: 'adult' | 'self';
  startVerse?: number;
  ms?: number;
  errors?: Mistake[];
}
export interface LightEvent extends Base { type: 'light'; on: boolean }
export interface UndoEvent extends Base { type: 'undo'; target: string }
/** نهاية جلسة. «نكتفي» سبب عادي للتوقف وليس إخفاقًا */
export interface SessionEvent extends Base { type: 'session'; start: number; reason: 'done' | 'enough'; mood?: 0 | 1 | 2; closing?: number }
export type AppEvent = SessionEvent | LearnEvent | PlaceEvent | ReciteEvent | LightEvent | UndoEvent;

export interface LessonState {
  id: string;
  /** موضعا أول آية وآخر آية في content.verses */
  from: number;
  to: number;
  lines: number;
  learnedDay: Day;
  placed: boolean;
  stage: Stage;
  /** موضع المقطع في سلسلة 1 و3 و7 و14 و21 و28 */
  step: number;
  streak: number;
  due: Day;
  last?: Grade;
  lastDay?: Day;
}

export interface AgeRow {
  /** سقف الجديد بالأسطر */
  cap: number;
  /** زمن اليوم المعتاد بالدقائق */
  minutes: number;
  /** دقائق تلقين السطر الجديد */
  lineMin: number;
  /** دقائق تلاوة صفحة مراجعة */
  pageMin: number;
}
