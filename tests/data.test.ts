import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { juz30, pack } from '../src/data/content';

it('نص جزء عمّ لم يتغير فيه حرف منذ مطابقته بثلاث نسخ', () => {
  const text = pack.verses.map((v) => `${v.s}|${v.a}|${v.t}`).join('\n');
  expect(createHash('sha256').update(text).digest('hex')).toBe('61848e3c6586bb81db23aff2a7eaf3fdb4d0266f098fe60974930538f0772349');
});
it('564 آية في 37 سورة، بلا نقص ولا تكرار، وبترتيب الناس ثم الفلق حتى النبأ', () => {
  expect(pack.verses).toHaveLength(564);
  expect(new Set(pack.verses.map((v) => `${v.s}:${v.a}`)).size).toBe(564);
  const order = [...new Set(juz30.verses.map((v) => v.s))];
  expect(order).toEqual(Array.from({ length: 37 }, (_, i) => 114 - i));
  for (const s of order) {
    const a = juz30.verses.filter((v) => v.s === s).map((v) => v.a);
    expect(a).toEqual(a.map((_, i) => i + 1));
  }
});
it('كل آية في مقطع واحد، ولا مقطع يتجاوز 5 أسطر أو يعبر سورتين', () => {
  expect(juz30.unitOf).not.toContain(-1);
  for (const [s, a, b] of pack.units) {
    const v = pack.verses.filter((x) => x.s === s && x.a >= a! && x.a <= b!);
    expect(v).toHaveLength(b! - a! + 1);
    expect(v.reduce((n, x) => n + x.l, 0)).toBeLessThanOrEqual(5.05);
  }
});
