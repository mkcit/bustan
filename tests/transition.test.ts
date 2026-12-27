import { describe, expect, it } from 'vitest';
import { config, placement, transition, type Grade, type Stage } from '../src/engine';

type Cell = [Stage, number, number, Grade, Stage, number, number, number];
// من: الحالة، الخطوة، التتالي، الدرجة ← إلى: الحالة، الخطوة، التتالي، أيام حتى الموعد
const table: Cell[] = [
  ['near', 0, 0, 'perfect', 'near', 1, 0, 2],
  ['near', 1, 0, 'perfect', 'near', 2, 0, 4],
  ['near', 2, 0, 'perfect', 'near', 3, 0, 7],
  ['near', 3, 0, 'perfect', 'near', 4, 0, 7],
  ['near', 4, 0, 'perfect', 'near', 5, 0, 7],
  ['near', 5, 0, 'perfect', 'mid', 0, 0, 21],
  ['near', 0, 0, 'good', 'near', 0, 0, 1],
  ['near', 1, 0, 'good', 'near', 1, 0, 2],
  ['near', 2, 0, 'good', 'near', 2, 0, 4],
  ['near', 3, 0, 'good', 'near', 3, 0, 7],
  ['near', 4, 0, 'good', 'near', 4, 0, 7],
  ['near', 5, 0, 'good', 'near', 5, 0, 7],
  ...[0, 1, 2, 3, 4, 5].map((s): Cell => ['near', s, 0, 'stumble', 'near', 0, 0, 1]),
  ['mid', 0, 0, 'perfect', 'mid', 0, 1, 21],
  ['mid', 0, 1, 'perfect', 'strong', 0, 0, 45],
  ['mid', 0, 0, 'good', 'mid', 0, 0, 21],
  ['mid', 0, 1, 'good', 'mid', 0, 0, 21],
  ['mid', 0, 0, 'stumble', 'near', 0, 0, 1],
  ['mid', 0, 1, 'stumble', 'near', 0, 0, 1],
  ['strong', 0, 0, 'perfect', 'strong', 0, 0, 45],
  ['strong', 0, 0, 'good', 'mid', 0, 0, 21],
  ['strong', 0, 0, 'stumble', 'near', 0, 0, 1],
];
describe('جدول الانتقال، خلية خلية', () => {
  it.each(table)('%s خطوة %i تتالي %i + %s', (stage, step, streak, g, s2, st2, k2, gap) => {
    expect(transition({ stage, step, streak }, g, config)).toEqual({ stage: s2, step: st2, streak: k2, gap });
  });
  it('المتقن دائمًا يُراجع في الأيام 1 و3 و7 و14 و21 و28 ثم 49 و70 ثم 115', () => {
    let p = { stage: 'near' as Stage, step: 0, streak: 0 }, day = 1;
    const days = [1];
    for (let i = 0; i < 8; i++) { const t = transition(p, 'perfect', config); p = t; day += t.gap; days.push(day); }
    expect(days).toEqual([1, 3, 7, 14, 21, 28, 49, 70, 115]);
  });
  it('المحفوظ قبل التطبيق', () => {
    expect(placement('perfect', config)).toMatchObject({ stage: 'mid', gap: 21 });
    expect(placement('good', config)).toMatchObject({ stage: 'near', step: 2, gap: 4 });
    expect(placement('stumble', config)).toMatchObject({ stage: 'near', step: 0, gap: 1 });
  });
});
