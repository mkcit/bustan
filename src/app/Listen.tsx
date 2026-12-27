import { useState } from 'preact/hooks';
import { juz30 as book } from '../data/content';
import { player } from './audio';
import { Verses, usePlayer } from './quran';
import { RepeatBar, useRepeat } from './repeat';
import { Acts, say, type View } from './ui';

/** استماع حر خارج الجلسة: يختار السورة، ثم الآيات، ثم عدد المرات. لا يغيّر شيئًا في الخطة. */
export function Listen({ view, now, back }: { view: View; now: number; back?: () => void }) {
  const { kid, face } = view;
  const p = usePlayer();
  const [s, setS] = useState<number | null>(back ? now : null);
  const r = useRepeat(kid, String(s));
  const have = new Set([...view.after.lessons.values()].map((l) => book.verses[l.from]!.s));
  const order = [...new Set(book.verses.map((v) => v.s))];
  const pick = (x: number | null) => { player.stop(); setS(x); };
  const sounding = p.state === 'playing' || p.state === 'loading';
  const Box = back ? 'main' : 'div';

  let body;
  if (s === null) body = (
    <div class="pickbox">
      {([['ما حفظته', order.filter((x) => have.has(x))], [have.size ? 'سور أخرى للاستماع' : 'سور للاستماع', order.filter((x) => !have.has(x))]] as const).map(([t, l]) => l.length > 0 && (
        <section key={t}><h2>{t}</h2><div class="chips">{l.map((x) => <button key={x} onClick={() => pick(x)}>{book.surahName[x]}</button>)}</div></section>
      ))}
    </div>
  );
  else {
    const from = book.verses.findIndex((v) => v.s === s), n = book.verses.filter((v) => v.s === s).length;
    body = (
      <>
        <section class="card verse"><p class="where">{r.active ? say(kid, 'المس آية أخرى لتضيفها', 'المسي آية أخرى لتضيفيها') : say(kid, 'المس آية لتكررها', 'المسي آية لتكرريها')}</p><Verses from={from} to={from + n - 1} chosen={r.chosen} toggle={r.toggle} /></section>
        {p.state === 'failed' && <p class="tip" role="alert">الصوت غير متاح الآن. اتصل بالإنترنت مرة واحدة ليُحفظ على الجهاز.</p>}
        {r.active && <RepeatBar r={r} />}
        <Acts face={face} main={r.active ? r.main : { label: sounding ? 'أوقف' : face === 'young' ? say(kid, 'اسمع', 'اسمعي') : 'اسمع السورة', icon: sounding ? 'stop' : 'sound', onClick: () => (sounding ? p.stop() : void p.play(book.verses.slice(from, from + n))) }}
          extra={[r.active ? r.cancel : { label: 'كل السور', icon: 'star', onClick: () => pick(null) }]} />
      </>
    );
  }
  return (
    <Box class={`listen ${back ? `sess ${face}` : ''}`}>
      <div class="flowbox">
        <div class="head"><h1>{s === null ? say(kid, 'ماذا تسمع؟', 'ماذا تسمعين؟') : `سورة ${book.surahName[s]}`}</h1>{back && <button class="toparent" onClick={() => { player.stop(); back(); }}>رجوع</button>}</div>
        {body}
      </div>
    </Box>
  );
}
