#!/usr/bin/env python3
"""Regenerate ../players.js from Wikipedia + Wikidata raw downloads.

Usage: python3 build-data.py RAW_DIR   (RAW_DIR holds players.json managers.json presidents.json wd.json
club.json season.json qids.json, see fetch.sh). Data: Wikipedia (CC BY-SA 4.0), Wikidata (CC0).
"""
import json, re, sys, unicodedata, os

raw = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
load = lambda f: json.load(open(os.path.join(raw, f), encoding='utf-8'))
wt = lambda f: load(f)['parse']['wikitext']['*']

def fold(s):
    s = s.lower().replace('ı', 'i').replace('ø', 'o').replace('đ', 'd').replace('ł', 'l')
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def slug(s):
    return fold(s).replace(' ', '-')

def clean(s):
    s = re.sub(r'<ref[^>]*/>|<ref.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'<[^>]+>', '', s)
    s = re.sub(r"'''?", '', s)
    s = re.sub(r'\{\{(?:nowrap|small)\|(.*?)\}\}', r'\1', s)
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s)
    return re.sub(r'\s+', ' ', s).strip()

def person(cell):
    m = re.search(r'\{\{sortname\|([^}]*)\}\}', cell, re.I)
    if m:
        ps = m.group(1).split('|')
        if not ps[0].strip():
            return clean(ps[1])
        return clean(' '.join(x for x in ps[:2] if x.strip() and '=' not in x))
    return clean(cell)

POS = [('goalkeeper', 'GK'), ('defender', 'DEF'), ('wingback', 'DEF'), ('defensive midfielder', 'MID'),
       ('attacking midfielder', 'MID'), ('midfielder', 'MID'), ('winger', 'MID'),
       ('forward', 'FWD'), ('striker', 'FWD')]
def pos_of(cell):
    c = clean(cell).lower()
    for k, v in POS:
        if k in c:
            return v
    return None

def years(cell):
    c = clean(cell.replace('&ndash;', '-').replace('–', '-').replace('—', '-'))
    ys = [int(y) for y in re.findall(r'\b(19\d\d|20\d\d)\b', c)]
    if not ys:
        return None, None
    present = bool(re.search(r'present|-\s*$', c))
    return min(ys), (None if present else max(ys))

# ---- Wikipedia title -> Wikidata QID (qids.json from fetch-qids.py; optional)
QIDS = load('qids.json') if os.path.exists(os.path.join(raw, 'qids.json')) else {}
def qid_of(cell):
    m = re.search(r'\[\[([^\]|#]+)', cell)
    if m:
        return QIDS.get(m.group(1).strip())
    m = re.search(r'\{\{sortname\|([^}|]*)\|([^}|]*)', cell, re.I)
    return QIDS.get((m.group(1).strip() + ' ' + m.group(2).strip())) if m else None

# ---- positions/years for Wikidata players (positions.json from fetch-positions.py; optional)
POSD = load('positions.json') if os.path.exists(os.path.join(raw, 'positions.json')) else {}

# ---- main players
t = wt('players.json')
t = t[t.index('==List of players=='):]
players, skipped = [], []
for r in t.split('\n|-')[1:]:
    r = re.sub(r'<!--.*?-->', '', r, flags=re.S)
    r = re.sub(r'\{\{sortname\|[^}]*\}\}', lambda m: m.group(0).replace('||', '\x01'), r, flags=re.I)
    cells = [x for x in re.split(r'\n\|(?!\})|\|\|', '\n' + r.strip('\n')) if x.strip()]
    cells = [re.sub(r'^\s*(align="?left"?\s*\|)?\s*', '', c, count=1) for c in cells]
    cells = [c.replace('\x01', '||') for c in cells if c.strip()]
    if len(cells) < 4:
        continue
    name = person(cells[0]); pos = pos_of(cells[2]); a, b = years(cells[3])
    if not name or not pos or not a:
        skipped.append((name, cells[2:4])); continue
    players.append({'name': name, 'pos': pos, 'from': a, 'to': b, 'src': 'wp', 'qid': qid_of(cells[0])})
main_n = len(players)

# ---- wikidata extras
seen = {fold(p['name']) for p in players}
seen_q = {p['qid'] for p in players if p['qid']}
merged_dups = 0
extra = {}
for bnd in load('wd.json')['results']['bindings']:
    lab = bnd['pLabel']['value']
    if re.fullmatch(r'Q\d+', lab):
        continue
    qid = bnd['p']['value'].rsplit('/', 1)[-1]
    k = fold(lab)
    if not k or k in seen:
        continue
    if qid in seen_q:  # same person already in the Wikipedia list under another spelling
        merged_dups += 1 if k not in extra else 0
        extra.setdefault(k, None)
        continue
    e = extra.get(k)
    if e is None and k in extra:
        continue
    e = extra.setdefault(k, {'name': lab, 'pos': (POSD.get(qid) or {}).get('pos') or 'ANY', 'from': None, 'to': None, 'src': 'wd', 'qid': qid})
    yr = lambda k: (re.match(r'-?(\d{4})-', bnd[k]['value']) or [None, None])[1] if k in bnd else None
    if yr('s') and not e['from']:
        e['from'] = int(yr('s'))
        if yr('e'):
            e['to'] = int(yr('e'))
extra = {k: v for k, v in extra.items() if v}
# years from the enwiki infobox fill gaps where Wikidata has no start date
for v in extra.values():
    d = POSD.get(v['qid']) or {}
    if not v['from'] and d.get('from'):
        v['from'], v['to'] = d['from'], d.get('to')
# one entry per QID inside Wikidata too (same person under two labels)
byq = {}
for k, v in list(extra.items()):
    if v['qid'] in byq:
        del extra[k]; merged_dups += 1
    else:
        byq[v['qid']] = k

# ---- current squad (club article "Current squad"; join years from the season article)
def squad_players():
    club = wt('club.json')
    sec = club[club.index('===Current squad==='):club.index('===Out on loan===')]
    rows = []
    for m in re.finditer(r'\{\{\s*[Ff]s player\|(.*?)\}\}', sec):
        a = m.group(1)
        pos = re.search(r'pos=(\w+)', a); nm = re.search(r'name=\s*(\[\[[^\]]*\]\]|[^|}]*)', a); no = re.search(r'no=\s*(\d+)', a)
        if not (pos and nm): continue
        link = re.match(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', nm.group(1).strip())
        title, disp = (link.group(1), link.group(2) or link.group(1)) if link else (None, nm.group(1).strip())
        rows.append({'name': re.sub(r'\s*\(.*?\)$', '', disp) if not link else disp, 'title': title,
                     'pos': {'GK': 'GK', 'DF': 'DEF', 'MF': 'MID', 'FW': 'FWD'}[pos.group(1)], 'no': no.group(1) if no else None})
    since = {}
    if os.path.exists(os.path.join(raw, 'season.json')):
        for m in re.finditer(r'\{\{fb si player\b[^\n]*', wt('season.json')):
            a = m.group(0)
            t = re.search(r'\|\s*p=[\'\s]*\[\[([^\]|]+)', a); y = re.search(r'\|\s*s=\s*(\d{4})', a)
            if t and y: since[t.group(1).strip()] = int(y.group(1))
    return rows, since
squad, since = squad_players()
cur_up = cur_new = 0
by_q = {p['qid']: p for p in players + list(extra.values()) if p.get('qid')}
by_f = {fold(p['name']): p for p in players + list(extra.values())}
for r in squad:
    q = QIDS.get(r['title']) if r['title'] else None
    ex = (by_q.get(q) if q else None) or by_f.get(fold(r['name'])) or (by_f.get(fold(r['title'])) if r['title'] else None)
    y = since.get(r['title']) or since.get(r['name'])
    if not y: print('WARN no join year (season article) for', r['name'])
    if ex:
        if ex['pos'] == 'ANY': ex['pos'] = r['pos']
        ex['cur'] = True
        if ex['src'] == 'wd':  # Wikidata spans can be old loans/returns: trust the squad join year
            ex['from'] = y or ex['from']
            if fold(r['name']) == fold(ex['name']): ex['name'] = r['name']  # accents as on Wikipedia
        else:
            ex['from'] = min(x for x in (ex['from'], y) if x) if (ex['from'] or y) else None
        ex['to'] = None
        cur_up += 1
    else:
        players.append({'name': r['name'], 'pos': r['pos'], 'from': y, 'to': None, 'src': 'cur', 'qid': q, 'cur': True})
        cur_new += 1
players += sorted(extra.values(), key=lambda p: p['name'])

# players of the first (hand-written) version that the sources lack: keep so old share links decode
for nm in ['Youssef En-Nesyri']:
    if fold(nm) not in {fold(p['name']) for p in players}:
        players.append({'name': nm, 'pos': 'ANY', 'from': None, 'to': None, 'src': 'wd'})
# ids: keep old ids stable
OLD = {'Rüştü Reçber': 'rustu', 'Volkan Demirel': 'volkan', 'Dominik Livaković': 'livakovic', 'Diego Lugano': 'lugano',
 'Roberto Carlos': 'roberto-carlos', 'Gökhan Gönül': 'gokhan-gonul', 'Hasan Ali Kaldırım': 'hasan-ali',
 'Ümit Özat': 'umit-ozat', 'Bruno Alves': 'bruno-alves', 'Simon Kjær': 'kjaer', 'Michal Kadlec': 'kadlec',
 'Caner Erkin': 'caner', 'Çağlar Söyüncü': 'soyuncu', 'Ferdi Kadıoğlu': 'ferdi', 'Bright Osayi-Samuel': 'osayi',
 'Alex de Souza': 'alex', 'Alex': 'alex', 'Alexsandro de Souza': 'alex', 'Diego Ribas da Cunha': 'diego', 'Deivid de Souza': 'deivid', 'Emre Belözoğlu': 'emre', 'Mehmet Topal': 'topal', 'Selçuk Şahin': 'selcuk',
 'Mehmet Aurélio': 'aurelio', 'Oğuz Çetin': 'oguz', 'Rıdvan Dilmen': 'ridvan', 'Cristian Baroni': 'baroni',
 'Raul Meireles': 'meireles', 'Diego Ribas': 'diego', 'Diego': 'diego', 'Josef de Souza': 'josef', 'Josef': 'josef',
 'Mathieu Valbuena': 'valbuena', 'Ozan Tufan': 'ozan-tufan', 'Mert Hakan Yandaş': 'mert-hakan', 'Fred': 'fred',
 'İsmail Yüksek': 'yuksek', 'Sebastian Szymański': 'szymanski', 'Dušan Tadić': 'tadic',
 'Lefter Küçükandonyadis': 'lefter', 'Can Bartu': 'can-bartu', 'Zeki Rıza Sporel': 'zeki-riza',
 'Cemil Turan': 'cemil', 'Aykut Kocaman': 'aykut', 'Tuncay Şanlı': 'tuncay', 'Tuncay': 'tuncay',
 'Semih Şentürk': 'semih', 'Deivid': 'deivid', 'Nicolas Anelka': 'anelka', 'Moussa Sow': 'sow', 'Dirk Kuyt': 'kuyt',
 'Emmanuel Emenike': 'emenike', 'Robin van Persie': 'van-persie', 'Nani': 'nani', 'Edin Džeko': 'dzeko',
 'Youssef En-Nesyri': 'en-nesyri', 'Anderson Talisca': 'talisca', 'Talisca': 'talisca'}
OLD_FOLD = {fold(k): v for k, v in OLD.items()}
used = set(); out = []
for p in players:
    base = OLD_FOLD.get(fold(p['name'])) or slug(p['name'])
    i, pid = 2, base
    while pid in used:
        pid = base + '-' + str(i); i += 1
    used.add(pid); p['id'] = pid; out.append(p)
players = out

def era(p):
    if not p['from']: return ''
    if p['to'] is None: return str(p['from']) if p['src'] == 'wd' and not p.get('cur') else f"{p['from']}–günümüz"
    return str(p['from']) if p['to'] == p['from'] else f"{p['from']}–{p['to']}"

# ---- managers
mg = []
for r in wt('managers.json').split('==Managers==')[1].split('\n|-')[1:]:
    if 'Interim management' in r:
        continue
    m = re.search(r'\|\s*(\d+)\s*\|\|?\s*\{\{flagicon\|[^}]*\}\}\s*(.*?)\s*(?:\|\||\n\|)\s*(.*?)\n?\{\{WDL', r, re.S)
    if not m:
        continue
    nm = clean(re.sub(r"''\(.*?\)''", '', m.group(2)))
    ys = [int(y) for y in re.findall(r'\b(1[89]\d\d|20\d\d)\b', m.group(3))]
    if not nm or not ys: continue
    pres = 'present' in m.group(3)
    mg.append({'name': nm, 'from': ys[0], 'to': None if pres else ys[-1]})
# merge repeat tenures of same person into one entry (first start .. last end), keep first position
merged = {}
for m in mg:
    k = fold(m['name'])
    if k in merged:
        merged[k]['spans'].append((m['from'], m['to']))
    else:
        merged[k] = {'name': m['name'], 'spans': [(m['from'], m['to'])]}
def span_era(spans):
    return ', '.join((str(a) if a == b else f"{a}–{b if b else 'günümüz'}") for a, b in spans)
coaches = [{'id': 'td-' + slug(v['name']), 'name': v['name'], 'era': span_era(v['spans'])} for v in merged.values()]

# ---- presidents
pr = []
pt = wt('presidents.json').split('{|')[1]
for r in pt.split('\n|-')[1:]:
    m = re.search(r'!\s*scope="?row"?\s*\|?\s*(.+?)\n\|\s*(?:align="?left"?\s*\|)?\s*(\d{4})?\s*\n\|\s*(?:align="?left"?\s*\|)?\s*(\d{4})?', r)
    if not m: continue
    nm = clean(m.group(1))
    a = int(m.group(2)) if m.group(2) else None; b = int(m.group(3)) if m.group(3) else None
    if not nm: continue
    pr.append({'name': nm, 'from': a, 'to': b})
mp = {}
for p in pr:
    k = fold(p['name'])
    mp.setdefault(k, {'name': p['name'], 'spans': []})['spans'].append((p['from'], p['to']))
def span_era2(spans):
    out = []
    for a, b in spans:
        if a is None: out.append('?'); continue
        out.append(str(a) if a == b else f"{a}–{b if b else 'günümüz'}")
    return ', '.join(out)
presidents = [{'id': 'bs-' + slug(v['name']), 'name': v['name'], 'era': span_era2(v['spans']).replace('?', '')} for v in mp.values()]

js = lambda s: json.dumps(s, ensure_ascii=False)
L = []
L.append("'use strict';")
L.append("// Data derived from Wikipedia (CC BY-SA 4.0) and Wikidata (CC0). GENERATED by tools/build-data.py, do not edit by hand.")
L.append("// Sources:")
L.append("//   https://en.wikipedia.org/wiki/List_of_Fenerbah%C3%A7e_S.K._footballers")
L.append("//   https://en.wikipedia.org/wiki/List_of_Fenerbah%C3%A7e_S.K._managers")
L.append("//   https://en.wikipedia.org/wiki/List_of_Fenerbah%C3%A7e_S.K._presidents")
L.append("//   https://en.wikipedia.org/wiki/Fenerbah%C3%A7e_S.K._(football) and the 2026%E2%80%9327 season article (current squad)")
L.append("//   https://www.wikidata.org/wiki/Q6601875 (club item; players via P54, occupation P106=Q937857)")
L.append("// License: https://creativecommons.org/licenses/by-sa/4.0/ (Wikipedia text), https://creativecommons.org/publicdomain/zero/1.0/ (Wikidata)")
L.append("// Format: [id, name, era, pos, cur?]; pos is GK/DEF/MID/FWD or ANY (position unknown); cur=1: in the current first-team squad.")
L.append("(function (global) {")
L.append("  const P = (r) => ({ id: r[0], name: r[1], era: r[2], pos: r[3], cur: !!r[4] });")
L.append("  const PLAYERS = [")
for p in players:
    L.append("    " + js([p['id'], p['name'], era(p), p['pos']] + ([1] if p.get('cur') else [])) + ",")
L.append("  ].map(P);")
L.append("  // Teknik direktörler (full-time managers; interim ones left out) and başkanlar.")
L.append("  const COACHES = [")
for c in coaches: L.append("    " + js([c['id'], c['name'], c['era'], 'COACH']) + ",")
L.append("  ].map(P);")
L.append("  const PRESIDENTS = [")
for c in presidents: L.append("    " + js([c['id'], c['name'], c['era'], 'PRES']) + ",")
L.append("  ].map(P);")
L.append("  const api = { PLAYERS, COACHES, PRESIDENTS };")
L.append("  if (typeof module !== 'undefined' && module.exports) module.exports = api;")
L.append("  if (global) { global.FX_PLAYERS = PLAYERS; global.FX_COACHES = COACHES; global.FX_PRESIDENTS = PRESIDENTS; }")
L.append("})(typeof window !== 'undefined' ? window : undefined);")
open(os.path.join(here, '..', 'players.js'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('current squad: upgraded/existing', cur_up, 'new', cur_new, '| cross-source duplicates dropped', merged_dups)
print('main', main_n, 'extra', len(extra), 'coaches', len(coaches), 'presidents', len(presidents), 'skipped', len(skipped))
for s in skipped: print('SKIP', s)
