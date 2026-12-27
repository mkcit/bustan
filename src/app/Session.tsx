import { useEffect, useMemo, useState } from 'preact/hooks';
import { juz30 as book, meaning } from '../data/content';
import { live, type AppEvent } from '../engine';
import { Face as Mood, Icon, Medal, Olive, Scene } from './art';
import { Count, Listener, SelfReview, type Heard } from './Listener';
import { advance, chunks, enough, gather, joint, praise, selfReviews, surahs, type Session } from './flow';
import { Hidden, Verses, hiddenWords, usePlayer } from './quran';
import { RepeatBar, useRepeat } from './repeat';
import { range } from './text';
import { Acts, Steps, Undo, say, type Act, type NewEvent, type View } from './ui';

const short = (a: number, b: number) => { const x = book.verses[a]!.a, y = book.verses[b]!.a; return x === y ? `${x}` : y === x + 1 ? `${x} و${y}` : `${x} إلى ${y}`; };

export function SessionScreen({ view, sess, setSess, add, done, busy }: {
  view: View; sess: Session; setSess: (s: Session) => void; busy: boolean;
  /** يسجّل حدثًا ويعيد الخطة بعده. null إن تعذر الحفظ */
  add: (e: NewEvent) => Promise<View | null>;
  done: () => void;
}) {
  const { kid, face, plan, events, day } = view;
  const p = usePlayer();
  const [heard, setHeard] = useState(false);
  const { step, part, count, lesson } = sess;
  const r = useRepeat(kid, `${step}.${part}.${lesson?.from}`);
  useEffect(() => { setHeard(false); p.stop(); }, [step, part]);
  useEffect(() => () => p.stop(), []);
  useEffect(() => { document.querySelector('.verse')?.scrollTo(0, 0); }, [step, part, plan.reviews.filter((r) => r.grade).length]);

  const next = (s: Session = sess, v: View = view) => setSess(advance(s, v.plan, book, face));
  const stop = () => setSess(enough(sess));
  const moon: Act = { label: 'نكتفي اليوم', icon: 'moon', onClick: stop };
  const late = (Date.now() - sess.start) / 60000 > plan.maxMinutes;
  const mine = live(events).filter((e) => e.day === day && e.at >= sess.start && (e.type === 'recite' || e.type === 'learn'));
  const last: AppEvent | undefined = mine.at(-1);
  const undo = async () => {
    if (!last) return;
    if (!(await add({ type: 'undo', target: last.id }))) return;
    if (last.type === 'learn') setSess({ ...sess, step: 'recall', part: 0, count: 2, miss: 0, alone: false, lesson: { from: last.from, to: last.to, days: 1 } });
    else setSess({ ...sess, step: 'review', part: 0, count: 0, miss: 0, reason: 'done' });
  };
  const self = useMemo(() => selfReviews(plan, face), [day, plan.reviews.length, face]);
  const bar = <Steps at={step} short={!!sess.only || (!lesson && !plan.next && step !== 'prep')} />;
  const parts = lesson ? chunks(book, lesson.from, lesson.to, face) : [];

  if (step === 'review') {
    const r = plan.reviews.find((x) => !x.grade);
    if (!r) return null;
    const grade = async (h: Heard, listener: 'adult' | 'self') => {
      const v = await add({ type: 'recite', lesson: r.lesson.id, listener, ...h });
      if (v) next(sess, v);
    };
    const at = { from: r.lesson.from, to: r.lesson.to, enough: stop };
    return (
      <div class={`sess ${face}`} key={r.lesson.id}>
        {bar}<Undo last={last} undo={undo} />
        {self.has(r.lesson.id) ? <SelfReview {...at} onGrade={(h) => void grade(h, 'self')} /> : <Listener {...at} face={face} miss={0} late={late} onGrade={(h) => void grade(h, 'adult')} />}
      </div>
    );
  }
  if (step === 'close') return <Closing {...{ view, sess, done, add, undo, last }} />;

  if (step === 'prep') {
    const l = plan.next;
    return (
      <div class={`sess ${face}`}>
        {bar}
        <div class="flowbox">
          <h1>{face === 'older' ? 'تهيّأ للدرس' : 'مكان هادئ ومصحف'}</h1>
          <p class="sub">{face === 'older' ? 'اجلس في مكان هادئ، وافتح المصحف. ثم اقرأ معنى الآيات.' : 'لولي الأمر: اقرأ المعنى، ثم احكه للطفل بجملة من كلماتك.'}</p>
          <section class="card verse mean">
            {l && <><p class="where">{range(book, l.from, l.to)}</p>{meaning(book.verses[l.from]!, book.verses[l.to]!).map((m) => <p key={m.from}><b>{m.from === m.to ? m.from : `${m.from}–${m.to}`}</b> {m.text}</p>)}<p class="src">التفسير الميسر</p></>}
          </section>
          <Acts face={face} main={{ label: 'التالي', icon: 'go', onClick: () => next() }} extra={[moon]} />
        </div>
      </div>
    );
  }

  const l = lesson!;
  if (step === 'recall' && !sess.alone) {
    const attempt = async (ok: boolean) => {
      if (!ok) return setSess({ ...sess, count: 0, miss: sess.miss + 1 });
      if (count < 2) return setSess({ ...sess, count: count + 1, miss: 0 });
      const v = await add({ type: 'learn', from: l.from, to: l.to });
      if (v) next(sess, v);
    };
    return <div class={`sess ${face}`}>{bar}<Listener key={`${l.from}`} from={l.from} to={l.to} face={face} learn={count} miss={sess.miss} late={late} long={l.days} onTry={(ok) => { if (!busy) void attempt(ok); }} enough={stop} /></div>;
  }

  if (step === 'recall') return <div class={`sess ${face}`}>{bar}<Recall from={l.from} to={l.to} kid={kid} moon={moon} ready={() => { p.stop(); setSess({ ...sess, alone: false, count: 0 }); }} /></div>;

  // خطوات الطفل: استماع، وتلقين، وتجميع، ووصل
  const sets = step === 'gather' ? gather(parts) : step === 'repeat' ? parts : step === 'join' ? [joint(book, l.from)!] : [[l.from, l.to] as [number, number]];
  const [a, b] = sets[Math.min(part, sets.length - 1)]!;
  const vs = book.verses.slice(a, b + 1);
  const busySound = p.state === 'loading' || p.state === 'playing';
  const listen = async (onEnd?: () => void) => {
    if (busySound) return p.stop();
    const ok = await p.play(vs);
    setHeard(true);
    if (ok) onEnd?.();
  };
  const sound: Act = { label: busySound ? 'أوقف الصوت' : 'أعد الصوت', icon: busySound ? 'stop' : 'sound', onClick: () => void listen() };
  const forward = (n = count) => (part + 1 < sets.length ? setSess({ ...sess, part: part + 1, count: 0 }) : next({ ...sess, count: n }));
  const go: Act = { label: 'التالي', icon: 'go', onClick: () => forward() };

  let title = '', main = go;
  const failed = p.state === 'failed';
  if (step === 'listen') {
    title = failed ? 'اسمع من الكبير' : say(kid, 'اسمع وتابع بإصبعك', 'اسمعي وتابعي بإصبعك');
    const up = () => setSess({ ...sess, count: Math.min(3, count + 1) });
    if (count < 3) main = failed ? { label: 'قرأتها له', icon: 'ok', onClick: up } : { label: busySound ? 'أوقف' : say(kid, 'اسمع', 'اسمعي'), icon: busySound ? 'stop' : 'sound', onClick: () => void listen(up) };
  } else if (step === 'repeat') {
    title = say(kid, 'اسمع ثم ردّد', 'اسمعي ثم ردّدي');
    main = !heard && count === 0 && !failed
      ? { label: busySound ? 'أوقف' : say(kid, 'اسمع', 'اسمعي'), icon: busySound ? 'stop' : 'sound', onClick: () => void listen() }
      : { label: 'صحيحة', icon: 'ok', onClick: () => { p.stop(); if (count < 2) setSess({ ...sess, count: count + 1 }); else forward(3); } };
  } else if (step === 'gather') {
    const g = sets[part]!;
    title = g[0] === g[1] ? `الآية ${short(...g)}` : `${part > 0 && g[0] === parts[0]![0] ? say(kid, 'اجمع ', 'اجمعي ') : ''}${g[1] > g[0] + 1 ? 'الآيات' : part > 0 && g[0] === parts[0]![0] ? 'الآيتين' : 'الآيتان'} ${short(...g)}`;
  } else title = say(kid, 'صِل الآيتين', 'صِلي الآيتين');

  return (
    <div class={`sess ${face}`}>
      {bar}
      {step === 'listen' && <Undo last={last} undo={undo} />}
      <div class="flowbox">
        <h1>{title}</h1>
        {step === 'repeat' && <p class="sub">للكبير: اضغط «صحيحة» بعد كل قراءة صحيحة نظرًا.</p>}
        {step === 'join' && <p class="sub">آخر المحفوظ، ثم أول الدرس الجديد، بلا توقف.</p>}
        {failed && <p class="tip" role="alert">الصوت غير متاح الآن. {say(kid, 'يقرأ الكبير، والطفل يردد.', 'يقرأ الكبير، والطفلة تردد.')}</p>}
        <section class="card verse">
          <p class="where">{range(book, a, b)}</p>
          <Verses from={a} to={b} basmala={step !== 'join'} chosen={r.chosen} toggle={r.toggle} />
          {!r.active && <p class="tap">{say(kid, 'المس آية لتكررها', 'المسي آية لتكرريها')}</p>}
        </section>
        {r.active && <RepeatBar r={r} />}
        {!r.active && (step === 'listen' || step === 'repeat') && <Count n={count} label={step === 'listen' ? 'مرات الاستماع' : 'قراءات صحيحة متتالية'} />}
        {!r.active && step === 'gather' && <ol class="stages">{sets.map(([x, y], i) => <li key={i} class={i < part ? 'past' : i === part ? 'at' : ''}>{short(x, y)}</li>)}</ol>}
        <Acts face={face} main={r.active ? r.main : main} extra={r.active ? [r.cancel] : face === 'young' && main.icon === 'sound' ? [moon] : [...(step === 'listen' && count < 3 ? [] : [sound]), ...(step === 'repeat' && count > 0 && face !== 'young' ? [{ label: 'نعيد العدّ', icon: 'again' as const, onClick: () => setSess({ ...sess, count: 0 }) }] : []), moon]} />
      </div>
    </div>
  );
}

/** استرجاع الطفل وحده قبل التسميع، في الواجهة الكبرى */
function Recall({ from, to, kid, ready, moon }: { from: number; to: number; kid: View['kid']; ready: () => void; moon: Act }) {
  const p = usePlayer();
  const [shown, setShown] = useState(0);
  const [all, setAll] = useState(false);
  const total = hiddenWords(from, to), sounding = p.state === 'playing' || p.state === 'loading';
  return (
    <div class="flowbox">
      <h1>{say(kid, 'اقرأ من حفظك', 'اقرئي من حفظك')}</h1>
      <p class="sub">{say(kid, 'إذا توقفت فاكشف الكلمة التالية. وحين تتقنه أعطِ الجهاز للمستمع.', 'إذا توقفتِ فاكشفي الكلمة التالية. وحين تتقنينه أعطي الجهاز للمستمع.')}</p>
      <section class="card verse"><p class="where">{range(book, from, to)}</p><Hidden from={from} to={to} shown={all ? total : shown} /></section>
      <Acts face="older" main={{ label: say(kid, 'سمّع', 'سمّعي'), icon: 'go', onClick: ready }} extra={[
        { label: 'الكلمة التالية', icon: 'hint', onClick: () => setShown(shown + 1), disabled: all || shown >= total },
        { label: all ? 'أخفِ النص' : 'أظهر النص', icon: 'eye', onClick: () => setAll(!all), pressed: all },
        { label: sounding ? 'أوقف الصوت' : 'أعد الصوت', icon: sounding ? 'stop' : 'sound', onClick: () => (sounding ? p.stop() : void p.play(book.verses.slice(from, to + 1))) }, moon]} />
    </div>
  );
}

function Closing({ view, sess, done, add, undo, last }: { view: View; sess: Session; done: () => void; add: (e: NewEvent) => Promise<View | null>; undo: () => void; last: AppEvent | undefined }) {
  const { kid, face, after, events, day } = view;
  const p = usePlayer();
  const [mood, setMood] = useState<0 | 1 | 2 | undefined>();
  const choices = useMemo(() => {
    const st = surahs(book, after), ok = st.filter((x) => x.state === 'done').map((x) => x.s);
    return ok.length ? ok.sort((a, b) => ((a * 31 + day) % 37) - ((b * 31 + day) % 37)) : [];
  }, []);
  const [k, setK] = useState(0);
  const s = choices[k % Math.max(1, choices.length)];
  const today = events.filter((e) => e.day === day && e.at >= sess.start);
  const vs = s ? book.verses.filter((v) => v.s === s) : [];
  const sounding = p.state === 'playing' || p.state === 'loading';
  return (
    <div class={`sess close ${face}`}>
      <Scene>
        <path d="M342 58 A34 34 0 1 1 302 28 A28 28 0 0 0 342 58 Z" fill="#FBE3A6" />
        <g fill="#FFF6DF"><circle cx="70" cy="70" r="3" /><circle cx="130" cy="120" r="2.5" /><circle cx="44" cy="168" r="2.5" /><circle cx="352" cy="170" r="3" /></g>
        <path d="M0 360 C100 326 230 366 390 330 L390 844 L0 844 Z" fill="#2F6B5A" /><path d="M0 452 C130 422 250 456 390 428 L390 844 L0 844 Z" fill="#3F7F68" />
        <Olive x={70} y={440} k={1.2} /><Olive x={326} y={436} k={1.2} /><Medal x={198} y={410} k={1.05} />
      </Scene>
      <Undo last={last} undo={undo} />
      <div class="praise">
        <h1>{say(kid, 'أحسنت', 'أحسنتِ')} يا {kid.name}</h1>
        <p>{praise(today, (a, b) => range(book, a, b))}</p>
        {s && <div class="last"><span>نختم بسورة {book.surahName[s]}</span><div><button onClick={() => (sounding ? p.stop() : void p.play(vs))}><Icon n={sounding ? 'stop' : 'sound'} size={24} />{sounding ? 'أوقف' : 'اسمعها'}</button>{choices.length > 1 && <button onClick={() => { p.stop(); setK(k + 1); }}><Icon n="star" size={24} />سورة أخرى</button>}</div></div>}
      </div>
      <div class="mood">
        <h2>كيف كان الدرس؟</h2>
        <div>{([0, 1, 2] as const).map((m) => <button key={m} aria-label={['سعيد', 'عادي', 'متعب'][m]} aria-pressed={mood === m} onClick={() => setMood(m)}><Mood m={m} /></button>)}</div>
        <button class="main" onClick={() => { p.stop(); void add({ type: 'session', start: sess.start, reason: sess.reason, ...(mood !== undefined ? { mood } : {}), ...(s ? { closing: s } : {}) }).then((v) => v && done()); }}><span>انتهينا</span><Icon n="ok" size={face === 'older' ? 26 : 38} w={3.6} /></button>
      </div>
    </div>
  );
}
