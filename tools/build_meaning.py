"""معاني آيات جزء عمّ من «التفسير الميسر»، تُنقل كما هي. الآيات التي شرحها المصدر معًا تبقى مجموعة واحدة."""
import json, sys
out = []
for s in range(78, 115):
    d = json.load(open(f'{sys.argv[1]}/{s}.json')); d = d if isinstance(d, list) else d['ayahs']
    for i, x in enumerate(d):
        t = x['text'].split('[التفسير]')[-1].strip()
        if out and out[-1][0] == s and out[-1][3] == t: out[-1][2] = i + 1
        else: out.append([s, i + 1, i + 1, t])
json.dump(out, open('src/data/meaning30.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print(len(out), sum(len(x[3]) for x in out), max(len(x[3]) for x in out), [x for x in out if '[' in x[3] or '•' in x[3] or '\n' in x[3]][:3])
