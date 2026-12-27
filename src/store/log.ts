import type { AppEvent, Child } from '../engine/types';

/** سجل يُضاف إليه فقط. لا دالة هنا تعدّل حدثًا أو تحذفه، والتراجع حدث جديد. */
export interface Log {
  children(): Promise<Child[]>;
  saveChild(c: Child): Promise<void>;
  events(childId: string): Promise<AppEvent[]>;
  /** لا يعود إلا بعد أن يثبت الحدث على القرص */
  append(e: AppEvent): Promise<void>;
  /** اتحاد سجلين بمعرّف الحدث: التكرار لا يضاعف شيئًا */
  merge(events: AppEvent[]): Promise<number>;
  /** موضع الجلسة الجارية. ليس من السجل: يُستبدل مع كل خطوة ويزول بانتهائها */
  draft(childId: string): Promise<unknown>;
  saveDraft(childId: string, d: unknown): Promise<void>;
  /** حق ولي الأمر: حذف الطفل وكل سجلاته من الجهاز */
  removeChild(childId: string): Promise<void>;
  readonly persistent: boolean;
}

const done = (tx: IDBTransaction) => new Promise<void>((ok, no) => {
  tx.oncomplete = () => ok();
  tx.onerror = tx.onabort = () => no(tx.error ?? new Error('فشل الحفظ'));
});
const ask = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

class IdbLog implements Log {
  readonly persistent = true;
  constructor(private db: IDBDatabase) {}
  private write(store: string) { return this.db.transaction(store, 'readwrite', { durability: 'strict' }); }

  children() { return ask<Child[]>(this.db.transaction('children').objectStore('children').getAll()); }
  async saveChild(c: Child) { const tx = this.write('children'); tx.objectStore('children').put(c); await done(tx); }
  events(id: string) { return ask<AppEvent[]>(this.db.transaction('events').objectStore('events').index('childId').getAll(id)); }
  async append(e: AppEvent) { const tx = this.write('events'); tx.objectStore('events').add(e); await done(tx); }
  draft(id: string) { return ask<unknown>(this.db.transaction('drafts').objectStore('drafts').get(id)); }
  async saveDraft(id: string, d: unknown) {
    const tx = this.db.transaction('drafts', 'readwrite'), s = tx.objectStore('drafts');
    if (d === null) s.delete(id); else s.put(d, id);
    await done(tx);
  }
  async removeChild(id: string) {
    const tx = this.db.transaction(['children', 'events', 'drafts'], 'readwrite', { durability: 'strict' });
    tx.objectStore('children').delete(id);
    tx.objectStore('drafts').delete(id);
    const ev = tx.objectStore('events');
    for (const k of await ask(ev.index('childId').getAllKeys(id))) ev.delete(k);
    await done(tx);
  }
  async merge(events: AppEvent[]) {
    const tx = this.write('events'), s = tx.objectStore('events');
    const have = new Set((await ask(s.getAllKeys())) as string[]);
    let n = 0;
    for (const e of events) if (!have.has(e.id)) { have.add(e.id); s.add(e); n++; }
    await done(tx);
    return n;
  }
}

/** بديل حين يمنع المتصفح التخزين: يعمل حتى إغلاق الصفحة، والواجهة تنبّه المستخدم إلى ذلك */
export class MemoryLog implements Log {
  readonly persistent = false;
  private kids = new Map<string, Child>();
  private log = new Map<string, AppEvent>();
  async children() { return [...this.kids.values()]; }
  async saveChild(c: Child) { this.kids.set(c.id, structuredClone(c)); }
  async events(id: string) { return [...this.log.values()].filter((e) => e.childId === id); }
  async append(e: AppEvent) { if (this.log.has(e.id)) throw new Error('الحدث مسجل من قبل'); this.log.set(e.id, structuredClone(e)); }
  private drafts = new Map<string, unknown>();
  async draft(id: string) { return this.drafts.get(id); }
  async saveDraft(id: string, d: unknown) { if (d === null) this.drafts.delete(id); else this.drafts.set(id, structuredClone(d)); }
  async removeChild(id: string) { this.kids.delete(id); this.drafts.delete(id); for (const e of [...this.log.values()]) if (e.childId === id) this.log.delete(e.id); }
  async merge(ev: AppEvent[]) { let n = 0; for (const e of ev) if (!this.log.has(e.id)) { this.log.set(e.id, e); n++; } return n; }
}

export async function openLog(name = 'bustan'): Promise<Log> {
  try {
    const r = indexedDB.open(name, 2);
    r.onupgradeneeded = (e) => {
      if (e.oldVersion < 1) {
        r.result.createObjectStore('children', { keyPath: 'id' });
        r.result.createObjectStore('events', { keyPath: 'id' }).createIndex('childId', 'childId');
      }
      if (e.oldVersion < 2) r.result.createObjectStore('drafts');
    };
    const db = await ask(r);
    // نسخة أحدث في نافذة أخرى تحتاج الإغلاق حتى تتم ترقيتها
    db.onversionchange = () => db.close();
    return new IdbLog(db);
  } catch {
    return new MemoryLog();
  }
}
