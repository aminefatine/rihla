/* Rihla — game engine. Pure logic, no DOM. The host's browser runs it and
   broadcasts the resulting state to everyone else. */
(function (root) {
  'use strict';

  // ---------- Board ----------
  const GROUPS = {
    sahara:  { name: 'Bled',        color: '#8d5a3b', house: 50 },
    rif:     { name: 'Algeria',   color: '#5fb4e6', house: 50 },
    latina:  { name: 'Latina Soul',   color: '#e0559b', house: 100 },
    levant:  { name: 'Levant & Tunis',color: '#f08a24', house: 100 },
    imperial:{ name: 'Europe',color:'#d63a2f', house: 150 },
    samba:   { name: 'Samba & Tango', color: '#f2c12e', house: 150 },
    nile:    { name: 'Nile & Gulf',   color: '#1f9d63', house: 200 },
    crown:   { name: 'The Crown',     color: '#2a3f9e', house: 200 },
  };

  // kind: go | city | air | baraka | mektoub | tax | jail | jackpot | gotojail | moussem
  const S = (o) => o;
  const BOARD = [
    S({ kind: 'go', name: 'Bab Lmdina', sub: 'Collect 200 when you pass' }),
    S({ kind: 'city', name: 'Youssoufia', flag: '🇲🇦', group: 'sahara', price: 60, base: 2 }),
    S({ kind: 'baraka', name: 'Barakat Simusa' }),
    S({ kind: 'city', name: 'Bouznika', flag: '🇲🇦', group: 'sahara', price: 60, base: 4 }),
    S({ kind: 'tax', name: 'Wedding Season', sub: 'Pay 100 dirham Ahmida 😉', amount: 100 }),
    S({ kind: 'air', name: 'Tanger Airport', flag: '✈️', price: 200 }),
    S({ kind: 'city', name: 'Ain ouda', flag: '🇩🇿', group: 'rif', price: 100, base: 6 }),
    S({ kind: 'city', name: 'Aïn tchaoumini', flag: '🇩🇿', group: 'rif', price: 100, base: 6 }),
    S({ kind: 'city', name: 'Tizi ouzou', flag: '🇩🇿', group: 'rif', price: 120, base: 8 }),
    S({ kind: 'jail', name: '3okasha', sub: 'Just passing through' }),
    S({ kind: 'city', name: 'La Havana', flag: '🇨🇺', group: 'latina', price: 140, base: 10 }),
    S({ kind: 'city', name: 'Cartagena', flag: '🇨🇴', group: 'latina', price: 140, base: 10 }),
    S({ kind: 'moussem', name: 'Moussem', sub: 'Festival! x2 rent' }),
    S({ kind: 'city', name: 'Blade che guevara', flag: '🇦🇷', group: 'latina', price: 160, base: 12 }),
    S({ kind: 'air', name: 'Agadir Airport', flag: '✈️', price: 200 }),
    S({ kind: 'city', name: 'Tunis', flag: '🇹🇳', group: 'levant', price: 180, base: 14 }),
    S({ kind: 'city', name: 'Amman', flag: '🇯🇴', group: 'levant', price: 180, base: 14 }),
    S({ kind: 'city', name: 'Beirut', flag: '🇱🇧', group: 'levant', price: 200, base: 16 }),
    S({ kind: 'jackpot', name: 'Validé 😊', sub: 'Take the pot, skip a turn' }),
    S({ kind: 'city', name: 'Berlin', flag: '🇩🇪', group: 'imperial', price: 220, base: 18 }),
    S({ kind: 'mektoub', name: 'Mektoub' }),
    S({ kind: 'city', name: 'Bruxelles', flag: '🇧🇪', group: 'imperial', price: 220, base: 18 }),
    S({ kind: 'city', name: 'Paris', flag: '🇫🇷', group: 'imperial', price: 240, base: 20 }),
    S({ kind: 'air', name: 'Marrakech Airport', flag: '✈️', price: 200 }),
    S({ kind: 'city', name: 'Mexico City', flag: '🇲🇽', group: 'samba', price: 260, base: 22 }),
    S({ kind: 'city', name: 'Buenos Aires', flag: '🇦🇷', group: 'samba', price: 260, base: 22 }),
    S({ kind: 'city', name: 'Rio de Janeiro', flag: '🇧🇷', group: 'samba', price: 280, base: 24 }),
    S({ kind: 'gotojail', name: 'Customs Check', sub: 'Go to 3okasha' }),
    S({ kind: 'city', name: 'Cairo', flag: '🇪🇬', group: 'nile', price: 300, base: 26 }),
    S({ kind: 'city', name: 'Doha', flag: '🇶🇦', group: 'nile', price: 300, base: 26 }),
    S({ kind: 'mektoub', name: 'Mektoub' }),
    S({ kind: 'city', name: 'Dubai', flag: '🇦🇪', group: 'nile', price: 320, base: 28 }),
    S({ kind: 'air', name: 'Oujda Airport', flag: '✈️', price: 200 }),
    S({ kind: 'city', name: 'San Francisco', flag: '🇺🇸', group: 'crown', price: 350, base: 35 }),
    S({ kind: 'tax', name: 'Ghrama lchikhat', sub: 'Pay 150', amount: 150 }),
    S({ kind: 'city', name: 'New York', flag: '🇺🇸', group: 'crown', note: 'Yarbe myti7ch fiha rayan', price: 400, base: 50 }),
  ];
  const N = BOARD.length; // 36
  const JAIL = 9, GO_MONEY = 200, JAIL_FINE = 50, FLY_FEE = 50;
  BOARD.forEach((s, i) => {
    s.idx = i;
    if (s.kind === 'city') {
      const b = s.base, cap = s.price * 4.5;
      s.rents = [b, b * 5, b * 15, Math.min(b * 35, cap), Math.min(b * 45, cap * 1.25)].map(Math.round);
    }
    if (s.kind === 'air') s.rents = [25, 50, 100, 200];
  });
  const AIRPORTS = BOARD.filter((s) => s.kind === 'air').map((s) => s.idx);
  const groupMembers = (g) => BOARD.filter((s) => s.group === g).map((s) => s.idx);

  // Pieces are plain strong colours (the token IS the colour).
  const TOKENS = ['#d62828', '#1d4ed8', '#15803d', '#7e22ce', '#111111', '#ea580c', '#db2777', '#0e7490'];
  const COLORS = TOKENS;
  const CHAR_IDS = ['ahmida', 'hajja', 'chikha', 'simoussa', 'rayan', 'lalla', 'moultaxi', 'pipiya', 'sahbi', 'charokhani', 'jessy', 'qwela', 'jojo'];
  const okPhoto = (x) => typeof x === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 16000;
  function setLook(st, me, a) {
    if (a.char !== undefined) { const c = String(a.char || ''); if (!c) me.char = ''; else if (CHAR_IDS.includes(c) && !st.players.some((p) => p !== me && p.char === c)) me.char = c; }
    if (a.photo !== undefined) me.photo = okPhoto(a.photo) ? a.photo : '';
  }

  // ---------- Cards (original texts) ----------
  const BARAKA = [
    { t: 'Your aunt in Paris sent you money "for coffee". Collect 100.', a: ['cash', 100] },
    { t: 'Your couscous Friday went viral online. Collect 150.', a: ['cash', 150] },
    { t: 'You won the derb football tournament. Collect 50.', a: ['cash', 50] },
    { t: 'A grand taxi driver gave you the exact change back. A miracle! Collect 20.', a: ['cash', 20] },
    { t: 'You sold your old phone online for more than you paid. Collect 75.', a: ['cash', 75] },
    { t: 'The ATM glitched in your favour. Collect 120.', a: ['cash', 120] },
    { t: 'Your mint tea is the best in the neighbourhood. Every player pays you 20 for a glass.', a: ['each', 20] },
    { t: 'Your cousin is getting married. Every player gives you 10 as a gift.', a: ['each', 10] },
    { t: 'Road trip to Bab Lmdina! Advance there and collect 200.', a: ['goto', 0] },
    { t: 'Weekend in Ain ouda. Advance there (collect 200 if you pass Bab Lmdina).', a: ['goto', 6] },
    { t: 'Business class upgrade! Advance to New York.', a: ['goto', 35] },
    { t: 'Cheap flight promo. Go to the nearest airport (pay normal rent if it is owned).', a: ['nearestAir'] },
    { t: 'WASTA! You know someone at 3okasha. Keep this card to get out for free.', a: ['wasta'] },
    { t: 'Henna night tips were generous. Collect 40.', a: ['cash', 40] },
  ];
  const MEKTOUB = [
    { t: 'Speed camera on the autoroute. Pay 60.', a: ['cash', -60] },
    { t: 'Your phone fell in the hammam bucket. Pay 80.', a: ['cash', -80] },
    { t: 'Customs found 12 kilos of chebakia in your suitcase. Go straight to 3okasha!', a: ['jail'] },
    { t: 'You forgot your keys. Go back 3 spaces.', a: ['back', 3] },
    { t: 'Renovation season. Pay 40 per riad and 115 per palace you own.', a: ['repairs', 40, 115] },
    { t: 'Your in-laws are visiting for a week. Pay 100 for the feasts.', a: ['cash', -100] },
    { t: 'Lost in the streets of Bruxelles... Advance to Bruxelles (collect 200 if you pass Bab Lmdina).', a: ['goto', 21] },
    { t: 'You ate the last msemen. Pay each player 25 as an apology.', a: ['each', -25] },
    { t: 'The petit taxi took "the scenic route". Pay 30.', a: ['cash', -30] },
    { t: 'Morocco won the match! Everyone dances in the street. Every player collects 50.', a: ['all', 50] },
    { t: 'You helped a stranger with directions. He was a film producer! Collect 100.', a: ['cash', 100] },
    { t: 'Wedding invitation in San Francisco. Fly there now (collect 200 if you pass Bab Lmdina).', a: ['goto', 33] },
    { t: 'WASTA! Your uncle knows the chief. Keep this card to get out of 3okasha free.', a: ['wasta'] },
    { t: 'Bad exchange rate at the airport. Pay 50.', a: ['cash', -50] },
  ];

  // ---------- Helpers ----------
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const die = () => 1 + Math.floor(Math.random() * 6);
  const rid = () => Math.random().toString(36).slice(2, 9);

  function newGame(hostId) {
    const props = {};
    BOARD.forEach((s) => { if (s.price) props[s.idx] = { owner: null, houses: 0, mortgaged: false }; });
    return {
      v: 1, phase: 'lobby', hostId, players: [], props, turn: 0, dice: [0, 0], doubles: 0,
      stage: 'roll', pending: null, pot: 0, festival: null, round: 1,
      decks: { baraka: shuffle(BARAKA.map((_, i) => i)), mektoub: shuffle(MEKTOUB.map((_, i) => i)) },
      card: null, log: [], trades: [], settings: { startCash: 1500, maxRounds: 20 }, winner: null, seq: 0,
    };
  }

  const P = (st, id) => st.players.find((p) => p.id === id);
  const cur = (st) => st.players[st.turn];
  const active = (st) => st.players.filter((p) => !p.bankrupt);
  function log(st, msg, kind, snd) {
    const e = { m: msg, k: kind || '', id: ++st.seq };
    if (snd) e.s = snd;
    st.log.push(e);
    if (st.log.length > 80) st.log.splice(0, st.log.length - 80);
  }
  const owns = (st, pid, g) => groupMembers(g).every((i) => st.props[i].owner === pid);
  const fmt = (n) => (n < 0 ? '-' : '') + Math.abs(n) + ' Dh';

  function rentFor(st, idx, diceTotal) {
    const s = BOARD[idx], pr = st.props[idx];
    if (!pr || pr.owner == null || pr.mortgaged) return 0;
    let r;
    if (s.kind === 'air') {
      const n = AIRPORTS.filter((i) => st.props[i].owner === pr.owner).length;
      r = s.rents[n - 1];
    } else {
      r = pr.houses > 0 ? s.rents[pr.houses] : s.base * (owns(st, pr.owner, s.group) ? 2 : 1);
    }
    if (st.festival === idx) r *= 2;
    return r;
  }

  function netWorth(st, pid) {
    const p = P(st, pid); let w = p.cash;
    for (const k in st.props) {
      const pr = st.props[k]; if (pr.owner !== pid) continue;
      const s = BOARD[k];
      w += pr.mortgaged ? s.price / 2 : s.price;
      if (s.group) w += pr.houses * GROUPS[s.group].house;
    }
    return w;
  }

  // Money: amounts can drive a player below zero; they then must raise cash or go bankrupt.
  function pay(st, from, to, amount, why) {
    if (amount <= 0) return;
    const a = P(st, from);
    const before = a.cash;
    a.cash -= amount;
    if (before > -700 && a.cash <= -700) log(st, `😱 ${a.name} is ${-a.cash} Dh in debt!`, 'bad', 'debt2');
    else if (before > -400 && a.cash <= -400) log(st, `😬 ${a.name} is ${-a.cash} Dh in debt!`, 'bad', 'debt1');
    if (to === 'pot') st.pot += amount;
    else if (to) { P(st, to).cash += amount; }
    if (a.cash < 0) a.creditor = to && to !== 'pot' ? to : null;
  }

  // ---------- Movement & landing ----------
  function moveTo(st, p, dest, passGo) {
    if (passGo && dest < p.pos) { p.cash += GO_MONEY; log(st, `${p.name} passed Bab Lmdina: +${GO_MONEY} Dh`, 'good'); }
    p.pos = dest;
    land(st, p);
  }

  function sendToJail(st, p) {
    p.pos = JAIL; p.inJail = true; p.jailTurns = 0; st.doubles = 0;
    log(st, `🚨 ${p.name} goes to 3okasha!`, 'bad');
    st.stage = 'done'; st.pending = null; st.jailedThisTurn = true;
  }

  function land(st, p) {
    const s = BOARD[p.pos];
    st.stage = 'done'; st.pending = null;
    if (s.kind === 'city' || s.kind === 'air') {
      const pr = st.props[s.idx];
      if (pr.owner == null) {
        st.stage = 'buy'; st.pending = { idx: s.idx };
      } else if (pr.owner !== p.id) {
        const amt = rentFor(st, s.idx);
        if (amt > 0) { st.stage = 'rent'; st.pending = { idx: s.idx, amount: amt, to: pr.owner }; }
        else log(st, `${s.name} is mortgaged: no rent.`);
      } else if (s.kind === 'air') {
        st.pending = { canFly: true };
      }
    } else if (s.kind === 'tax') {
      log(st, `${p.name} paid ${s.amount} Dh (${s.name}) into the Validé pot.`, 'bad', s.idx === 34 ? (Math.random() < 0.5 ? 'chikha1' : 'chikha2') : null);
      pay(st, p.id, 'pot', s.amount);
    } else if (s.kind === 'jackpot') {
      st.valideCount = (st.valideCount || 0) + 1;
      const vs = st.valideCount === 1 ? 'valide1' : 'valide2';
      if (st.pot > 0) { log(st, `🏖️ Validé! ${p.name} takes the pot: ${st.pot} Dh!`, 'good', vs); p.cash += st.pot; st.pot = 0; }
      else log(st, `🏖️ Validé! ${p.name} goes on holiday (the pot is empty).`, '', vs);
      p.skipNext = true;
      log(st, `😴 ${p.name} will rest and skip their next turn.`);
    } else if (s.kind === 'gotojail') {
      sendToJail(st, p);
    } else if (s.kind === 'baraka' || s.kind === 'mektoub') {
      drawCard(st, p, s.kind);
    } else if (s.kind === 'moussem') {
      const mine = BOARD.filter((b) => b.kind === 'city' && st.props[b.idx].owner === p.id && !st.props[b.idx].mortgaged);
      if (mine.length) { st.stage = 'moussem'; st.pending = {}; }
      else { st.festival = null; log(st, `🎉 ${p.name} joins the Moussem but owns no city to host it. The festival ends.`); }
    }
  }

  function drawCard(st, p, deck) {
    const D = deck === 'baraka' ? BARAKA : MEKTOUB;
    if (!st.decks[deck].length) st.decks[deck] = shuffle(D.map((_, i) => i).filter((i) => !(D[i].a[0] === 'wasta' && st.players.some((q) => (q.wastas || []).includes(deck + i)))));
    const i = st.decks[deck].shift();
    const c = D[i];
    st.card = { deck, text: c.t, for: p.id, id: ++st.seq };
    log(st, `${deck === 'baraka' ? '✨ Barakat Simusa' : '🔮 Mektoub'} for ${p.name}: ${c.t}`, 'card');
    const [type, x, y] = c.a;
    if (type === 'cash') { if (x > 0) p.cash += x; else pay(st, p.id, 'pot', -x); }
    else if (type === 'each') {
      for (const q of active(st)) if (q.id !== p.id) { if (x > 0) pay(st, q.id, p.id, x); else pay(st, p.id, q.id, -x); }
    } else if (type === 'all') { for (const q of active(st)) q.cash += x; }
    else if (type === 'goto') { moveTo(st, p, x, true); return; }
    else if (type === 'back') { p.pos = (p.pos - x + N) % N; land(st, p); return; }
    else if (type === 'jail') { sendToJail(st, p); return; }
    else if (type === 'wasta') { p.wastas = (p.wastas || []).concat(deck + i); }
    else if (type === 'repairs') {
      let tot = 0;
      for (const k in st.props) { const pr = st.props[k]; if (pr.owner === p.id) tot += pr.houses === 4 ? y : pr.houses * x; }
      pay(st, p.id, 'pot', tot);
    } else if (type === 'nearestAir') {
      let d = p.pos; do { d = (d + 1) % N; } while (BOARD[d].kind !== 'air');
      moveTo(st, p, d, true); return;
    }
    if (st.stage !== 'buy' && st.stage !== 'rent') { st.stage = 'done'; }
  }

  // ---------- Turn flow ----------
  function nextTurn(st) {
    st.card = null; st.doubles = 0; st.jailedThisTurn = false; st.pending = null;
    if (active(st).length <= 1) return finish(st);
    let i = st.turn;
    do {
      i = (i + 1) % st.players.length;
      if (i === 0) st.round++;
      if (st.players[i].bankrupt) continue;
      if (st.players[i].skipNext && active(st).length > 1) {
        st.players[i].skipNext = false;
        log(st, `😴 ${st.players[i].name} is on holiday at Validé and skips this turn.`);
        continue;
      }
      break;
    } while (true);
    st.turn = i; st.stage = 'roll'; st.dice = [0, 0];
    if (st.settings.maxRounds && st.round > st.settings.maxRounds) return finish(st);
    log(st, `— ${st.players[i].name}'s turn —`, 'turn');
  }

  function finish(st) {
    st.phase = 'over';
    const ranked = active(st).map((p) => ({ id: p.id, w: netWorth(st, p.id) })).sort((a, b) => b.w - a.w);
    st.winner = ranked.length ? ranked[0].id : null;
    st.ranking = ranked;
    if (st.winner) log(st, `🏆 ${P(st, st.winner).name} wins the Rihla!`, 'good');
  }

  function bankrupt(st, p, quiet) {
    const to = p.creditor && P(st, p.creditor) && !P(st, p.creditor).bankrupt ? p.creditor : null;
    for (const k in st.props) {
      const pr = st.props[k];
      if (pr.owner !== p.id) continue;
      pr.houses = 0;
      if (to) pr.owner = to; else { pr.owner = null; pr.mortgaged = false; }
      if (st.festival == k && !to) st.festival = null;
    }
    if (to && p.cash > 0) P(st, to).cash += p.cash;
    p.cash = 0; p.bankrupt = true; p.wastas = [];
    st.trades = st.trades.filter((t) => t.from !== p.id && t.to !== p.id);
    if (!quiet) log(st, `💸 ${p.name} is bankrupt${to ? ' — everything goes to ' + P(st, to).name : ''}.`, 'bad', 'bankrupt');
    if (cur(st).id === p.id) nextTurn(st);
    else if (active(st).length <= 1) finish(st);
  }

  // ---------- Actions ----------
  function err(m) { const e = new Error(m); e.game = true; throw e; }

  function apply(st0, pid, a) {
    const st = clone(st0);
    const me = P(st, pid);
    const t = a.type;

    // Lobby
    if (t === 'join') {
      if (me) { me.name = clean(a.name) || me.name; if (TOKENS.includes(a.token) && !st.players.some((p) => p !== me && p.token === a.token)) { me.token = a.token; me.color = a.token; } setLook(st, me, a); me.connected = true; return st; }
      if ((st.banned || []).includes(pid)) err('The host removed you from this room.');
      if (st.phase !== 'lobby') err('The game already started.');
      if (st.players.length >= 8) err('Room is full (8 players).');
      let token = TOKENS.includes(a.token) && !st.players.some((p) => p.token === a.token) ? a.token : TOKENS.find((tk) => !st.players.some((p) => p.token === tk));
      const color = token;
      st.players.push({ id: pid, name: clean(a.name) || 'Player', token, color, cash: 0, pos: 0, inJail: false, jailTurns: 0, wastas: [], bankrupt: false, bot: !!a.bot, connected: true });
      setLook(st, st.players[st.players.length - 1], a);
      log(st, `${clean(a.name) || 'Player'} joined the room.`);
      return st;
    }
    if (t === 'chat') {
      if (!me) err('Not in game');
      const text = String(a.text || '').slice(0, 200).trim(); if (!text) return st0;
      log(st, `${me.name}: ${text}`, 'chat'); return st;
    }
    if (t === 'kick') {
      if (pid !== st.hostId) err('Only the host can do that.');
      const k = P(st, a.id);
      if (!k || k.id === st.hostId) err('You cannot remove that player.');
      if (!k.bot) st.banned = (st.banned || []).concat(k.id);
      if (st.phase === 'lobby') { st.players = st.players.filter((p) => p.id !== k.id); log(st, `👢 ${k.name} was removed by the host.`); return st; }
      if (k.bankrupt) err('That player is already out.');
      log(st, `👢 ${k.name} was removed by the host. Their cities go back to the bank.`, 'bad');
      k.creditor = null; k.kicked = true;
      bankrupt(st, k, true);
      return st;
    }
    if (t === 'addBot' || t === 'settings' || t === 'start') {
      if (pid !== st.hostId) err('Only the host can do that.');
      if (st.phase !== 'lobby') err('Game already started.');
      if (t === 'addBot') {
        if (st.players.length >= 8) err('Room is full.');
        const names = ['Hajja Bot', 'Si Robot', 'Lalla Byte', 'Moul Chip', 'Bot Ennas', 'Abdel-Bot'];
        const name = names.find((n) => !st.players.some((p) => p.name === n)) || 'Bot';
        return apply(st, 'bot-' + rid(), { type: 'join', name, bot: true });
      }
      if (t === 'settings') {
        const sc = +a.startCash, mr = +a.maxRounds;
        if ([1000, 1500, 2000].includes(sc)) st.settings.startCash = sc;
        if ([0, 10, 15, 20, 30].includes(mr)) st.settings.maxRounds = mr;
        return st;
      }
      if (t === 'start') {
        if (st.players.length < 2) err('Need at least 2 players (add a bot to try it alone).');
        st.phase = 'play';
        shuffle(st.players);
        st.players.forEach((p) => { p.cash = st.settings.startCash; p.pos = 0; });
        st.turn = 0; st.stage = 'roll'; st.round = 1;
        log(st, `🐪 The Rihla begins! ${st.players[0].name} rolls first.`, 'turn');
        return st;
      }
    }
    if (st.phase !== 'play') err('The game is not running.');
    if (!me || me.bankrupt) err('You are not playing.');
    const isTurn = cur(st).id === pid;
    const needTurn = () => { if (!isTurn) err("It's not your turn."); };

    switch (t) {
      case 'roll': {
        needTurn();
        if (st.stage !== 'roll') err('You cannot roll now.');
        if (me.cash < 0) err('You are in debt: sell, mortgage or declare bankruptcy first.');
        const d = [die(), die()]; st.dice = d; st.card = null;
        const dbl = d[0] === d[1], tot = d[0] + d[1];
        log(st, `🎲 ${me.name} rolled ${d[0]} + ${d[1]}${dbl ? ' (double!)' : ''}`, '', 'dice');
        if (me.inJail) {
          if (dbl) { me.inJail = false; me.jailTurns = 0; log(st, `${me.name} rolled a double and walks out of 3okasha.`, 'good'); moveTo(st, me, (me.pos + tot) % N, true); st.doubles = 3; /* no extra roll */ if (st.stage === 'roll') st.stage = 'done'; return st; }
          me.jailTurns++;
          if (me.jailTurns >= 3) {
            pay(st, me.id, 'pot', JAIL_FINE); me.inJail = false; me.jailTurns = 0;
            log(st, `${me.name} paid the ${JAIL_FINE} Dh fine after 3 tries and moves on.`);
            moveTo(st, me, (me.pos + tot) % N, true); st.doubles = 3; return st;
          }
          st.stage = 'done'; return st;
        }
        if (dbl) { st.doubles++; if (st.doubles >= 3) { log(st, `Three doubles in a row? Suspicious...`); sendToJail(st, me); return st; } }
        else st.doubles = 3; // marks "no more rolls"
        moveTo(st, me, (me.pos + tot) % N, true);
        return st;
      }
      case 'jailPay': case 'jailWasta': {
        needTurn();
        if (!me.inJail || st.stage !== 'roll') err('Not now.');
        if (t === 'jailWasta') {
          if (!me.wastas.length) err('You have no Wasta card.');
          const w = me.wastas.pop();
          const deck = w.startsWith('baraka') ? 'baraka' : 'mektoub';
          st.decks[deck].push(+w.slice(deck.length));
          log(st, `🤝 ${me.name} used Wasta and left 3okasha.`, 'good');
        } else {
          if (me.cash < JAIL_FINE) err('Not enough cash.');
          pay(st, me.id, 'pot', JAIL_FINE);
          log(st, `${me.name} paid ${JAIL_FINE} Dh to leave 3okasha.`);
        }
        me.inJail = false; me.jailTurns = 0; st.doubles = 0;
        return st;
      }
      case 'buy': {
        needTurn();
        if (st.stage !== 'buy') err('Nothing to buy.');
        const s = BOARD[st.pending.idx];
        if (me.cash < s.price) err('Not enough cash.');
        me.cash -= s.price; st.props[s.idx].owner = me.id;
        log(st, `🏷️ ${me.name} bought ${s.name} for ${s.price} Dh.`, 'buy', s.kind === 'air' ? 'airport' : null);
        if (s.group && owns(st, me.id, s.group)) log(st, `⭐ ${me.name} owns all of ${GROUPS[s.group].name}! Rent doubles and riads can be built.`, 'good', 'set');
        st.stage = 'done'; st.pending = s.kind === 'air' ? { canFly: false } : null;
        return st;
      }
      case 'skip': {
        needTurn();
        if (st.stage === 'buy') { log(st, `${me.name} passed on ${BOARD[st.pending.idx].name}.`); }
        else if (st.stage === 'moussem') { log(st, `${me.name} skipped the Moussem.`); }
        else err('Nothing to skip.');
        st.stage = 'done'; st.pending = null; return st;
      }
      case 'payRent': case 'bargain': {
        needTurn();
        if (st.stage !== 'rent') err('No rent due.');
        const pd = st.pending; let amt = pd.amount;
        const owner = P(st, pd.to);
        if (t === 'bargain') {
          if (BOARD[pd.idx].kind !== 'city') err('You can only bargain on cities.');
          const r = die();
          const f = r <= 2 ? 1.5 : r <= 4 ? 1 : 0.5;
          amt = Math.round(amt * f);
          st.bargain = { roll: r, f, id: ++st.seq };
          log(st, `🫖 ${me.name} bargains with ${owner.name}... rolled ${r}: ${f === 1.5 ? 'the seller got angry, +50%!' : f === 1 ? 'no deal, full price.' : 'great haggling, half price!'}`, f < 1 ? 'good' : f > 1 ? 'bad' : '');
        }
        pay(st, me.id, pd.to, amt);
        log(st, `${me.name} paid ${amt} Dh rent to ${owner.name} for ${BOARD[pd.idx].name}.`, 'rent');
        st.stage = 'done'; st.pending = null; return st;
      }
      case 'moussem': {
        needTurn();
        if (st.stage !== 'moussem') err('Not now.');
        const s = BOARD[a.idx];
        if (!s || s.kind !== 'city' || st.props[s.idx].owner !== me.id) err('Pick one of your cities.');
        st.festival = s.idx;
        log(st, `🎉 ${me.name} hosts the Moussem in ${s.name}: rent there is doubled until the next Moussem!`, 'good');
        st.stage = 'done'; st.pending = null; return st;
      }
      case 'fly': {
        needTurn();
        if (st.stage !== 'done' || !st.pending || !st.pending.canFly) err('You can only fly after landing on your own airport.');
        if (!AIRPORTS.includes(a.to) || a.to === me.pos) err('Pick another airport.');
        if (me.cash < FLY_FEE) err('Not enough cash.');
        pay(st, me.id, 'pot', FLY_FEE);
        log(st, `✈️ ${me.name} flies to ${BOARD[a.to].name} (${FLY_FEE} Dh ticket).`);
        moveTo(st, me, a.to, true);
        if (st.pending && st.pending.canFly) st.pending = null;
        return st;
      }
      case 'endTurn': {
        needTurn();
        if (st.stage === 'roll' && !me.inJail) err('Roll the dice first.');
        if (st.stage === 'roll' && me.inJail) err('Roll, pay or use Wasta first.');
        if (st.stage === 'buy' || st.stage === 'rent' || st.stage === 'moussem') err('Finish your action first.');
        if (me.cash < 0) err('You are in debt: sell, mortgage, trade or declare bankruptcy.');
        if (st.doubles > 0 && st.doubles < 3 && !st.jailedThisTurn && !me.inJail) { st.stage = 'roll'; st.pending = null; st.card = null; log(st, `${me.name} rolled a double: roll again!`); return st; }
        nextTurn(st); return st;
      }
      case 'build': case 'sell': case 'mortgage': case 'unmortgage': {
        const s = BOARD[a.idx], pr = s && st.props[s.idx];
        if (!pr || pr.owner !== me.id) err('Not your property.');
        if (t === 'build') {
          needTurn();
          if (s.kind !== 'city') err('Only cities get riads.');
          if (!owns(st, me.id, s.group)) err('Own the whole color group first.');
          const g = groupMembers(s.group);
          if (g.some((i) => st.props[i].mortgaged)) err('Unmortgage the group first.');
          if (pr.houses >= 4) err('Already a palace.');
          if (g.some((i) => st.props[i].houses < pr.houses)) err('Build evenly across the group.');
          const c = GROUPS[s.group].house; if (me.cash < c) err('Not enough cash.');
          me.cash -= c; pr.houses++;
          log(st, `🏗️ ${me.name} built ${pr.houses === 4 ? 'a palace 🏰' : 'a riad 🏠'} in ${s.name}.`, 'buy', pr.houses === 4 ? 'palace' : 'build');
        } else if (t === 'sell') {
          if (pr.houses <= 0) err('Nothing to sell.');
          const g = groupMembers(s.group);
          if (g.some((i) => st.props[i].houses > pr.houses)) err('Sell evenly across the group.');
          pr.houses--; me.cash += GROUPS[s.group].house / 2;
          log(st, `${me.name} sold a building in ${s.name} (+${GROUPS[s.group].house / 2} Dh).`);
        } else if (t === 'mortgage') {
          if (pr.mortgaged) err('Already mortgaged.');
          if (s.group && groupMembers(s.group).some((i) => st.props[i].houses > 0)) err('Sell the buildings in this group first.');
          pr.mortgaged = true; me.cash += s.price / 2;
          if (st.festival === s.idx) st.festival = null;
          log(st, `${me.name} mortgaged ${s.name} (+${s.price / 2} Dh).`);
        } else {
          if (!pr.mortgaged) err('Not mortgaged.');
          const c = Math.round(s.price * 0.55); if (me.cash < c) err('Not enough cash.');
          me.cash -= c; pr.mortgaged = false;
          log(st, `${me.name} lifted the mortgage on ${s.name} (-${c} Dh).`);
        }
        return st;
      }
      case 'bankrupt': {
        bankrupt(st, me); return st;
      }
      case 'proposeTrade': {
        const other = P(st, a.to);
        if (!other || other.bankrupt || other.id === me.id) err('Pick another player.');
        const tr = { id: rid(), from: me.id, to: other.id, give: cleanSide(a.give), get: cleanSide(a.get) };
        validateTrade(st, tr, false);
        if (!tr.give.props.length && !tr.get.props.length && !tr.give.cash && !tr.get.cash && !tr.give.wasta && !tr.get.wasta) err('Empty trade.');
        st.trades = st.trades.filter((x) => !(x.from === me.id && x.to === other.id));
        st.trades.push(tr);
        log(st, `🤝 ${me.name} proposed a deal to ${other.name}.`, 'trade');
        return st;
      }
      case 'acceptTrade': case 'rejectTrade': {
        const tr = st.trades.find((x) => x.id === a.id);
        if (!tr) err('That offer is gone.');
        if (t === 'rejectTrade') {
          if (tr.to !== me.id && tr.from !== me.id) err('Not your deal.');
          st.trades = st.trades.filter((x) => x !== tr);
          log(st, tr.from === me.id ? `${me.name} cancelled their offer.` : `❌ ${me.name} said "la, shukran" to ${P(st, tr.from).name}'s deal.`);
          return st;
        }
        if (tr.to !== me.id) err('Not your deal.');
        validateTrade(st, tr, true);
        const A = P(st, tr.from), B = me;
        tr.give.props.forEach((i) => { st.props[i].owner = B.id; });
        tr.get.props.forEach((i) => { st.props[i].owner = A.id; });
        A.cash += tr.get.cash - tr.give.cash; B.cash += tr.give.cash - tr.get.cash;
        for (let k = 0; k < tr.give.wasta; k++) B.wastas.push(A.wastas.pop());
        for (let k = 0; k < tr.get.wasta; k++) A.wastas.push(B.wastas.pop());
        st.trades = st.trades.filter((x) => x !== tr);
        st.trades = st.trades.filter((x) => { try { validateTrade(st, x, true); return true; } catch (e) { return false; } });
        log(st, `✅ Deal done between ${A.name} and ${B.name}! ${describeTrade(st, tr)}`, 'trade');
        return st;
      }
    }
    err('Unknown action');
  }

  function clean(s) { return String(s || '').replace(/[<>]/g, '').trim().slice(0, 16); }
  function cleanSide(x) {
    x = x || {};
    return { props: [...new Set((x.props || []).map(Number).filter((i) => st_isProp(i)))], cash: Math.max(0, Math.floor(+x.cash || 0)), wasta: Math.max(0, Math.min(2, Math.floor(+x.wasta || 0))) };
  }
  function st_isProp(i) { return BOARD[i] && BOARD[i].price; }
  function validateTrade(st, tr, atAccept) {
    const A = P(st, tr.from), B = P(st, tr.to);
    if (!A || !B || A.bankrupt || B.bankrupt) err('A player left.');
    const chk = (side, who) => {
      for (const i of side.props) {
        const pr = st.props[i];
        if (pr.owner !== who.id) err(`${BOARD[i].name} is not ${who.name}'s.`);
        const s = BOARD[i];
        if (s.group && groupMembers(s.group).some((j) => st.props[j].houses > 0)) err(`Sell the buildings in ${GROUPS[s.group].name} before trading ${s.name}.`);
      }
      if (side.wasta > (who.wastas || []).length) err(`${who.name} doesn't have that many Wasta cards.`);
      if (atAccept && side.cash > Math.max(0, who.cash)) err(`${who.name} doesn't have ${side.cash} Dh.`);
    };
    chk(tr.give, A); chk(tr.get, B);
  }
  function describeTrade(st, tr) {
    const side = (x) => [...x.props.map((i) => BOARD[i].name), x.cash ? x.cash + ' Dh' : '', x.wasta ? x.wasta + ' Wasta' : ''].filter(Boolean).join(', ') || 'nothing';
    return `${P(st, tr.from).name} gave ${side(tr.give)}; ${P(st, tr.to).name} gave ${side(tr.get)}.`;
  }

  // ---------- Simple bot ----------
  // Returns the next action for a bot, or null.
  function botAction(st, bot) {
    // respond to trades aimed at the bot
    const tr = st.trades.find((x) => x.to === bot.id);
    if (tr) {
      const val = (side) => side.props.reduce((s, i) => s + BOARD[i].price, 0) + side.cash + side.wasta * 50;
      const completes = tr.give.props.some((i) => BOARD[i].group && groupMembers(BOARD[i].group).every((j) => j === i || st.props[j].owner === bot.id));
      const breaks = tr.get.props.some((i) => BOARD[i].group && owns(st, bot.id, BOARD[i].group));
      const ok = !breaks && (val(tr.give) >= val(tr.get) * 1.25 || (completes && val(tr.give) >= val(tr.get) * 0.8)) && tr.get.cash <= bot.cash;
      return { type: ok ? 'acceptTrade' : 'rejectTrade', id: tr.id };
    }
    if (st.phase !== 'play' || cur(st).id !== bot.id) return null;
    // debt handling
    if (bot.cash < 0 && st.stage !== 'rent' && st.stage !== 'buy' && st.stage !== 'moussem') {
      const mine = BOARD.filter((s) => s.price && st.props[s.idx].owner === bot.id);
      const withH = mine.filter((s) => st.props[s.idx].houses > 0 && !groupMembers(s.group).some((j) => st.props[j].houses > st.props[s.idx].houses));
      if (withH.length) return { type: 'sell', idx: withH[0].idx };
      const m = mine.find((s) => !st.props[s.idx].mortgaged && !(s.group && groupMembers(s.group).some((j) => st.props[j].houses > 0)));
      if (m) return { type: 'mortgage', idx: m.idx };
      return { type: 'bankrupt' };
    }
    switch (st.stage) {
      case 'roll':
        if (bot.inJail && bot.wastas.length) return { type: 'jailWasta' };
        if (bot.inJail && bot.cash > 400 && st.round > 2) return { type: 'jailPay' };
        return { type: 'roll' };
      case 'buy': {
        const s = BOARD[st.pending.idx];
        return { type: bot.cash - s.price >= 120 ? 'buy' : 'skip' };
      }
      case 'rent':
        return { type: BOARD[st.pending.idx].kind === 'city' && Math.random() < 0.35 ? 'bargain' : 'payRent' };
      case 'moussem': {
        const mine = BOARD.filter((s) => s.kind === 'city' && st.props[s.idx].owner === bot.id && !st.props[s.idx].mortgaged);
        mine.sort((x, y) => rentFor(st, y.idx) - rentFor(st, x.idx));
        return mine.length ? { type: 'moussem', idx: mine[0].idx } : { type: 'skip' };
      }
      case 'done': {
        // unmortgage / build when rich
        for (const s of BOARD) {
          const pr = st.props[s.idx];
          if (!pr || pr.owner !== bot.id) continue;
          if (pr.mortgaged && bot.cash > s.price * 0.55 + 300) return { type: 'unmortgage', idx: s.idx };
        }
        for (const s of BOARD) {
          if (s.kind !== 'city' || st.props[s.idx].owner !== bot.id || !owns(st, bot.id, s.group)) continue;
          const g = groupMembers(s.group), pr = st.props[s.idx];
          if (pr.houses < 4 && !g.some((i) => st.props[i].mortgaged) && !g.some((i) => st.props[i].houses < pr.houses) && bot.cash - GROUPS[s.group].house > 250) return { type: 'build', idx: s.idx };
        }
        return { type: 'endTurn' };
      }
    }
    return null;
  }

  const api = { BOARD, GROUPS, TOKENS, COLORS, N, JAIL, GO_MONEY, JAIL_FINE, FLY_FEE, AIRPORTS, BARAKA, MEKTOUB,
    newGame, apply, rentFor, netWorth, owns, groupMembers, botAction, cur, P, fmt, describeTrade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rihla = api;
})(this);
