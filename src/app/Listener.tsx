import { useEffect, useState } from 'preact/hooks';
import { juz30 as book } from '../data/content';
import type { Face, Grade, Mistake } from '../engine';
import { Icon, Sprout } from './art';
import { suggest } from './flow';
import { Hidden, Words, hiddenWords, wordsOf } from './quran';
import { count, days, gradeHint, gradeName, kindOf, range } from './text';

const grades: Grade[] = ['perfect', 'good', 'stumble'];
export type Heard = { grade: Grade; errors: Mistake[]; ms: number; startVerse: number };

/** شاشة المستمع: التقدير بلمسة، والخطأ بلمستين. في الدرس الجديد يحل العدّ محل التقدير. */
export function Listener({ from, to, face, learn, miss, late, long, onGrade, onTry, enough }: {
  from: number; to: number; face: Face; learn?: number; miss: number; late: boolean; long?: number;
  onGrade?: (h: Heard) => void; onTry?: (ok: boolean) => void; enough: () => void;
}) {
  const [marks, setMarks] = useState<Mistake[]>([]);
  const [sel, setSel] = useState<{ verse: number; word: number } | null>(null);
  const [start, setStart] = useState(from);
  const [began] = useState(Date.now());
  const best = suggest(marks), last = marks.at(-1);
  useEffect(() => { setMarks([]); setSel(null); }, [learn]);
  const first = wordsOf(start)[0];
  const elsewhere = () => { const all = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((i) => i !== start); setStart(all[Math.floor(Math.random() * all.length)]!); };
  const mark = (kind: Mistake['kind']) => { setMarks([...marks.filter((m) => m.verse !== sel!.verse || m.word !== sel!.word), { ...sel!, kind }]); setSel(null); };

  return (
    <div class="listener">
      <header>
        <Icon n="hide" size={30} />
        <div><h1>شاشة المستمع</h1><p>أخفِها عن الطفل</p></div>
        <button class="pill" onClick={enough}>نكتفي اليوم</button>
      </header>
      {(miss >= 3 || late) && <p class="tip">{miss >= 3 ? '3 محاولات لم تكتمل. الأفضل أن نكتفي اليوم ونختم بسورة سهلة.' : 'انتهى وقت اليوم. يمكنكم أن تكتفوا بما أُنجز.'}</p>}
      {learn === undefined && face !== 'young' && to > from && (
        <div class="from"><p>ابدأ من {start === from ? 'أول الدرس' : `الآية ${book.verses[start]!.a}`}</p><button onClick={elsewhere}>بداية أخرى</button></div>
      )}
      <section class="card verse">
        <p class="where">{range(book, from, to)}</p>
        <Words from={from} to={to} marks={marks} selected={sel} start={start} pick={(verse, word) => setSel(sel?.verse === verse && sel.word === word ? null : { verse, word })} />
      </section>
      <div class="kinds">
        {sel ? (Object.keys(kindOf) as Mistake['kind'][]).map((k) => <button key={k} onClick={() => mark(k)}>{kindOf[k]}</button>) : (
          <div class="line">
            <p>{last ? count(marks.length, `سُجّل موضع: ${kindOf[last.kind]}`, 'سُجّل موضعان', 'مواضع سُجّلت', 'موضعًا سُجّل')
              : learn !== undefined ? (long && long > 1 ? `آية طويلة، ولها ${days(long)}. إن لم تكتمل اليوم فاكتفوا، وأكملوها غدًا.` : <>اقرأ أول كلمة «<span class="q">{first}</span>»، ثم انتظر.</>)
              : face === 'young' ? <>اقرأ أول كلمة «<span class="q">{first}</span>»، ثم انتظر.</> : 'المس الكلمة التي وقع فيها خطأ. الإطار الأصفر يقترح التقدير.'}</p>
            {last && <><button aria-pressed={!!last.self} onClick={() => setMarks([...marks.slice(0, -1), { ...last, self: !last.self }])}>تصحيح ذاتي</button><button onClick={() => setMarks(marks.slice(0, -1))}>تراجع</button></>}
          </div>
        )}
      </div>
      {learn === undefined ? (
        <div class="grades">{grades.map((g) => <button key={g} class={`${g} ${g === best ? 'best' : ''}`} onClick={() => onGrade!({ grade: g, errors: marks, ms: Date.now() - began, startVerse: start })}><b>{gradeName[g]}</b>{' '}<small>{gradeHint[g]}</small></button>)}</div>
      ) : (
        <>
          <Count n={learn} label="تسميع صحيح متتالٍ" />
          <div class="grades two">
            <button class={`perfect ${best === 'perfect' ? 'best' : ''}`} onClick={() => { setMarks([]); onTry!(true); }}><b>قراءة صحيحة</b>{' '}<small>بلا خطأ من أوله إلى آخره</small></button>
            <button class={`stumble ${best !== 'perfect' ? 'best' : ''}`} onClick={() => { setMarks([]); onTry!(false); }}><b>نعيد</b>{' '}<small>صحّح، ويبدأ العدّ من جديد</small></button>
          </div>
        </>
      )}
    </div>
  );
}

/** ثلاث نبتات، تنبت واحدة مع كل مرة صحيحة */
export const Count = ({ n, label }: { n: number; label: string }) => (
  <div class="count" role="img" aria-label={`${n} من 3، ${label}`}>
    <svg viewBox="0 0 240 62" aria-hidden="true">{[200, 120, 40].map((x, i) => <g key={x}><ellipse cx={x} cy="52" rx="28" ry="8" fill="#7A5B43" />{i < n && <Sprout x={x} y={50} k={1.15} />}</g>)}</svg>
  </div>
);

/** مراجعة الطفل وحده: النص مخفي، وكل كلمة يكشفها تُحسب */
export function SelfReview({ from, to, onGrade, enough }: { from: number; to: number; onGrade: (h: Heard) => void; enough: () => void }) {
  const [shown, setShown] = useState(0);
  const [all, setAll] = useState(false);
  const [began] = useState(Date.now());
  const total = hiddenWords(from, to);
  const best: Grade = shown === 0 ? 'perfect' : shown === 1 ? 'good' : 'stumble';
  return (
    <div class="flowbox">
      <h1>اقرأ من حفظك</h1>
      <p class="sub">إذا توقفت فاكشف الكلمة التالية. ثم أظهر النص وقدّر قراءتك.</p>
      <section class="card verse"><p class="where">{range(book, from, to)}</p><Hidden from={from} to={to} shown={all ? total : shown} /></section>
      <div class="extra n3">
        <button onClick={() => setShown(Math.min(total, shown + 1))} disabled={all || shown >= total}><Icon n="hint" size={24} /><span>الكلمة التالية</span></button>
        <button onClick={() => setAll(!all)} aria-pressed={all}><Icon n="eye" size={24} /><span>{all ? 'أخفِ النص' : 'أظهر النص'}</span></button>
        <button onClick={enough}><Icon n="moon" size={24} /><span>نكتفي اليوم</span></button>
      </div>
      <div class="grades">{grades.map((g) => <button key={g} class={`${g} ${g === best ? 'best' : ''}`} onClick={() => onGrade({ grade: g, errors: [], ms: Date.now() - began, startVerse: from })}><b>{gradeName[g]}</b>{' '}<small>{gradeHint[g]}</small></button>)}</div>
    </div>
  );
}
