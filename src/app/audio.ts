import type { Verse } from '../engine';

/** الشيخ مشاري العفاسي، آية آية. هذا المصدر يسمح بحفظ الملف على الجهاز. */
const file = (v: Verse) => `https://everyayah.com/data/Alafasy_64kbps/${String(v.s).padStart(3, '0')}${String(v.a).padStart(3, '0')}.mp3`;
/** التسجيل نفسه من مصدر ثانٍ. يُشغَّل مباشرة ولا يسمح بالحفظ، فهو للطوارئ وقت الاتصال. */
const live = (v: Verse) => `https://cdn.islamic.network/quran/audio/64/ar.alafasy/${ayahNumber(v)}.mp3`;
export const reciter = 'مشاري العفاسي';
const cacheName = 'talawa-alafasy-64';
const ayahsBefore: Record<number, number> = {};
{
  // رقم الآية في المصحف كله. النبأ 1 هي الآية 5673
  const counts = [40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
  let n = 5672;
  counts.forEach((c, i) => { ayahsBefore[78 + i] = n; n += c; });
}
export const ayahNumber = (v: Verse) => ayahsBefore[v.s]! + v.a;

const store = async () => { try { return await caches.open(cacheName); } catch { return null; } };

/** يعيد الملف من الجهاز، أو ينزّله ويحفظه. null إن تعذر الاثنان. */
async function load(v: Verse): Promise<Blob | null> {
  const c = await store();
  const hit = await c?.match(file(v)).catch(() => undefined);
  if (hit) return hit.blob();
  // محاولتان: الشبكة الضعيفة قد تقطع الأولى
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(file(v), { signal: AbortSignal.timeout(15000) });
      if (!r.ok) continue;
      const b = await r.blob();
      if (b.size < 500) continue;
      await c?.put(file(v), new Response(b, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(b.size) } })).catch(() => undefined);
      return b;
    } catch { /* نعيد مرة */ }
  }
  return null;
}

export async function cachedCount(verses: Verse[]): Promise<number> {
  const c = await store();
  if (!c) return 0;
  const have = new Set((await c.keys()).map((r) => r.url));
  return verses.filter((v) => have.has(file(v))).length;
}

/** ينزّل ما ينقص، أربعة ملفات معًا. يتوقف بعد 6 إخفاقات متتالية، أي عند انقطاع الشبكة. */
export async function download(verses: Verse[], progress?: (done: number) => void, stop?: AbortSignal): Promise<boolean> {
  let next = 0, done = 0, bad = 0;
  const work = async () => {
    while (next < verses.length && bad < 6 && !stop?.aborted) {
      const ok = await load(verses[next++]!);
      if (ok) { bad = 0; progress?.(++done); } else bad++;
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  return done === verses.length;
}

export type Sound = 'idle' | 'loading' | 'playing' | 'failed';
const silent = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

/** مشغّل واحد للتطبيق كله. آيفون لا يسمح بالصوت إلا لعنصر بدأ تشغيله داخل لمسة، لذلك نعيد استعمال العنصر نفسه. */
class Player {
  private el: HTMLAudioElement | null = null;
  private run = 0;
  state: Sound = 'idle';
  /** الآية التي تُتلى الآن */
  verse: Verse | null = null;
  /** المرة الجارية، وعدد المرات المطلوب */
  round = 0;
  rounds = 1;
  private subs = new Set<() => void>();
  subscribe(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  private set(s: Sound, v: Verse | null = null) { this.state = s; this.verse = v; this.subs.forEach((f) => f()); }

  /** يُستدعى مباشرة من داخل اللمسة. يتلو الآيات بترتيبها، ثم يعيدها كلها حتى يتم العدد. يعيد true إن اكتمل. */
  async play(verses: Verse[], times = 1): Promise<boolean> {
    const run = ++this.run;
    this.abort();
    this.round = 1;
    this.rounds = times;
    const el = (this.el ??= new Audio());
    el.pause();
    el.src = silent;
    void el.play().catch(() => undefined);
    this.set('loading', verses[0]);
    const files = verses.map(load);
    for (let k = 0; k < verses.length * times; k++) {
      const i = k % verses.length;
      // سكتة قصيرة بين مرة وأخرى
      if (i === 0 && k > 0) {
        await new Promise((ok) => setTimeout(ok, 700));
        if (run !== this.run) return false;
        this.round++;
      }
      const blob = await files[i];
      if (run !== this.run) return false;
      const url = blob ? URL.createObjectURL(blob) : live(verses[i]!);
      // الشبكة قد تسمح بالتشغيل المباشر ولو منعت الحفظ
      const ok = await this.one(el, url, verses[i]!, run);
      if (blob) URL.revokeObjectURL(url);
      if (run !== this.run) return false;
      if (!ok) { this.set('failed'); return false; }
    }
    this.set('idle');
    return true;
  }
  private one(el: HTMLAudioElement, url: string, v: Verse, run: number) {
    return new Promise<boolean>((ok) => {
      const wait = setTimeout(() => end(false), 12000);
      const end = (r: boolean) => { clearTimeout(wait); el.onended = el.onerror = el.onplaying = el.onpause = null; ok(r); };
      el.onended = () => end(true);
      el.onerror = () => end(false);
      el.onplaying = () => { clearTimeout(wait); if (run === this.run) this.set('playing', v); };
      el.src = url;
      el.play().catch(() => end(false));
      this.abort = () => end(false);
    });
  }
  private abort: () => void = () => undefined;
  stop() { this.run++; this.el?.pause(); this.abort(); if (this.state !== 'idle') this.set('idle'); }
}
export const player = new Player();
