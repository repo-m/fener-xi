#!/bin/sh
# Download raw source data into DIR (default ./raw), then run: python3 build-data.py DIR  (then: sh bump-version.sh)
D=${1:-raw}; mkdir -p "$D"
UA="fener-xi-data-script/1.0 (fan project)"
w(){ curl -s -A "$UA" "https://en.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&redirects=1&page=$1" -o "$D/$2"; }
w 'List_of_Fenerbah%C3%A7e_S.K._footballers' players.json
w 'List_of_Fenerbah%C3%A7e_S.K._managers' managers.json
w 'List_of_Fenerbah%C3%A7e_S.K._presidents' presidents.json
curl -s -A "$UA" -G 'https://query.wikidata.org/sparql' --data-urlencode 'format=json' --data-urlencode 'query=SELECT DISTINCT ?p ?pLabel ?s ?e WHERE { ?p wdt:P106 wd:Q937857 ; p:P54 ?st . ?st ps:P54 wd:Q6601875 . OPTIONAL{?st pq:P580 ?s} OPTIONAL{?st pq:P582 ?e} SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en" } }' -o "$D/wd.json"
# current squad + season article (squad join years), then Wikidata QIDs for the linked player pages
w 'Fenerbah%C3%A7e_S.K._(football)' club.json
w '2026%E2%80%9327_Fenerbah%C3%A7e_S.K._season' season.json
python3 "$(dirname "$0")/fetch-qids.py" "$D"
python3 "$(dirname "$0")/fetch-positions.py" "$D"
