"""يبني بيانات جزء عمّ من نسخ موثقة، ويرفض البناء إن اختلفت النسخ.
لا يُكتب هنا نص آية بيد أحد: النص يُنقل من المصدر كما هو."""
import json, re, hashlib, sys
Q = sys.argv[1]
P = Q + '/pk/node_modules/'
marked = json.load(open(P + '@faha1999/al-quran-database/src/data/ayah-editions/quran-uthmani.json'))
valid = json.load(open(P + 'quran-validator/data/quran-verses.json'))
tanzil = json.load(open(Q + '/t.json'))
lines = json.load(open(Q + '/ayah_lines.json'))
qpc = {(s['id'], v['id']): v['text'] for s in json.load(open(Q + '/node_modules/quran-json/dist/quran.json')) for v in s['verses']}
names = {s['id']: s['name'] for s in json.load(open(Q + '/node_modules/quran-json/dist/quran.json'))}
# أسماء كتبها المصدر بهمزة قطع أو بصيغة الإضافة. هذه أسماء للعرض، لا نص قرآني
names.update({78: 'النبأ', 82: 'الانفطار', 84: 'الانشقاق'})
MARKS = '\u06d6\u06d7\u06d8\u06d9\u06da\u06db\u06dc'
# «ٱلْـَٔاخِرَة» و«ٱلْءَاخِرَة» كتابتان للكلمة نفسها: الأولى رسم المصحف، والثانية ترميز تنزيل
same = lambda t: t.replace('\u0640\u0654\u064e\u0627', '\u0621\u064e\u0627')
bare = lambda t: re.sub(r'\s+', ' ', re.sub('[' + MARKS + '\u06de\u06e9\u0640\u200f\ufeff]', '', same(t))).strip()
pos = lambda t: [(len(bare(t[:m.start()]).split()), m.group()) for m in re.finditer('[' + MARKS + ']', t)]
page = {}
for p in range(582, 605):
    for l in json.load(open(f'{Q}/node_modules/quran-qcf4/pages/{p:03d}.json'))['lines']:
        for w in l['words']:
            if w.get('verse_key'): page.setdefault(w['verse_key'], p)
out, bad, issues, nm = [], [], [], 0
BASMALA = ' '.join(tanzil['1:1'].split())
assert bare(valid[0]['text']) == bare(BASMALA)
for m, v in zip(marked, valid):
    s, a = v['surah'], v['ayah']
    if s < 78: continue
    t = v['text'].replace('\ufeff', '').strip()
    if a == 1 and bare(t).startswith(bare(BASMALA)): t = ' '.join(t.split()[4:])
    tz = tanzil[f'{s}:{a}']
    if a == 1: tz = ' '.join(tz.split()[4:])
    # النسخة الثالثة تضيف ميمًا صغيرة لتمييز شكل التنوين في خطها الخاص، فنتجاهلها في المقارنة
    vt = m['data'].strip()
    if a == 1 and bare(vt).split()[1:2] == bare(BASMALA).split()[1:2]: vt = ' '.join(vt.split()[4:])
    if bare(t) != bare(tz): bad.append((s, a, 'tanzil', t, tz))
    dm = lambda x: bare(x).replace('\u06ed', '').replace('\u06e2', '')
    if dm(t) != dm(vt): bad.append((s, a, 'third', t, vt))
    if pos(t) != pos(qpc[(s, a)]): issues.append({'s': s, 'a': a, 'here': pos(t), 'other': pos(qpc[(s, a)])})
    nm += len(pos(t))
    out.append({'s': s, 'a': a, 'p': page[f'{s}:{a}'], 'l': lines[f'{s}:{a}'], 't': t})
print('آيات', len(out), 'علامات وقف', nm, 'اختلافات', len(bad))
for b in bad[:12]: print(b)
print('مواضع وقف يختلف فيها المصدران وتُعرض على المقرئ:', issues)
if bad: sys.exit('النسخ مختلفة، لا بناء')
def units(s):
    r, cur, c = [], [], 0.0
    for v in (x for x in out if x['s'] == s):
        if cur and c + v['l'] > 5.05: r.append([s, cur[0], cur[-1]]); cur, c = [], 0.0
        cur.append(v['a']); c += v['l']
    r.append([s, cur[0], cur[-1]]); return r
U = [u for s in range(78, 115) for u in units(s)]
text = '\n'.join(f"{v['s']}|{v['a']}|{v['t']}" for v in out)
sha = hashlib.sha256(text.encode()).hexdigest()
print('مقاطع', len(U), 'أطول آية', sorted(((v['l'], v['s'], v['a']) for v in out), reverse=True)[:6]); print(sha)
if '--write' in sys.argv:
    json.dump({'source': 'النص العثماني من مكتبة القرآن الشاملة (qul.tarteel.ai)، مطابق لنص مشروع تنزيل (tanzil.net). لا يُغيَّر.', 'sha256': sha, 'reviewedBy': None, 'waqfIssues': [[i['s'], i['a']] for i in issues],
      'basmala': valid[0]['text'].strip(), 'surahs': {str(s): names[s] for s in range(78, 115)}, 'units': U, 'verses': out}, open('src/data/juz30.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
