import type { Config } from './config';
import type { Grade, Stage } from './types';

export interface Position { stage: Stage; step: number; streak: number }

/** جدول انتقال المقطع بين الحالات. يعيد الموضع الجديد وعدد الأيام حتى الموعد القادم. */
export function transition(p: Position, grade: Grade, c: Config): Position & { gap: number } {
  const first = c.nearDays[0]!;
  const near = (step: number, gap: number) => ({ stage: 'near' as const, step, streak: 0, gap });
  // المتعثر يعود دائمًا إلى «قريب»، اليوم 1
  if (grade === 'stumble') return near(0, first);

  if (p.stage === 'near') {
    const here = c.nearDays[p.step]!;
    const before = p.step > 0 ? c.nearDays[p.step - 1]! : 0;
    if (grade === 'good') return near(p.step, here - before);
    const next = c.nearDays[p.step + 1];
    return next === undefined ? { stage: 'mid', step: 0, streak: 0, gap: c.midGap } : near(p.step + 1, next - here);
  }
  if (p.stage === 'mid') {
    if (grade === 'good') return { stage: 'mid', step: 0, streak: 0, gap: c.midGap };
    const streak = p.streak + 1;
    return streak >= c.midStreak
      ? { stage: 'strong', step: 0, streak: 0, gap: c.strongGap }
      : { stage: 'mid', step: 0, streak, gap: c.midGap };
  }
  return grade === 'perfect'
    ? { stage: 'strong', step: 0, streak: 0, gap: c.strongGap }
    : { stage: 'mid', step: 0, streak: 0, gap: c.midGap };
}

/** أول تسميع لما كان محفوظًا قبل التطبيق: المتقن لا يعيد سلسلة الأيام الأولى كلها */
export function placement(grade: Grade, c: Config): Position & { gap: number } {
  if (grade === 'perfect') return { stage: 'mid', step: 0, streak: 0, gap: c.midGap };
  if (grade === 'good') return { stage: 'near', step: 2, streak: 0, gap: c.nearDays[2]! - c.nearDays[1]! };
  return transition({ stage: 'near', step: 0, streak: 0 }, grade, c);
}
