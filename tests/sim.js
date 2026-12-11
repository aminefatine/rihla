const R = require('../engine.js');
let stats = { games: 0, finished: 0, errors: 0, turns: 0 }, errs = {};
for (let g = 0; g < 60; g++) {
  let st = R.newGame('h');
  st = R.apply(st, 'h', { type: 'join', name: 'Host' });
  const n = 1 + (g % 5);
  for (let i = 0; i < n; i++) st = R.apply(st, 'h', { type: 'addBot' });
  st = R.apply(st, 'h', { type: 'settings', startCash: 1500, maxRounds: g % 2 ? 0 : 30 });
  st.players[0].bot = true; // let host be a bot too
  st = R.apply(st, 'h', { type: 'start' });
  let steps = 0;
  while (st.phase === 'play' && steps < 6000) {
    steps++;
    let acted = false;
    for (const p of st.players) {
      if (p.bankrupt) continue;
      const a = R.botAction(st, p);
      if (!a) continue;
      try { st = R.apply(st, p.id, a); acted = true; break; }
      catch (e) { if (!e.game) throw e; errs[a.type + ': ' + e.message] = (errs[a.type + ': ' + e.message] || 0) + 1; stats.errors++;
        // fallback: try ending turn / bankrupt
        try { st = R.apply(st, p.id, { type: 'bankrupt' }); acted = true; break; } catch (e2) {}
      }
    }
    // random trades
    if (Math.random() < 0.02) {
      const ps = st.players.filter(p => !p.bankrupt);
      const A = ps[0], B = ps[1];
      if (A && B) {
        const ap = Object.keys(st.props).filter(k => st.props[k].owner === A.id).map(Number);
        const bp = Object.keys(st.props).filter(k => st.props[k].owner === B.id).map(Number);
        try { st = R.apply(st, A.id, { type: 'proposeTrade', to: B.id, give: { props: ap.slice(0, 1), cash: 50 }, get: { props: bp.slice(0, 1) } }); } catch (e) { if (!e.game) throw e; }
      }
    }
    if (!acted && st.phase === 'play') { console.log('STUCK', st.stage, R.cur(st)); break; }
    // invariant checks
    for (const k in st.props) { const pr = st.props[k]; if (pr.houses < 0 || pr.houses > 4) throw new Error('houses'); if (pr.owner && !R.P(st, pr.owner)) throw new Error('owner'); }
  }
  stats.games++; stats.turns += steps; if (st.phase === 'over') stats.finished++;
}
console.log(stats); console.log(errs);
