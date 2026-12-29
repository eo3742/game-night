'use strict';
// My numbers: one person's own statistics, from the basics to ranges and predictions, and the achievements.
// Everything is worked out from the saved games each time, so nothing extra is saved, and fixing a score fixes all of it.
// Nothing here names, or measures anybody against, another player. No page code, so it can be tested on its own.
//
// A row: {t: what it is, v: the number as text, sub: a short second line, how: how it's worked out}
//        or {t, need: how many more are needed, unit}, which the page shows as "Insufficient Data".
if (typeof module !== 'undefined') globalThis.INSIGHT = require('./insight.js');
const PERSONAL = (() => {
  const Z = 1.28, DAY = 864e5, avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, sorted = l => [...l].sort((a, b) => a - b);
  const mid = l => { const s = sorted(l), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const sd = l => { const m = avg(l); return l.length > 1 ? Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / (l.length - 1)) : 0; };
  const r1 = v => Math.round(v * 10) / 10, N = v => (v < 0 ? '−' : '') + Math.abs(r1(v)).toLocaleString('en-US'), pct = v => Math.round(100 * v) + '%', S = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
  const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), day = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  // a row, or what is still missing before it can be shown
  const row = (t, has, need, f, how, unit = 'game') => has >= need ? { t, how, ...f() } : { t, how, need: need - has, unit };
  // the range a win percentage could really be in, 80% sure
  const range = (w, n) => { const p = w / n, c = (p + Z * Z / (2 * n)) / (1 + Z * Z / n), h = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / (1 + Z * Z / n); return [Math.max(0, c - h), Math.min(1, c + h)]; };
  const T90 = [0, 3.078, 1.886, 1.638, 1.533, 1.476, 1.44, 1.415, 1.397, 1.383, 1.372, 1.363, 1.356, 1.35, 1.345, 1.341, 1.337, 1.333, 1.33, 1.328];
  // how high somebody usually finishes, 0 to 100, where 50 is what luck gives. A game 30 games ago counts half
  const rating = L => {
    let a = 0, b = 0, c = 0; L.forEach((x, i) => { const w = .5 ** ((L.length - 1 - i) / 30), v = INSIGHT.spread(x.N), u = w / (12 * v); a += u * x.f; b += u; c += u * u * v; });
    const v = 100 * (a + 1) / (b + 2), h = b ? 128 * Math.sqrt(c) / b : 100; return { v: Math.round(v), lo: Math.max(0, Math.round(v - h)), hi: Math.min(100, Math.round(v + h)), n: L.length };
  };
  // does one group of their games stand out from the rest? `many` groups being compared asks for a clearer difference
  const cut = { 1: 1.645, 2: 1.96, 3: 2.13, 4: 2.24, 5: 2.33, 6: 2.39 }, apart = (a, b) => (avg(a.map(x => x.f)) - avg(b.map(x => x.f))) / Math.sqrt(a.reduce((s, x) => s + INSIGHT.spread(x.N), 0) / a.length ** 2 + b.reduce((s, x) => s + INSIGHT.spread(x.N), 0) / b.length ** 2);
  const groups = (L, key, least) => { const M = new Map(); for (const x of L) { const k = key(x); if (k == null) continue; if (!M.has(k)) M.set(k, []); M.get(k).push(x); } return [...M].filter(g => g[1].length >= least); };
  const stand = (G, all) => { const Q = G.filter(g => all.length > g[1].length), c = cut[Math.min(6, Q.length)] || 2.39; return Q.map(([k, l]) => ({ k, z: apart(l, all.filter(x => !l.includes(x))) })).filter(x => Math.abs(x.z) > c).sort((a, b) => b.z - a.z); };
  const seatOf = x => { const g = x.g.g; if (!g || x.g.teams || ['catan', 'tickets'].includes(x.kind) || g.players.length < 3) return null; const d = F7.def(g), i = g.players.findIndex(p => p.id === g.rounds[0].d), j = g.players.findIndex(p => p.id === x.pid), n = g.players.length, t = (j - i + n) % n; return i < 0 || j < 0 ? null : !d || d.deals ? t === 0 ? 'last' : t === 1 ? 'first' : 'mid' : t === 0 ? 'first' : t === n - 1 ? 'last' : 'mid'; };
  const SEAT = { first: 'going first', mid: 'in the middle', last: 'going last' };
  // expected number of new bests from luck alone after n scores
  const luckBests = n => { let s = 0; for (let i = 2; i <= n; i++) s += 1 / i; return s; };
  const bestsOf = (L, low) => { const out = []; for (const [i, x] of L.entries()) if (!out.length || (low ? x.s < out.at(-1).s : x.s > out.at(-1).s)) out.push({ s: x.s, at: x.at, i, id: x.id }); return out; };
  // how close to their own middle score counts as "the same": a tenth of the winning score, or of the middle score when there isn't one
  const near = (L, m) => L[0].g.goal ? L[0].g.goal / 10 : Math.max(Math.abs(m) / 10, L[0].g.rounds || 1);

  // the ways one game has been played, by this person, most played first
  const setups = (sums, key, kind) => { const M = new Map(); for (const s of sums) if (s.kind === kind && s.done && s.scores.some(x => x.key === key)) { const m = M.get(s.set) || { set: s.set, name: s.setn, n: 0 }; m.n++; M.set(s.set, m); } return [...M.values()].sort((a, b) => b.n - a.n || (a.set < b.set ? -1 : 1)); };

  // sums: every finished and ended game. kind: '' for all games. set: how it was played. level: 1 standard, 2 advanced, 3 expert
  function numbers(sums, key, { kind = '', set = '', level = 1, from = 0, name = k => k } = {}) {
    const own = sums.filter(s => s.scores.some(x => x.key === key) && (!kind || s.kind === kind)), early = own.filter(s => !s.done).length, all = INSIGHT.mine(sums, key), L = kind ? all.filter(x => x.kind === kind) : all, n = L.length, wins = L.filter(x => x.won).length, d = GAMES.defs[kind];
    if (kind && !set) set = setups(sums, key, kind)[0]?.set || '';
    const solo = own.filter(s => s.done && s.scores.length === 1).map(s => ({ s: s.scores[0].s, at: s.at, id: s.id, kind: s.kind, set: s.set, g: { goal: d?.span || d?.low ? 0 : s.goal || 0, rounds: s.rounds } })), low = !!d?.low, ten = kind === 'phase10';
    // scores: one way of playing one game. In Phase 10 points only say something about games that were won
    const P = kind ? [...L.filter(x => x.set === set && (!ten || x.won)), ...solo.filter(x => x.set === set && !ten)].sort((a, b) => a.at - b.at) : [], pts = P.map(x => x.s), best = low ? sorted(pts)[0] : sorted(pts).at(-1), worst = low ? sorted(pts).at(-1) : sorted(pts)[0], B = bestsOf(P, low);
    const fair = avg(L.map(x => 1 / x.N)), out = [], add = (t, rows, note) => { const r = rows.flat().filter(Boolean); if (r.length) out.push({ t, rows: r, note }); };
    let run = 0, top = 0, dry = 0, long = 0; for (const x of L) { if (x.won) { run++; dry = 0; top = Math.max(top, run); } else { run = 0; dry++; long = Math.max(long, dry); } }
    const win = (l = L) => l.filter(x => x.won).length, last = k => L.slice(-k), adv = level > 1, exp = level > 2, R = rating(L), ch = INSIGHT.change(L), F = l => pct(avg(l.map(x => x.f)));
    const kinds = groups(all, x => x.kind, 1).sort((a, b) => b[1].length - a[1].length), sizes = groups(L.filter(x => !x.g.teams), x => x.N, 10).sort((a, b) => a[0] - b[0]);
    add('The basics', [
      { t: 'Games played', v: N(n), sub: [early && `${early} ended early, not counted`, solo.length && `${S(solo.length, 'game')} alone, not counted`].filter(Boolean).join('. '), how: 'Finished games with 2 or more players or teams.' },
      { t: 'Wins', v: N(wins), how: 'A tie for first isn\'t a win for anyone.' },
      row('Win percentage', n, 5, () => ({ v: pct(wins / n), sub: `Luck alone would give about ${pct(fair)}` }), 'Wins out of games. What luck gives depends on how many were playing: a half with 2, a quarter with 4.'),
      row('Win streak now', wins, 2, () => ({ v: N(run) }), 'Wins in a row, up to today. A tie or a loss ends it.', 'win'),
      row('Longest win streak', wins, 2, () => ({ v: N(top) }), 'The most wins in a row, ever.', 'win'),
      row('Last 5 games', n, 5, () => ({ v: `${win(last(5))} won`, sub: kind && P.length >= 5 ? `Average score ${N(avg(pts.slice(-5)))}, usually ${N(avg(pts))}` : '' }), 'The five most recent.'),
      !kind && kinds.length ? { t: 'Most played', v: name(kinds[0][0]), sub: kinds.slice(0, 4).map(([k, l]) => `${name(k)} ${l.length}`).join(', '), how: 'Finished games of each kind.' } : null
    ]);
    if (!kind && n) { const G = kinds.filter(([, l]) => l.length >= 5); if (G.length) add('Wins by game', G.map(([k, l]) => ({ t: name(k), v: pct(win(l) / l.length), sub: `${win(l)} of ${l.length}. Luck alone: about ${pct(avg(l.map(x => 1 / x.N)))}`, how: 'Only games played 5 times or more.' }))); }
    if (kind && ten) add('Scores', [row('Phases finished in a game', n, 1, () => ({ v: N(avg(L.map(x => (x.g.g ? GAMES.phase(x.g.g, x.pid) : 1) - 1))) }), 'The average, out of 10. In Phase 10 points only settle ties, so phases say more.'), row('Best winning score', pts.length, 1, () => ({ v: N(best), sub: day(B.at(-1).at) }), 'Low is good, and only wins count here.', 'win')]);
    if (kind && !ten) add('Scores', [
      row('Average score', pts.length, 3, () => ({ v: N(avg(pts)) }), 'All final scores added up, divided by the number of games.'), row('Middle score', pts.length, 3, () => ({ v: N(mid(pts)) }), 'Half their scores are above this and half below, so one wild game doesn\'t change it.'),
      row(low ? 'Best (lowest) score' : 'Highest score', pts.length, 1, () => ({ v: N(best), sub: day(B.at(-1).at) }), 'Their best final score in a finished game.'), row(low ? 'Highest score' : 'Lowest score', pts.length, 1, () => ({ v: N(worst) }), 'Their least good final score in a finished game.')
    ]);
    if (adv) add('Finishing places', [
      row('Finish rating', n, 5, () => n < 20 ? { v: `${R.lo} to ${R.hi}`, sub: 'It starts near 50 and settles after 20 games' } : { v: N(R.v), sub: `Likely between ${R.lo} and ${R.hi}` }, 'How high you usually finish with the people you play. It doesn\'t know how good they are. 100 is always first, 0 is always last, and luck gives 50. Newer games count more.'),
      row('Average place', n, 5, () => ({ v: ord(Math.round(avg(L.map(x => x.place)))).replace(/^(\d+)/, N(avg(L.map(x => x.place)))).replace(/(st|nd|rd|th)$/, ''), sub: `of ${N(avg(L.map(x => x.N)))} on average` }), 'First is 1.'),
      row('Middle place', n, 5, () => ({ v: N(mid(L.map(x => x.place))) }), 'Half their finishes are above this and half below.'),
      row('Second places', L.filter(x => x.N > 2).length, 1, () => ({ v: N(L.filter(x => x.N > 2 && x.place === 2).length) }), 'In games with 3 or more players.', 'game with 3 or more players'),
      row('Last places', L.filter(x => x.N > 2).length, 5, () => ({ v: N(L.filter(x => x.N > 2 && x.place === Math.max(...x.g.P.map(p => p.place)) && !x.won).length) }), 'In games with 3 or more players.', 'game with 3 or more players'),
      sizes.length ? { t: 'By number of players', v: '', sub: sizes.map(([k, l]) => `${k} players: finishes at ${F(l)}`).join('. '), how: '100% is always first and 50% is what luck gives. Needs 10 games at each size.' } : { t: 'By number of players', need: 10 - Math.max(0, ...groups(L, x => x.N, 1).map(g => g[1].length)), unit: 'game with the same number of players', how: '' }
    ]);
    if (adv) add('Getting better?', [
      ch && n >= 20 ? { t: 'Last 10 games', v: ch.now + '%', sub: `Before that: ${ch.was}%. ${ch.clear ? 'Clearly better!' : 'No clear difference yet'}`, how: 'Average finish: 100% is always first, 50% is what luck gives. It only says "clearly better" when luck would hardly ever do it, about 1 time in 10.' } : { t: 'Last 10 games against before', need: Math.max(1, 20 - n), unit: 'game', how: 'Compares the last 10 games with everything before.' },
      ...[5, 10, 25].map(k => row(`Last ${k} games`, n, k, () => ({ v: pct(win(last(k)) / k) + ' won', sub: `Finishes at ${F(last(k))}${kind && !ten && pts.length >= k ? `. Average score ${N(avg(pts.slice(-k)))}` : ''}` }), 'Wins and average finish in the most recent games.')).slice(0, n < 5 ? 1 : n < 10 ? 2 : 3),
      kind && !ten ? row('Latest score', pts.length, 11, () => { const b = pts.slice(0, -1), v = pts.at(-1), w = b.slice(-10).filter(x => low ? x > v : x < v).length, q = b.filter(x => low ? x > v : x < v).length + b.filter(x => x === v).length / 2; return { v: N(v), sub: `Better than ${w} of the 10 before it, and ${pct(q / b.length)} of all of them` }; }, 'Their newest score against their own earlier ones.') : null,
      kind && !ten ? row('Average score, last 10', pts.length, 20, () => { const a = pts.slice(-10), b = pts.slice(0, -10), t = (avg(a) - avg(b)) * (low ? -1 : 1) / (Math.sqrt(sd(a) ** 2 / 10 + sd(b) ** 2 / b.length) || 1e9), c = pts.every(v => v >= 0) && avg(b) > 0 && Math.abs(t) > 1.83; return { v: N(avg(a)), sub: `Before that: ${N(avg(b))}. ${c ? `${pct(Math.abs(avg(a) - avg(b)) / avg(b))} ${t > 0 ? 'better' : 'lower than usual'}` : 'No clear difference yet'}` }; }, 'A percentage only shows when the change is bigger than luck usually makes.') : null,
      kind && !ten && B.length ? { t: 'Personal bests over time', v: N(B.length), sub: B.slice(-5).map(b => `${N(b.s)} on ${day(b.at)}`).join(', then '), how: 'Every time they beat their own best, newest last.' } : null
    ]);
    if (adv && kind && !ten) add('How steady', [
      row('Usual swing', pts.length, 8, () => ({ v: '±' + N(sd(pts)), sub: `Most scores land between ${N(avg(pts) - sd(pts))} and ${N(avg(pts) + sd(pts))}` }), 'How far a score usually lands from their own average (the standard deviation).'),
      row('Rounds in a game', P.length, 3, () => ({ v: N(avg(P.map(x => x.g.rounds))) }), 'The average.')
    ]);
    if (!kind && adv) { const G = groups(all, x => x.kind, 10), t = stand(G, all).filter(x => x.z > 0)[0]; add('Which games suit them', [G.length > 1 ? { t: 'Best kind of game', v: t ? name(t.k) : 'No clear difference', sub: t ? `Finishes at ${F(G.find(g => g[0] === t.k)[1])} there, ${F(all.filter(x => x.kind !== t.k))} elsewhere` : 'They finish about as high in every game', how: 'Where they finish highest, but only when it\'s more than luck would do. Needs 10 games of at least 2 kinds.' } : { t: 'Best kind of game', need: Math.max(1, 10 - (kinds[1]?.[1].length || 0)), unit: 'game of a second kind', how: '' }]); }
    if (adv) { const Q = nightsOf(sums, key, from); add('Game nights', [row('Best game night', Q.length, 3, () => { const b = Q.reduce((a, x) => x.v > a.v ? x : a); return { v: N(b.v) + ' of 10', sub: `${day(b.at)}, ${S(b.n, 'game')}` }; }, 'Their average finish that night, out of 10, with two middling games added so a short night can\'t win by luck.', 'game night')]); }
    if (kind) { const G = gameRows(kind, L, own, key, adv); if (G.length) add(`Just for ${name(kind)}`, G, adv ? '' : null); }
    if (exp) expert();
    return { n, rating: R, sections: out, set, setups: kind ? setups(sums, key, kind) : [] };

    function expert() {
      const w = range(wins, n || 1), seats = groups(L, seatOf, 10), st = stand(seats, L), months = groups(L, x => { const q = new Date(x.at); return q.getFullYear() * 12 + q.getMonth(); }, 5), mName = k => new Date(Math.floor(k / 12), k % 12, 15).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      const size = stand(sizes, L.filter(x => !x.g.teams)), dealt = [[], []]; if (kind && (!d || d.deals) && !d?.one && !d?.teams) for (const x of L.filter(x => x.set === set)) for (const r of x.g.g?.rounds || []) { const e = r.e[x.pid]; if (F7.has(e)) dealt[r.d === x.pid ? 0 : 1].push(F7.pts(e)); }
      const five = (l, k) => { let b = -1, at = 0; for (let i = 0; i + k <= l.length; i++) { const v = avg(l.slice(i, i + k).map(x => x.f)); if (v > b) b = v, at = i; } return { b, x: l[at + k - 1] }; };
      add('Expert: how sure can we be?', [
        row('Win percentage range', n, 5, () => ({ v: `${pct(w[0])} to ${pct(w[1])}`, sub: n < 10 ? 'Rough, with this few games' : 'The real number is in here about 4 times out of 5' }), 'With few games, a win percentage can be far off. This is the range it\'s probably in (a Wilson range, 80%).'),
        kind && !ten && GAMES.defs[kind]?.end !== 'free' ? row('Likely next score', pts.length, 8, () => { const l = pts.slice(-20), k = l.length, h = (T90[k - 1] || 1.328) * sd(l) * Math.sqrt(1 + 1 / k), lo = pts.every(v => v >= 0) ? Math.max(0, avg(l) - h) : avg(l) - h; return { v: `${N(Math.round(lo))} to ${N(Math.round(avg(l) + h))}`, sub: 'About 4 times out of 5' }; }, 'From their last 20 scores. It can be off while someone is quickly getting better.') : null,
        kind && !ten ? row('Spread of scores', pts.length, 10, () => { const s = sorted(pts), q = p => s[Math.round(p * (s.length - 1))]; return { v: `${N(q(.25))} to ${N(q(.75))}`, sub: `The middle half. Lowest ${N(s[0])}, middle ${N(mid(s))}, highest ${N(s.at(-1))}` }; }, 'Half of their scores are inside this range.') : null,
        kind && !ten ? row('Score bands', pts.length, 10, () => { const s = sorted(pts), step = nice((s.at(-1) - s[0]) / 5 || 1), lo = Math.floor(s[0] / step) * step, C = []; for (let a = lo; a <= s.at(-1); a += step) C.push(`${N(a)} to ${N(a + step - 1)}: ${s.filter(v => v >= a && v < a + step).length}`); return { v: '', sub: C.join('. ') }; }, 'How many of their games landed in each band.') : null
      ]);
      add('Expert: patterns', [
        row('Longest run without a win', n, 10, () => ({ v: S(long, 'game') }), 'It happens to everyone. With 4 players, luck alone gives runs of 10 or more now and then.'),
        kind && !ten ? row('Consistency', pts.length, 10, () => { const l = pts.slice(-20), m = mid(l), h = near(P, m); return { v: pct(l.filter(v => Math.abs(v - m) <= h).length / l.length), sub: `of scores within ${N(h)} of their middle score${pts.length < 20 ? '. Still settling' : ''}` }; }, 'The share of their last 20 scores close to their own middle score.') : null,
        kind && !ten ? row('Personal bests set', pts.length, 10, () => { const e = luckBests(pts.length), v = pts.map((_, i) => i ? 1 / (i + 1) * (1 - 1 / (i + 1)) : 0).reduce((a, b) => a + b, 0), k = B.length - 1; return { v: N(k), sub: `Luck alone would give about ${N(e)}.${k > e + 1.64 * Math.sqrt(v) ? ' More than luck!' : ''}` }; }, 'New bests get rarer the more you play, so this compares them with what luck gives.') : null,
        row('Best 5 games in a row', n, 10, () => { const q = five(L, 5); return { v: pct(q.b), sub: `ended ${day(q.x.at)}` }; }, 'The five straight games with the highest average finish.'),
        seats.length > 1 ? { t: 'Where they sit', v: st.length ? `Better ${SEAT[st[0].z > 0 ? st[0].k : seats.find(s => s[0] !== st[0].k)[0]]}` : 'No clear difference', sub: seats.map(([k, l]) => `${SEAT[k]}: ${F(l)}`).join('. '), how: 'Average finish by seat in the first round. Needs 10 games in at least two seats, and a difference bigger than luck.' } : { t: 'Where they sit', need: 10, unit: 'game in at least two different seats', how: '' },
        size.length ? { t: 'Table size', v: `${size[0].z > 0 ? 'Better' : 'Not as good'} with ${size[0].k}`, sub: 'More than luck would do', how: 'Average finish by number of players.' } : null,
        kind && (dealt[0].length || dealt[1].length) ? row('When dealing', Math.min(dealt[0].length, dealt[1].length), 10, () => ({ v: N(avg(dealt[0])), sub: `points a round. ${N(avg(dealt[1]))} when not dealing` }), 'Average round points when they deal and when they don\'t. Small differences are luck.', 'round dealt') : null,
        row('Best month', months.length, 3, () => { const b = months.reduce((a, m) => avg(m[1].map(x => x.f)) > avg(a[1].map(x => x.f)) ? m : a), z = apart(b[1], L.filter(x => !b[1].includes(x))); return { v: mName(b[0]), sub: `Finished at ${F(b[1])} over ${S(b[1].length, 'game')}.${z > 2.39 ? ' Better than luck would do' : ' Highest so far, but it could be luck'}` }; }, 'Months with 5 or more games.', 'month with 5 games')
      ]);
      if (!kind) { const G = groups(all, x => x.kind, 20).map(([k, l]) => ({ k, c: INSIGHT.change(l), l })), up = G.filter(x => x.c?.clear).sort((a, b) => b.c.z - a.c.z)[0]; const steady = G.filter(x => x.k !== 'phase10').map(x => { const q = setups(sums, key, x.k)[0].set, v = x.l.filter(y => y.set === q), p = v.map(y => y.s).slice(-20); if (p.length < 20) return null; const m = mid(p), h = near(v, m); return { k: x.k, v: p.filter(s => Math.abs(s - m) <= h).length / 20 }; }).filter(Boolean).sort((a, b) => b.v - a.v)[0];
        add('Expert: across games', [G.length ? { t: 'Most improved game', v: up ? name(up.k) : 'No clear difference', sub: up ? `Last 10: ${up.c.now}%. Before: ${up.c.was}%` : '', how: 'The game where they got clearly better. Needs 20 games of one kind.' } : { t: 'Most improved game', need: 20 - (kinds[0]?.[1].length || 0), unit: 'game of one kind', how: '' }, steady ? { t: 'Steadiest game', v: name(steady.k), sub: `${pct(steady.v)} of scores close to their middle score`, how: 'Where their scores are most alike. Needs 20 games of one kind.' } : null]); }
    }
  }
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return Math.max(1, [1, 2, 5, 10].map(k => k * p).find(k => k >= v)); };
  // their game nights: average finish out of 10, evened out for short nights
  const nightsOf = (sums, key) => { const out = []; for (const x of INSIGHT.mine(sums, key)) { const l = out.at(-1); if (l && x.at - l.end < INSIGHT.GAP) { l.L.push(x); l.end = x.at; } else out.push({ at: x.at, end: x.at, L: [x] }); } return out.filter(q => q.L.length > 1).map(q => ({ at: q.at, end: q.end, n: q.L.length, last: q.L.at(-1).id, v: Math.round(100 * (q.L.reduce((s, x) => s + x.f, 0) + 1) / (q.L.length + 2)) / 10 })); };

  // ---- the numbers each game keeps ----
  function gameRows(kind, L, own, key, adv) {
    const d = GAMES.defs[kind], turn = d?.turn || 'round', G = L.filter(x => x.g.g), E = [], solo = own.filter(s => s.done && s.g && s.scores.length === 1).map(s => ({ g: { g: s.g }, pid: s.scores[0].pid, won: false, s: s.scores[0].s })), all = [...G, ...solo];
    for (const x of all) { const push = GAMES.pushing(x.g.g); if (!d) { const g = x.g.g; let i0 = Infinity; g.rounds.forEach((r, i) => { if (i0 === Infinity && g.players.some(p => F7.total(g, p.id, i + 1) >= g.goal)) i0 = i; }); g.rounds.forEach((r, i) => E.push({ e: r.e[x.pid], i, x, ok: i < i0 || r.e[x.pid]?.o, r })); } else x.g.g.rounds.forEach((r, i) => E.push({ e: r.e[x.pid], i, x, ok: i < push || r.e[x.pid]?.o, r })); }
    const H = E.filter(q => F7.has(q.e)), V = H.map(q => F7.pts(q.e)), n = H.length, low = d?.low, out = [], A = (...a) => out.push(row(...a)), per = (l, f) => l.filter(f).length / (l.length || 1), max = l => l.length ? GAMES.most(l) : 0, min = l => l.length ? GAMES.least(l) : 0, sum = l => l.reduce((a, b) => a + b, 0);
    if (!n) return out;
    const tap = f => { const l = H.filter(f); return l; }, few = (t, l, f, how) => out.push(l.length >= 5 ? { t, how: how + ' Only rounds where the cards were tapped count, not typed scores.', ...f(l), } : { t, need: 5 - l.length, unit: `tapped ${turn}`, how });
    if (kind === 'yahtzee') {
      const Y = all.map(x => x.g.g.rounds[0].e[x.pid]?.y).filter(y => y && GAMES.CATS.every(c => y[c] != null)), z = GAMES.CATS.map(c => [c, Y.filter(y => y[c] === 0).length]).sort((a, b) => b[1] - a[1])[0];
      A('Yahtzees', Y.length, 1, () => { const k = sum(Y.map(y => (y.yz === 50 ? 1 : 0) + (y.yb || 0))); return { v: N(k), sub: `${N(k / Y.length)} a game` }; }, 'Every 50, and every extra one.'); A('Got the top bonus', Y.length, 3, () => ({ v: pct(per(Y, y => GAMES.upper(y) >= 63)) }), '63 or more on the top half.');
      if (adv) { A('Average top half', Y.length, 3, () => ({ v: N(avg(Y.map(y => GAMES.upper(y)))) }), '63 earns the bonus.'); A('Box most often left at 0', Y.length, 3, () => ({ v: z[1] ? GAMES.CAT[z[0]] : 'None', sub: z[1] ? S(z[1], 'time') : '' }), 'The box they give up the most.'); A('Average in each box', Y.length, 3, () => ({ v: '', sub: GAMES.CATS.map(c => `${GAMES.CAT[c]} ${N(avg(Y.map(y => y[c])))}`).join('. ') }), ''); }
      return out;
    }
    if (kind === 'tickets') { const T = all.map(x => x.g.g.rounds[0].e[x.pid]).filter(e => e?.a?.length), k = sum(T.map(e => GAMES.count(e, 'k'))), m = sum(T.map(e => GAMES.count(e, 'm'))); A('Tickets finished', k + m, 1, () => ({ v: pct(k / (k + m)), sub: `${k} of ${k + m}` }), 'Out of every ticket that was entered.', 'ticket'); A('Longest path', T.length, 1, () => ({ v: S(T.filter(e => GAMES.count(e, 'l')).length, 'time') }), 'Got the bonus.'); if (adv) A('Long routes', T.length, 1, () => ({ v: N(sum(T.map(e => e.a.filter(t => t === 'r6' || t === 'r8').length))) }), 'Routes of 6 or more trains.'); return out; }
    if (kind === 'catan') { const K = all.map(x => x.g.g.rounds[0].e[x.pid]?.k).filter(Boolean); A('Cities in a game', K.length, 1, () => ({ v: N(avg(K.map(k => k.c))) }), 'The average at the end.'); A('Longest road', K.length, 3, () => ({ v: pct(per(K, k => k.road)) }), 'How often they end the game holding it.'); A('Largest army', K.length, 3, () => ({ v: pct(per(K, k => k.army)) }), 'How often they end the game holding it.'); return out; }
    if (kind === 'setback') { const B = H.filter(q => q.e.h?.by === q.x.pid && GAMES.whole(q.e.h)), made = B.filter(q => q.e.t > 0); A('Bids made', B.length, 5, () => ({ v: pct(made.length / B.length), sub: `${made.length} of ${B.length}` }), 'How often they get what they bid.', 'bid'); A('Average bid', B.length, 3, () => ({ v: N(avg(B.map(q => q.e.h.bid))) }), 'From 2 to 4.', 'bid'); A('Times set back', B.length, 1, () => ({ v: N(B.length - made.length), sub: `${N(sum(B.filter(q => q.e.t < 0).map(q => -q.e.t)))} points lost` }), 'Bid too much and lost the points.', 'bid'); A('Team points a hand', n, 5, () => ({ v: N(avg(V)) }), 'The average, sets included.', 'hand'); return out; }
    if (d?.one) { const W = V.filter(v => v > 0); A(`${turn[0].toUpperCase() + turn.slice(1)}s won`, n, 5, () => ({ v: pct(W.length / n), sub: `${W.length} of ${n}` }), 'Only the winner scores in this game.', turn); A(`Average ${turn} won`, W.length, 3, () => ({ v: N(avg(W)) }), 'Points from the ones they won.', `${turn} won`); A(`Biggest ${turn} won`, W.length, 1, () => ({ v: N(max(W)) }), '', `${turn} won`); return out; }
    if (kind === 'rummikub') { const W = H.filter(q => q.e.w), q = H.filter(q => !q.e.w && q.e.q != null).map(q => q.e.q); A('Went out', n, 5, () => ({ v: pct(W.length / n), sub: `${W.length} of ${n}` }), 'Got rid of all their tiles first.', 'round'); A('Left on the rack', q.length, 3, () => ({ v: N(avg(q)) }), 'The average when someone else went out.', 'round'); A('Biggest round', n, 1, () => ({ v: N(max(V)) }), '');
      // jokers: only games where somebody noted one, so older games don't look like games without jokers
      const J = E.filter(q => q.e && q.x.g.g.rounds.some(r => Object.values(r.e).some(e => e.jd || e.jr))), jd = sum(J.map(q => q.e.jd || 0)), jr = sum(J.map(q => q.e.jr || 0)), with1 = J.filter(q => q.e.jd && F7.has(q.e)), no1 = J.filter(q => !q.e.jd && F7.has(q.e)), r = J.filter(q => F7.has(q.e)).length;
      A('Jokers drawn', r, 1, () => ({ v: N(jd), sub: `${N(jd / r)} a round` }), 'From games where jokers were noted.', 'round with jokers noted'); A('Jokers replaced', r, 1, () => ({ v: N(jr), sub: `${N(jr / r)} a round` }), 'Swapped a tile for a joker on the table.', 'round with jokers noted');
      if (adv) { A('Went out after drawing a joker', with1.length, 5, () => ({ v: pct(per(with1, q => q.e.w)), sub: no1.length >= 5 ? `${pct(per(no1, q => q.e.w))} without one` : '' }), 'Does a joker help them?', 'round with a joker drawn'); const stuck = with1.filter(q => !q.e.w && q.e.a?.includes('X')); A('Caught holding a joker', with1.length, 5, () => ({ v: S(stuck.length, 'time') }), 'Someone else went out first. Counts rounds where the tiles were tapped.', 'round with a joker drawn'); }
      return out; }
    const bust = d ? d.bust : 'Bust', T = `a ${turn}`;
    if (bust) { const O = H.filter(q => q.ok), b = O.filter(q => q.e.b); A(`${bust} rate`, O.length, 10, () => ({ v: pct(b.length / O.length), sub: `${b.length} of ${S(O.length, turn)}` }), `Once somebody has the winning score, everyone has to push their luck, so those ${turn}s don't count.`, turn); const K = H.filter(q => !q.e.b && !q.e.z && !q.e.lo).map(q => F7.pts(q.e)); A('Average banked', K.length, 5, () => ({ v: N(avg(K)) }), `Points ${T} when they didn't lose it.`, turn); }
    if (GAMES.rolls(kind)) { const P3 = H.filter(q => q.e.pn); if (P3.length) A('3 Farkles in a row', n, 1, () => ({ v: S(P3.length, 'time'), sub: `${N(sum(P3.map(q => q.e.pn)))} points lost` }), 'Each one loses points.', turn); }
    if (kind === 'stakes') {
      // turns where the last player had left points to roll on from, leaving out the last turns when everyone has to push their luck
      const C = []; for (const x of all) GAMES.relay(x.g.g, (e, p, i, o) => { if (p.id === x.pid && o.left && F7.has(e) && E.some(q => q.x === x && q.i === i && q.ok)) C.push({ e, o }); });
      const Y = C.filter(q => q.e.hc), Z = C.filter(q => !q.e.hc), good = Y.filter(q => !q.e.b), pts = l => N(avg(l.map(q => q.e.b ? 0 : F7.pts(q.e))));
      A('Continues', C.length, 5, () => ({ v: pct(Y.length / C.length), sub: `${Y.length} of ${S(C.length, 'chance')}` }), 'How often they roll the dice the last player left, when they could.', 'chance to continue'); A('Scores after continuing', Y.length, 5, () => ({ v: pct(good.length / Y.length), sub: `${good.length} of ${Y.length}` }), 'The rest were Farkles.', 'turn continued');
      A('Points picked up', good.length, 1, () => ({ v: N(sum(good.map(q => q.e.cy))), sub: `Biggest: ${N(max(good.map(q => q.e.cy)))}` }), 'Points they got from the player before by continuing.', 'turn continued');
      if (adv) { A('Points a turn when continuing', Y.length, 5, () => ({ v: pts(Y), sub: Z.length >= 5 ? `${pts(Z)} with fresh dice` : '' }), 'Farkles count as 0, so this shows whether continuing pays off for them.', 'turn continued'); A('Farkles with fresh dice', Z.length, 5, () => ({ v: pct(per(Z, q => q.e.b)), sub: Y.length >= 5 ? `${pct(per(Y, q => q.e.b))} when continuing` : '' }), 'Only turns when they could have continued.', 'turn with fresh dice'); }
    }
    if (kind === 'phase10') { const t = Array(11).fill(0), c = Array(11).fill(0); for (const x of G) { x.g.g.rounds.forEach((r, i) => { if (!F7.has(r.e[x.pid])) return; const p = GAMES.phase(x.g.g, x.pid, i); if (p < 11) { t[p]++; if (r.e[x.pid].ph) c[p]++; } }); } const hard = t.map((v, i) => [i, v / (c[i] || 1), c[i]]).filter(x => x[2] >= 3).sort((a, b) => b[1] - a[1])[0], done = sum(c), fin = G.filter(x => GAMES.phase(x.g.g, x.pid) > 10).map(x => x.g.rounds); A('Tries for each phase', done, 5, () => ({ v: N(sum(t) / done) }), 'Rounds played for every phase finished.', 'phase'); if (adv) { if (hard) out.push({ t: 'Hardest phase', v: `Phase ${hard[0]}`, sub: `${N(hard[1])} tries, on average`, how: 'Finished at least 3 times.' }); A('Fastest finish', fin.length, 1, () => ({ v: S(min(fin), 'round') }), 'All 10 phases.', 'finish of all 10 phases'); } }
    if (bust && kind !== 'pigs') { let run = 0, top = 0, id = null; for (const q of H) { if (q.x !== id) { run = 0; id = q.x; } run = q.e.b ? 0 : run + 1; top = Math.max(top, run); } if (adv) A(`Longest run without a ${bust}`, n, 10, () => ({ v: S(top, turn) }), 'Inside one game.', turn); }
    if (kind === 'pigs') A('Oinkers', n, 1, () => ({ v: N(H.filter(q => q.e.z).length) }), 'The pigs touched, so they went back to 0.');
    if (low) { A(`Average ${turn}`, n, 5, () => ({ v: N(avg(V)) }), 'Low is good.', turn); const z = V.filter(v => v <= 0).length; A(kind === 'golf' || kind === 'skyjo' ? `${turn[0].toUpperCase() + turn.slice(1)}s at 0 or less` : 'Clean rounds', n, 5, () => ({ v: pct(z / n), sub: `${z} of ${n}` }), 'Took no points.', turn); A(`Best ${turn}`, n, 1, () => ({ v: N(min(V)) }), ''); if (adv) A(`Worst ${turn}`, n, 1, () => ({ v: N(max(V)) }), ''); }
    else { if (!bust) A(`Average ${turn}`, n, 5, () => ({ v: N(avg(V)) }), '', turn); A(`Biggest ${turn}`, n, 1, () => ({ v: N(max(V)) }), ''); if (adv && d?.neg) A(`${turn[0].toUpperCase() + turn.slice(1)}s below 0`, n, 5, () => ({ v: pct(per(V, v => v < 0)) }), '', turn); }
    if (kind === 'hearts' && adv) A('Shot the moon', n, 1, () => ({ v: S(H.filter(q => q.e.t === -26 || q.e.t === 0 && q.x.g.g.players.length > 2 && q.x.g.g.players.every(p => p.id === q.x.pid || q.r.e[p.id]?.t === 26)).length, 'time') }), 'Took every heart and the queen.');
    if (kind === 'qwirkle' && adv) A('Turns of 12 or more', n, 5, () => ({ v: pct(per(V, v => v >= 12)) }), '', 'turn');
    if (kind === 'spades') { const B = H.filter(q => q.e.bd > 0 && q.e.tr != null), ok = B.filter(q => q.e.tr >= q.e.bd); if (B.length) { A('Bids made', B.length, 5, () => ({ v: pct(ok.length / B.length), sub: `${ok.length} of ${B.length}` }), 'Needs "Score by bids" turned on in House rules.', 'bid'); A('Bags a hand', B.length, 5, () => ({ v: N(avg(B.map(q => Math.max(0, q.e.tr - q.e.bd)))) }), 'Tricks over the bid.', 'bid'); } }
    if (!d) {
      const C = tap(q => q.e.t == null), stay = C.filter(q => !q.e.b && !q.e.f && q.e.c.length && q.e.c.length < 7), lost = C.filter(q => q.e.b && q.e.c.length);
      few('Flip 7s', C, l => ({ v: N(l.filter(q => F7.flip7(q.e)).length), sub: `${pct(per(l, q => F7.flip7(q.e)))} of ${S(l.length, 'tapped round')}` }), '7 different numbers in one round.');
      if (adv) { few('Cards when stopping', stay, l => ({ v: N(avg(l.map(q => q.e.c.length))) }), 'How many number cards they have when they choose to stop. More means more risk.'); if (lost.length) few('Points lost to a bust', lost, l => ({ v: N(avg(l.map(q => F7.pts({ ...q.e, b: false })))) }), 'What they had just before busting, on average.'); }
      const sp = [['f', 'Frozen'], ['f3', 'Flip 3'], ['s2', 'Second Chance'], ['kc', 'Card killed'], ['mu', 'Murder the Modifiers']].map(([k, t]) => { const l = E.filter(q => q.e?.[k] && !(k === 'f' && q.e.b)); return l.length ? `${t}: ${S(l.length, 'time')}, ${N(sum(l.map(q => F7.pts(q.e))))} points` : ''; }).filter(Boolean); out.push(sp.length ? { t: 'Special cards', v: '', sub: sp.join('. '), how: 'Only when they were tapped, so these are counts and not rates.' } : { t: 'Special cards', need: 1, unit: 'tapped special card', how: '' });
      const D = E.flatMap(q => F7.used(q.x.g.g, q.i, q.x.pid).map(c => ({ ...c, me: c.to === q.x.pid, done: F7.has(q.x.g.g.rounds[q.i].e[c.to]) }))), G3 = D.filter(c => c.k === 'f3' && !c.me && c.done), T3 = E.filter(q => q.ok && q.e?.f3 && F7.has(q.e) && q.e.by?.f3?.some(z => z !== q.x.pid)), hit = T3.filter(q => q.e.b && !q.e.lb && q.e.by.f3.at(-1) !== q.x.pid);
      if (D.length) { out.push({ t: 'Special cards drawn', v: N(D.length), sub: `Gave away ${N(D.filter(c => !c.me).length)}, kept ${N(D.filter(c => c.me).length)}`, how: 'Only cards where somebody tapped who drew it.' }); if (G3.length) out.push({ t: 'Flip 3s given away', v: N(G3.length), sub: `${N(G3.filter(c => c.bust).length)} made someone bust`, how: 'Times they gave a Flip 3 to somebody else.' }); }
      if (kind === F7.LD) { const O = C.filter(q => q.e.c.includes(1)), L1 = O.filter(q => F7.lost1(q.e)); if (O.length) out.push({ t: 'Got the 1 card', v: S(O.length, 'time'), sub: `Only one to score ${N(O.filter(q => q.e.on).length)}, busted ${N(O.filter(q => q.e.b).length)}, lost ${N(sum(L1.map(q => F7.lost1(q.e))))} points`, how: 'The 1 makes you flip one more card. Don\'t bust and only you score. Bust and you lose points.' }); }
      if (T3.length) out.push({ t: 'Flip 3s from others', v: N(T3.length), sub: `Busted on ${N(hit.length)}, got through ${N(T3.length - hit.length)}`, how: 'Rounds after someone has the winning score don\'t count, since everyone has to push their luck.' });
    }
    return out;
  }

  // ---- achievements: twenty things to reach, each one about a person's own games ----
  // Worked out from the saved games every time, so correcting a score corrects these too. `id` is the game that earned it.
  const ZERO = { crowns: 0, hearts: 0, train: 0 }, ATMOST = { golf: 0, skyjo: 0 }, BIG = { uno: 100, skipbo: 100, spades: 100, rummy: 100, farkle: 1000, stakes: 1500, canasta: 1000, gin: 50, scrabble: 50, pigs: 30, cribbage: 24, blitz: 20, qwirkle: 12, cornhole: 12, euchre: 4 };
  const perfect = (x, i) => { const g = x.g.g, r = g.rounds[i], e = r.e[x.pid], k = x.kind; if (!F7.has(e)) return false; const v = F7.pts(e);
    if (F7.isF7(k)) return F7.flip7(e); if (k in ZERO) return v === 0; if (k in ATMOST) return v <= 0; if (k === 'rummikub') return !!e.w && !(e.q > 0); if (k === 'phase10') return !!e.ph && v === 0; if (k in BIG) return v >= BIG[k];
    if (k === 'yahtzee') return !!e.y && GAMES.CATS.every(c => e.y[c] > 0); if (k === 'setback') return e.h?.by === x.pid && e.h.bid === 4 && e.t > 0; if (k === 'tickets') return GAMES.count(e, 'k') >= 3 && !GAMES.count(e, 'm'); if (k === 'catan') return !!e.k?.road && !!e.k?.army; return false; };
  const LIST = [['w1', 'First win'], ['w10', '10 wins'], ['w25', '25 wins'], ['w50', '50 wins'], ['w100', '100 wins'], ['s5', '5 in a row'], ['s10', '10 in a row'], ['high', 'New personal high'], ['perfect', 'Perfect round'], ['night', 'Best game night'], ['long', 'Marathon'], ['ten', 'All ten phases'], ['seven', 'Flip 7'], ['yz', 'Yahtzee'], ['many', 'Game milestone'], ['beat', 'Beat yourself'], ['old', 'Old record broken'], ['avg', 'Improved average'], ['level', 'New personal level'], ['kinds', 'Explorer']];
  const WHAT = { w1: 'Win a game', w10: 'Win 10 games', w25: 'Win 25 games', w50: 'Win 50 games', w100: 'Win 100 games', s5: 'Win 5 games in a row', s10: 'Win 10 games in a row', high: 'Beat your best score, after 10 games', perfect: 'Play a perfect round', night: 'Have your best game night yet', long: 'Play more games in one night than ever', ten: 'Finish all 10 phases', seven: 'Flip 7 different numbers', yz: 'Roll a Yahtzee', many: 'Finish 10, 25, 50 or more of one game', beat: 'Beat your own average 5 times in a row', old: 'Beat a best that stood for a month', avg: 'Raise your average by a lot', level: 'Raise it by a lot again', kinds: 'Play 5, 10 or 20 different games' };
  function achievements(sums, key, name = k => k) {
    const out = [], got = (k, x, say) => out.push({ k, t: LIST.find(l => l[0] === k)[1], say, at: x.at, id: x.id, kind: x.kind }), L = INSIGHT.mine(sums, key), kinds = new Map(), sets = new Map(), once = new Set(); let wins = 0, run = 0;
    for (const x of L) {
      if (x.won) { wins++; run++; for (const n of [1, 10, 25, 50, 100]) if (wins === n) got('w' + n, x, n === 1 ? 'First win ever' : `${n} wins`); if (run === 5) got('s5', x, '5 wins in a row'); if (run === 10) got('s10', x, '10 wins in a row'); } else run = 0;
      const c = (kinds.get(x.kind) || 0) + 1; kinds.set(x.kind, c); if ([10, 25, 50, 100, 250, 500].includes(c)) got('many', x, `${c} games of ${name(x.kind)}`); if (c === 1 && [5, 10, 20].includes(kinds.size)) got('kinds', x, `${kinds.size} different games`);
      if (x.kind !== 'phase10') {
        const up = x.g.low ? -x.s : x.s, q = sets.get(x.set) || { v: [], best: -Infinity, at: 0, hot: 0 }, n = q.v.length;
        if (up > q.best) { if (n >= 10) { got('high', x, `Best ever in ${name(x.kind)}: ${N(x.s)}, was ${N(x.g.low ? -q.best : q.best)}`); if (x.at - q.at >= 30 * DAY) got('old', x, `Beat a best from ${day(q.at)}`); } q.best = up; q.at = x.at; }
        q.hot = n >= 10 && up > avg(q.v.slice(-10)) ? q.hot + 1 : 0; if (q.hot >= 5 && !once.has('beat' + x.kind)) { once.add('beat' + x.kind); got('beat', x, `5 games in a row above your average in ${name(x.kind)}`); }
        q.v.push(up); const v = q.v; if (v.length >= 30 && !once.has('avg' + x.kind) && avg(v.slice(-10)) >= avg(v.slice(0, -10)) + sd(v.slice(0, -10)) && sd(v.slice(0, -10)) > 0) { once.add('avg' + x.kind); got('avg', x, `Raised your average in ${name(x.kind)}`); }
        if (v.length >= 30 && once.has('avg' + x.kind) && !once.has('lev' + x.kind) && sd(v.slice(0, 20)) > 0 && avg(v.slice(-10)) >= avg(v.slice(0, 20)) + 2 * sd(v.slice(0, 20))) { once.add('lev' + x.kind); got('level', x, `A new level in ${name(x.kind)}`); }
        sets.set(x.set, q);
      }
      const g = x.g.g; if (g) {
        if (g.rounds.some((_, i) => perfect(x, i))) got('perfect', x, `A perfect round of ${name(x.kind)}`);
        if (x.kind === 'phase10' && GAMES.phase(g, x.pid) > 10) got('ten', x, 'Finished all 10 phases'); if (F7.isF7(x.kind) && g.rounds.some(r => F7.flip7(r.e[x.pid]))) got('seven', x, 'Flipped 7 different numbers'); if (g.rounds[0].e[x.pid]?.y?.yz === 50) got('yz', x, 'Rolled a Yahtzee');
      }
    }
    const Q = nightsOf(sums, key); let best = 0, most = 0; Q.forEach((q, i) => { const x = { at: q.end, id: q.last }; if (i >= 3 && q.v > best) got('night', x, `Best game night: ${N(q.v)} of 10`); if (i >= 3 && q.n >= 4 && q.n > most) got('long', x, `${q.n} games in one night`); best = Math.max(best, q.v); most = Math.max(most, q.n); });
    return out.sort((a, b) => a.at - b.at);
  }

  // ---- said once, when a game is finished for the first time ----
  // A personal best (after 10 earlier games played the same way) and three or more wins in a row. Losing runs are never mentioned.
  const cheers = (sums, id) => {
    const s = sums.find(x => x.id === id); if (!s || !s.done || s.scores.length < 2) return []; const out = [];
    for (const p of s.scores) {
      if (p.guest) continue; const L = INSIGHT.mine(sums, p.key), at = L.findIndex(x => x.id === id); if (at < 0) continue; const me = L[at], before = L.slice(0, at), low = me.g.low, same = before.filter(x => x.set === me.set).map(x => x.s);
      if (s.kind !== 'phase10' && same.length >= 10) { const b = low ? GAMES.least(same) : GAMES.most(same); if (low ? me.s < b : me.s > b) out.push({ k: 'best', key: p.key, name: p.name, v: me.s, was: b }); }
      if (me.won) { let r = 1; while (before.at(-r)?.won) r++; if (r >= 3) out.push({ k: 'run', key: p.key, name: p.name, v: r }); }
    }
    return out;
  };
  // one true line for everybody at a game night: a new best, a streak, a first time, or their own biggest round
  const nightLines = (sums, n, name = k => k) => n.table.filter(x => !x.guest).map(x => {
    const L = INSIGHT.mine(sums, x.key).filter(g => g.at <= n.end), T = L.filter(g => g.at >= n.start), B = L.filter(g => g.at < n.start), c = n.games.flatMap(g => cheers(sums, g.id)).filter(q => q.key === x.key), best = c.filter(q => q.k === 'best').at(-1), run = c.filter(q => q.k === 'run').at(-1);
    if (best) return { key: x.key, name: x.name, t: 'Best ever', say: `${N(best.v)}, was ${N(best.was)}` }; if (run) return { key: x.key, name: x.name, t: 'On a roll', say: `${run.v} wins in a row` };
    const first = T.find(g => !B.some(b => b.kind === g.kind)); if (first && B.length) return { key: x.key, name: x.name, t: 'First time', say: `played ${name(first.kind)}` };
    let r = null; for (const g of T) if (g.g.g && !g.g.low && !g.g.teams && !GAMES.defs[g.kind]?.solo) for (const q of g.g.g.rounds) { const v = F7.pts(q.e[g.pid]), share = v / INSIGHT.size(g.g); if (v > 0 && (!r || share > r.share)) r = { v, share, kind: g.kind }; }
    return r ? { key: x.key, name: x.name, t: 'Biggest round', say: `${N(r.v)} in ${name(r.kind)}` } : { key: x.key, name: x.name, t: 'Played', say: S(x.n, 'game') };
  });
  // their finishes over time, for the chart: a running average of the last ten games
  const trend = (sums, key, kind, w = 10) => { const L = INSIGHT.mine(sums, key).filter(x => !kind || x.kind === kind); return L.length < 15 ? { need: 15 - L.length } : { pts: L.map((_, i) => i + 1 < w ? null : { at: L[i].at, v: Math.round(100 * avg(L.slice(i + 1 - w, i + 1).map(x => x.f))) }).filter(Boolean), mean: Math.round(100 * avg(L.map(x => x.f))) }; };
  return { numbers, achievements, cheers, nightLines, trend, setups, rating, range, luckBests, LIST, WHAT, sd, mid };
})();
if (typeof module !== 'undefined') module.exports = PERSONAL;
