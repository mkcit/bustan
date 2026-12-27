import type { ComponentChildren } from 'preact';
import type { AppEvent, Child, Engine, Face, Plan } from '../engine';
import { juz30 as book } from '../data/content';
import { Icon } from './art';
import { steps, type Step } from './flow';
import { gradeName, range } from './text';

/** ما يُسجَّل، قبل أن يُضاف إليه المعرّف والوقت والجهاز */
type Bare<T> = T extends unknown ? Omit<T, 'id' | 'childId' | 'at' | 'day' | 'device'> : never;
export type NewEvent = Bare<AppEvent>;

/** ما تحتاجه كل شاشة عن الطفل المعروض */
export interface View {
  kid: Child;
  face: Face;
  day: number;
  events: AppEvent[];
  plan: Plan;
  /** حالة المحفوظ بعد أحداث اليوم */
  after: Engine;
}
/** صيغة الخطاب: ابدأ أو ابدئي */
export const say = (k: Child, boy: string, girl: string) => (k.girl ? girl : boy);

export type Act = { label: string; icon?: Parameters<typeof Icon>[0]['n']; onClick: () => void; disabled?: boolean; pressed?: boolean };
/** الزر الرئيس يبقى في المكان نفسه في كل شاشات الطفل */
export function Acts({ face, main, extra }: { face: Face; main: Act; extra: Act[] }) {
  const big = face === 'young' ? 60 : face === 'middle' ? 38 : 26;
  return (
    <div class="acts">
      <button class="main" onClick={main.onClick} disabled={main.disabled}>{main.icon && face === 'young' && <Icon n={main.icon} size={big} />}<span>{main.label}</span>{main.icon && face !== 'young' && <Icon n={main.icon} size={big} w={3.2} />}</button>
      <div class={`extra n${extra.length}`}>
        {extra.map((a) => <button key={a.label} onClick={a.onClick} aria-pressed={a.pressed} disabled={a.disabled}>{a.icon && <Icon n={a.icon} size={face === 'older' ? 24 : 34} />}<span>{a.label}</span></button>)}
      </div>
    </div>
  );
}
export function Steps({ at, short }: { at: Step; short: boolean }) {
  const list: Step[] = short ? ['review', 'close'] : [...steps];
  const i = list.indexOf(at);
  return <div class="steps" role="img" aria-label={`الخطوة ${i + 1} من ${list.length}`}>{list.map((s, k) => <i key={s} class={k < i ? 'past' : k === i ? 'at' : ''} />)}</div>;
}
export function describe(e: AppEvent): string {
  if (e.type === 'recite') { const [a, b] = e.lesson.split('-').map(Number); return `${gradeName[e.grade]} في ${range(book, a!, b!)}`; }
  if (e.type === 'learn') return `حفظ ${range(book, e.from, e.to)}`;
  return '';
}
export function Undo({ last, undo }: { last: AppEvent | undefined; undo: () => void }) {
  return <div class="undo" aria-live="polite">{last && <><span>سُجّل: {describe(last)}</span><button onClick={undo}>تراجع</button></>}</div>;
}
export const Note = ({ children, role }: { children: ComponentChildren; role?: 'alert' }) => <p class="warn" role={role}>{children}</p>;
