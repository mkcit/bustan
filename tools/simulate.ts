import { kids, live, wholeQuran } from '../tests/simulation';
const q = wholeQuran();
for (const age of [5, 7, 9]) for (const k of Object.keys(kids)) {
  const r = [1, 2, 3].map((s) => live(q, age, k, s));
  const f = r.map((x) => x.finish.toFixed(1));
  console.log(age, k, f.join(' '), 'أقصى حمل', Math.max(...r.map((x) => x.load)).toFixed(3), 'أطول توقف', Math.max(...r.map((x) => x.maxStuck)), JSON.stringify(r[0]!.zero));
}
