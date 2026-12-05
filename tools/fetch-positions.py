#!/usr/bin/env python3
"""Find playing positions (and Fenerbahce years) for Wikidata players.

Usage: python3 fetch-positions.py RAW_DIR  -> writes RAW_DIR/positions.json {qid: {"pos","from","to","via"}}
Needs wd.json from fetch.sh. Order: Wikidata P413, else enwiki infobox `position`, else trwiki `mevki`.
Results are cached: QIDs already in positions.json are not fetched again. Data is only read, never executed.
"""
import json, os, re, subprocess, sys, time, urllib.parse

raw = sys.argv[1]
UA = 'fener-xi-data-script/1.0 (fan project)'
out_path = os.path.join(raw, 'positions.json')
cache = json.load(open(out_path, encoding='utf-8')) if os.path.exists(out_path) else {}

def api(host, params):
    url = 'https://%s/w/api.php?%s' % (host, urllib.parse.urlencode(dict(params, format='json')))
    for _ in range(8):
        res = subprocess.run(['curl', '-s', '-A', UA, url], capture_output=True, check=True)  # curl: python CA certs may be broken
        time.sleep(1)
        try:
            return json.loads(res.stdout)
        except ValueError:  # rate limited (429, plain text): back off and retry
            time.sleep(30)
    raise SystemExit('giving up on ' + url[:120])

def chunks(l, n):
    for i in range(0, len(l), n):
        yield l[i:i + n]

def map_pos(s):
    s = s.lower()
    for k, v in [('goalkeeper', 'GK'), ('keeper', 'GK'), ('kaleci', 'GK'), ('forward', 'FWD'), ('striker', 'FWD'), ('forvet', 'FWD'),
                 ('defensive midfield', 'MID'), ('attacking midfield', 'MID'), ('midfield', 'MID'), ('orta saha', 'MID'),
                 ('winger', 'MID'), ('wing', 'MID'), ('defen', 'DEF'), ('back', 'DEF'), ('sweeper', 'DEF'), ('libero', 'DEF'),
                 ('stopper', 'DEF'), ('defans', 'DEF'), ('bek', 'DEF')]:
        if k in s:
            return v
    return None

def first_pos(wikitext, field):
    m = re.search(r'\|\s*%s\s*=\s*(.*?)(?=\n\s*\||\n\}\}|$)' % field, wikitext, re.S | re.I)
    if not m:
        return None
    v = re.sub(r'<ref[^>]*/>|<ref.*?</ref>|<!--.*?-->', '', m.group(1), flags=re.S)
    v = re.sub(r'\{\{(?:[Ff]lat ?list|[Pp]lainlist|[Uu]bl|[Cc]ollapsible list)\s*\|', '', v)
    v = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', v)
    # first listed position only
    for part in re.split(r'[\n,/;|]|<br\s*/?>|\*|\bor\b|\band\b', v):
        r = map_pos(part)
        if r:
            return r
    return None

def fenerbahce_years(wikitext):
    best = None
    for m in re.finditer(r'\|\s*clubs(\d+)\s*=\s*(.*)', wikitext):
        if not re.search(r'Fenerbah', m.group(2)):
            continue
        y = re.search(r'\|\s*years%s\s*=\s*([^\n|]*)' % m.group(1), wikitext)
        if not y:
            continue
        c = y.group(1).replace('&ndash;', '-').replace('–', '-').replace('—', '-')
        ys = [int(x) for x in re.findall(r'\b(19\d\d|20\d\d)\b', c)]
        if not ys:
            continue
        span = (min(ys), None if re.search(r'-\s*$|present', c.strip()) or len(ys) == 1 and '-' in c else max(ys))
        if len(ys) == 1 and '-' not in c:
            span = (ys[0], ys[0])
        best = span if not best else (min(best[0], span[0]), None if None in (best[1], span[1]) else max(best[1], span[1]))
    return best

wd = json.load(open(os.path.join(raw, 'wd.json'), encoding='utf-8'))['results']['bindings']
qids = sorted({b['p']['value'].rsplit('/', 1)[-1] for b in wd} - set(cache))
print('to fetch', len(qids), 'cached', len(cache))

ent = {}
for ch in chunks(qids, 50):
    d = api('www.wikidata.org', {'action': 'wbgetentities', 'ids': '|'.join(ch), 'props': 'claims|sitelinks', 'sitefilter': 'enwiki|trwiki'})
    ent.update(d.get('entities', {}))
p413 = {q: [c['mainsnak']['datavalue']['value']['id'] for c in e.get('claims', {}).get('P413', [])
            if c.get('mainsnak', {}).get('datavalue')] for q, e in ent.items()}
ids = sorted({x for v in p413.values() for x in v})
label = {}
for ch in chunks(ids, 50):
    d = api('www.wikidata.org', {'action': 'wbgetentities', 'ids': '|'.join(ch), 'props': 'labels', 'languages': 'en'})
    for q, e in d.get('entities', {}).items():
        label[q] = e.get('labels', {}).get('en', {}).get('value', '')

res = {q: {'pos': None, 'from': None, 'to': None, 'via': None} for q in qids}
for q in qids:
    for x in p413.get(q, []):
        r = map_pos(label.get(x, ''))
        if r:
            res[q].update(pos=r, via='P413'); break

# infobox text: enwiki for everyone (years too), trwiki as position fallback
for wiki, host, field in (('enwiki', 'en.wikipedia.org', 'position'), ('trwiki', 'tr.wikipedia.org', 'mevki')):
    todo = {}
    for q in qids:
        t = ent.get(q, {}).get('sitelinks', {}).get(wiki, {}).get('title')
        if t and (wiki == 'enwiki' or not res[q]['pos']):
            todo[t] = q
    titles = sorted(todo)
    for ch in chunks(titles, 20):
        d = api(host, {'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': 1, 'titles': '|'.join(ch)})['query']
        alias = {}
        for k in ('normalized', 'redirects'):
            for r in d.get(k, []):
                alias[r['from']] = r['to']
        text = {}
        for p in d['pages'].values():
            try:
                text[p['title']] = p['revisions'][0]['slots']['main']['*']
            except (KeyError, IndexError):
                pass
        for t in ch:
            x = t
            for _ in range(3):
                x = alias.get(x, x)
            w = text.get(x)
            if not w:
                continue
            q = todo[t]
            if not res[q]['pos']:
                r = first_pos(w, field)
                if r:
                    res[q].update(pos=r, via=wiki)
            if wiki == 'enwiki':
                y = fenerbahce_years(w)
                if y:
                    res[q].update({'from': y[0], 'to': y[1]})
    print(wiki, 'articles', len(titles))

cache.update(res)
json.dump(cache, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
print('positions found', sum(1 for v in cache.values() if v['pos']), 'of', len(cache))
