import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '@fontsource/amiri-quran/arabic-400.css';
import '@fontsource/readex-pro/arabic-400.css';
import '@fontsource/readex-pro/arabic-600.css';
import '@fontsource/readex-pro/latin-400.css';
import '@fontsource/readex-pro/latin-600.css';
import '@fontsource/baloo-bhaijaan-2/arabic-600.css';
import '@fontsource/baloo-bhaijaan-2/arabic-800.css';
import '@fontsource/baloo-bhaijaan-2/latin-800.css';
import './style.css';
import { Engine, dayOf, defaultWeek, type AppEvent, type Child } from '../engine';
import { juz30 as book } from '../data/content';
import { openLog, type Log } from '../store/log';
import { download } from './audio';
import { begin, faceOf, type Session } from './flow';
import { Home, currentSurah } from './Home';
import { Listen } from './Listen';
import { Parent, Settings, Setup } from './Parent';
import { SessionScreen } from './Session';
import { Note, type NewEvent, type View } from './ui';

const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
/** البادئة لازمة: تطبيقات أخرى على النطاق نفسه تشترك في هذا التخزين */
const pref = {
  get(k: string) { try { return localStorage.getItem(`bustan.${k}`); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(`bustan.${k}`, v); } catch { /* متصفح يمنع التخزين */ } },
};
const device = (() => { const d = pref.get('device') ?? uid(); pref.set('device', d); return d; })();
/** وضع التجربة: قاعدة بيانات منفصلة وزر «اليوم التالي»، فلا يمس سجل الطفل الحقيقي */
const trial = import.meta.env.MODE === 'single' || location.hash === '#trial';
/** نسخة المعاينة داخل Claude تُعاد عند كل تحديث، فتستعيد ما كُتب في نموذج البداية */
type Hot = { snapshot?: (f: () => unknown) => void; ready?: (f: (d: unknown) => void) => void; data?: unknown };
const hot = (window as { claude?: { hot?: Hot } }).claude?.hot;
let form: object = {};

function viewOf(kid: Child, events: AppEvent[], day: number): View {
  return { kid, events, day, face: faceOf(kid, day), plan: Engine.replay(book, kid, events, day).plan(day, events), after: Engine.replay(book, kid, events, day + 1) };
}

function App({ log }: { log: Log }) {
  const [kids, setKids] = useState<Child[] | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [sess, setSessState] = useState<Session | null>(null);
  const [screen, setScreen] = useState<'parent' | 'home' | 'session' | 'setup' | 'settings' | 'listen'>('parent');
  const [from, setFrom] = useState<'parent' | 'home'>('home');
  const [shift, setShift] = useState(0);
  const [now, setNow] = useState(() => dayOf(new Date()));
  const [error, setError] = useState('');
  const busy = useRef(false);
  const day = now + shift;

  const open = async (list: Child[], want?: string | null) => {
    const kid = list.find((k) => k.id === want) ?? list[0];
    setKids(list);
    if (!kid) { setId(null); setScreen('setup'); return; }
    const ev = await log.events(kid.id), today = dayOf(new Date());
    // السجل هو المرجع: لا يرجع اليوم إلى ما قبل آخر حدث، ولو تأخرت ساعة الجهاز
    const ahead = Math.max(0, ...ev.map((e) => e.day)) - today, s = trial ? Math.max(ahead, shift) : ahead;
    const draft = (await log.draft(kid.id)) as Session | undefined;
    const alive = draft && draft.day === today + s;
    setEvents(ev); setShift(s); setId(kid.id); pref.set('kid', kid.id);
    setSessState(alive ? draft : null);
    setScreen(alive && !want ? 'session' : 'parent');
  };
  useEffect(() => {
    void log.children().then((l) => { const last = pref.get('kid'); void open([...l].sort((a, b) => Number(b.id === last) - Number(a.id === last))); });
    // الجهاز قد يبقى مفتوحًا بعد منتصف الليل
    const tick = () => setNow(dayOf(new Date()));
    const t = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, []);
  useEffect(() => scrollTo(0, 0), [screen]);

  // الشاشة لا تنطفئ أثناء الجلسة
  useEffect(() => {
    if (screen !== 'session' && screen !== 'listen') return;
    let lock: { release(): Promise<void> } | undefined, over = false;
    const ask = () => void (navigator as { wakeLock?: { request(t: string): Promise<typeof lock> } }).wakeLock?.request('screen').then((l) => { if (over) void l?.release(); else lock = l; }).catch(() => undefined);
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { over = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => undefined); };
  }, [screen]);

  const kid = kids?.find((k) => k.id === id);
  const view = useMemo(() => (kid ? viewOf(kid, events, day) : null), [kid, events, day]);
  // تلاوة درس اليوم تُنزَّل مسبقًا، فلا ينتظر الطفل
  useEffect(() => {
    const n = view?.plan.next;
    if (n && navigator.onLine && import.meta.env.MODE !== 'single') void download(book.verses.slice(n.from, n.to + 1));
  }, [view?.plan.next?.from, view?.plan.next?.to]);

  const setSess = (s: Session) => { setSessState(s); void log.saveDraft(s.childId, s).catch(() => undefined); };
  const add = async (kid: Child, prior: AppEvent[], drafts: NewEvent[]): Promise<View | null> => {
    if (busy.current) return null;
    busy.current = true;
    try {
      let at = Math.max(Date.now(), ...prior.map((e) => e.at + 1));
      const fresh = drafts.map((d) => ({ ...d, id: uid(), childId: kid.id, at: at++, day, device }) as AppEvent);
      if (fresh.length === 1) await log.append(fresh[0]!); else if (fresh.length) await log.merge(fresh);
      const all = [...prior, ...fresh];
      setEvents(all); setError('');
      return viewOf(kid, all, day);
    } catch {
      setError('لم يُحفظ ما ضغطته. أعد المحاولة، وتأكد من وجود مساحة على الجهاز.');
      return null;
    } finally { busy.current = false; }
  };

  if (!kids) return <main />;
  const alert = error && <Note role="alert">{error}</Note>;
  if (screen === 'setup' || !kid || !view) return (
    <>{alert}<Setup first={!kids.length} draft={form} keep={(d) => { form = d; }} cancel={() => setScreen('parent')} onDone={async (c, known) => {
      const child: Child = { ...c, id: uid(), startDay: day, week: defaultWeek, holidays: [] };
      try { await log.saveChild(child); } catch { setError('تعذر الحفظ على هذا الجهاز.'); return; }
      void navigator.storage?.persist?.();
      const place: { type: 'place'; from: number; to: number }[] = [];
      book.verses.forEach((v, i) => {
        if (!known.includes(v.s)) return;
        const last = place.at(-1);
        if (last && last.to === i - 1 && book.unitOf[last.from] === book.unitOf[i]) last.to = i; else place.push({ type: 'place', from: i, to: i });
      });
      form = {};
      setKids([...kids, child]); setId(child.id); setEvents([]); setSessState(null); pref.set('kid', child.id);
      if (place.length) await add(child, [], place);
      setScreen('parent');
    }} /></>
  );

  const start = (only = false) => { if (!sess || only) setSess(begin(kid, day, view.plan, Date.now(), only)); setScreen('session'); };
  const listen = (f: 'parent' | 'home') => () => { setFrom(f); setScreen('listen'); };
  const body = screen === 'session' && sess
    ? <SessionScreen view={view} sess={sess} setSess={setSess} busy={busy.current} add={(e) => add(kid, events, [e])} done={() => { setSessState(null); void log.saveDraft(kid.id, null); setScreen('home'); }} />
    : screen === 'home' ? <Home view={view} resume={!!sess} start={() => start()} review={() => start(true)} listen={listen('home')} parent={() => setScreen('parent')} />
    : screen === 'listen' ? <Listen view={view} now={currentSurah(view)} back={() => setScreen(from)} />
    : screen === 'settings' ? <Settings view={view} back={() => setScreen('parent')} save={(c) => { void log.saveChild(c).then(() => setKids(kids.map((k) => (k.id === c.id ? c : k)))); }}
        remove={() => { void log.removeChild(kid.id).then(() => open(kids.filter((k) => k.id !== kid.id), kids.find((k) => k.id !== kid.id)?.id)); }} />
    : <Parent kids={kids} view={view} resume={!!sess} persistent={log.persistent} pick={(k) => void open(kids, k)} addKid={() => setScreen('setup')} go={() => setScreen('home')} settings={() => setScreen('settings')} listen={listen('parent')} add={(e) => add(kid, events, [e])} />;
  return (
    <>
      {alert}{body}
      {trial && screen === 'parent' && <p class="trial"><span>للتجربة فقط:</span><button onClick={() => { void log.saveDraft(kid.id, null); setSessState(null); setShift(shift + 1); }}>انتقل إلى اليوم التالي</button></p>}
    </>
  );
}

const boot = (saved: unknown) => {
  if (saved && typeof saved === 'object') form = saved;
  void openLog(trial ? 'bustan-trial' : 'bustan').then((log) => render(<App log={log} />, document.getElementById('app')!));
};
hot?.snapshot?.(() => form);
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js');
