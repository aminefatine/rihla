/* Rihla — original cartoon characters players can pick as their piece.
   Each one is drawn on a circle in the player's own colour. */
(function (root) {
  'use strict';
  const SK = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
  const eyes = (y = 52) => `<circle cx="40" cy="${y}" r="4" fill="#1b1b1b"/><circle cx="60" cy="${y}" r="4" fill="#1b1b1b"/>`;
  const smile = (y = 66) => `<path d="M40 ${y} Q50 ${y + 9} 60 ${y}" stroke="#1b1b1b" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  const face = (skin) => `<circle cx="50" cy="55" r="27" fill="${skin}" stroke="#1b1b1b" stroke-width="2.5"/>`;

  const CHARS = [
    { id: 'ahmida', name: 'Ahmida', draw: () => face(SK[1]) + eyes() +
      `<path d="M37 63 Q44 58 50 62 Q56 58 63 63 Q56 67 50 64 Q44 67 37 63Z" fill="#1b1b1b"/>` +
      `<path d="M33 33 L36 17 L64 17 L67 33 Z" fill="#c1121f" stroke="#1b1b1b" stroke-width="2.5"/><path d="M50 17 Q58 12 60 24" stroke="#1b1b1b" stroke-width="2.5" fill="none"/>` },
    { id: 'hajja', name: 'Hajja', draw: () =>
      `<path d="M20 62 Q18 22 50 20 Q82 22 80 62 Q80 86 50 88 Q20 86 20 62Z" fill="#2a9d8f" stroke="#1b1b1b" stroke-width="2.5"/>` +
      `<circle cx="50" cy="58" r="20" fill="${SK[0]}" stroke="#1b1b1b" stroke-width="2.5"/>` +
      `<circle cx="42" cy="56" r="6" fill="none" stroke="#1b1b1b" stroke-width="2.5"/><circle cx="58" cy="56" r="6" fill="none" stroke="#1b1b1b" stroke-width="2.5"/><line x1="48" y1="56" x2="52" y2="56" stroke="#1b1b1b" stroke-width="2.5"/>` +
      `<circle cx="42" cy="56" r="2" fill="#1b1b1b"/><circle cx="58" cy="56" r="2" fill="#1b1b1b"/>` + smile(67) },
    { id: 'chikha', name: 'Chikha', draw: () =>
      `<path d="M22 58 Q20 22 50 22 Q80 22 78 58 L82 86 L18 86 Z" fill="#1b1b1b"/>` + face(SK[1]) +
      `<path d="M25 40 Q50 28 75 40" stroke="#f2b42c" stroke-width="5" fill="none"/><circle cx="50" cy="33" r="4" fill="#e63946" stroke="#f2b42c" stroke-width="2"/>` +
      `<path d="M35 49 l9 -3 M65 49 l-9 -3" stroke="#1b1b1b" stroke-width="2.5"/>` + eyes(54) +
      `<ellipse cx="50" cy="67" rx="7" ry="4.5" fill="#d00000"/>` },
    { id: 'simoussa', name: 'Si Moussa', draw: () => face(SK[2]) +
      `<path d="M25 60 Q28 90 50 90 Q72 90 75 60 Q66 74 50 72 Q34 74 25 60Z" fill="#4a3b30" stroke="#1b1b1b" stroke-width="2"/>` + eyes(52) +
      `<path d="M43 64 Q50 68 57 64" stroke="#f1e3d3" stroke-width="3" fill="none"/>` +
      `<path d="M24 40 Q26 18 50 18 Q74 18 76 40 Q50 32 24 40Z" fill="#fafafa" stroke="#1b1b1b" stroke-width="2.5"/><path d="M30 30 Q50 24 70 30" stroke="#d9d9d9" stroke-width="3" fill="none"/>` },
    { id: 'rayan', name: 'Rayan', draw: () => face(SK[0]) + eyes(56) + smile(68) +
      `<circle cx="36" cy="64" r="3.5" fill="#f4978e"/><circle cx="64" cy="64" r="3.5" fill="#f4978e"/>` +
      `<path d="M23 44 Q24 22 50 22 Q76 22 77 44 Z" fill="#1d4ed8" stroke="#1b1b1b" stroke-width="2.5"/><path d="M60 42 Q80 40 88 46 Q76 50 60 46Z" fill="#1d4ed8" stroke="#1b1b1b" stroke-width="2.5"/>` },
    { id: 'lalla', name: 'Lalla', draw: () =>
      `<circle cx="50" cy="22" r="11" fill="#5a3825" stroke="#1b1b1b" stroke-width="2.5"/>` +
      `<path d="M23 55 Q22 28 50 28 Q78 28 77 55 Q70 40 50 40 Q30 40 23 55Z" fill="#5a3825"/>` + face(SK[0]) +
      `<path d="M24 52 Q26 30 50 30 Q74 30 76 52 Q66 38 50 38 Q34 38 24 52Z" fill="#5a3825" stroke="#1b1b1b" stroke-width="2"/>` +
      `<circle cx="68" cy="30" r="5" fill="#ff5fa2"/><circle cx="68" cy="30" r="2" fill="#f2b42c"/>` +
      `<path d="M36 55 q4 -4 8 0 M56 55 q4 -4 8 0" stroke="#1b1b1b" stroke-width="3" fill="none" stroke-linecap="round"/>` + smile(66) },
    { id: 'moultaxi', name: 'Moul Taxi', draw: () => face(SK[2]) +
      `<rect x="30" y="46" width="17" height="11" rx="4" fill="#1b1b1b"/><rect x="53" y="46" width="17" height="11" rx="4" fill="#1b1b1b"/><line x1="47" y1="50" x2="53" y2="50" stroke="#1b1b1b" stroke-width="3"/>` +
      `<path d="M40 67 Q50 72 60 65" stroke="#1b1b1b" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
      `<path d="M25 40 Q26 22 50 22 Q74 22 75 40 Z" fill="#f2b42c" stroke="#1b1b1b" stroke-width="2.5"/><rect x="25" y="37" width="50" height="6" rx="3" fill="#1b1b1b"/>` },
    { id: 'pipiya', name: 'Lpipiya', draw: () =>
      [[30, 34], [42, 26], [56, 25], [69, 32], [76, 44], [24, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#2b1d14" stroke="#1b1b1b" stroke-width="2"/>`).join('') +
      face(SK[3]) + `<circle cx="40" cy="54" r="6" fill="#fff" stroke="#1b1b1b" stroke-width="2"/><circle cx="60" cy="54" r="6" fill="#fff" stroke="#1b1b1b" stroke-width="2"/><circle cx="41" cy="55" r="3" fill="#1b1b1b"/><circle cx="61" cy="55" r="3" fill="#1b1b1b"/>` +
      `<ellipse cx="50" cy="69" rx="6" ry="5" fill="#7a1010"/><path d="M47 72 Q50 77 53 72" fill="#ff7b9c"/>` },
    { id: 'sahbi', name: 'Grrr aw9 grr', draw: () =>
      `<path d="M28 88 Q50 78 72 88 L72 100 L28 100Z" fill="#f3ead8" stroke="#1b1b1b" stroke-width="2"/>` +
      `<path d="M22 50 L20 34 L28 38 L28 24 L37 31 L42 18 L49 28 L57 16 L61 29 L70 20 L71 33 L80 30 L78 50 Z" fill="#3b2a1e" stroke="#1b1b1b" stroke-width="2"/>` +
      face(SK[1]) +
      `<path d="M32 44 L45 49 M68 44 L55 49" stroke="#1b1b1b" stroke-width="4.5" stroke-linecap="round"/>` +
      `<circle cx="40" cy="54" r="5.5" fill="#fff" stroke="#1b1b1b" stroke-width="2"/><circle cx="60" cy="54" r="5.5" fill="#fff" stroke="#1b1b1b" stroke-width="2"/><circle cx="40" cy="54" r="2.5" fill="#1b1b1b"/><circle cx="60" cy="54" r="2.5" fill="#1b1b1b"/>` +
      `<path d="M38 64 Q50 60 62 64 Q62 80 50 81 Q38 80 38 64Z" fill="#6b0f0f" stroke="#1b1b1b" stroke-width="2.5"/><path d="M40 64.5 Q50 61.5 60 64.5 L59 68 Q50 66 41 68Z" fill="#fff"/><ellipse cx="50" cy="76" rx="6" ry="3.5" fill="#ff7b9c"/>` +
      `<path d="M42 82 Q50 92 58 82 Q50 86 42 82Z" fill="#3b2a1e"/>` },
    { id: 'charokhani', name: 'Charokhani', draw: () =>
      `<path d="M18 100 Q18 80 34 76 L66 76 Q82 80 82 100Z" fill="#d62828" stroke="#1b1b1b" stroke-width="2"/><path d="M22 90 L78 90 L80 96 L20 96Z" fill="#fff"/><line x1="50" y1="80" x2="50" y2="100" stroke="#fff" stroke-width="2"/>` +
      `<path d="M24 50 Q22 16 50 14 Q78 16 76 50 Z" fill="#fafafa" stroke="#1b1b1b" stroke-width="2.5"/>` +
      `<path d="M28 24 l5 4 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l4 3 M26 32 l5 4 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l5 4 M25 40 l5 4 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l5 4" stroke="#1b1b1b" stroke-width="2.6" fill="none"/>` +
      `<rect x="27" y="46" width="46" height="14" rx="5" fill="${SK[1]}" stroke="#1b1b1b" stroke-width="2"/>` +
      `<path d="M34 51 l8 1.5 M66 51 l-8 1.5" stroke="#1b1b1b" stroke-width="2.5" stroke-linecap="round"/><circle cx="41" cy="55" r="2.8" fill="#1b1b1b"/><circle cx="59" cy="55" r="2.8" fill="#1b1b1b"/>` +
      `<path d="M24 58 Q50 54 76 58 L74 78 Q50 84 26 78Z" fill="#c1121f" stroke="#1b1b1b" stroke-width="2.5"/>` +
      `<path d="M44 62 L47 76 M53 62 L50 76 M44 62 L53 62" stroke="#1b1b1b" stroke-width="3" fill="none"/><path d="M38 64 l3 6 M62 64 l-3 6" stroke="#fff" stroke-width="2"/>` +
      `<path d="M26 78 l-3 10 M31 80 l-2 10 M36 81 l-1 10" stroke="#a40e1a" stroke-width="2.5" stroke-linecap="round"/>` },
  ];
  function svg(id, color) {
    const c = CHARS.find((x) => x.id === id);
    if (!c) return '';
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="50" fill="${color || '#888'}"/>${c.draw()}</svg>`;
  }
  root.RihlaChars = { CHARS, svg, ids: CHARS.map((c) => c.id) };
})(this);
