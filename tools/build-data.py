#!/usr/bin/env python3
"""Regenerate ../players.js from Wikipedia + Wikidata raw downloads.

Usage: python3 build-data.py RAW_DIR   (RAW_DIR holds players.json managers.json presidents.json wd.json,
see fetch.sh). Data: Wikipedia (CC BY-SA 4.0), Wikidata (CC0).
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
    players.append({'name': name, 'pos': pos, 'from': a, 'to': b, 'src': 'wp'})
main_n = len(players)

# ---- wikidata extras
seen = {fold(p['name']) for p in players}
extra = {}
for bnd in load('wd.json')['results']['bindings']:
    lab = bnd['pLabel']['value']
    if re.fullmatch(r'Q\d+', lab):
        continue
    k = fold(lab)
    if not k or k in seen:
        continue
    e = extra.setdefault(k, {'name': lab, 'pos': 'ANY', 'from': None, 'to': None, 'src': 'wd'})
    yr = lambda k: (re.match(r'-?(\d{4})-', bnd[k]['value']) or [None, None])[1] if k in bnd else None
    if yr('s') and not e['from']:
        e['from'] = int(yr('s'))
        if yr('e'):
            e['to'] = int(yr('e'))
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
    if p['to'] is None: return str(p['from']) if p['src'] == 'wd' else f"{p['from']}–günümüz"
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
L.append("//   https://www.wikidata.org/wiki/Q6601875 (club item; players via P54, occupation P106=Q937857)")
L.append("// License: https://creativecommons.org/licenses/by-sa/4.0/ (Wikipedia text), https://creativecommons.org/publicdomain/zero/1.0/ (Wikidata)")
L.append("// Format: [id, name, era, pos]; pos is GK/DEF/MID/FWD or ANY (position unknown, from Wikidata).")
L.append("(function (global) {")
L.append("  const P = (r) => ({ id: r[0], name: r[1], era: r[2], pos: r[3] });")
L.append("  const PLAYERS = [")
for p in players:
    L.append("    " + js([p['id'], p['name'], era(p), p['pos']]) + ",")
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
print('main', main_n, 'extra', len(extra), 'coaches', len(coaches), 'presidents', len(presidents), 'skipped', len(skipped))
for s in skipped: print('SKIP', s)
