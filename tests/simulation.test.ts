import { expect, it } from 'vitest';
import { live, wholeQuran } from './simulation';

const q = wholeQuran();
it('الطفل المتوسط يختم في المدى الذي تحدده الوثيقة، ولا يتجاوز أي يوم حده', () => {
  for (const age of [5, 7]) {
    const r = live(q, age, 'متوسط', 1);
    expect(r.finish).toBeGreaterThan(12.5);
    expect(r.finish).toBeLessThan(14.8);
    expect(r.load).toBeLessThanOrEqual(1.0001);
  }
}, 120000);
