'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const X = require('./xi.js');
const { PLAYERS, COACHES, PRESIDENTS } = require('./players.js');

test('every formation has 11 slots, 1 GK, inside the pitch', () => {
  for (const k of Object.keys(X.FORMATIONS)) {
    const s = X.slotsFor(k);
    assert.equal(s.length, 11, k);
    assert.equal(s.filter((v) => v.pos === 'GK').length, 1, k);
    assert.ok(s.every((v) => v.x >= 0 && v.x <= 100 && v.y >= 0 && v.y <= 100), k);
  }
  assert.equal(X.slotsFor('4-4-2').filter((v) => v.pos === 'DEF').length, 4);
  assert.equal(X.slotsFor('3-5-2').filter((v) => v.pos === 'MID').length, 5);
});

test('player data is unique and well formed', () => {
  const ids = new Set(PLAYERS.map((p) => p.id));
  assert.equal(ids.size, PLAYERS.length);
  assert.ok(PLAYERS.every((p) => p.name && !/^Q\d+$/.test(p.name) && typeof p.era === 'string' && (X.POS_LABEL[p.pos] || p.pos === 'ANY')));
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) assert.ok(PLAYERS.filter((p) => p.pos === pos).length >= 10);
  assert.ok(PLAYERS.length > 400);
  assert.ok(PLAYERS.some((p) => p.pos === 'ANY'));
  assert.ok(PLAYERS.filter((p) => p.pos === 'ANY').length < 150, 'most Wikidata players should have a position');
  const kim = PLAYERS.find((p) => p.id === 'kim-min-jae');
  assert.ok(kim && kim.name === 'Kim Min-jae' && kim.pos === 'DEF' && kim.era === '2021–2022');
});

test('ids are unique across players, coaches and presidents; lists are non-empty', () => {
  assert.ok(COACHES.length > 20 && PRESIDENTS.length > 10);
  const all = [].concat(PLAYERS, COACHES, PRESIDENTS).map((p) => p.id);
  assert.equal(new Set(all).size, all.length);
  assert.ok(COACHES.concat(PRESIDENTS).every((p) => p.name && p.era));
});

test('famous players look right', () => {
  const by = (id) => PLAYERS.find((p) => p.id === id);
  assert.equal(by('volkan').pos, 'GK');
  assert.equal(by('rustu').pos, 'GK');
  assert.equal(by('lefter').pos, 'FWD');
  assert.equal(by('alex').pos, 'MID');
  assert.match(by('volkan').era, /^2002/);
  assert.match(by('lefter').era, /^1947/);
});

test('every id of the first (hand-written) version still exists', () => {
  const old = 'rustu volkan livakovic lugano roberto-carlos gokhan-gonul hasan-ali umit-ozat bruno-alves kjaer kadlec caner soyuncu ferdi osayi alex emre topal selcuk aurelio oguz ridvan baroni meireles diego josef valbuena ozan-tufan mert-hakan fred yuksek szymanski tadic lefter can-bartu zeki-riza cemil aykut tuncay semih deivid anelka sow kuyt emenike van-persie nani dzeko en-nesyri talisca'.split(' ');
  const ids = new Set(PLAYERS.map((p) => p.id));
  for (const id of old) assert.ok(ids.has(id), id);
});

test('place enforces uniqueness and allows re-pick of same slot', () => {
  let xi = X.emptyXI('4-4-2');
  xi = X.place(xi, 0, 'alex');
  assert.equal(X.place(xi, 1, 'alex'), null);
  assert.deepEqual(X.place(xi, 0, 'alex'), xi);
  assert.equal(X.place(xi, 0, 'emre')[0], 'emre');
  assert.equal(X.place(xi, 0, null)[0], null);
  assert.equal(X.place(xi, 11, 'x'), null);
});

test('switchFormation keeps players by position group', () => {
  let xi = X.emptyXI('4-4-2');
  xi[0] = 'sow'; xi[1] = 'kuyt'; xi[2] = 'alex'; xi[10] = 'lugano'; xi[6] = 'volkan';
  const slots = X.slotsFor('4-3-3');
  // 4-4-2 order: FWD,FWD,MID*4,DEF*4,GK
  xi = X.emptyXI('4-4-2');
  xi[0] = 'sow'; xi[1] = 'kuyt'; xi[2] = 'alex'; xi[6] = 'lugano'; xi[10] = 'volkan';
  const out = X.switchFormation(xi, '4-4-2', '4-3-3');
  assert.equal(out.length, 11);
  assert.equal(out[slots.findIndex((s) => s.pos === 'GK')], 'volkan');
  assert.equal(out.filter((v) => v === 'sow' || v === 'kuyt').length, 2);
  assert.equal(new Set(out.filter(Boolean)).size, out.filter(Boolean).length);
});

test('encode/decode round trip', () => {
  const ids = PLAYERS.map((p) => p.id);
  const xi = X.emptyXI('4-2-3-1');
  xi[0] = 'dzeko'; xi[10] = 'volkan';
  const state = { formation: '4-2-3-1', xi, name: "Babamın 11'i & ğüşiö", coach: null, president: null };
  const back = X.decode('#' + X.encode(state), ids);
  assert.deepEqual(back, state);
});

test('encode/decode with coach and president', () => {
  const ids = PLAYERS.map((p) => p.id);
  const extra = { coaches: COACHES.map((c) => c.id), presidents: PRESIDENTS.map((c) => c.id) };
  const state = { formation: '4-4-2', xi: X.emptyXI('4-4-2'), name: 'x', coach: COACHES[0].id, president: PRESIDENTS[0].id };
  assert.deepEqual(X.decode(X.encode(state), ids, extra), state);
  assert.deepEqual(X.decode(X.encode(Object.assign({}, state, { coach: null })), ids, extra).coach, null);
  // unknown coach/president ids are ignored, link still valid
  const bad = X.decode('f=4-4-2&p=' + Array(11).fill('-').join(',') + '&c=nobody&b=nobody', ids, extra);
  assert.equal(bad.coach, null); assert.equal(bad.president, null);
});

test('old-format links (no coach/president) still decode', () => {
  const ids = PLAYERS.map((p) => p.id);
  const extra = { coaches: COACHES.map((c) => c.id), presidents: PRESIDENTS.map((c) => c.id) };
  const old = '#f=4-3-3&p=alex,volkan,lefter,-,-,-,-,-,-,-,-&n=Babam';
  const r = X.decode(old, ids, extra);
  assert.equal(r.formation, '4-3-3');
  assert.deepEqual(r.xi.slice(0, 3), ['alex', 'volkan', 'lefter']);
  assert.equal(r.name, 'Babam');
  assert.equal(r.coach, null); assert.equal(r.president, null);
});

test('decode rejects bad input', () => {
  const ids = PLAYERS.map((p) => p.id);
  assert.equal(X.decode('', ids), null);
  assert.equal(X.decode('#f=9-9-9&p=' + Array(11).fill('-').join(','), ids), null);
  assert.equal(X.decode('#f=4-4-2&p=a,b', ids), null);
  assert.equal(X.decode('#f=4-4-2&p=nobody,' + Array(10).fill('-').join(','), ids), null);
  assert.equal(X.decode('#f=4-4-2&p=alex,alex,' + Array(9).fill('-').join(','), ids), null);
});

test('titleFor and cleanName', () => {
  assert.equal(X.titleFor("Babam"), "Babam · Tüm Zamanların Fenerbahçe 11'i");
  assert.equal(X.titleFor('  '), "Tüm Zamanların Fenerbahçe 11'i");
  assert.equal(X.cleanName('a'.repeat(100)).length, 40);
});

test('current squad is present with real positions and a badge flag', () => {
  const by = (id) => PLAYERS.find((p) => p.id === id);
  const cur = PLAYERS.filter((p) => p.cur);
  assert.ok(cur.length >= 25, 'current squad size ' + cur.length);
  assert.ok(cur.every((p) => ['GK', 'DEF', 'MID', 'FWD'].includes(p.pos) && /günümüz$/.test(p.era)));
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) assert.ok(cur.some((p) => p.pos === pos), pos);
  assert.equal(by('milan-skriniar').pos, 'DEF');
  assert.equal(by('romelu-lukaku').pos, 'FWD');
  assert.equal(by('n-golo-kante').pos, 'MID');
  assert.equal(by('tarik-cetin').pos, 'GK');
  assert.ok(by('milan-skriniar').cur && by('yuksek').cur && by('mert-hakan').cur);
  assert.ok(!by('volkan').cur);
  // coach and president of the current season
  assert.ok(COACHES.some((c) => c.id === 'td-emre-belozoglu' && /günümüz/.test(c.era)));
  assert.ok(PRESIDENTS.some((c) => c.id === 'bs-aziz-yildirim' && /günümüz/.test(c.era)));
});

test('no duplicate ids or duplicate normalised names', () => {
  const fold = (s) => s.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  assert.equal(new Set(PLAYERS.map((p) => p.id)).size, PLAYERS.length);
  assert.equal(new Set(PLAYERS.map((p) => fold(p.name))).size, PLAYERS.length);
});

test('index.html: local assets carry one shared ?v= cache-busting version', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, 'index.html'), 'utf8');
  const vs = [...html.matchAll(/(?:style\.css|players\.js|xi\.js|app\.js)\?v=([\w.-]+)/g)].map((m) => m[1]);
  assert.equal(vs.length, 4);
  assert.equal(new Set(vs).size, 1);
});

test('eraSpan reads ranges, decades, open spells and empty eras', () => {
  assert.deepEqual(X.eraSpan('2004–2012'), { start: 2004, end: 2012 });
  assert.deepEqual(X.eraSpan('1947–1964'), { start: 1947, end: 1964 });
  assert.deepEqual(X.eraSpan("1990'lar"), { start: 1990, end: 1999 });
  assert.deepEqual(X.eraSpan('2026–günümüz'), { start: 2026, end: Infinity });
  assert.deepEqual(X.eraSpan('1990–1995, 2000–2003'), { start: 1990, end: 2003 });
  assert.deepEqual(X.eraSpan('1910'), { start: 1910, end: 1910 });
  assert.equal(X.eraSpan(''), null);
  assert.equal(X.eraSpan(undefined), null);
});

test('comparePlayers: current squad first, then newest era, then name, undated last', () => {
  const P = (name, era, cur) => ({ name, era, cur: !!cur });
  const list = [
    P('Zeki', '1947–1964'),
    P('Ahmet', '2004–2012'),
    P('Nihat', '2026–günümüz', 1),
    P('Bora', '1990\'lar'),
    P('Cem', ''),
    P('Ali', '2004–2012'),
    P('Berk', '2004–2008'),
    P('Yusuf', '2026–günümüz', 1),
    P('Aziz', '1947–1964'),
  ];
  const names = list.slice().sort(X.comparePlayers).map((p) => p.name);
  assert.deepEqual(names, ['Nihat', 'Yusuf', 'Ahmet', 'Ali', 'Berk', 'Bora', 'Aziz', 'Zeki', 'Cem']);
  assert.ok(X.comparePlayers(P('A', '2004–2012'), P('A', '2004–2012')) === 0);
});
