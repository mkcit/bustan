import { useEffect, useState } from 'preact/hooks';
import { juz30 as book } from '../data/content';
import { dateOf, dayKind, live, weekday, weekNo, type AppEvent, type Child, type DayKind, type Face } from '../engine';
import { cachedCount, download, reciter } from './audio';
import { Icon } from './art';
import { maxTimes, timesWord } from './repeat';
import { Note, say, type NewEvent, type View } from './ui';
import { count, gradeName, kindName, kindOf, minutes, range, whyNoNew, whyReview } from './text';

const dayNames = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const kindWord: Record<DayKind, string> = { new: 'جديد', review: 'مراجعة', recite: 'تسميع', rest: 'راحة', holiday: 'إجازة' };

export function Parent({ kids, view, resume, pick, addKid, go, add, settings, listen, persistent }: {
  kids: Child[]; view: View; resume: boolean; persistent: boolean;
  pick: (id: string) => void; addKid: () => void; go: () => void; add: (e: NewEvent) => Promise<unknown>; settings: () => void; listen: () => void;
}) {
  const { kid, plan, events, day } = view;
  const today = live(events).filter((e) => e.day === day);
  const light = today.filter((e) => e.type === 'light').at(-1), isLight = light?.type === 'light' && light.on;
  const left = plan.reviews.filter((r) => !r.grade), did = plan.reviews.filter((r) => r.grade);
  const work = resume || left.length > 0 || !!plan.next;
  const total = left.reduce((n, r) => n + r.minutes, 0) + (plan.next?.minutes ?? 0);
  const start = (weekNo(day) * 7) - 5; // سبت هذا الأسبوع
  const nextStart = plan.next?.from ?? Math.max(0, ...live(events).map((e) => (e.type === 'learn' || e.type === 'place' ? Math.min(book.verses.length - 1, e.to + 1) : 0)));
  const prevSurah = book.surahName[book.verses[Math.max(0, nextStart - 1)]!.s]!;
  const errors = (id: string) => { const e = today.filter((x): x is Extract<AppEvent, { type: 'recite' }> => x.type === 'recite' && x.lesson === id).at(-1); return e?.errors?.length ? `. ${e.errors.map((m) => `${kindOf[m.kind]} في الآية ${book.verses[m.verse]!.a}`).join('، ')}` : e?.listener === 'self' ? '. مراجعة ذاتية' : ''; };
  return (
    <div class="parent">
      <header><h1>جلسات اليوم</h1><button class="link" onClick={settings}>الإعدادات</button></header>
      <p class="date">{dateOf(day).toLocaleDateString('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })}، {kindName[plan.kind]}</p>
      {!persistent && <Note>هذه النسخة لا تستطيع الحفظ على الجهاز، فما تسجله يزول عند إغلاق الصفحة.</Note>}
      <div class="kids">
        {kids.map((k) => <button key={k.id} aria-pressed={k.id === kid.id} onClick={() => pick(k.id)}>{k.name}</button>)}
        <button class="plus" onClick={addKid} aria-label="إضافة طفل">+</button>
      </div>
      <div class="cols">
        <section class="card">
          <h2>خطة {kid.name} <span>{work ? minutes(total) : ''}</span></h2>
          <ul class="plan">
            {left.map((r) => <li key={r.lesson.id}><i class={r.lesson.stage === 'near' ? 'near' : 'far'}>{r.lesson.stage === 'near' ? 'قريب' : 'بعيد'}</i><div><b>{range(book, r.lesson.from, r.lesson.to)}</b><small>{whyReview(r)}</small></div></li>)}
            {plan.next && <li><i class="new">جديد</i><div><b>{range(book, plan.next.from, plan.next.to)}</b><small>{left.length ? 'بعد المراجعة، وقد يقل مع التعثر.' : plan.reviews.length ? 'تمت المراجعة، وهذا وقت الجديد.' : 'لا مراجعة اليوم، فالوقت كله للجديد.'}</small></div></li>}
            {did.map((r) => <li key={r.lesson.id} class="did"><i class={r.grade}>{gradeName[r.grade!]}</i><div><b>{range(book, r.lesson.from, r.lesson.to)}</b><small>تمت مراجعته{errors(r.lesson.id)}</small></div></li>)}
            {plan.learnedToday.map((l) => <li key={l.id} class="did"><i class="perfect">حُفظ</i><div><b>{range(book, l.from, l.to)}</b><small>يعود في أول مراجعة قادمة</small></div></li>)}
          </ul>
          {plan.zero && <p class="why">{whyNoNew(plan, prevSurah)}</p>}
          {plan.deferred > 0 && plan.kind !== 'rest' && <p class="why">يؤجَّل {count(plan.deferred, 'درس واحد', 'درسان', 'دروس', 'درسًا')} حتى لا يطول اليوم.</p>}
        </section>
        <aside>
          <div class="week" role="img" aria-label="أسبوع الخطة">{Array.from({ length: 7 }, (_, i) => start + i).map((d) => { const k = dayKind(kid, d); return <div key={d} class={`${d === day ? 'at' : ''} ${k === 'new' ? '' : 'calm'}`}><b>{dayNames[weekday(d)]}</b><small>{kindWord[k]}</small></div>; })}</div>
          <button class="main" onClick={go}><span>{resume ? 'أكمل الجلسة' : work ? 'ابدأ جلسة اليوم' : `شاشة ${kid.name}`}</span><Icon n="go" size={26} w={3.2} /></button>
          <button class="outline" onClick={listen}>استماع وتكرار</button>
          {plan.kind === 'new' && <button class="outline" aria-pressed={isLight} onClick={() => void add({ type: 'light', on: !isLight })}>{isLight ? 'إلغاء اليوم الخفيف' : 'اجعله يومًا خفيفًا'}</button>}
          <p class="small">نص الآيات مطابق لثلاث نسخ إلكترونية، ولم يراجعه مقرئ مجاز بعد. ليكن المصحف بين يديك.</p>
        </aside>
      </div>
    </div>
  );
}

export function Setup({ first, onDone, cancel, draft, keep }: { first: boolean; onDone: (c: Omit<Child, 'id' | 'startDay' | 'week' | 'holidays'>, known: number[]) => void; cancel: () => void; draft: Partial<{ name: string; age: number; girl: boolean; on: number[] }>; keep: (d: object) => void }) {
  const year = new Date().getFullYear();
  const [name, setName] = useState(draft.name ?? '');
  const [girl, setGirl] = useState(draft.girl ?? false);
  const [age, setAge] = useState(draft.age ?? 7);
  const [on, setOn] = useState<number[]>(draft.on ?? []);
  keep({ name, girl, age, on });
  const list = Array.from({ length: 37 }, (_, i) => 114 - i);
  const low = Math.min(...on), gap = on.length > 0 && on.length < 115 - low;
  return (
    <form class="setup" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onDone({ name: name.trim(), birthYear: year - age, girl }, on); }}>
      <h1>{first ? 'لنبدأ رحلة طفلك' : 'طفل آخر'}</h1>
      <p class="sub">تبقى هذه البيانات على جهازك فقط.</p>
      <label for="nick">اسم مستعار</label>
      <input id="nick" value={name} maxLength={14} autocomplete="off" onInput={(e) => setName(e.currentTarget.value)} />
      <div class="two" role="group" aria-label="صيغة الخطاب"><button type="button" aria-pressed={!girl} onClick={() => setGirl(false)}>ولد</button><button type="button" aria-pressed={girl} onClick={() => setGirl(true)}>بنت</button></div>
      <h2>سنة الميلاد</h2>
      <div class="year"><button type="button" aria-label="سنة أحدث" disabled={age <= 5} onClick={() => setAge(age - 1)}>+</button><p><b>{year - age}</b><small>العمر {age} تقريبًا</small></p><button type="button" aria-label="سنة أقدم" disabled={age >= 14} onClick={() => setAge(age + 1)}>−</button></div>
      <h2>ما المحفوظ الآن؟ <span>{on.length ? count(on.length, 'سورة واحدة', 'سورتان', 'سور', 'سورة') : 'لا شيء بعد'}</span></h2>
      <div class="chips">{list.map((s) => <button type="button" key={s} aria-pressed={on.includes(s)} onClick={() => setOn(on.includes(s) ? on.filter((x) => x !== s) : [...on, s])}>{book.surahName[s]}</button>)}</div>
      {gap && <button type="button" class="outline" onClick={() => setOn(list.filter((s) => s >= low))}>اختر كل السور من الناس إلى {book.surahName[low]}</button>}
      {on.length > 0 && <p class="sub">نختبر ما اخترته في أول أسبوع قبل إضافة جديد.</p>}
      <div class="stick"><button class="main" disabled={!name.trim()}><span>ابدأ الرحلة</span><Icon n="go" size={26} w={3.2} /></button>{!first && <button type="button" class="outline" onClick={cancel}>رجوع</button>}</div>
    </form>
  );
}

const faces: [Face, string, string][] = [['young', 'الكبير يمسك الجهاز', 'خريطة وزر كبير واحد. تناسب 5 إلى 6 سنوات.'], ['middle', 'الطفل، وكبير قريب منه', 'بستان، وكلمات قليلة. تناسب 7 إلى 9.'], ['older', 'الطفل وحده غالبًا', 'مصحف وجدول، ويراجع البعيد بنفسه. تناسب 10 إلى 13.']];
export function Settings({ view, save, remove, back }: { view: View; save: (c: Child) => void; remove: () => void; back: () => void }) {
  const { kid, face } = view, times = kid.repeat ?? 3;
  const [q] = useState(() => [12 + Math.floor(Math.random() * 8), 6 + Math.floor(Math.random() * 4)] as const);
  const [answer, setAnswer] = useState('');
  const [sure, setSure] = useState(false);
  const [have, setHave] = useState<number | null>(null);
  const [run, setRun] = useState<AbortController | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { void cachedCount(book.verses).then(setHave); }, []);
  if (answer !== String(q[0] * q[1])) return (
    <div class="setup gate"><h1>لولي الأمر</h1><label for="gate">كم حاصل {q[0]} × {q[1]}؟</label><input id="gate" inputMode="numeric" autocomplete="off" value={answer} onInput={(e) => setAnswer(e.currentTarget.value.trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))} /><button class="outline" onClick={back}>رجوع</button></div>
  );
  const all = async () => {
    const c = new AbortController();
    setRun(c); setFailed(false);
    const before = book.verses.slice(0);
    const ok = await download(before, setHave, c.signal);
    setHave(await cachedCount(book.verses));
    setFailed(!ok && !c.signal.aborted); setRun(null);
  };
  return (
    <div class="setup">
      <h1>إعدادات {kid.name}</h1>
      <h2>من يمسك الجهاز؟</h2>
      <div class="opts" role="group">{faces.map(([f, t, d]) => <button key={f} aria-pressed={face === f} onClick={() => save({ ...kid, face: f })}><b>{t}</b><small>{d}</small></button>)}</div>
      <h2>تكرار الآيات المختارة</h2>
      <p class="sub">العدد الذي يبدأ به الطفل، ويمكنه تغييره وقت الاستماع.</p>
      <div class="year"><button aria-label="زيادة المرات" disabled={times >= maxTimes} onClick={() => save({ ...kid, repeat: times + 1 })}>+</button><p><b>{timesWord(times)}</b></p><button aria-label="تقليل المرات" disabled={times <= 1} onClick={() => save({ ...kid, repeat: times - 1 })}>−</button></div>
      <h2>صوت القارئ</h2>
      <p class="sub">{reciter}. {have === 564 ? 'تلاوة جزء عمّ كلها محفوظة على الجهاز.' : have === null ? '' : `المحفوظ على الجهاز ${have} من 564 آية. نزّل الباقي مرة واحدة، فيعمل بلا إنترنت.`}</p>
      {have !== null && have < 564 && (run ? <><progress max={564} value={have} /><button class="outline" onClick={() => run.abort()}>أوقف التنزيل</button></> : <button class="outline" onClick={() => void all()}>نزّل تلاوة جزء عمّ</button>)}
      {failed && <p class="tip" role="alert">توقف التنزيل. تأكد من الاتصال، ثم أعد المحاولة، ونكمل من حيث توقفنا.</p>}
      <h2>حذف البيانات</h2>
      {sure ? <><p class="sub">يُحذف {kid.name} وكل {say(kid, 'سجله', 'سجلها')} من هذا الجهاز، ولا يمكن استرجاعه.</p><button class="danger" onClick={remove}>احذف نهائيًا</button><button class="outline" onClick={() => setSure(false)}>لا، أبقِه</button></> : <button class="outline" onClick={() => setSure(true)}>احذف {kid.name}</button>}
      <div class="stick"><button class="main" onClick={back}><span>تم</span><Icon n="ok" size={26} w={3.2} /></button></div>
    </div>
  );
}
