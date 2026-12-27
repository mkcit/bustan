import { useEffect, useState } from 'preact/hooks';
import { juz30 as book, pack } from '../data/content';
import type { Mistake } from '../engine';
import { player } from './audio';
import { digits } from './text';

export const wordsOf = (i: number) => book.verses[i]!.t.split(' ').filter(Boolean);
/** رقم الآية في الخط القرآني. المسافة قبله لا ينكسر عندها السطر. */
export const Mark = ({ i }: { i: number }) => <span class="ayah">{'\u06dd'}{digits(book.verses[i]!.a)}</span>;

export function usePlayer() {
  const [, tick] = useState(0);
  useEffect(() => player.subscribe(() => tick((x) => x + 1)), []);
  return player;
}

/** عرض آيات. الآية التي تُتلى الآن تُظلَّل خلفيتها، ولا يعلو النص شيء. */
export function Verses({ from, to, basmala = true, chosen, toggle }: { from: number; to: number; basmala?: boolean; chosen?: number[]; toggle?: (i: number) => void }) {
  const p = usePlayer();
  return (
    <div class="quran" lang="ar">
      {basmala && book.verses[from]!.a === 1 && <p class="basmala">{pack.basmala}</p>}
      <p>{book.verses.slice(from, to + 1).map((v, k) => (
        <><span key={v.a} class={`${p.verse === v && p.state === 'playing' ? 'now' : ''} ${chosen?.includes(from + k) ? 'chosen' : ''}`}
          {...(toggle ? { role: 'button', tabIndex: 0, 'aria-pressed': !!chosen?.includes(from + k), onClick: () => toggle(from + k), onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(from + k); } } } : {})}>{v.t}{'\u00a0'}<Mark i={from + k} /></span>{' '}</>
      ))}</p>
    </div>
  );
}

/** كل كلمة زر. لمستها تفتح أنواع الخطأ. */
export function Words({ from, to, marks, selected, start, pick }: {
  from: number; to: number; marks: Mistake[]; selected: { verse: number; word: number } | null; start: number; pick: (verse: number, word: number) => void;
}) {
  return (
    <div class="quran words" lang="ar">
      {book.verses[from]!.a === 1 && <p class="basmala">{pack.basmala}</p>}
      <p>{book.verses.slice(from, to + 1).map((_, k) => {
        const i = from + k, ws = wordsOf(i);
        return ws.map((w, j) => {
          const m = marks.find((x) => x.verse === i && x.word === j);
          const on = selected?.verse === i && selected.word === j;
          const b = <button key={`${i}.${j}`} class={on ? 'on' : m ? (m.kind === 'tajweed' ? 'taj' : 'err') : i === start && j === 0 ? 'first' : ''} aria-pressed={on} onClick={() => pick(i, j)}>{w}</button>;
          return <>{j === ws.length - 1 ? <span class="nb">{b}<Mark i={i} /></span> : b}{' '}</>;
        });
      })}</p>
    </div>
  );
}

/** النص مخفي إلا أول كلمة من كل آية وما كُشف بالتلميح */
export function Hidden({ from, to, shown }: { from: number; to: number; shown: number }) {
  let n = 0;
  return (
    <div class="quran hidden" lang="ar">
      <p>{book.verses.slice(from, to + 1).map((_, k) => {
        const i = from + k, ws = wordsOf(i);
        return ws.map((w, j) => {
          const seen = j === 0 || n++ < shown;
          const b = <span key={`${i}.${j}`} class={seen ? 'w' : 'w off'} aria-label={seen ? undefined : 'كلمة مخفية'}><i aria-hidden={!seen}>{w}</i></span>;
          return <>{j === ws.length - 1 ? <span class="nb">{b}{'\u00a0'}<Mark i={i} /></span> : b}{' '}</>;
        });
      })}</p>
    </div>
  );
}
export const hiddenWords = (from: number, to: number) => { let n = 0; for (let i = from; i <= to; i++) n += wordsOf(i).length - 1; return n; };
