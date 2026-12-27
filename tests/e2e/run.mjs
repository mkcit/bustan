// اختبار من أوله إلى آخره في متصفح حقيقي. ابنِ أولًا: npm run build && npm run e2e
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import assert from 'node:assert/strict';
const server = await preview({ preview: { port: 4199 } });
const url = 'http://localhost:4199/#trial', shots = process.env.SHOTS;
const errors = [];
// جزء من ثانية من الصمت بدل التلاوة، فالاختبار لا يعتمد على الشبكة
const wav = (() => { const n = 800, b = Buffer.alloc(44 + n, 128); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b; })();
let selfSeen = 0, sound = true, asked = new Set();
const start = async (dir, extra = {}) => {
  const c = await chromium.launchPersistentContext(dir, { executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'], ...extra });
  await c.route(/islamic\.network|everyayah/, (r) => { asked.add(r.request().url()); return sound ? r.fulfill({ body: wav, contentType: 'audio/mpeg', headers: { 'Access-Control-Allow-Origin': '*' } }) : r.abort(); });
  const p = c.pages()[0] ?? await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  return [c, p];
};
const btn = (p, name) => p.getByRole('button', { name });
const has = async (l) => (await l.count()) > 0;
const snap = async (p, n) => {
  await p.evaluate(() => document.fonts.ready);
  // لا تمرير أفقيًا، ولا زر يخرج من الشاشة أو يعلو زرًا آخر
  const bad = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('تمرير أفقي');
    if (document.querySelector('.sess,.home')) {
      const r = [...document.querySelectorAll('.acts button,.grades button,.kinds button,.mood button,.round')].map((b) => [b.innerText.trim(), b.getBoundingClientRect()]);
      for (const [t, x] of r) if (x.bottom > innerHeight + 1 || x.top < 0 || x.left < -1 || x.right > innerWidth + 1) out.push(`خارج الشاشة: ${t}`);
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1], b = r[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`تداخل: ${r[i][0]} / ${r[j][0]}`); }
      const v = document.querySelector('.verse'); if (v && v.clientHeight < 110) out.push(`النص ضيق: ${v.clientHeight}`);
    }
    return out;
  });
  if (bad.length) errors.push(`${n}: ${bad.join('، ')}`);
  if (shots) await p.screenshot({ path: `${shots}/${n}.png` });
};
const setup = async (p, name, age, girl = false, known = []) => {
  await p.getByLabel('اسم مستعار').fill(name);
  if (girl) await btn(p, 'بنت').click();
  for (let a = 7; a < age; a++) await btn(p, 'سنة أقدم').click();
  for (let a = 7; a > age; a--) await btn(p, 'سنة أحدث').click();
  for (const s of known) await btn(p, s).click();
};
/** يمضي في الجلسة حتى نهايتها، ويلتقط كل خطوة أول مرة */
const run = async (p, tag, grade = /^متقن/) => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const at = await p.evaluate(() => document.querySelector('.steps')?.getAttribute('aria-label'));
    const label = `${tag}-${at?.match(/\d+/)?.[0] ?? 'ختام'}`;
    if (!seen.has(label)) { seen.add(label); await p.waitForTimeout(60); await snap(p, label); }
    if (!seen.has('self') && await has(p.locator('.grades')) && await has(btn(p, 'أظهر النص'))) { seen.add('self'); selfSeen++; await btn(p, 'الكلمة التالية').click(); await snap(p, 'self-review'); }
    if (await has(btn(p, 'انتهينا'))) { await btn(p, 'سعيد').click(); await btn(p, 'انتهينا').click(); await p.waitForTimeout(150); return seen; }
    let hit = false;
    for (const n of [grade, /^قراءة صحيحة/, 'سمّع', 'سمّعي', 'صحيحة', 'التالي', 'اسمع', 'اسمعي', 'قرأتها له']) {
      const b = btn(p, typeof n === 'string' ? new RegExp(`^${n}$`) : n).first();
      if (await has(b) && await b.isEnabled()) { await b.click(); hit = true; break; }
    }
    await p.waitForTimeout(hit ? 15 : 60);
  }
  throw new Error('الجلسة لم تنته');
};
const nextDay = async (p) => { if (await has(btn(p, 'ولي الأمر'))) await btn(p, 'ولي الأمر').click(); await btn(p, 'انتقل إلى اليوم التالي').click(); await p.waitForTimeout(60); };
const session = async (p, tag, grade) => { await btn(p, /ابدأ جلسة اليوم|أكمل الجلسة/).click(); await snap(p, `${tag}-home`); await btn(p, /^(ابدأ|ابدئي|أكمل|أكملي)$/).click(); return run(p, tag, grade); };

// 1) صغير، من الصفر
const dir = mkdtempSync('/tmp/bustan-');
let [c, p] = await start(dir);
await p.goto(url);
await setup(p, 'ليان', 6, true);
await snap(p, 'setup');
await btn(p, 'ابدأ الرحلة').click();
await snap(p, 'parent-1');
await session(p, 'young1');
await nextDay(p);
const seen = await session(p, 'young2');
assert.ok(['1', '2', '3', '4', '5', '6', '7', 'ختام'].every((k) => seen.has(`young2-${k}`)), [...seen].join());
console.log('الواجهة الصغرى: جلستان كاملتان');

// 2) إغلاق مفاجئ وسط الجلسة: يعود إلى الخطوة نفسها وبالعدّ نفسه
await nextDay(p);
await btn(p, 'ابدأ جلسة اليوم').click();
await btn(p, 'ابدئي').click();
await btn(p, 'التالي').click();
await btn(p, /^جيد/).click();
await p.getByText(/سُجّل: جيد/).waitFor();
await p.waitForTimeout(250);
const before = await p.getByRole('heading', { level: 1 }).innerText();
for (const line of execSync('ps -eo pid=,args=').toString().split('\n')) if (line.includes(`--user-data-dir=${dir}`)) try { process.kill(Number(line.trim().split(' ')[0]), 'SIGKILL'); } catch { /* انتهت */ }
await new Promise((r) => setTimeout(r, 800));
[c, p] = await start(dir);
await p.goto(url);
await p.getByText(/سُجّل: جيد/).waitFor();
assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), before);
console.log('بعد الإغلاق المفاجئ: الخطوة نفسها، والنتيجة محفوظة');
await btn(p, 'تراجع').click();
await btn(p, /^متقن/).waitFor();
console.log('التراجع يعيد إلى المراجعة');

// 3) الخطأ بلمستين، والتقدير بلمسة
await p.locator('.words button').nth(2).click();
await btn(p, 'نسيان').click();
await p.getByText('سُجّل موضع: نسيان').waitFor();
assert.ok(await p.locator('.grades .good.best').count());
await snap(p, 'mark');
await p.locator('.words button').nth(1).click();
await snap(p, 'mark-kinds');
await btn(p, 'تجويد فقط').click();
assert.ok(await p.locator('.grades .good.best').count(), 'التجويد لا يغير الاقتراح');
await btn(p, 'تصحيح ذاتي').click();
await btn(p, /^جيد/).click();
await p.getByText(/سُجّل: جيد/).waitFor();
await btn(p, 'نكتفي اليوم').click();
await p.getByText('صححت الكلمة بنفسك').waitFor();
await snap(p, 'close-praise');
await btn(p, 'انتهينا').click();
console.log('خطأ بلمستين، وتقدير بلمسة، ونكتفي بلمسة');

// 4) بلا إنترنت، وبلا صوت
await p.evaluate(() => navigator.serviceWorker.ready);
await p.waitForTimeout(400);
sound = false;
await nextDay(p);
await c.setOffline(true);
await p.reload();
await p.getByRole('heading', { name: 'جلسات اليوم' }).waitFor();
await session(p, 'offline', /^جيد/);
await c.setOffline(false);
sound = true;
console.log('بلا إنترنت: جلسة كاملة، والكبير يقرأ حين يغيب الصوت');

// 5) أسبوعان بالواجهة الوسطى، ثم الكبرى
for (const [name, age, known, tag] of [['صقر', 8, ['الناس', 'الفلق', 'الإخلاص'], 'middle'], ['ريحان', 11, ['الناس', 'العصر'], 'older']]) {
  if (await has(btn(p, 'ولي الأمر'))) await btn(p, 'ولي الأمر').click();
  await btn(p, 'إضافة طفل').click();
  await setup(p, name, age, false, known);
  if (tag === 'older') { await btn(p, /اختر كل السور/).click(); await snap(p, 'setup-known'); }
  await btn(p, 'ابدأ الرحلة').click();
  for (let d = 0; d < (tag === 'older' ? 24 : 9); d++) {
    if (await has(btn(p, 'ابدأ جلسة اليوم'))) await session(p, `${tag}${String(d).padStart(2, '0')}`, d % 6 === 5 ? /^جيد/ : /^متقن/); else if (d === 6) await snap(p, `${tag}-rest`);
    await nextDay(p);
  }
  await snap(p, `${tag}-parent`);
  await btn(p, /^(ابدأ جلسة اليوم|شاشة)/).click();
  await snap(p, `${tag}-home`);
  if (tag === 'older') {
    await btn(p, 'مصحفي').click(); await snap(p, 'older-mushaf');
    await btn(p, 'الناس').click(); await btn(p, 'اسمع السورة').click(); await snap(p, 'older-surah');
    await btn(p, 'تقدمي').click(); await snap(p, 'older-mine');
  }
}
assert.ok(selfSeen > 0, 'لم تظهر المراجعة الذاتية');
console.log('الواجهتان الوسطى والكبرى: أيام متتابعة بجلساتها');

// 6) الإعدادات خلف بوابة، والتنزيل، والحذف
await btn(p, 'ولي الأمر').click();
await btn(p, 'الإعدادات').click();
await snap(p, 'gate');
const q = (await p.locator('label[for=gate]').innerText()).match(/\d+/g).map(Number);
await p.locator('#gate').fill(String(q[0] * q[1]));
await btn(p, 'نزّل تلاوة جزء عمّ').click();
await p.getByText('كلها محفوظة على الجهاز').waitFor({ timeout: 30000 });
assert.equal(new Set([...asked].map((u) => u.match(/\/(\d+)\.mp3/)[1])).size, 564);
await snap(p, 'settings');
await btn(p, 'احذف ريحان').click();
await btn(p, 'احذف نهائيًا').click();
await btn(p, 'صقر').waitFor();
assert.equal(await btn(p, 'ريحان').count(), 0);
console.log('التنزيل 564 آية، والحذف لطفل واحد');

// 7) أحجام أخرى: ويندوز، وأندرويد صغير، وآيفون قصير
for (const [w, h, n] of [[1366, 700, 'windows'], [360, 640, 'android'], [375, 667, 'iphone-se']]) {
  await p.setViewportSize({ width: w, height: h });
  for (const kid of ['ليان', 'صقر']) {
    await btn(p, kid).click(); await p.waitForTimeout(150);
    await snap(p, `${n}-${kid}-parent`);
    if (await has(btn(p, /^(ابدأ جلسة اليوم|أكمل الجلسة)$/))) await session(p, `${n}-${kid}`);
    await nextDay(p);
  }
}
await c.close();
await server.close();
if (errors.length) { console.log('مشكلات:', [...new Set(errors)].slice(0, 40)); process.exit(1); }
console.log('لا أخطاء في المتصفح');
process.exit(0);
