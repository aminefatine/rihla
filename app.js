/* Rihla — UI + networking. The host's browser owns the game state and runs
   the engine; everyone else sends actions to the host over PeerJS (WebRTC). */
(function () {
  'use strict';
  const R = window.Rihla;
  R.RC = window.RihlaChars;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = new URLSearchParams(location.search);
  const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const PEER_PREFIX = 'rihla-v1-';

  // ---------- identity ----------
  let me = {};
  try { me = JSON.parse(localStorage.getItem('rihla-me') || '{}'); } catch (e) {}
  if (!me.id) me.id = 'p' + Math.random().toString(36).slice(2, 11);
  if (!R.TOKENS.includes(me.token)) me.token = R.TOKENS[Math.floor(Math.random() * 6)];
  if (!R.RC.ids.includes(me.char)) me.char = '';
  if (typeof me.photo !== 'string') me.photo = '';
  const look = () => ({ char: me.char, photo: me.photo });
  function avatar(p) {
    if (p.photo && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.photo)) return `<img class="av" src="${p.photo}" alt="">`;
    if (p.char) return R.RC.svg(p.char, p.color);
    return '';
  }
  const dot = (p) => `<span class="cdot" style="background:${p.color}"></span>`;
  const saveMe = () => localStorage.setItem('rihla-me', JSON.stringify(me));
  saveMe();

  let room = (qs.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  let state = null, isHost = false, peer = null, conn = null;
  const conns = new Map();

  function peerOpts() {
    const o = { debug: 1 };
    const srv = qs.get('srv');
    if (srv) { const [host, port] = srv.split(':'); Object.assign(o, { host, port: +port || 9000, path: '/', secure: false }); }
    return o;
  }

  // ---------- toasts / modal ----------
  function toast(m, err) {
    const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = m;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), err ? 4500 : 3000);
  }
  function openModal(html) { $('modal').innerHTML = '<button class="x" data-close>✕</button>' + html; $('overlay').hidden = false; }
  function closeModal() { $('overlay').hidden = true; modalKind = null; }
  let modalKind = null;
  $('overlay').addEventListener('click', (e) => { if (e.target === $('overlay') || e.target.hasAttribute('data-close')) closeModal(); });


  // ---------- SOUND ----------
  // Put files in sounds/<name>.mp3 to replace the built-in sounds.
  let muted = localStorage.getItem('rihla-muted') === '1';
  let actx = null;
  const audioFiles = {};
  let current = null;
  ['dice', 'set', 'valide1', 'valide2', 'debt1', 'debt2', 'palace', 'build', 'airport', 'chikha1', 'chikha2', 'bankrupt'].forEach((n) => { const a = new Audio('sounds/' + n + '.mp3'); a.preload = 'auto'; a.addEventListener('error', () => { audioFiles[n] = null; }); audioFiles[n] = a; });
  function sfx(name) {
    if (muted) return;
    let a = audioFiles[name];
    if (a === undefined) {
      a = new Audio('sounds/' + name + '.mp3'); a.preload = 'auto';
      a.addEventListener('error', () => { audioFiles[name] = null; });
      audioFiles[name] = a;
    }
    if (current && current !== a && !current.paused) { try { current.pause(); } catch (e) {} }
    if (a) { try { a.currentTime = 0; current = a; a.play().catch(() => synth(name)); return; } catch (e) {} }
    synth(name);
  }
  function synth(name) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (name === 'dice') {
        for (let k = 0; k < 7; k++) {
          const t = actx.currentTime + k * 0.06 + Math.random() * 0.03;
          const len = 0.04, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
          const src = actx.createBufferSource(); src.buffer = buf;
          const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 1500;
          const g = actx.createGain(); g.gain.value = 0.5;
          src.connect(f).connect(g).connect(actx.destination); src.start(t);
        }
      }
    } catch (e) {}
  }
  function setMuteBtn() { $('muteBtn').textContent = muted ? '🔇' : '🔊'; $('muteBtn').title = muted ? 'Sound off' : 'Sound on'; }
  $('muteBtn').onclick = () => { muted = !muted; localStorage.setItem('rihla-muted', muted ? '1' : '0'); setMuteBtn(); if (!muted) sfx('dice'); };
  setMuteBtn();

  // ---------- CHARACTER PICKER ----------
  function sendHello(c) { c.send(Object.assign({ t: 'hello', id: me.id, name: me.name, token: me.token }, look())); }
  function pushLook() {
    if (!state) return;
    if (isHost) send(Object.assign({ type: 'join', name: me.name, token: me.token }, look()));
    else if (conn && conn.open) sendHello(conn);
  }
  function renderCharPick(box, st) {
    if (!box) return;
    const taken = (id) => st && st.players.some((p) => p.char === id && p.id !== me.id);
    const col = (st && myself() && myself().color) || me.token;
    let h = `<button class="chr${!me.char && !me.photo ? ' sel' : ''}" data-ch="" title="Just my colour"><span class="plain" style="background:${col}"></span><small>Colour</small></button>`;
    h += R.RC.CHARS.map((c) => `<button class="chr${me.char === c.id && !me.photo ? ' sel' : ''}" data-ch="${c.id}" ${taken(c.id) ? 'disabled' : ''}>${R.RC.svg(c.id, col)}<small>${esc(c.name)}</small></button>`).join('');
    h += `<button class="chr${me.photo ? ' sel' : ''}" data-ch="@photo">${me.photo ? `<img class="av" src="${me.photo}" alt="">` : '<span class="plain cam">📷</span>'}<small>My photo</small></button>`;
    box.innerHTML = h;
    box.querySelectorAll('[data-ch]').forEach((b) => b.onclick = () => {
      const v = b.dataset.ch;
      if (v === '@photo') return pickPhoto(() => { renderCharPick(box, st && state); pushLook(); });
      me.char = v; me.photo = ''; saveMe(); renderCharPick(box, st && state); pushLook();
    });
  }
  function pickPhoto(done) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => {
        const S = 72, cv = document.createElement('canvas'); cv.width = cv.height = S;
        const m = Math.min(img.width, img.height);
        cv.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
        let q = 0.75, url = cv.toDataURL('image/jpeg', q);
        while (url.length > 15000 && q > 0.3) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
        URL.revokeObjectURL(img.src);
        me.photo = url; me.char = ''; saveMe(); done();
      };
      img.onerror = () => toast('Could not read that picture.', true);
      img.src = URL.createObjectURL(f);
    };
    inp.click();
  }

  // ---------- HOME ----------
  function showHome() {
    $('home').hidden = false; $('game').hidden = true; $('roomInfo').hidden = true;
    $('nameIn').value = me.name || '';
    renderCharPick($('charPick'), null);
    const tp = $('tokenPick'); tp.innerHTML = '';
    R.TOKENS.forEach((t) => {
      const b = document.createElement('button'); b.className = 'tok' + (t === me.token ? ' sel' : ''); b.style.background = t; b.title = 'Pick this colour';
      b.onclick = () => { me.token = t; saveMe(); [...tp.children].forEach((c) => c.classList.toggle('sel', c === b)); renderCharPick($('charPick'), null); };
      tp.appendChild(b);
    });
    if (qs.get('join')) $('codeIn').value = qs.get('join');
    typePlaceholder();
  }
  // Typewriter placeholder for the name field.
  let typing = null;
  function typePlaceholder() {
    if (typing) return;
    const names = ['7way lpipiyat'];
    const el = $('nameIn');
    let n = 0, i = 0, del = false;
    const step = () => {
      const w = names[n];
      if (!del) { i++; if (i > w.length) { del = true; typing = setTimeout(step, 1400); return; } }
      else { i--; if (i < 0) { del = false; i = 0; n = (n + 1) % names.length; typing = setTimeout(step, 350); return; } }
      el.placeholder = w.slice(0, i) + '|';
      typing = setTimeout(step, del ? 55 : 120);
    };
    step();
  }
  function readName() {
    const n = $('nameIn').value.trim().slice(0, 16);
    if (!n) { toast('Write your name first 🙂', true); $('nameIn').focus(); return false; }
    me.name = n; saveMe(); return true;
  }
  $('createBtn').onclick = () => {
    if (!readName()) return;
    let c = ''; for (let i = 0; i < 5; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)];
    localStorage.setItem('rihla-host-' + c, JSON.stringify({ created: Date.now() }));
    go(c);
  };
  $('joinBtn').onclick = () => {
    if (!readName()) return;
    const c = $('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 5) return toast('Room codes have 5 letters.', true);
    go(c);
  };
  $('codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
  function go(c) {
    const u = new URL(location.href); u.searchParams.delete('join'); u.searchParams.set('room', c);
    location.href = u.toString();
  }
  $('rulesBtn').onclick = $('rulesBtn2').onclick = showRules;

  function shareUrl() { const u = new URL(location.href); u.search = ''; u.searchParams.set('room', room); if (qs.get('srv')) u.searchParams.set('srv', qs.get('srv')); return u.toString(); }
  $('inviteBtn').onclick = showInvite;
  function showInvite() {
    const url = shareUrl();
    const msg = `Yalla, come play Rihla with me! 🐪🎲 Room ${room}: ${url}`;
    openModal(`<h2>Invite friends</h2><p>Send this link. They open it, write their name, and they're in.</p>
      <div class="shareLink">${esc(url)}</div>
      <div class="acts"><button class="btn" id="cpy">📋 Copy link</button>
      <a class="btn green" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}" style="text-decoration:none">WhatsApp</a>
      ${navigator.share ? '<button class="btn blue" id="shr">Share…</button>' : ''}</div>
      <p class="muted">Room code: <b>${esc(room)}</b>. Keep this page open: ${isHost ? 'you are the host, so the game lives in your browser.' : 'the host must keep their page open.'}</p>`);
    $('cpy').onclick = () => { navigator.clipboard.writeText(url).then(() => toast('Link copied!'), () => toast('Copy failed, select the link manually', true)); };
    if ($('shr')) $('shr').onclick = () => navigator.share({ title: 'Rihla', text: msg, url }).catch(() => {});
  }

  function showRules() {
    openModal(`<h2>How to play Rihla</h2>
    <ul>
      <li>🎲 Roll two dice and travel around the board. Passing <b>Bab Lmdina</b> pays you <b>200 Dh</b>.</li>
      <li>🏷️ Land on a free city or airport: buy it, or pass.</li>
      <li>💵 Land on someone else's city: pay rent. Own a whole colour group and the rent doubles, and you can build <b>riads 🏠</b> (up to 3) and then a <b>palace 🏰</b>. Build evenly.</li>
      <li>🫖 <b>Souk bargain:</b> before paying rent on a city, you can haggle. Roll a die: 1-2 the seller gets angry (+50%), 3-4 full price, 5-6 half price!</li>
      <li>🎉 <b>Moussem:</b> land on it and pick one of your cities to host the festival. Its rent is doubled until the next Moussem.</li>
      <li>✈️ <b>Airports:</b> rent grows with how many you own (25/50/100/200). Land on your own airport and you can fly to any other airport for 50 Dh.</li>
      <li>✨ <b>Barakat Simusa</b> cards are mostly blessings. 🔮 <b>Mektoub</b> cards are fate: anything goes.</li>
      <li>⛓️ <b>3okasha:</b> sent there by Customs Check, a card or three doubles in a row. To get out: pay 50, use a <b>Wasta</b> card, or roll a double (3 tries max).</li>
      <li>🏖️ Taxes and fines go to the <b>Validé 😊</b> pot. Whoever lands on it takes the pot, but goes on holiday and skips their whole next turn.</li>
      <li>🤝 <b>Deals:</b> propose trades of cities, cash and Wasta cards to anyone, anytime.</li>
      <li>🏦 Short on money? Sell buildings (half price back) or mortgage cities (get half the price). If you can't pay, you're bankrupt and your creditor takes everything.</li>
      <li>🏆 Last player standing wins, or the richest (cash + cities + buildings) when the round limit is reached.</li>
    </ul>`);
  }

  // ---------- NETWORK: host ----------
  function hostKey() { return 'rihla-state-' + room; }
  function startHost() {
    isHost = true;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(hostKey()) || 'null'); } catch (e) {}
    state = saved || R.newGame(me.id);
    if (!R.P(state, me.id)) { try { state = R.apply(state, me.id, Object.assign({ type: 'join', name: me.name, token: me.token }, look())); } catch (e) { toast(e.message, true); } }
    state.players.forEach((p) => { if (!p.bot && p.id !== me.id) p.connected = false; });
    commit();
    openHostPeer(0);
  }
  function openHostPeer(tries) {
    setNet('wait');
    peer = new Peer(PEER_PREFIX + room, peerOpts());
    peer.on('open', () => { setNet('on'); });
    peer.on('connection', (c) => {
      c.on('data', (msg) => onHostData(c, msg));
      c.on('close', () => onHostClose(c));
      c.on('error', () => onHostClose(c));
    });
    peer.on('disconnected', () => { setNet('wait'); setTimeout(() => { try { peer.reconnect(); } catch (e) {} }, 1500); });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        // The previous tab still holds this room (or the server hasn't noticed it closed yet).
        peer.destroy(); setNet('wait');
        if (tries < 12) setTimeout(() => openHostPeer(tries + 1), 3000);
        else toast('This room seems open in another tab. Close it and reload.', true);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        setNet('off'); peer.destroy(); setTimeout(() => openHostPeer(tries + 1), 4000);
      } else if (e.type !== 'peer-unavailable') console.warn(e);
    });
  }
  function onHostData(c, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello') {
      const pid = String(msg.id || '').slice(0, 20);
      if (!pid || pid === me.id || pid.startsWith('bot-')) return c.send({ t: 'err', m: 'Invalid player id' });
      // one connection per player
      for (const [oc, id] of conns) if (id === pid && oc !== c) { conns.delete(oc); try { oc.close(); } catch (e) {} }
      conns.set(c, pid);
      try {
        state = R.apply(state, pid, { type: 'join', name: msg.name, token: msg.token, char: msg.char, photo: msg.photo });
        commit();
      } catch (e) {
        c.send({ t: 'state', s: state });
        c.send({ t: 'err', m: e.message + (state.phase !== 'lobby' ? ' You can watch.' : '') });
      }
      return;
    }
    if (msg.t === 'act') {
      const pid = conns.get(c); if (!pid) return;
      const r = doAction(pid, msg.a || {});
      if (r) c.send({ t: 'err', m: r });
    }
  }
  function onHostClose(c) {
    const pid = conns.get(c); conns.delete(c);
    if (!pid || [...conns.values()].includes(pid)) return;
    const p = R.P(state, pid);
    if (p) {
      if (state.phase === 'lobby') state.players = state.players.filter((x) => x.id !== pid);
      else p.connected = false;
      commit();
    }
  }
  function doAction(pid, a) {
    try { state = R.apply(state, pid, a); commit(); return null; }
    catch (e) { if (e.game) return e.message; console.error(e); return 'Something went wrong: ' + e.message; }
  }
  function commit() {
    try { localStorage.setItem(hostKey(), JSON.stringify(state)); } catch (e) {}
    const msg = { t: 'state', s: state };
    for (const c of conns.keys()) { try { if (c.open) c.send(msg); } catch (e) {} }
    render();
    scheduleBots();
  }
  let botTimer = null;
  function scheduleBots() {
    clearTimeout(botTimer);
    if (!isHost || !state || state.phase !== 'play') return;
    for (const p of state.players) {
      if (!p.bot || p.bankrupt) continue;
      const a = R.botAction(state, p);
      if (!a) continue;
      botTimer = setTimeout(() => {
        const r = doAction(p.id, a);
        if (r) { // fall back so a bot never blocks the table
          if (doAction(p.id, { type: 'endTurn' })) doAction(p.id, { type: 'bankrupt' });
        }
      }, a.type === 'endTurn' ? 900 : 1100);
      return;
    }
  }

  // ---------- NETWORK: client ----------
  let retry = null;
  function startClient() {
    isHost = false; setNet('wait');
    peer = new Peer(undefined, peerOpts());
    peer.on('open', connectToHost);
    peer.on('disconnected', () => { setTimeout(() => { try { peer.reconnect(); } catch (e) {} }, 1500); });
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') { setNet('off'); setStatusNote('The host is not online right now. Retrying…'); scheduleRetry(4000); }
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { setNet('off'); scheduleRetry(4000); }
      else console.warn(e);
    });
  }
  function scheduleRetry(ms) { clearTimeout(retry); retry = setTimeout(() => { if (peer && !peer.destroyed && !peer.disconnected) connectToHost(); else { try { peer.destroy(); } catch (e) {} startClient(); } }, ms); }
  function connectToHost() {
    if (conn) { try { conn.close(); } catch (e) {} }
    const c = peer.connect(PEER_PREFIX + room, { reliable: true, serialization: 'json' });
    conn = c;
    const t = setTimeout(() => { if (!c.open) { setNet('off'); scheduleRetry(1000); } }, 12000);
    c.on('open', () => { clearTimeout(t); setNet('on'); setStatusNote(''); sendHello(c); });
    c.on('data', (msg) => {
      if (!msg) return;
      if (msg.t === 'state') { state = msg.s; render(); }
      else if (msg.t === 'err') toast(msg.m, true);
    });
    c.on('close', () => { if (conn === c) { setNet('off'); setStatusNote('Connection lost. Reconnecting…'); scheduleRetry(2500); } });
    c.on('error', () => {});
  }
  function send(a) {
    if (isHost) { const r = doAction(me.id, a); if (r) toast(r, true); return; }
    if (conn && conn.open) conn.send({ t: 'act', a }); else toast('Not connected to the host yet…', true);
  }

  let netState = '';
  function setNet(s) { netState = s; const d = $('netDot'); d.className = 'dot ' + s; d.title = s === 'on' ? 'Connected' : s === 'wait' ? 'Connecting…' : 'Offline'; }
  let statusNote = '';
  function setStatusNote(s) { statusNote = s; render(); }

  // ---------- BOARD ----------
  function tilePos(i) {
    // returns [row, col] 1-based in a 10x10 grid; 0 = bottom-right, clockwise
    if (i <= 9) return [10, 10 - i];
    if (i <= 18) return [10 - (i - 9), 1];
    if (i <= 27) return [1, 1 + (i - 18)];
    return [1 + (i - 27), 10];
  }
  function side(i) { if (i % 9 === 0) return 'corner'; return i < 9 ? 'b' : i < 18 ? 'l' : i < 27 ? 't' : 'r'; }
  const CORNER_ICON = { go: '🚪', jail: '⛓️', jackpot: '🏖️', gotojail: '👮' };
  function buildBoard() {
    const b = $('board');
    R.BOARD.forEach((s, i) => {
      const el = document.createElement('div');
      const sd = side(i);
      el.className = 'tile ' + sd + ' ' + s.kind + (sd === 'corner' ? '' : (s.kind === 'city' || s.kind === 'air') ? '' : ' special');
      const [r, c] = tilePos(i);
      el.style.gridArea = `${r} / ${c}`;
      el.id = 't' + i;
      let h = '';
      if (s.kind === 'city') { el.style.setProperty('--c', R.GROUPS[s.group].color); h = `<div class="band"></div><div class="fl">${s.flag}</div><div class="tn">${esc(s.name)}</div><div class="tp">${s.price}</div>`; }
      else if (s.kind === 'air') { el.style.setProperty('--c', '#555'); h = `<div class="band"></div><div class="fl">✈️</div><div class="tn">${esc(s.name.replace(' Airport', ''))}</div><div class="tp">${s.price}</div>`; }
      else if (s.kind === 'baraka') h = `<div class="big">✨</div><div class="tn">Barakat Simusa</div>`;
      else if (s.kind === 'mektoub') h = `<div class="big">🔮</div><div class="tn">Mektoub</div>`;
      else if (s.kind === 'tax') h = `<div class="big">${s.amount > 120 ? '👗' : '💍'}</div><div class="tn">${esc(s.name)}</div><div class="tp">-${s.amount}</div>`;
      else if (s.kind === 'moussem') h = `<div class="big">🎉</div><div class="tn">Moussem</div>`;
      else h = `<div class="big">${CORNER_ICON[s.kind]}</div><div class="tn">${esc(s.name)}</div><div class="tp">${esc(s.sub || '')}</div>`;
      el.innerHTML = h + '<div class="dyn"></div><div class="toks"></div>';
      el.onclick = () => showTile(i);
      b.appendChild(el);
    });
    for (let k = 1; k <= 6; k++) {} // dice drawn in render
  }
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  function drawDie(el, n) {
    el.innerHTML = '';
    for (let k = 1; k <= 9; k++) { const d = document.createElement(PIPS[n] && PIPS[n].includes(k) ? 'i' : 'span'); el.appendChild(d); }
  }

  // ---------- RENDER ----------
  let kickedShown = false;
  let lastLogId = 0, lastCardId = 0, lastDiceKey = '', lastPos = {};
  const pl = (id) => state && R.P(state, id);
  function myself() { return state && R.P(state, me.id); }

  function render() {
    if (!state) return;
    $('lobbyPanel').hidden = state.phase !== 'lobby';
    $('tradePanel').hidden = state.phase !== 'play';
    if (state.phase === 'lobby') renderLobby();
    const meP = myself();
    if (!kickedShown && ((meP && meP.kicked) || (state.banned || []).includes(me.id))) { kickedShown = true; toast('👢 The host removed you from this room.', true); setStatusNote('You were removed by the host. You can still watch.'); }
    renderBoard(); renderCenter(); renderPlayers(); renderTrades(); renderLog(); renderCard();
    if (state.phase === 'over' && modalKind !== 'over') showGameOver();
    if (modalKind === 'tile' && currentTile != null) showTile(currentTile, true);
  }

  function renderLobby() {
    const host = state.hostId === me.id;
    const url = shareUrl();
    let h = `<h3>Lobby</h3><div class="lobbyBox">
      <div>Share this link with your friends:</div><div class="shareLink">${esc(url)}</div>
      <div class="shareRow"><button class="btn small" data-a="invite">📨 Invite</button></div>
      <div class="lbl">Your character</div><div class="chars" id="lobbyChars"></div><div class="lbl">Your colour</div><div class="tokens">${R.TOKENS.map((t) => {
        const taken = state.players.some((p) => p.token === t && p.id !== me.id);
        const mine = myself() && myself().token === t;
        return `<button class="tok${mine ? ' sel' : ''}" data-tok="${t}" style="background:${t}" ${taken ? 'disabled' : ''}></button>`; }).join('')}</div>`;
    if (host) {
      h += `<div class="row">Start money <select id="sCash">${[1000, 1500, 2000].map((v) => `<option ${state.settings.startCash === v ? 'selected' : ''}>${v}</option>`).join('')}</select>
        Rounds <select id="sRounds">${[[10, '10'], [15, '15'], [20, '20'], [30, '30'], [0, 'No limit']].map(([v, l]) => `<option value="${v}" ${state.settings.maxRounds === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="row"><button class="btn small grey" data-a="addBot">🤖 Add a bot</button>
        <button class="btn green" data-a="start" ${state.players.length < 2 ? 'disabled' : ''}>▶ Start the game</button></div>
        <div class="muted">You're the host: keep this page open during the game. ${state.players.length < 2 ? 'Waiting for at least one more player (or add a bot).' : ''}</div>`;
    } else {
      h += `<div class="muted">Start money ${state.settings.startCash} Dh · ${state.settings.maxRounds ? state.settings.maxRounds + ' rounds' : 'no round limit'}.<br>Waiting for the host to start… ⏳</div>`;
    }
    h += '</div>';
    const lp = $('lobbyPanel');
    if (lp.dataset.h !== h) {
      lp.dataset.h = h; lp.innerHTML = h;
      lp.querySelectorAll('[data-tok]').forEach((b) => b.onclick = () => { me.token = b.dataset.tok; saveMe(); pushLook(); });
      lp.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { const a = b.dataset.a; if (a === 'invite') showInvite(); else send({ type: a }); });
      const sc = $('sCash'), sr = $('sRounds');
      if (sc) sc.onchange = sr.onchange = () => send({ type: 'settings', startCash: +sc.value, maxRounds: +sr.value });
    }
    const lc = $('lobbyChars'); const key = JSON.stringify(state.players.map((p) => [p.char, p.color, p.id === me.id && p.photo ? 1 : 0])) + me.char + (me.photo ? 1 : 0);
    if (lc && lc.dataset.k !== key) { lc.dataset.k = key; renderCharPick(lc, state); }
  }

  function renderBoard() {
    const moved = [];
    R.BOARD.forEach((s, i) => {
      const el = $('t' + i), pr = state.props[i];
      let d = '';
      if (pr && pr.owner) {
        const o = pl(pr.owner);
        if (o) d += `<div class="owner" style="--oc:${o.color}"></div>`;
        if (pr.houses) d += `<div class="bld">${pr.houses === 4 ? '🏰' : '🏠'.repeat(pr.houses)}</div>`;
      }
      if (state.festival === i) d += '<div class="fest">🎉</div>';
      el.classList.toggle('mort', !!(pr && pr.mortgaged));
      const dyn = el.querySelector('.dyn'); if (dyn.dataset.h !== d) { dyn.dataset.h = d; dyn.innerHTML = d; }
      const here = state.phase === 'lobby' ? [] : state.players.filter((p) => !p.bankrupt && p.pos === i);
      const th = here.map((p) => `<div class="pawn${p.inJail ? ' jailed' : ''}" data-p="${esc(p.id)}" style="background:${p.color}" title="${esc(p.name)}">${avatar(p)}</div>`).join('');
      const tk = el.querySelector('.toks');
      if (tk.dataset.h !== th) { tk.dataset.h = th; tk.innerHTML = th; }
    });
    state.players.forEach((p) => {
      if (lastPos[p.id] !== undefined && lastPos[p.id] !== p.pos) { const e = document.querySelector(`.pawn[data-p="${CSS.escape(p.id)}"]`); if (e) e.classList.add('hop'); }
      lastPos[p.id] = p.pos;
    });
  }

  function renderCenter() {
    const d = state.dice || [0, 0];
    const key = d.join(',') + ':' + (state.log.length ? state.log[state.log.length - 1].id : 0);
    const rolled = d[0] && key !== lastDiceKey && state.log.some((l) => l.m.startsWith('🎲') && l.id > (lastDiceSeq || 0));
    drawDie($('d1'), d[0] || 1); drawDie($('d2'), d[1] || 1);
    if (rolled) { lastDiceSeq = Math.max(...state.log.filter((l) => l.m.startsWith('🎲')).map((l) => l.id)); ['d1', 'd2'].forEach((x) => { const e = $(x); e.classList.remove('rolling'); void e.offsetWidth; e.classList.add('rolling'); }); }
    lastDiceKey = key;
    $('dice').style.visibility = state.phase === 'play' ? 'visible' : 'hidden';

    const st = $('status'), ac = $('actions');
    let s = '', a = [];
    const mine = myself();
    if (state.phase === 'lobby') { s = `Waiting in the lobby<small>${state.players.length} player${state.players.length > 1 ? 's' : ''} here</small>`; }
    else if (state.phase === 'over') { const w = pl(state.winner); s = w ? `🏆 ${esc(w.name)} wins!` : 'Game over'; if (state.hostId === me.id) a.push(btn('Back to lobby', 'again', 'gold')); }
    else {
      const c = R.cur(state);
      const myTurn = c.id === me.id;
      const who = myTurn ? 'Your turn' : `${dot(c)} ${esc(c.name)}'s turn`;
      const roundTxt = `Round ${state.round}${state.settings.maxRounds ? '/' + state.settings.maxRounds : ''}`;
      s = who + `<small>${roundTxt}${c.bot ? ' · bot is thinking…' : ''}</small>`;
      if (myTurn && mine) {
        const pd = state.pending;
        if (state.stage === 'roll') {
          if (mine.inJail) {
            s = `You're in 3okasha ⛓️<small>Try ${mine.jailTurns + 1} of 3 · ${roundTxt}</small>`;
            a.push(btn('🎲 Roll for a double', 'roll', ''), btn(`Pay ${R.JAIL_FINE} Dh`, 'jailPay', 'gold', mine.cash < R.JAIL_FINE));
            if (mine.wastas && mine.wastas.length) a.push(btn(`🤝 Use Wasta (${mine.wastas.length})`, 'jailWasta', 'green'));
          } else a.push(btn('🎲 Roll the dice', 'roll', '', mine.cash < 0));
        } else if (state.stage === 'buy') {
          const t = R.BOARD[pd.idx];
          s = `${t.flag || ''} ${esc(t.name)}<small>Free! Buy it for ${t.price} Dh?</small>`;
          a.push(btn(`Buy · ${t.price} Dh`, 'buy', 'green', mine.cash < t.price), btn('Pass', 'skip', 'grey'));
        } else if (state.stage === 'rent') {
          const t = R.BOARD[pd.idx], o = pl(pd.to);
          s = `You owe ${pd.amount} Dh to ${esc(o.name)}<small>Rent for ${esc(t.name)}${state.festival === pd.idx ? ' (Moussem x2!)' : ''}</small>`;
          a.push(btn(`Pay ${pd.amount} Dh`, 'payRent', ''));
          if (t.kind === 'city') a.push(btn('🫖 Bargain', 'bargain', 'gold'));
        } else if (state.stage === 'moussem') {
          s = `🎉 Moussem time!<small>Pick one of your cities to host the festival (rent x2)</small>`;
          R.BOARD.filter((t) => t.kind === 'city' && state.props[t.idx].owner === me.id && !state.props[t.idx].mortgaged)
            .forEach((t) => a.push(`<button class="btn small" data-act="moussem" data-idx="${t.idx}">${t.flag} ${esc(t.name)}</button>`));
          a.push(btn('Skip', 'skip', 'grey'));
        } else if (state.stage === 'done') {
          if (pd && pd.canFly) R.AIRPORTS.filter((i) => i !== mine.pos).forEach((i) => a.push(`<button class="btn small blue" data-act="fly" data-to="${i}" ${mine.cash < R.FLY_FEE ? 'disabled' : ''}>✈️ ${esc(R.BOARD[i].name.replace(' Airport', ''))} (${R.FLY_FEE})</button>`));
          const again = state.doubles > 0 && state.doubles < 3 && !state.jailedThisTurn && !mine.inJail;
          a.push(btn(again ? '🎲 Double! Roll again' : 'End turn ➜', 'endTurn', again ? '' : 'green', mine.cash < 0));
        }
        if (mine.cash < 0) {
          a.unshift(`<div class="banner">You're ${-mine.cash} Dh in debt. Tap your cities to sell buildings or mortgage, propose a deal, or…</div>`);
          a.push(btn('Declare bankruptcy', 'bankrupt', 'grey'));
        }
      } else if (state.stage === 'rent' && state.pending) {
        s += `<small>${esc(c.name)} owes ${state.pending.amount} Dh to ${esc(pl(state.pending.to).name)}</small>`;
      }
      if (!myTurn && mine && !mine.bankrupt && mine.cash < 0) a.push(`<div class="banner">You're in debt (${mine.cash} Dh). Sell or mortgage before your turn.</div>`, btn('Declare bankruptcy', 'bankrupt', 'grey'));
    }
    if (statusNote) s += `<small>⚠️ ${esc(statusNote)}</small>`;
    if (st.dataset.h !== s) { st.dataset.h = s; st.innerHTML = s; }
    const ah = a.join('');
    if (ac.dataset.h !== ah) {
      ac.dataset.h = ah; ac.innerHTML = ah;
      ac.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
        const t = b.dataset.act;
        if (t === 'bankrupt' && !confirm('Really declare bankruptcy? You will be out of the game.')) return;
        if (t === 'again') return resetLobby();
        const o = { type: t }; if (b.dataset.idx) o.idx = +b.dataset.idx; if (b.dataset.to) o.to = +b.dataset.to;
        send(o);
      });
    }
    $('potInfo').textContent = state.phase === 'play' ? `🏖️ Validé pot: ${state.pot} Dh` : '';
  }
  let lastDiceSeq = 0;
  function btn(label, act, cls, disabled) { return `<button class="btn ${cls || ''}" data-act="${act}" ${disabled ? 'disabled' : ''}>${label}</button>`; }

  function renderPlayers() {
    const c = state.phase === 'play' ? R.cur(state) : null;
    const h = state.players.map((p) => {
      const props = R.BOARD.filter((s) => state.props[s.idx] && state.props[s.idx].owner === p.id);
      const chips = props.map((s) => `<span class="chip${state.props[s.idx].mortgaged ? ' m' : ''}" style="background:${s.group ? R.GROUPS[s.group].color : '#555'}" title="${esc(s.name)}"></span>`).join('');
      const tags = [p.id === state.hostId ? '👑 host' : '', p.bot ? '🤖 bot' : '', p.id === me.id ? 'you' : '', p.kicked ? '👢 removed' : '', p.inJail && !p.bankrupt ? '⛓️ in 3okasha' : '', p.skipNext ? '😴 skips next turn' : '', p.wastas && p.wastas.length ? `🤝 ${p.wastas.length} Wasta` : '', !p.connected && !p.bot ? '📴 offline' : ''].filter(Boolean).join(' · ');
      const kick = state.phase !== 'over' && !p.bankrupt && state.hostId === me.id && p.id !== me.id ? `<button class="btn small grey" data-kick="${esc(p.id)}" title="Remove this player">👢</button>` : '';
      return `<div class="pl${c && c.id === p.id ? ' turn' : ''}${!p.connected && !p.bot ? ' off' : ''}${p.bankrupt ? ' broke' : ''}">
        <div class="tk${p.inJail ? ' jailed' : ''}" style="background:${p.color}">${avatar(p)}</div>
        <div class="nm">${esc(p.name)}<small>${tags}</small><div class="chips">${chips}</div></div>
        ${state.phase !== 'lobby' ? `<div class="cash${p.cash < 0 ? ' neg' : ''}">${p.cash} Dh</div>` : ''}${kick}</div>`;
    }).join('');
    const el = $('players');
    if (el.dataset.h !== h) {
      el.dataset.h = h; el.innerHTML = h;
      el.querySelectorAll('[data-kick]').forEach((b) => b.onclick = () => { const k = pl(b.dataset.kick); if (k && confirm(`Remove ${k.name} from the room?` + (state.phase === 'play' ? ' Their cities go back to the bank.' : ''))) send({ type: 'kick', id: b.dataset.kick }); });
    }
  }

  function renderTrades() {
    if (state.phase !== 'play') return;
    const side = (x) => [...x.props.map((i) => esc(R.BOARD[i].name)), x.cash ? x.cash + ' Dh' : '', x.wasta ? x.wasta + ' Wasta' : ''].filter(Boolean).join(', ') || 'nothing';
    const mineT = state.trades.filter((t) => t.from === me.id || t.to === me.id);
    const others = state.trades.length - mineT.length;
    let h = mineT.map((t) => {
      const A = pl(t.from), B = pl(t.to);
      if (t.to === me.id) return `<div class="trade"><b>${esc(A.name)}</b> offers you: ${side(t.give)}<br>and wants: ${side(t.get)}
        <div class="tb"><button class="btn small green" data-acc="${t.id}">Accept</button><button class="btn small grey" data-rej="${t.id}">Decline</button></div></div>`;
      return `<div class="trade">You offered <b>${esc(B.name)}</b>: ${side(t.give)}<br>for: ${side(t.get)} <span class="muted">(waiting…)</span>
        <div class="tb"><button class="btn small grey" data-rej="${t.id}">Cancel</button></div></div>`;
    }).join('');
    if (!h) h = '<div class="muted">No deals on the table. Want someone\'s city? Make them an offer!</div>';
    if (others) h += `<div class="muted">${others} other deal${others > 1 ? 's' : ''} being negotiated…</div>`;
    const el = $('trades');
    if (el.dataset.h !== h) {
      el.dataset.h = h; el.innerHTML = h;
      el.querySelectorAll('[data-acc]').forEach((b) => b.onclick = () => send({ type: 'acceptTrade', id: b.dataset.acc }));
      el.querySelectorAll('[data-rej]').forEach((b) => b.onclick = () => send({ type: 'rejectTrade', id: b.dataset.rej }));
    }
    const m = myself();
    $('newTradeBtn').disabled = !m || m.bankrupt;
  }

  function renderLog() {
    const el = $('log');
    const fresh = state.log.filter((l) => l.id > lastLogId);
    if (!fresh.length) { if (state.log.length && state.log[state.log.length - 1].id < lastLogId) { el.innerHTML = ''; lastLogId = 0; renderLog(); } return; }
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    if (lastLogId && !initialRender) {
      // play the sounds of new events: dice first, then the most important other one
      const snds = fresh.filter((l) => l.s).map((l) => l.s);
      const other = snds.filter((x) => x !== 'dice');
      if (snds.includes('dice')) sfx('dice');
      if (other.length) setTimeout(() => sfx(other[other.length - 1]), snds.includes('dice') ? 900 : 0);
    }
    for (const l of fresh) { const d = document.createElement('div'); d.className = l.k; d.textContent = l.m; el.appendChild(d); }
    while (el.children.length > 120) el.firstChild.remove();
    lastLogId = state.log[state.log.length - 1].id;
    if (atBottom || fresh.length > 5) el.scrollTop = el.scrollHeight;
    // small notifications for things that concern me
    for (const l of fresh) if (l.k === 'trade' && myself() && l.m.includes('proposed a deal to ' + myself().name)) toast('🤝 You have a new deal offer!');
  }
  let cardTimer = null;
  function renderCard() {
    const c = state.card;
    if (!c || c.id === lastCardId) return;
    const first = lastCardId === 0 && initialRender; lastCardId = c.id;
    if (first) return;
    const p = pl(c.for);
    const el = $('cardPop');
    el.className = 'cardPop ' + c.deck;
    el.innerHTML = `<h4>${c.deck === 'baraka' ? '✨ Barakat Simusa' : '🔮 Mektoub'}</h4><p>${esc(c.text)}</p><div class="who">${p ? dot(p) + ' ' + esc(p.name) : ''} · tap to close</div>`;
    el.hidden = false; clearTimeout(cardTimer); cardTimer = setTimeout(() => (el.hidden = true), 5500);
  }
  let initialRender = true;
  $('cardPop').onclick = () => ($('cardPop').hidden = true);

  // ---------- TILE MODAL ----------
  let currentTile = null;
  function showTile(i, refresh) {
    if (!state) return;
    if (refresh && $('overlay').hidden) return;
    currentTile = i; modalKind = 'tile';
    const s = R.BOARD[i], pr = state.props[i];
    let h = '';
    if (s.kind === 'city' || s.kind === 'air') {
      const color = s.group ? R.GROUPS[s.group].color : '#555';
      h += `<h2>${s.flag} ${esc(s.name)}</h2><div class="bar" style="background:${color}"></div>`;
      h += `<div class="muted">${s.group ? esc(R.GROUPS[s.group].name) + ' · ' + R.groupMembers(s.group).map((j) => esc(R.BOARD[j].name)).join(', ') : 'Airport · own more airports for more rent'}</div><table>`;
      if (s.kind === 'city') {
        const hc = R.GROUPS[s.group].house;
        h += `<tr><td>Rent</td><td>${s.rents[0]}</td></tr><tr><td>Whole group owned</td><td>${s.rents[0] * 2}</td></tr>
          <tr><td>🏠 1 riad</td><td>${s.rents[1]}</td></tr><tr><td>🏠🏠 2 riads</td><td>${s.rents[2]}</td></tr><tr><td>🏠🏠🏠 3 riads</td><td>${s.rents[3]}</td></tr><tr><td>🏰 Palace</td><td>${s.rents[4]}</td></tr>
          <tr><td>Build cost (each)</td><td>${hc}</td></tr>`;
      } else h += s.rents.map((r, k) => `<tr><td>${k + 1} airport${k ? 's' : ''} owned</td><td>${r}</td></tr>`).join('');
      h += `<tr><td>Price</td><td>${s.price}</td></tr><tr><td>Mortgage value</td><td>${s.price / 2}</td></tr></table>`;
      const o = pr.owner && pl(pr.owner);
      h += `<p>${o ? `Owner: <b style="color:${o.color}">${dot(o)} ${esc(o.name)}</b>` : 'Nobody owns it yet.'}${pr.mortgaged ? ' · <b>mortgaged</b>' : ''}${pr.houses ? ' · ' + (pr.houses === 4 ? 'palace 🏰' : pr.houses + ' riad(s)') : ''}${state.festival === i ? ' · 🎉 Moussem here (x2)' : ''}${o ? ` · current rent <b>${R.rentFor(state, i)}</b>` : ''}</p>`;
      if (s.note) h += `<p><b>${esc(s.note)}</b></p>`;
      if (o && o.id === me.id && state.phase === 'play') {
        const acts = [];
        const myTurn = R.cur(state).id === me.id;
        if (s.kind === 'city' && R.owns(state, me.id, s.group) && pr.houses < 4) acts.push(`<button class="btn green" data-t="build" ${myTurn ? '' : 'disabled'}>Build ${pr.houses === 3 ? 'palace 🏰' : 'riad 🏠'} (-${R.GROUPS[s.group].house})</button>`);
        if (pr.houses > 0) acts.push(`<button class="btn gold" data-t="sell">Sell building (+${R.GROUPS[s.group].house / 2})</button>`);
        if (!pr.mortgaged && !pr.houses) acts.push(`<button class="btn grey" data-t="mortgage">Mortgage (+${s.price / 2})</button>`);
        if (pr.mortgaged) acts.push(`<button class="btn blue" data-t="unmortgage">Unmortgage (-${Math.round(s.price * 0.55)})</button>`);
        h += `<div class="acts">${acts.join('')}</div>`;
        if (s.kind === 'city' && R.owns(state, me.id, s.group) && !myTurn) h += '<p class="muted">You can build on your own turn.</p>';
      }
    } else {
      const desc = {
        go: 'Every time you pass or land here, collect 200 Dh. Ahlan wa sahlan!',
        jail: '3okasha. If you were sent here, you are stuck: pay 50, use a Wasta card, or roll a double (3 tries). Otherwise you are just passing through.',
        jackpot: `Validé 😊 All taxes and fines land in this pot. Whoever stops here takes it all, then goes on holiday and skips their whole next turn. Current pot: ${state.pot} Dh.`,
        gotojail: 'Customs check! Go straight to 3okasha. You do not pass Bab Lmdina.',
        baraka: 'Draw a baraka card :blessing ,gft… si mousssa l9ass lik lkar-mossa 😱',
        mektoub: 'Draw a Mektoub card: it is written... good or bad, who knows.',
        tax: s.amount === 100 ? 'Pay 100 dirham Ahmida 😉' : `Pay ${s.amount} Dh into the Validé pot.`,
        moussem: 'Festival time! Choose one of your cities to host the Moussem: its rent is doubled until someone lands here again.',
      }[s.kind];
      h += `<h2>${esc(s.name)}</h2><p>${esc(desc)}</p>`;
    }
    openModal(h); modalKind = 'tile';
    $('modal').querySelectorAll('[data-t]').forEach((b) => b.onclick = () => send({ type: b.dataset.t, idx: i }));
  }

  // ---------- TRADE MODAL ----------
  $('newTradeBtn').onclick = () => tradeModal();
  function tradeModal(toId) {
    const others = state.players.filter((p) => p.id !== me.id && !p.bankrupt);
    if (!others.length) return toast('No one to trade with.', true);
    toId = toId || others[0].id;
    const T = pl(toId), M = myself();
    const tradable = (pid) => R.BOARD.filter((s) => state.props[s.idx] && state.props[s.idx].owner === pid);
    const list = (pid, name) => tradable(pid).map((s) => {
      const blocked = s.group && R.groupMembers(s.group).some((j) => state.props[j].houses > 0);
      return `<label><input type="checkbox" name="${name}" value="${s.idx}" ${blocked ? 'disabled title="Has buildings in its group"' : ''}><span class="sw" style="background:${s.group ? R.GROUPS[s.group].color : '#555'}"></span>${esc(s.name)}${state.props[s.idx].mortgaged ? ' (m)' : ''}</label>`;
    }).join('') || '<div class="muted">No cities</div>';
    openModal(`<h2>🤝 Propose a deal</h2>
      <label>With <select id="trTo">${others.map((p) => `<option value="${esc(p.id)}" ${p.id === toId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <div class="tcols"><div><h4>You give</h4>${list(me.id, 'give')}
        <label>Cash <input type="number" id="trGiveCash" min="0" max="${Math.max(0, M.cash)}" value="0"></label>
        ${M.wastas.length ? `<label>Wasta cards <input type="number" id="trGiveW" min="0" max="${M.wastas.length}" value="0"></label>` : ''}</div>
      <div><h4>You get</h4>${list(toId, 'get')}
        <label>Cash <input type="number" id="trGetCash" min="0" value="0"></label>
        ${T.wastas.length ? `<label>Wasta cards <input type="number" id="trGetW" min="0" max="${T.wastas.length}" value="0"></label>` : ''}</div></div>
      <div class="acts"><button class="btn green" id="trSend">Send offer</button></div>`);
    modalKind = 'trade';
    $('trTo').onchange = () => tradeModal($('trTo').value);
    $('trSend').onclick = () => {
      const pick = (n) => [...$('modal').querySelectorAll(`input[name=${n}]:checked`)].map((x) => +x.value);
      const num = (id) => ($(id) ? Math.max(0, Math.floor(+$(id).value || 0)) : 0);
      send({ type: 'proposeTrade', to: toId, give: { props: pick('give'), cash: num('trGiveCash'), wasta: num('trGiveW') }, get: { props: pick('get'), cash: num('trGetCash'), wasta: num('trGetW') } });
      closeModal();
    };
  }

  // ---------- GAME OVER ----------
  function showGameOver() {
    modalKind = 'over';
    const rk = state.ranking || [];
    const w = pl(state.winner);
    openModal(`<div class="win"><div class="big">🏆</div><h2>${w ? dot(w) + ' ' + esc(w.name) + ' wins the Rihla!' : 'Game over'}</h2>
      <table>${rk.map((r, k) => { const p = pl(r.id); return `<tr><td>${['🥇', '🥈', '🥉'][k] || k + 1 + '.'} ${dot(p)} ${esc(p.name)}</td><td>${r.w} Dh</td></tr>`; }).join('')}</table>
      <p class="muted">Net worth = cash + cities + buildings.</p>
      ${state.hostId === me.id ? '<button class="btn gold" id="againBtn">Play again with the same room</button>' : '<p class="muted">The host can start a new game.</p>'}</div>`);
    modalKind = 'over';
    if ($('againBtn')) $('againBtn').onclick = resetLobby;
  }
  function resetLobby() {
    if (!isHost) return;
    const old = state;
    let s = R.newGame(me.id);
    s.settings = old.settings;
    for (const p of old.players) if (p.bot || p.connected || p.id === me.id) {
      try { s = R.apply(s, p.id, { type: 'join', name: p.name, token: p.token, bot: p.bot, char: p.char, photo: p.photo }); } catch (e) {}
    }
    s.seq = old.seq + 1; // keep log ids increasing for everyone
    state = s; closeModal(); modalKind = null; commit();
  }

  // ---------- chat ----------
  $('chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('chatIn').value.trim(); if (!v) return; send({ type: 'chat', text: v }); $('chatIn').value = ''; };

  // ---------- boot ----------
  function boot() {
    if (!room) return showHome();
    if (!me.name) { // came from a shared link without a name yet
      const u = new URL(location.href); u.searchParams.delete('room'); u.searchParams.set('join', room);
      history.replaceState(null, '', u.toString()); qs.delete('room'); qs.set('join', room);
      room = ''; showHome(); $('nameIn').focus();
      toast('Write your name and pick a pawn, then press Join.');
      return;
    }
    $('home').hidden = true; $('game').hidden = false; $('roomInfo').hidden = false;
    $('roomCode').textContent = room;
    buildBoard();
    if (localStorage.getItem('rihla-host-' + room)) startHost(); else startClient();
    setTimeout(() => { initialRender = false; }, 1500);
  }
  window.addEventListener('beforeunload', (e) => { if (isHost && state && state.phase === 'play') { e.preventDefault(); e.returnValue = ''; } });
  boot();
  window.__rihla = { get state() { return state; }, send, me };
})();
