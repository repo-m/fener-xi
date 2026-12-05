'use strict';
(function () {
  const X = window.FX_XI;
  const PLAYERS = window.FX_PLAYERS;
  const BY_ID = {};
  PLAYERS.forEach((p) => { BY_ID[p.id] = p; });
  const IDS = PLAYERS.map((p) => p.id);
  const SHORT = {
    alex: 'Alex', 'roberto-carlos': 'Roberto Carlos', lefter: 'Lefter', 'can-bartu': 'Can Bartu',
    'van-persie': 'Van Persie', diego: 'Diego', josef: 'Josef', emre: 'Emre', 'zeki-riza': 'Zeki Rıza',
    'mert-hakan': 'Mert Hakan', 'ozan-tufan': 'Ozan Tufan', aurelio: 'Aurélio', deivid: 'Deivid', nani: 'Nani',
    fred: 'Fred', baroni: 'Baroni', 'hasan-ali': 'Hasan Ali', 'gokhan-gonul': 'Gökhan', 'umit-ozat': 'Ümit Özat',
    'bruno-alves': 'Bruno Alves', 'en-nesyri': 'En-Nesyri', 'osayi': 'Osayi-Samuel', ferdi: 'Ferdi',
    caner: 'Caner', aykut: 'Aykut', cemil: 'Cemil Turan', 'ridvan': 'Rıdvan', oguz: 'Oğuz Çetin',
    selcuk: 'Selçuk', topal: 'Topal', tuncay: 'Tuncay', semih: 'Semih', talisca: 'Talisca',
  };
  const short = (id) => SHORT[id] || BY_ID[id].name.split(' ').slice(-1)[0];
  const $ = (id) => document.getElementById(id);
  const URL_BASE = 'https://repo-m.github.io/fener-xi/';

  let state = { formation: X.DEFAULT_FORMATION, xi: X.emptyXI(X.DEFAULT_FORMATION), name: '' };
  let readOnly = false;
  let editing = -1;

  // ---------- storage ----------
  const KEY = 'fener-xi-v1';
  function save() { try { localStorage.setItem(KEY, X.encode(state)); } catch (e) {} }
  function load() {
    try { return X.decode(localStorage.getItem(KEY), IDS); } catch (e) { return null; }
  }

  // ---------- render ----------
  function buildPitch() {
    const pitch = $('pitch');
    pitch.innerHTML = '<i class="pl circle"></i><i class="pl box top"></i><i class="pl box bot"></i><i class="pl six top"></i><i class="pl six bot"></i>';
  }
  function renderFormations() {
    const el = $('formations');
    el.innerHTML = '';
    Object.keys(X.FORMATIONS).forEach((k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.role = 'tab'; b.textContent = X.FORMATIONS[k].label;
      b.setAttribute('aria-selected', String(k === state.formation));
      b.addEventListener('click', () => {
        if (k === state.formation) return;
        state.xi = X.switchFormation(state.xi, state.formation, k);
        state.formation = k;
        save(); renderFormations(); renderSlots(true);
      });
      el.appendChild(b);
    });
  }
  function renderSlots(animate) {
    const pitch = $('pitch');
    pitch.querySelectorAll('.slot').forEach((n) => n.remove());
    X.slotsFor(state.formation).forEach((s, i) => {
      const id = state.xi[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot' + (id ? ' filled' : '') + (readOnly ? ' ro' : '');
      b.style.left = s.x + '%'; b.style.top = s.y + '%';
      if (!animate) b.style.animation = 'none';
      else b.style.animationDelay = (i * 25) + 'ms';
      const label = id ? short(id) : X.POS_LABEL[s.pos];
      b.setAttribute('aria-label', (id ? BY_ID[id].name : 'Boş ' + X.POS_LABEL[s.pos]) + ' – seç');
      b.innerHTML = '<span class="shirt">+</span><span class="nm"></span>';
      b.lastChild.textContent = label;
      if (!readOnly) b.addEventListener('click', () => openSheet(i));
      pitch.appendChild(b);
    });
    const n = state.xi.filter(Boolean).length;
    $('count').innerHTML = readOnly ? '' : (n === 11 ? '<b>11/11</b> – 11\'in hazır!' : '<b>' + n + '/11</b> oyuncu seçildi');
    $('shareImg').disabled = $('shareLink').disabled = n === 0;
  }
  function renderAll(animate) {
    renderFormations(); renderSlots(animate);
    $('name').value = state.name;
    document.title = X.titleFor(state.name);
  }

  // ---------- sheet ----------
  function openSheet(i) {
    editing = i;
    const pos = X.slotsFor(state.formation)[i].pos;
    $('sheetTitle').textContent = X.POS_LABEL[pos] + ' seç';
    $('search').value = '';
    renderList();
    $('sheetBg').hidden = false;
    requestAnimationFrame(() => { $('sheetBg').classList.add('on'); $('sheet').classList.add('on'); });
    $('sheet').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    editing = -1;
    $('sheetBg').classList.remove('on'); $('sheet').classList.remove('on');
    $('sheet').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setTimeout(() => { if (editing < 0) $('sheetBg').hidden = true; }, 300);
  }
  const norm = (s) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').replace(/đ/g, 'd');
  function renderList() {
    if (editing < 0) return;
    const pos = X.slotsFor(state.formation)[editing].pos;
    const q = norm($('search').value.trim());
    const cur = state.xi[editing];
    const list = $('list');
    list.innerHTML = '';
    if (cur) {
      const li = document.createElement('li'); li.className = 'clear';
      li.innerHTML = '<button type="button">Bu pozisyonu boşalt</button>';
      li.firstChild.addEventListener('click', () => choose(null));
      list.appendChild(li);
    }
    const items = PLAYERS.filter((p) => p.pos === pos && (!q || norm(p.name).includes(q)));
    items.forEach((p) => {
      const li = document.createElement('li');
      const used = X.isUsed(state.xi, p.id, editing);
      li.className = (used ? 'used ' : '') + (p.id === cur ? 'cur' : '');
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = '<span class="pn"></span><span class="pe"></span>';
      b.firstChild.textContent = p.name + (used ? ' (seçili)' : '');
      b.lastChild.textContent = p.era;
      b.addEventListener('click', () => (used ? toast('Bu oyuncu zaten sahada') : choose(p.id)));
      li.appendChild(b); list.appendChild(li);
    });
    if (!items.length) list.insertAdjacentHTML('beforeend', '<li class="empty">Bulunamadı</li>');
  }
  function choose(id) {
    const next = X.place(state.xi, editing, id);
    if (!next) return;
    state.xi = next; save(); closeSheet(); renderSlots(false);
  }

  // ---------- toast ----------
  let tt;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200);
  }

  // ---------- share ----------
  function shareUrl() {
    const base = /^https?:/.test(location.protocol) ? location.origin + location.pathname : URL_BASE;
    return base + '#' + X.encode(state);
  }
  function shareText() { return X.titleFor(state.name) + ' – sen de kendi 11\'ini kur:'; }
  async function shareLink() {
    const url = shareUrl(), text = shareText();
    if (navigator.share) {
      try { await navigator.share({ title: X.titleFor(state.name), text, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), '_blank', 'noopener');
  }

  function drawCanvas() {
    const W = 1080, H = 1440, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const font = (w, s) => w + ' ' + s + 'px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    let bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#17389c'); bg.addColorStop(0.5, '#0A1D56'); bg.addColorStop(1, '#050f33');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // title
    g.fillStyle = '#FFED00';
    const title = state.name ? X.cleanName(state.name) : '';
    let size = 64; g.font = font('800', size);
    while (title && g.measureText(title).width > W - 120 && size > 30) { size -= 2; g.font = font('800', size); }
    if (title) g.fillText(title, W / 2, 100);
    g.fillStyle = '#fff'; g.font = font('700', 44);
    g.fillText("Tüm Zamanların Fenerbahçe 11'i", W / 2, title ? 160 : 110);
    // pitch
    const px = 60, py = 200, pw = W - 120, ph = 1060;
    const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
    g.save(); rr(px, py, pw, ph, 36); g.clip();
    const pg = g.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, '#1c7a43'); pg.addColorStop(1, '#14612f');
    g.fillStyle = pg; g.fillRect(px, py, pw, ph);
    g.fillStyle = 'rgba(255,255,255,.035)';
    for (let i = 0; i < 8; i += 2) g.fillRect(px, py + (ph / 8) * i, pw, ph / 8);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4;
    const m = pw * 0.04;
    g.strokeRect(px + m, py + m, pw - 2 * m, ph - 2 * m);
    g.beginPath(); g.moveTo(px + m, py + ph / 2); g.lineTo(px + pw - m, py + ph / 2); g.stroke();
    g.beginPath(); g.arc(px + pw / 2, py + ph / 2, pw * 0.12, 0, Math.PI * 2); g.stroke();
    const bw = pw * 0.48, bh = ph * 0.14;
    g.strokeRect(px + (pw - bw) / 2, py + m, bw, bh);
    g.strokeRect(px + (pw - bw) / 2, py + ph - m - bh, bw, bh);
    // players
    X.slotsFor(state.formation).forEach((s, i) => {
      const id = state.xi[i];
      const x = px + (s.x / 100) * pw, y = py + (s.y / 100) * ph, r = 40;
      g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
      if (id) {
        g.fillStyle = '#0A1D56'; g.fill(); g.restore();
        g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
        g.fillStyle = '#FFED00'; g.fillRect(x - r, y - r, r, r * 2);
        g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.lineTo(x - r, y + r); g.closePath(); g.fillStyle = '#FFED00'; g.fill();
        g.restore();
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
        const label = short(id); g.font = font('700', 28);
        const tw = g.measureText(label).width + 24;
        g.fillStyle = 'rgba(5,15,51,.85)'; rr(x - tw / 2, y + r + 8, tw, 40, 14); g.fill();
        g.fillStyle = '#fff'; g.fillText(label, x, y + r + 37);
      } else {
        g.fillStyle = '#0A1D56'; g.fill(); g.restore();
        g.setLineDash([10, 8]); g.lineWidth = 5; g.strokeStyle = '#FFED00'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      }
    });
    g.fillStyle = '#FFED00'; g.font = font('700', 34);
    g.fillText('repo-m.github.io/fener-xi', W / 2, 1330);
    g.fillStyle = '#9aa6d1'; g.font = font('500', 26);
    g.fillText('Senin 11\'in nasıl? Sen de kur.', W / 2, 1375);
    g.font = font('400', 22); g.fillStyle = '#7f8bb8';
    g.fillText('Resmi değildir · Taraftar projesi · Made by m · built with Claude', W / 2, 1412);
    return c;
  }
  async function shareImage() {
    const btn = $('shareImg'); btn.disabled = true;
    try {
      const blob = await new Promise((res) => drawCanvas().toBlob(res, 'image/png'));
      if (!blob) { toast('Görsel oluşturulamadı'); return; }
      const file = new File([blob], 'fenerbahce-11.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: X.titleFor(state.name), text: X.titleFor(state.name) + ' ' + shareUrl() });
          return;
        } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'fenerbahce-11.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Görsel indirildi');
    } finally { btn.disabled = state.xi.every((v) => !v); }
  }

  // ---------- init ----------
  function enterReadOnly(s) {
    readOnly = true; state = s;
    $('controls').hidden = true; $('actions').hidden = true; $('viewActions').hidden = false;
    $('sub').hidden = true;
    const vt = $('viewtitle'); vt.hidden = false; vt.textContent = X.titleFor(s.name);
    renderSlots(true); document.title = X.titleFor(s.name);
  }
  function enterEdit() {
    readOnly = false;
    $('controls').hidden = false; $('actions').hidden = false; $('viewActions').hidden = true;
    $('sub').hidden = false; $('viewtitle').hidden = true;
    state = load() || { formation: X.DEFAULT_FORMATION, xi: X.emptyXI(X.DEFAULT_FORMATION), name: '' };
    renderAll(true);
  }

  buildPitch();
  $('name').addEventListener('input', (e) => { state.name = X.cleanName(e.target.value); document.title = X.titleFor(state.name); save(); });
  $('shareImg').addEventListener('click', shareImage);
  $('shareLink').addEventListener('click', shareLink);
  $('reset').addEventListener('click', () => {
    if (!state.xi.some(Boolean) || confirm('Sahadaki tüm oyuncular silinsin mi?')) { state.xi = X.emptyXI(state.formation); save(); renderSlots(true); }
  });
  $('build').addEventListener('click', () => { history.replaceState(null, '', location.pathname + location.search); enterEdit(); window.scrollTo(0, 0); });
  $('sheetClose').addEventListener('click', closeSheet);
  $('sheetBg').addEventListener('click', closeSheet);
  $('search').addEventListener('input', renderList);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editing >= 0) closeSheet(); });
  window.addEventListener('hashchange', () => {
    const s = X.decode(location.hash, IDS);
    if (s) enterReadOnly(s);
  });

  const fromHash = X.decode(location.hash, IDS);
  if (fromHash) enterReadOnly(fromHash); else enterEdit();
})();
