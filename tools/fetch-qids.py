#!/usr/bin/env python3
"""Resolve Wikipedia article titles (linked from the player lists) to Wikidata QIDs.

Usage: python3 fetch-qids.py RAW_DIR   -> writes RAW_DIR/qids.json {title: "Q123"}
Needs players.json, club.json (and season.json if present) from fetch.sh. Data is only read, never executed.
"""
import json, os, re, subprocess, sys, time, urllib.parse

raw = sys.argv[1]
UA = 'fener-xi-data-script/1.0 (fan project)'

def wt(f):
    p = os.path.join(raw, f)
    return json.load(open(p, encoding='utf-8'))['parse']['wikitext']['*'] if os.path.exists(p) else ''

titles = set()
players = wt('players.json')
players = players[players.find('==List of players==') + 1:]
club = wt('club.json'); season = wt('season.json')
squad = club[club.find('===Current squad==='):club.find('===Retired number')] + season[season.find('==Players'):]
for blob in (players, squad):
    for m in re.finditer(r'\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]', blob):
        t = m.group(1).strip()
        if t and ':' not in t and 'association football' not in t:
            titles.add(t)
for m in re.finditer(r'\{\{sortname\|([^}|]*)\|([^}|]*)', players, re.I):
    a, b = m.group(1).strip(), m.group(2).strip()
    if a and b and '=' not in a + b:
        titles.add(a + ' ' + b)

titles = sorted(titles)
out = {}
for i in range(0, len(titles), 50):
    batch = titles[i:i + 50]
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'pageprops', 'ppprop': 'wikibase_item', 'redirects': 1,
                                'format': 'json', 'titles': '|'.join(batch)})
    # curl, not urllib: python.org builds on macOS often lack CA certs
    res = subprocess.run(['curl', '-s', '-A', UA, 'https://en.wikipedia.org/w/api.php?' + q], capture_output=True, check=True)
    d = json.loads(res.stdout)['query']
    alias = {}
    for k in ('normalized', 'redirects'):
        for r in d.get(k, []):
            alias[r['from']] = r['to']
    bytitle = {p['title']: p.get('pageprops', {}).get('wikibase_item') for p in d['pages'].values()}
    for t in batch:
        x = t
        for _ in range(3):
            x = alias.get(x, x)
        if bytitle.get(x):
            out[t] = bytitle[x]
    time.sleep(0.3)
json.dump(out, open(os.path.join(raw, 'qids.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('titles', len(titles), 'with qid', len(out))
