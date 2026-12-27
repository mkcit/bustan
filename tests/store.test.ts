import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { MemoryLog, openLog } from '../src/store/log';
import { SAT, child, learn, recite } from './helpers';

it('ما أُضيف يبقى بعد فتح جديد', async () => {
  const a = await openLog('t1');
  expect(a.persistent).toBe(true);
  await a.saveChild(child());
  const e = learn(SAT, 0, 1);
  await a.append(e);
  const b = await openLog('t1');
  expect(await b.children()).toEqual([child()]);
  expect(await b.events('c')).toEqual([e]);
  expect(await b.events('غيره')).toEqual([]);
});
it.each(['idb', 'memory'])('لا يُكتب حدث فوق حدث، والدمج اتحاد (%s)', async (kind) => {
  const log = kind === 'idb' ? await openLog('t2') : new MemoryLog();
  const e = learn(SAT, 0, 1), f = recite(SAT + 1, '0-1', 'good');
  await log.append(e);
  await expect(log.append({ ...e, day: 1 })).rejects.toBeTruthy();
  expect(await log.merge([e, f, f])).toBe(1);
  expect(await log.merge([e, f])).toBe(0);
  expect((await log.events('c')).map((x) => x.id).sort()).toEqual([e.id, f.id].sort());
});
it('متصفح يمنع التخزين: بديل في الذاكرة ومعلن عنه', async () => {
  const real = globalThis.indexedDB;
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: { open() { throw new Error('ممنوع'); } } });
  expect((await openLog('t3')).persistent).toBe(false);
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: real });
});
it('ترقية قاعدة النسخة الأولى تُبقي سجلها', async () => {
  await new Promise<void>((ok) => {
    const r = indexedDB.open('old', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('children', { keyPath: 'id' }).add(child());
      r.result.createObjectStore('events', { keyPath: 'id' }).createIndex('childId', 'childId');
    };
    r.onsuccess = () => { r.result.close(); ok(); };
  });
  const log = await openLog('old');
  expect(log.persistent).toBe(true);
  expect(await log.children()).toHaveLength(1);
});
it.each(['idb', 'memory'])('موضع الجلسة يُستبدل، وحذف الطفل يزيل سجله وحده (%s)', async (kind) => {
  const log = kind === 'idb' ? await openLog('t5') : new MemoryLog();
  const mine = learn(SAT, 0, 1), other = { ...learn(SAT, 0, 1), childId: 'd' };
  await log.saveChild(child());
  await log.saveChild(child(8, { id: 'd' }));
  await log.merge([mine, other]);
  await log.saveDraft('c', { step: 'listen' });
  await log.saveDraft('c', { step: 'gather' });
  expect(await log.draft('c')).toEqual({ step: 'gather' });
  await log.saveDraft('c', null);
  expect(await log.draft('c')).toBeUndefined();
  await log.removeChild('c');
  expect(await log.events('c')).toEqual([]);
  expect(await log.events('d')).toEqual([other]);
  expect((await log.children()).map((k) => k.id)).toEqual(['d']);
});
