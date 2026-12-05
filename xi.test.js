'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const X = require('./xi.js');
const { PLAYERS } = require('./players.js');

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
  assert.ok(PLAYERS.every((p) => p.name && p.era && X.POS_LABEL[p.pos]));
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) assert.ok(PLAYERS.filter((p) => p.pos === pos).length >= 3);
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
  const state = { formation: '4-2-3-1', xi, name: "Babamın 11'i & ğüşiö" };
  const back = X.decode('#' + X.encode(state), ids);
  assert.deepEqual(back, state);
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
