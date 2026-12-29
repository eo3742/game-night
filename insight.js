'use strict';
// The deeper statistics: comebacks, close games, seats and game nights. All of it is worked out from the saved games, so
// there is nothing extra to save, and fixing an old score fixes these too. No page code here.
// Everything takes `sums`: the list of finished and ended games made by F7.summary. Only finished games with two or more
// sides count. `need` is how many games (or chances) it takes before somebody is listed; until then they are waiting.
// Nothing here looks at how good the other players are.
if (typeof module !== 'undefined') globalThis.F7 = globalThis.F7 || require('./core.js');
const INSIGHT = (() => {
  const byTime = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1), avg = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  // one plain shape for every finished game: everyone's place (1 = first, ties share), points where more is always better,
  // and the running totals after each round that everybody finished (when the rounds were kept)
  const flat = g => {
    if (!g.done || g.scores.length < 2) return null;
    const d = g.g && F7.def(g.g) || GAMES.defs[g.kind], teams = !!d?.teams, low = !!d?.low, S = g.scores, isW = s => g.winners.includes(s.key);
    if (new Set(S.map(s => s.key)).size !== S.length) return null;                                     // the same person twice (after merging names)
    const base = s => F7.isF7(g.kind) || s.rank == null ? 1 + S.filter(x => x.s > s.s).length : s.rank, raw = s => isW(s) ? 0 : base(s) + (g.winners.length ? .5 : 0);
    const P = S.map(s => ({ key: s.key, name: s.name, guest: s.guest, pid: s.pid, s: s.s, v: low ? -s.s : s.s, side: teams ? s.side : s.key, won: isW(s), r: raw(s) }));
    for (const p of P) p.place = 1 + new Set(P.filter(x => x.r < p.r).map(x => x.side)).size;
    const sides = [...new Set(P.map(p => p.side))], N = sides.length; if (N < 2) return null;
    // the finish score: 1 for first, 0 for last, even steps between, and people who tie share. Luck alone gives a half at any table
    for (const p of P) { const same = new Set(P.filter(x => x.r === p.r).map(x => x.side)).size; p.f = (N - p.place - (same - 1) / 2) / (N - 1); }
    if (!g.winners.length) for (const p of P) p.won = false;
    const o = { id: g.id, kind: g.kind, at: g.at, low, P, sides, teams, goal: d?.span || low ? 0 : g.goal || 0, ph: g.kind === 'phase10', cup: g.cup, g: g.g, rounds: g.rounds, set: g.set, setn: g.setn, N, lines: null };
    if (g.g && g.g.rounds.length > 1 && !d?.solo && g.kind !== 'phase10' && !F7.spread(g.g)) {
      const full = g.g.rounds.filter(r => F7.isF7(g.kind) && F7.full(g.g, r) || g.g.players.every(p => F7.has(r.e[p.id])) || GAMES.rolls(g.kind)), run = {}; o.lines = full.map(r => Object.fromEntries(P.map(p => [p.key, run[p.key] = (run[p.key] || 0) + (low ? -1 : 1) * F7.pts(r.e[p.pid])])));
      if (GAMES.rolls(g.kind)) for (const p of P) for (const l of o.lines) l[p.key] ??= 0;
      if (o.lines.length < 2) o.lines = null;
    }
    return o;
  };
  const known = new WeakMap(), rows = sums => sums.map(g => { if (!known.has(g)) known.set(g, flat(g)); return known.get(g); }).filter(Boolean).sort(byTime);
  // sorts a list, gives shared places, and puts people without enough games in `wait`
  const table = (list, need, val, count = x => x.n) => { const ok = list.filter(x => count(x) >= need).sort((a, b) => val(b) - val(a) || count(b) - count(a) || (a.name < b.name ? -1 : 1)); return { need, list: ok.map(x => ({ ...x, rank: 1 + ok.filter(y => val(y) - val(x) > 1e-9).length })), wait: list.filter(x => count(x) < need).map(x => ({ ...x, left: need - count(x) })).sort((a, b) => a.left - b.left || (a.name < b.name ? -1 : 1)) }; };
  // the size of a game in points, so "far behind" and "close" mean the same in Uno and in Setback
  const size = g => Math.max(1, g.goal || Math.max(...g.P.map(p => Math.abs(p.s))));
  const spread = N => (N + 1) / (12 * (N - 1));                       // how much luck moves a finish score, for N sides
  // the last ten games against everything before. `clear` only when luck would hardly ever do it (about 1 time in 10)
  const change = (L, last = 10) => { const a = L.slice(-last), b = L.slice(0, -last); if (a.length < last || !b.length) return null; const now = avg(a.map(x => x.f)), was = avg(b.map(x => x.f)), z = (now - was) / Math.sqrt(a.reduce((s, x) => s + spread(x.N), 0) / a.length ** 2 + b.reduce((s, x) => s + spread(x.N), 0) / b.length ** 2); return { now: Math.round(100 * now), was: Math.round(100 * was), z, clear: L.length >= 20 && z > 1.28, down: L.length >= 20 && z < -1.28, n: L.length }; };
  const mine = (sums, key) => rows(sums).flatMap(g => { const p = g.P.find(p => p.key === key); return p ? [{ ...p, N: g.N, g, at: g.at, id: g.id, kind: g.kind, set: g.set, setn: g.setn }] : []; });

  // how far behind the winner was, after a round that everybody finished
  const comebacks = (sums, top = 5) => {
    const L = [], R = rows(sums).filter(g => g.lines && g.P.some(p => p.won));
    for (const g of R) { const w = g.P.find(p => p.won); let worst = 0, at = 0; g.lines.slice(0, -1).forEach((l, i) => { const gap = Math.max(...g.P.filter(p => p.side !== w.side).map(p => l[p.key])) - l[w.key]; if (gap > worst) { worst = gap; at = i + 1; } }); if (worst > 0) L.push({ id: g.id, kind: g.kind, at: g.at, key: w.key, name: g.teams ? g.P.filter(p => p.won).map(p => p.name).join(' & ') : w.name, v: worst, share: Math.round(100 * worst / size(g)), round: at, of: g.rounds }); }
    return { list: L.sort((a, b) => b.share - a.share || b.v - a.v || a.at - b.at).slice(0, top), games: R.length, count: L.length };
  };
  // who was in front on their own halfway through, and whether they won
  const leads = (sums, need = 10) => {
    const M = new Map(), R = rows(sums).filter(g => g.lines && g.lines.length >= 3 && g.P.some(p => p.won)); let all = 0, kept = 0;
    for (const g of R) { const l = g.lines[Math.ceil(g.lines.length / 2) - 1], max = Math.max(...g.P.map(p => l[p.key])), first = g.P.filter(p => l[p.key] === max); if (new Set(first.map(p => p.side)).size > 1) continue; all++; if (first[0].won) kept++; for (const p of first) { if (p.guest) continue; const x = M.get(p.key) || { key: p.key, name: p.name, n: 0, won: 0 }; x.n++; if (p.won) x.won++; M.set(p.key, x); } }
    return { ...table([...M.values()].map(x => ({ ...x, v: Math.round(100 * x.won / x.n) })), need, x => x.v), games: R.length, all, kept };
  };
  // close = finished within a tenth of the winning score of the winner
  const close = (sums, need = 10) => {
    const M = new Map(), R = rows(sums).filter(g => !g.ph && g.P.some(p => p.won)); let all = 0;
    for (const g of R) { const w = g.P.find(p => p.won), near = g.P.filter(p => p.won || Math.abs(p.v - w.v) <= size(g) * .1); if (new Set(near.map(p => p.side)).size < 2) continue; all++; for (const p of near) { if (p.guest) continue; const x = M.get(p.key) || { key: p.key, name: p.name, n: 0, won: 0 }; x.n++; if (p.won) x.won++; M.set(p.key, x); } }
    return { ...table([...M.values()].map(x => ({ ...x, v: Math.round(100 * x.won / x.n) })), need, x => x.v), games: R.length, all };
  };
  // where people sat in the first round: the dealer, the first to go, and everyone after
  const seats = sums => {
    const S = {}, me = new Map(), add = (k, won, fair) => { const x = S[k] ||= { k, n: 0, won: 0, fair: 0 }; x.n++; x.won += won; x.fair += fair; }; let games = 0, on = [0, 0], off = [0, 0];
    for (const g of rows(sums)) {
      if (!g.g || g.teams || ['catan', 'tickets'].includes(g.kind) || !g.P.some(p => p.won) || g.g.players.length < 3) continue; const d = F7.def(g.g), deals = !d || d.deals, ps = g.g.players, i = ps.findIndex(p => p.id === g.g.rounds[0].d); if (i < 0) continue; games++;
      ps.forEach((p, j) => { const x = g.P.find(q => q.pid === p.id), turn = (j - i + ps.length) % ps.length, seat = deals ? turn === 0 ? 'last' : turn === 1 ? 'first' : 'mid' : turn === 0 ? 'first' : turn === ps.length - 1 ? 'last' : 'mid'; if (!x) return; add(seat, x.won ? 1 : 0, 1 / ps.length); });
      if (deals && !d?.one) for (const r of g.g.rounds) for (const p of g.P) { const e = r.e[p.pid]; if (!F7.has(e)) continue; const t = r.d === p.pid ? on : off, v = F7.pts(e); t[0] += v; t[1]++; if (!p.guest) { const m = me.get(p.key) || { key: p.key, name: p.name, on: [0, 0], off: [0, 0] }, q = r.d === p.pid ? m.on : m.off; q[0] += v; q[1]++; me.set(p.key, m); } }
    }
    const mean = ([a, n]) => n ? Math.round(a / n * 10) / 10 : null;
    return { games, seats: ['first', 'mid', 'last'].filter(k => S[k]).map(k => ({ ...S[k], pct: Math.round(100 * S[k].won / S[k].n), usual: Math.round(100 * S[k].fair / S[k].n) })), deal: { on: mean(on), off: mean(off), n: on[1] }, players: [...me.values()].filter(m => m.on[1] >= 5 && m.off[1] >= 5).map(m => ({ key: m.key, name: m.name, on: mean(m.on), off: mean(m.off), n: m.on[1] })).sort((a, b) => (b.on - b.off) - (a.on - a.off)) };
  };
  // every time somebody beat their own best, in one kind of game
  const bests = (sums, kind, set) => {
    const M = new Map(), R = rows(sums).filter(g => g.kind === kind && (!set || g.set === set));
    for (const g of R) for (const p of g.P) { if (p.guest || g.ph && !p.won) continue; const x = M.get(p.key) || { key: p.key, name: p.name, n: 0, steps: [], line: [] }; x.n++; const top = x.steps.at(-1); if (!top || (g.low ? p.s < top.s : p.s > top.s)) x.steps.push({ s: p.s, at: g.at, game: x.n, id: g.id }); x.line.push(x.steps.at(-1).s); M.set(p.key, x); }
    const low = !!GAMES.defs[kind]?.low; return { games: R.length, low, list: [...M.values()].map(x => ({ ...x, v: x.steps.at(-1).s, since: x.n - x.steps.at(-1).game })).sort((a, b) => (low ? a.v - b.v : b.v - a.v) || (a.name < b.name ? -1 : 1)) };
  };

  // ---- game nights: games played within a few hours of each other ----
  // Nights before `from` keep the points they had then: one for every player you finish ahead of, and one more for winning.
  // Since then it is the average finish, out of 10, with two make-believe middling games added so nobody can drop in, win twice and
  // take the night. Only people in at least half of the night's games, and at least 2, are placed.
  const GAP = 4 * 36e5;
  const points = g => Object.fromEntries(g.P.map(p => [p.key, new Set(g.P.filter(x => x.side !== p.side && x.place > p.place).map(x => x.side)).size + (p.won ? 1 : 0)]));
  const nights = (sums, from = 0) => {
    const R = rows(sums), N = []; for (const g of R) { const n = N.at(-1); n && g.at - n.end < GAP ? (n.games.push(g), n.end = g.at) : N.push({ id: g.id, start: g.at, end: g.at, games: [g] }); }
    return N.map(n => {
      const fair = n.start >= from, many = n.games.length > 1, M = new Map(); for (const g of n.games) { const pt = fair ? null : points(g); for (const p of g.P) { const x = M.get(p.key) || { key: p.key, name: p.name, guest: p.guest, pts: 0, wins: 0, n: 0 }; x.pts += fair ? p.f : pt[p.key]; x.wins += p.won ? 1 : 0; x.n++; M.set(p.key, x); } }
      const some = [...M.values()].some(x => x.n >= Math.max(2, n.games.length / 2)); if (fair) for (const x of M.values()) { x.in = !many || !some || x.n >= Math.max(2, n.games.length / 2);      // when different people played each game, everybody is placed
         x.pts = Math.round(many ? 100 * (x.pts + 1) / (x.n + 2) : 100 * x.pts) / 10; }
      const L = [...M.values()].sort((a, b) => (b.in ?? 1) - (a.in ?? 1) || b.pts - a.pts || b.wins - a.wins || (a.name < b.name ? -1 : 1)), Q = L.filter(x => x.in !== false), table = L.map(x => ({ ...x, rank: x.in === false ? null : 1 + Q.filter(y => y.pts > x.pts || y.pts === x.pts && y.wins > x.wins).length })), top = table.filter(x => x.rank === 1);
      return { ...n, fair, table, champs: many ? top : [], leaders: top, awards: awards(n.games) };
    }).reverse();
  };
  // Best night for them: furthest above their own usual finish, with 3 games tonight and 10 before. Nobody is compared with anybody else.
  const bestFor = (sums, n) => { let best = null; for (const x of n.table) { if (x.guest) continue; const L = mine(sums, x.key), a = L.filter(g => g.at >= n.start && g.at <= n.end), b = L.filter(g => g.at < n.start); if (a.length < 3 || b.length < 10) continue; const now = avg(a.map(g => g.f)), was = avg(b.map(g => g.f)); if (now - was > .05 && (!best || now - was > best.up + 1e-9)) best = { key: x.key, name: x.name, up: now - was, now: Math.round(100 * now), was: Math.round(100 * was) }; } return best; };
  const awards = G => {
    const out = []; let come = null, near = null, round = null;
    for (const g of G) {
      const w = g.P.find(p => p.won); if (!w) continue; const names = g.teams ? g.P.filter(p => p.won).map(p => p.name).join(' & ') : w.name;
      if (g.lines) g.lines.slice(0, -1).forEach(l => { const gap = Math.max(...g.P.filter(p => p.side !== w.side).map(p => l[p.key])) - l[w.key], share = gap / size(g); if (gap > 0 && (!come || share > come.share)) come = { name: names, key: w.key, gap, share, kind: g.kind }; });
      if (!g.ph) { const rest = g.P.filter(p => p.side !== w.side), two = rest.reduce((a, b) => b.v > a.v ? b : a), gap = Math.abs(w.v - two.v), share = gap / size(g); if (!near || share < near.share) near = { name: names, key: w.key, gap, share, kind: g.kind }; }
      if (g.g && !g.low && !g.teams && !GAMES.defs[g.kind]?.solo) for (const r of g.g.rounds) for (const p of g.P) { const v = F7.pts(r.e[p.pid]), share = v / size(g); if (v > 0 && !F7.spread(g.g) && (!round || share > round.share)) round = { name: p.name, key: p.key, v, share, kind: g.kind }; }
    }
    if (come && come.share >= .05) out.push({ k: 'come', ...come }); if (near && near.share <= .15) out.push({ k: 'near', ...near }); if (round) out.push({ k: 'round', ...round }); return out;
  };
  // over all nights with two or more games: who has been champion most
  const champions = (sums, list = nights(sums)) => { const M = new Map(), N = list.filter(n => n.champs.length); for (const n of N) for (const x of n.table) { if (x.guest) continue; const m = M.get(x.key) || { key: x.key, name: x.name, nights: 0, won: 0, wins: 0 }; m.nights++; m.wins += x.wins; if (n.champs.some(c => c.key === x.key)) m.won++; M.set(x.key, m); } const L = [...M.values()].sort((a, b) => b.won - a.won || a.nights - b.nights || (a.name < b.name ? -1 : 1)); return { nights: N.length, list: L.map(x => ({ ...x, rank: 1 + L.filter(y => y.won > x.won).length })) }; };
  return { rows, mine, spread, change, comebacks, leads, close, seats, bests, nights, bestFor, champions, points, size, avg, GAP };
})();
if (typeof module !== 'undefined') module.exports = INSIGHT;
