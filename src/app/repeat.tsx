import { useEffect, useState } from 'preact/hooks';
import { juz30 as book } from '../data/content';
import type { Child } from '../engine';
import { usePlayer } from './quran';
import { count } from './text';
import { say, type Act } from './ui';

export const maxTimes = 20;
export const timesWord = (n: number) => count(n, 'مرة واحدة', 'مرتان', 'مرات', 'مرة');

/** اختيار آيات بعينها وتكرار سماعها. key يتغير بتغير المعروض، فيُمسح الاختيار القديم. */
export function useRepeat(kid: Child, key: string) {
  const p = usePlayer();
  const [chosen, setChosen] = useState<number[]>([]);
  const [times, setTimes] = useState(kid.repeat ?? 3);
  const [mine, setMine] = useState(false);
  useEffect(() => setChosen([]), [key]);
  const sounding = p.state === 'loading' || p.state === 'playing';
  const running = sounding && mine;
  const start = async () => {
    if (running) return p.stop();
    setMine(true);
    await p.play(chosen.map((i) => book.verses[i]!), times);
    setMine(false);
  };
  return {
    chosen, times, running,
    active: chosen.length > 0,
    toggle: (i: number) => { p.stop(); setMine(false); setChosen(chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i].sort((a, b) => a - b)); },
    setTimes: (n: number) => { p.stop(); setTimes(Math.min(maxTimes, Math.max(1, n))); },
    main: { label: running ? 'أوقف' : say(kid, 'كرّر', 'كرّري'), icon: running ? 'stop' : 'again', onClick: () => void start() } as Act,
    cancel: { label: 'إلغاء الاختيار', icon: 'back', onClick: () => { p.stop(); setChosen([]); } } as Act,
    round: running ? p.round : 0,
  };
}

/** شريط العدد. يحل محل عدّاد الخطوة ما دام الاختيار قائمًا. */
export function RepeatBar({ r }: { r: ReturnType<typeof useRepeat> }) {
  const what = r.chosen.length === 1 ? `الآية ${book.verses[r.chosen[0]!]!.a}` : count(r.chosen.length, 'آية واحدة', 'آيتان', 'آيات', 'آية');
  return (
    <div class="repeat" role="group" aria-label="عدد مرات التكرار">
      <button aria-label="زيادة المرات" disabled={r.times >= maxTimes} onClick={() => r.setTimes(r.times + 1)}>+</button>
      <p aria-live="polite"><b>{r.round ? `المرة ${r.round} من ${r.times}` : timesWord(r.times)}</b><small>{what}</small></p>
      <button aria-label="تقليل المرات" disabled={r.times <= 1} onClick={() => r.setTimes(r.times - 1)}>−</button>
    </div>
  );
}
