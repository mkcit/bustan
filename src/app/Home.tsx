import { useState } from 'preact/hooks';
import { juz30 as book } from '../data/content';
import { Icon, Medal, Olive, Scene, Sprout, Star8 } from './art';
import { player } from './audio';
import { surahs } from './flow';
import { Listen } from './Listen';
import { count, days, minutes, range, surahCount, treeCount } from './text';
import { Acts, say, type View } from './ui';

/** مواضع 37 شجرة في 4 صفوف، تمتلئ من الأمام إلى الخلف */
const plots = [[8, 0.72, 392], [9, 0.6, 316], [10, 0.48, 252], [10, 0.38, 192]].flatMap(([n, k, y]) => Array.from({ length: n! }, (_, i) => ({ x: 26 + (i * 338) / (n! - 1), y: y! + ((i * 5) % 7) - 3, k: k! })));

/** السورة التي يعمل عليها الطفل الآن */
export function currentSurah({ plan, after }: View): number {
  const left = plan.reviews.filter((r) => !r.grade), st = surahs(book, after);
  return plan.next ? book.verses[plan.next.from]!.s : left[0] ? book.verses[left[0].lesson.from]!.s : (st.find((x) => x.state !== 'done') ?? st.at(-1)!).s;
}

export function Home({ view, resume, start, review, parent, listen }: { view: View; resume: boolean; start: () => void; review: () => void; parent: () => void; listen: () => void }) {
  const { kid, face, plan, after } = view;
  const [tab, setTab] = useState<'today' | 'mushaf' | 'mine'>('today');
  const st = surahs(book, after);
  const mastered = st.filter((x) => x.state === 'done').map((x) => x.s);
  const left = plan.reviews.filter((r) => !r.grade);
  const work = resume || left.length > 0 || !!plan.next;
  const now = currentSurah(view);
  const startWord = resume ? say(kid, 'أكمل', 'أكملي') : say(kid, 'ابدأ', 'ابدئي');
  const back = <button class="toparent" onClick={parent}>ولي الأمر</button>;
  const rest = plan.kind === 'rest' ? 'اليوم راحة' : 'انتهى درس اليوم';

  if (face === 'young') {
    const prev = st.filter((x) => x.state !== 'none' && x.s !== now).map((x) => x.s).filter((s) => s > now).slice(-2).reverse();
    return (
      <div class="home young">
        <Scene>
          <circle cx="318" cy="132" r="42" fill="#FBE3A6" />
          <path d="M0 250 C70 190 150 230 210 206 C280 178 340 206 390 190 L390 844 L0 844 Z" fill="#BFDDCB" />
          <path d="M0 372 C80 320 160 366 240 332 C310 304 350 326 390 314 L390 844 L0 844 Z" fill="#A3CDB0" />
          <path d="M0 520 C90 470 180 512 260 478 C320 454 360 470 390 462 L390 844 L0 844 Z" fill="#86BB97" />
          <path d="M0 668 C100 628 200 650 390 620 L390 844 L0 844 Z" fill="#6BA780" />
          <path d="M195 860 C195 740 60 690 92 604 C120 536 300 584 288 496 C276 424 120 474 138 386 C152 320 286 346 278 270 C274 236 214 230 196 214" fill="none" stroke="#F6EBCB" stroke-width="36" stroke-linecap="round" />
          {prev[1] ? <Olive x={72} y={606} k={1.12} /> : <Sprout x={82} y={606} k={1.4} />}
          {prev[0] ? <Olive x={318} y={500} /> : <Sprout x={300} y={504} k={1.4} />}
          <Medal x={138} y={392} />
          <g opacity=".7"><Star8 fill="#fff" x={278} y={276} k={0.62} /><Star8 fill="#fff" x={196} y={212} k={0.42} /></g>
          <Tag x={262} y={394} s={now} big />
          {prev[0] && <Tag x={318} y={528} s={prev[0]} />}
          {prev[1] && <Tag x={76} y={634} s={prev[1]} />}
        </Scene>
        <h1>أهلًا يا {kid.name}</h1>{back}
        {work ? <button class="round" onClick={start}><Icon n="play" size={56} /><span>{startWord}</span></button> : <p class="over">{rest}</p>}
        <button class="small-round" onClick={listen}><Icon n="sound" size={34} /><span>{say(kid, 'اسمع', 'اسمعي')}</span></button>
      </div>
    );
  }

  if (face === 'middle') {
    return (
      <div class="home middle">
        <Scene align="xMidYMin">
          <circle cx="56" cy="104" r="30" fill="#FBE3A6" />
          <path d="M0 168 C90 146 200 172 390 150 L390 844 L0 844 Z" fill="#BFDDCB" /><path d="M0 226 C110 204 220 232 390 208 L390 844 L0 844 Z" fill="#A3CDB0" />
          <path d="M0 288 C100 268 230 296 390 270 L390 844 L0 844 Z" fill="#86BB97" /><path d="M0 356 C120 334 240 364 390 340 L390 844 L0 844 Z" fill="#6BA780" />
        </Scene>
        <h1>بستانك يا {kid.name}</h1>{back}
        <p class="trees">{mastered.length ? `${surahCount(mastered.length)} متقنة، ${treeCount(mastered.length)}` : 'أول سورة تتقنها تنبت شجرة'}</p>
        <svg class="fill" viewBox="0 140 390 262" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          {plots.slice(0, mastered.length).reverse().map((t) => <Olive key={`${t.x}.${t.y}`} {...t} />)}
          {mastered.length < 37 && <Sprout x={plots[mastered.length]!.x} y={plots[mastered.length]!.y} k={plots[mastered.length]!.k * 1.6} />}
        </svg>
        <div class="today"><svg width="72" height="72" viewBox="-37 -37 74 74" aria-hidden="true"><Medal k={0.74} /></svg><div>
          {plan.next ? <><small>درس اليوم</small><b>سورة {book.surahName[book.verses[plan.next.from]!.s]}</b><span>{range(book, plan.next.from, plan.next.to).split('، ')[1] ?? 'كاملة'}</span></>
            : left.length ? <><small>اليوم</small><b>مراجعة</b><span>{count(left.length, 'درس واحد', 'درسان', 'دروس', 'درسًا')}</span></> : <b>{rest}</b>}</div></div>
        <Acts face="middle" main={{ label: startWord, icon: 'go', onClick: start, disabled: !work }} extra={[
          { label: left.length ? `راجع (${left.length})` : 'لا مراجعة', icon: 'again', onClick: review, disabled: !left.length },
          { label: say(kid, 'اسمع وكرّر', 'اسمعي وكرّري'), icon: 'sound', onClick: listen }]} />
      </div>
    );
  }

  const ayat = [...after.lessons.values()].reduce((n, l) => n + l.to - l.from + 1, 0);
  const stages = [...after.lessons.values()];
  return (
    <div class="home older">
      <header>
        <div><h1>مصحف {kid.name}</h1>{back}</div>
        <p>{ayat ? `${say(kid, 'حفظتَ', 'حفظتِ')} ${count(ayat, 'آية واحدة', 'آيتين', 'آيات', 'آية')} من 564 في جزء عمّ` : 'جزء عمّ: 37 سورة، و564 آية'}</p>
        <svg viewBox="0 0 370 146" role="img" aria-label={`السور السبع والثلاثون: ${mastered.length} متقنة`}>{st.map(({ s, state }, i) => {
          const x = 351 - (i % 10) * 36.9, y = 20 + Math.floor(i / 10) * 36, at = s === now && plan.kind !== 'rest';
          const fill = at ? '#F2A93B' : state === 'done' ? '#7FC09A' : state === 'part' ? '#4C8A72' : '#1F4A53';
          return <g key={s}><Star8 fill={fill} x={x} y={y} k={0.47} /><text x={x} y={y + 4.5} text-anchor="middle" font-size="12.5" font-weight="600" fill={at || state === 'done' ? '#12343B' : '#fff'}>{s}</text></g>;
        })}</svg>
      </header>
      <main class={tab}>
        {tab === 'today' && <>
          <h2>جدول اليوم <span>{plan.kind === 'rest' ? '' : minutes(left.reduce((n, r) => n + r.minutes, 0) + (plan.next?.minutes ?? 0))}</span></h2>
          {!work && <p class="empty">{rest}. {plan.kind === 'rest' ? '' : 'نلتقي في الموعد القادم.'}</p>}
          <ul class="rows">
            {left.map((r) => <li key={r.lesson.id} class={r.lesson.stage}><b>{range(book, r.lesson.from, r.lesson.to)}</b><small>{r.days === 1 ? 'درس الأمس' : `مراجعة ${r.lesson.stage === 'near' ? 'قريبة' : 'بعيدة'}، ${say(kid, 'حفظتَه', 'حفظتِه')} قبل ${days(r.days)}`}</small></li>)}
            {plan.next && <li class="new"><b>{range(book, plan.next.from, plan.next.to)}</b><small>{left.length ? 'درس جديد، بعد المراجعة' : 'درس جديد'}</small></li>}
          </ul>
        </>}
        {tab === 'mushaf' && <Listen view={view} now={now} />}
        {tab === 'mine' && <>
          <h2>تقدمي</h2>
          <dl class="stats">
            <div><dt>سور متقنة</dt><dd>{mastered.length}</dd></div>
            {(['near', 'mid', 'strong'] as const).map((g) => <div key={g}><dt>{{ near: 'دروس قريبة، تعود كل بضعة أيام', mid: 'دروس بعيدة، تعود كل 3 أسابيع', strong: 'دروس ثابتة، تعود كل شهر ونصف' }[g]}</dt><dd>{stages.filter((l) => l.stage === g).length}</dd></div>)}
          </dl>
        </>}
      </main>
      {tab === 'today' && <div class="acts pad"><button class="main" disabled={!work} onClick={start}><span>{startWord}</span><Icon n="go" size={26} w={3.2} /></button></div>}
      <nav aria-label="الأقسام">{([['today', 'اليوم'], ['mushaf', 'مصحفي'], ['mine', 'تقدمي']] as const).map(([t, n]) => <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => { player.stop(); setTab(t); }}>{n}</button>)}</nav>
    </div>
  );
}
function Tag({ x, y, s, big }: { x: number; y: number; s: number; big?: boolean }) {
  const t = book.surahName[s]!, w = (big ? 26 : 20) + t.length * (big ? 13 : 9.5), h = big ? 46 : 30;
  return <g><rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill={big ? '#12343B' : '#fff'} /><text x={x} y={y + (big ? 9 : 6)} text-anchor="middle" font-size={big ? 26 : 18} font-weight="800" fill={big ? '#fff' : '#12343B'}>{t}</text></g>;
}

