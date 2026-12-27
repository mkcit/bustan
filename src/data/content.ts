import raw from './juz30.json';
import meanings from './meaning30.json';
import type { Content, Verse } from '../engine/types';

interface Pack { basmala: string; surahs: Record<string, string>; units: number[][]; verses: Verse[]; sha256: string; source: string; reviewedBy: string | null; waqfIssues: number[][] }
export const pack = raw as unknown as Pack;

/** ترتيب الحفظ: من سورة الناس صعودًا، وداخل السورة من أول آية */
export function buildContent(verses: Verse[], units: number[][], names: Record<string, string>): Content {
  const sorted = [...verses].sort((x, y) => y.s - x.s || x.a - y.a);
  const unitOf = sorted.map((v) => units.findIndex(([s, a, b]) => s === v.s && v.a >= a! && v.a <= b!));
  const surahName: Record<number, string> = {};
  for (const [k, n] of Object.entries(names)) surahName[Number(k)] = n;
  return { verses: sorted, unitOf, surahName };
}
/** «التفسير الميسر» للآيات بين موضعين. الآيات التي فسّرها معًا تأتي مرة واحدة. */
export function meaning(from: Verse, to: Verse): { from: number; to: number; text: string }[] {
  return (meanings as [number, number, number, string][])
    .filter(([s, a, b]) => s === from.s && b >= from.a && a <= to.a)
    .map(([, a, b, text]) => ({ from: a, to: b, text }));
}
export const juz30 = buildContent(pack.verses, pack.units, pack.surahs);
