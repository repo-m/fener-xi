'use strict';
// Pure logic for Fener XI: formations, uniqueness, hash encode/decode.
(function (global) {
  // x,y in % of the pitch (y=0 top / attack, y=100 bottom / own goal).
  const row = (pos, y, xs) => xs.map((x) => ({ pos, x, y }));
  const FORMATIONS = {
    '4-4-2': { label: '4-4-2', slots: [].concat(
      row('FWD', 14, [34, 66]), row('MID', 38, [14, 38, 62, 86]),
      row('DEF', 64, [14, 38, 62, 86]), row('GK', 88, [50])) },
    '4-3-3': { label: '4-3-3', slots: [].concat(
      row('FWD', 14, [18, 50, 82]), row('MID', 40, [26, 50, 74]),
      row('DEF', 65, [14, 38, 62, 86]), row('GK', 88, [50])) },
    '4-2-3-1': { label: '4-2-3-1', slots: [].concat(
      row('FWD', 12, [50]), row('MID', 30, [18, 50, 82]), row('MID', 50, [34, 66]),
      row('DEF', 69, [14, 38, 62, 86]), row('GK', 90, [50])) },
    '3-5-2': { label: '3-5-2', slots: [].concat(
      row('FWD', 14, [34, 66]), row('MID', 38, [12, 31, 50, 69, 88]),
      row('DEF', 65, [22, 50, 78]), row('GK', 88, [50])) },
  };
  const DEFAULT_FORMATION = '4-3-3';
  const POS_LABEL = { GK: 'Kaleci', DEF: 'Defans', MID: 'Orta saha', FWD: 'Forvet' };
  const MAX_NAME = 40;
  const DEFAULT_NAME = "Benim 11'im";

  const isFormation = (k) => Object.prototype.hasOwnProperty.call(FORMATIONS, k);
  const slotsFor = (k) => (isFormation(k) ? FORMATIONS[k] : FORMATIONS[DEFAULT_FORMATION]).slots;
  const emptyXI = (k) => slotsFor(k).map(() => null);

  function isUsed(xi, id, exceptIdx) {
    return xi.some((v, i) => v === id && i !== exceptIdx);
  }
  // Returns a new XI; a player already placed elsewhere is not allowed (returns null).
  function place(xi, idx, id) {
    if (idx < 0 || idx >= xi.length) return null;
    if (id !== null && isUsed(xi, id, idx)) return null;
    const next = xi.slice();
    next[idx] = id;
    return next;
  }
  // When formation changes, keep players where the position group still has room.
  function switchFormation(xi, from, to) {
    const old = slotsFor(from);
    const pool = { GK: [], DEF: [], MID: [], FWD: [] };
    old.forEach((s, i) => { if (xi[i]) pool[s.pos].push(xi[i]); });
    return slotsFor(to).map((s) => pool[s.pos].shift() || null);
  }
  const isComplete = (xi) => xi.length === 11 && xi.every(Boolean);
  const cleanName = (n) => String(n == null ? '' : n).replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

  // Hash format: f=formation & p=11 player ids & n=name & c=coach id & b=president (başkan) id.
  // c and b are optional, so links made before they existed still decode.
  function encode(state) {
    const p = new URLSearchParams();
    p.set('f', state.formation);
    p.set('p', state.xi.map((v) => v || '-').join(','));
    const n = cleanName(state.name);
    if (n) p.set('n', n);
    if (state.coach) p.set('c', state.coach);
    if (state.president) p.set('b', state.president);
    return p.toString();
  }
  // Returns {formation, xi, name, coach, president} or null if the hash is not a valid XI.
  // extra = { coaches: [ids], presidents: [ids] } (optional); unknown coach/president ids are dropped, not fatal.
  function decode(hash, validIds, extra) {
    const s = String(hash || '').replace(/^#/, '');
    if (!s) return null;
    let p;
    try { p = new URLSearchParams(s); } catch (e) { return null; }
    const f = p.get('f');
    if (!isFormation(f)) return null;
    const parts = (p.get('p') || '').split(',');
    if (parts.length !== 11) return null;
    const ok = validIds ? new Set(validIds) : null;
    const seen = new Set();
    const xi = [];
    for (const v of parts) {
      if (v === '-' || v === '') { xi.push(null); continue; }
      if ((ok && !ok.has(v)) || seen.has(v)) return null;
      seen.add(v);
      xi.push(v);
    }
    const pick = (key, list) => {
      const v = p.get(key);
      if (!v) return null;
      return !list || list.indexOf(v) >= 0 ? v : null;
    };
    return { formation: f, xi, name: cleanName(p.get('n')),
      coach: pick('c', extra && extra.coaches), president: pick('b', extra && extra.presidents) };
  }
  const titleFor = (name) => (cleanName(name) ? cleanName(name) + ' · ' : '') + "Tüm Zamanların Fenerbahçe 11'i";

  // Era strings: "2004–2012", "1947–1964", "1990'lar" (decade), "2026–günümüz" (still there),
  // several spells "1990–1995, 2000–2003", or empty. Returns {start, end} over all spells,
  // or null when no year is found. An open spell ends at Infinity.
  function eraSpan(era) {
    const re = /(\d{4})(['’]l[ae]r)?(?:\s*[–-]\s*(\d{4}|günümüz))?/gi;
    let start = null, end = null, m;
    const str = String(era || '');
    while ((m = re.exec(str)) !== null) {
      const y = Number(m[1]);
      let e = y;
      if (m[3]) e = m[3].toLowerCase() === 'günümüz' ? Infinity : Number(m[3]);
      else if (m[2]) e = y + 9; // "1990'lar" = the whole decade
      start = start === null ? y : Math.min(start, y);
      end = end === null ? e : Math.max(end, e);
    }
    return start === null ? null : { start, end };
  }
  const cmpDesc = (x, y) => (x === y ? 0 : x < y ? 1 : -1);
  // Picker order: current squad first, then newest (end year, then start year) first, then name.
  // Players with no years go last, alphabetically.
  function comparePlayers(a, b) {
    if (!!a.cur !== !!b.cur) return a.cur ? -1 : 1;
    const sa = eraSpan(a.era), sb = eraSpan(b.era);
    if (!sa !== !sb) return sa ? -1 : 1;
    if (sa && sb) {
      const d = cmpDesc(sa.end, sb.end) || cmpDesc(sa.start, sb.start);
      if (d) return d;
    }
    return String(a.name).localeCompare(String(b.name), 'tr');
  }

  const api = { FORMATIONS, DEFAULT_FORMATION, POS_LABEL, isFormation, slotsFor, emptyXI, isUsed, place,
    switchFormation, isComplete, cleanName, DEFAULT_NAME, encode, decode, titleFor, eraSpan, comparePlayers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (global) global.FX_XI = api;
})(typeof window !== 'undefined' ? window : undefined);
