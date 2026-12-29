'use strict';
// Flip 7 rules, checks and statistics. No page or storage code here, so it can be tested on its own.
//
// A game:  {v:2, id, status:'live'|'done'|'early', players:[{id,name,guest}], rounds:[{d, e:{playerId: entry}}],
//           r, p, goal, created, at, winner, keeper, log, u, x}
// An entry: {c:[number cards], m:[bonus cards], b:busted, t:typed score or null, f:frozen, st:chose to stay (only a note, it never changes a score), f3:got a Flip Three, s2:got a Second Chance, kc:one of their cards was killed, mu:has Murder the Modifiers (both only in Liquid Death; mm is an older way of marking who lost bonus cards), dn:the number they got twice while holding the 1 (Liquid Death: they lose those points), by:{f, f3, s2, kc, mm: who drew each of those cards, possibly this player}, lb:busted later in the round, not on the Flip Three, o:busted before anyone reached the goal}
//   d = dealer's id, r/p = round and player being scored, u = last change (ms), x = in the bin
// So that several phones can change one game at once, some things carry their own time:
//   who {playerId: [joined, left, the seat they had before they were named]}, so = seating order, et = ended or reopened, xt = binned or restored
//   wc = 'a' when the app picked the winner, 'h' when a person did (nothing: from before this was kept, so never picked again)
//   re = how a finished game stood when it was reopened to fix a score      rec = scores that didn't fit when two copies were combined
//   auto = an empty game put away by the app, not by a person      need = the oldest version of the app that may change this record
if (typeof module !== 'undefined') globalThis.GAMES = require('./games.js');
const F7 = (() => {
  const APP = 8;                                    // this version of the app, for `need`
  // the rules of another game, or nothing for Flip 7
  const def = g => g?.kind && (g.spec || Object.hasOwn(GAMES.defs, g.kind)) ? GAMES.of(g) : null;
  // Flip 7 comes in more than one edition. They share these rules, screens and statistics; the Liquid Death one is marked with kind: 'liquid'
  const LD = 'liquid', isF7 = k => !k || k === 'flip7' || k === LD;
  // the special cards of each edition, in the order they are shown
  const cardsOf = k => k === LD ? ['f3', 'f', 'kc'] : ['f3', 'f', 's2'], EVERY = ['f', 'f3', 's2', 'kc', 'mm'];
  const played = g => g?.v === 2 || g?.v === 3;     // has rounds (the first version kept only final scores)
  const MODS = ['+2', '+4', '+6', '+8', '+10', '×2'], MAX_ROUND = 171, FLIP_BONUS = 15;
  const copies = n => n || 1;                       // the deck has one 0, one 1, two 2s ... twelve 12s
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clone = o => JSON.parse(JSON.stringify(o));
  // The same words always give the same short code. When two phones start the next round (or the next game) at the same
  // moment, both make the same id, so their scores land in one round and none are lost.
  const code = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of String(s)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };

  // ---- names ----
  const norm = s => {
    const t = String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return t.replace(/[^\p{L}\p{N}]+/gu, '') || t.trim();
  };
  const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const placeholder = s => /^player\d*$/.test(norm(s));
  const near = (a, b) => {                          // same name, give or take one letter, or a short form
    a = norm(a); b = norm(b);
    if (a === b) return true;
    const [s, l] = a.length < b.length ? [a, b] : [b, a];
    if (s.length >= 2 && l.startsWith(s)) return true;
    if (s.length < 4 || l.length - s.length > 1) return false;
    let i = 0; while (i < s.length && s[i] === l[i]) i++;
    return s.length === l.length ? s.slice(i + 1) === l.slice(i + 1) : s.slice(i) === l.slice(i + 1);
  };

  // ---- one round ----
  const empty = () => ({ c: [], m: [], b: false, t: null });
  const has = e => !!e && (e.b || e.f === true || e.t != null || e.c.length > 0 || e.m.length > 0 || e.mu === true);
  // out until the next round: a bust and a freeze say so themselves, staying is marked by hand
  const out = e => e?.b ? 'busted' : e?.f === true ? 'frozen' : e?.st === true ? 'stayed' : '';
  const flip7 = e => !!e && !e.b && e.t == null && e.c.length === 7;
  // ×2 doubles the number cards only; plus cards and the Flip 7 bonus are added after
  // Liquid Death: busting with the 1 card in front of you takes away your number cards, and the one that made you bust
  const lost1 = e => e?.b && e.dn && e.c.includes(1) && e.c.includes(e.dn) ? e.c.reduce((a, b) => a + b, 0) + e.dn : 0;
  // Liquid Death, where cards change other people's scores. Worked out from the whole round by `table`, never saved by hand:
  //   on: got the 1 and didn't bust, so only they score.   no: somebody else did, so this is 0.
  //   mn: how many bonus cards Murder the Modifiers collected (+1 each).   tk: bonus cards that went to whoever has it
  const table = (r, only) => {
    const E = Object.entries(r.e).sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x[1]); for (const e of E) for (const k of ['on', 'no', 'mn', 'tk']) delete e[k];
    const M = E.find(e => e.mu), one = only && E.find(e => !e.b && e.t == null && e.c.includes(1));
    if (M) { const pile = pileOf(r, M); for (const e of E) if (e !== M) { const l = e.m.filter(m => !M.b || pile.includes(m)); if (l.length) e.tk = l; } if (!M.b) M.mn = pile.length; }
    if (one) { one.on = true; for (const e of E) if (e !== one) e.no = true; }
  };
  // there's one of each bonus card, so one that was tapped for two people is still one card. After a bust only what they already had is gone
  const pileOf = (r, M) => M.b ? M.m : MODS.filter(m => Object.values(r.e).some(e => e.m.includes(m)));
  const murderer = r => Object.keys(r.e).sort().find(id => r.e[id].mu);
  const pts = e => {
    if (e?.no) return 0;
    if (!has(e) || e.b) return -(e?.pn || lost1(e)) || 0; if (e.lo) return 0;
    if (e.t != null) return e.t + (e.mu ? 1 + (e.mn || 0) : 0);          // a typed score is their own cards; the pile keeps growing, so it's added on top
    let s = e.c.reduce((a, b) => a + b, 0);
    const m1 = e.mu ? [] : e.tk ? e.m.filter(m => !e.tk.includes(m)) : e.m; if (e.mu) s += 1 + (e.mn || 0);
    if (m1.includes('×2')) s *= 2;
    for (const m of m1) if (m[0] === '+') s += +m.slice(1);
    return s + (e.c.length === 7 ? e.fb ?? FLIP_BONUS : 0);
  };
  // the action cards: they never change the score, so they are only counted. Freezing ends a turn, the other two can come before a bust
  // who drew each special card this player got: only for cards that are marked, and at most 3 of a kind (that's all the deck has)
  const cardsBy = e => { const by = {}; for (const k of EVERY) { const l = e?.[k] === true && Array.isArray(e.by?.[k]) ? [...new Set(e.by[k].filter(x => typeof x === 'string' && /^[\w-]{1,60}$/.test(x)))].slice(0, 3) : []; if (l.length) by[k] = l; } return Object.keys(by).length ? { by } : {}; };
  // marks a card as drawn by `from` and used on `to`, or takes that back
  const give = (g, r, k, from, to) => { const E = g.rounds[r].e, e = E[to] ??= empty(), l = e.by?.[k] || [], off = l.includes(from), now = off ? l.filter(x => x !== from) : k === 'f' ? [from] : [...l, from].slice(-3); e.by = { ...e.by, [k]: now }; if (!now.length) delete e.by[k]; if (!Object.keys(e.by).length) delete e.by; if (!off) e[k] = true; return !off; };
  // what one player's cards did to others in a round: [card, who got it, whether it made them bust]. Two Flip 3s in one round: the last one counts
  const gave = (g, i, id) => g.players.flatMap(p => { const e = g.rounds[i].e[p.id]; return EVERY.filter(k => e?.[k] && !(k === 'f' && e.b) && e.by?.[k]?.includes(id)).map(k => ({ k, to: p.id, bust: k === 'f3' && !!e.b && !e.lb && e.by.f3.at(-1) === id })); });
  // the same, with one Murder the Modifiers counted once however many people it hit
  const used = (g, i, id) => { const L = gave(g, i, id), M = L.filter(x => x.k === 'mm'); return M.length > 1 ? [...L.filter(x => x.k !== 'mm'), M.find(x => x.to !== id)] : L; };
  const SPECIAL = { f: 'frozen', f3: 'Flip 3', s2: 'Second Chance', kc: 'Card killed', mm: 'Modifiers murdered', mu: 'Murder the Modifiers' }, special = e => Object.keys(SPECIAL).filter(k => e?.[k] === true && !(k === 'f' && e.b));
  const breakdown = e => (e?.no && has(e) && !e.b ? '0, because somebody else got the 1' : adds(e)) + (has(e) ? special(e).map(k => ', ' + (k === 'kc' || k === 'mm' ? SPECIAL[k].toLowerCase() : SPECIAL[k])).join('') : '');
  const adds = e => {
    if (!has(e)) return '';
    if (lost1(e)) return `Bust with the 1: ${[...e.c].sort((a, b) => b - a).join(' + ')} + ${e.dn} = −${lost1(e)}`; if (e.b) return 'Bust = 0';
    if (e.t != null) return e.mu ? `${e.t} (typed) + ${1 + (e.mn || 0)} murder = ${pts(e)}` : `${e.t} (typed)`;
    const sum = e.c.reduce((a, b) => a + b, 0), M = e.mu ? [] : e.m.filter(m => !e.tk?.includes(m)), x2 = M.includes('×2'), plus = M.filter(m => m[0] === '+').sort((a, b) => a.slice(1) - b.slice(1));
    const cards = e.c.length ? [...e.c].sort((a, b) => b - a).join(' + ') : '0';
    let s = x2 && e.c.length > 1 ? `(${cards}) × 2` : x2 ? `${cards} × 2` : cards;
    for (const m of plus) s += ' + ' + m.slice(1);
    if (e.mu) s += ` + ${1 + (e.mn || 0)} murder`;
    if (e.c.length === 7) s += ` + ${e.fb ?? FLIP_BONUS} Flip 7`;
    return e.c.length > 1 || M.length || e.mu ? `${s} = ${pts(e)}` : `${sum}`;
  };
  // every score that real cards can make in one round
  const possible = (() => {
    const sums = Array.from({ length: 8 }, () => new Set()); sums[0].add(0);
    for (let n = 0; n <= 12; n++) for (let k = 6; k >= 0; k--) for (const s of sums[k]) sums[k + 1].add(s + n);
    const out = new Set();
    for (let k = 0; k < 8; k++) for (const s of sums[k]) for (const x of [1, 2]) for (let a = 0; a <= 30; a += 2) out.add(s * x + a + (k === 7 ? FLIP_BONUS : 0));
    return out;
  })();
  // null when fine; {bad:true} means it can't be saved
  const checkTyped = (v, house) => {
    const n = Number(v);
    if (Number.isNaN(n)) return { bad: true, msg: `"${String(v).slice(0, 12)}" isn't a number. Use digits only.` };
    if (!Number.isInteger(n)) return { bad: true, msg: `${n} has a decimal point. Flip 7 scores are whole numbers.` };
    if (n < 0) return { bad: true, msg: 'You can\'t type a score below 0. A bust is 0.' };
    if (house) return n > 200 ? { bad: true, msg: '200 is the most that fits in one round.' } : null;
    if (n > MAX_ROUND) return { bad: true, msg: `${MAX_ROUND} is the most anyone can score in a round, so ${n} can't be right.` };
    if (possible.has(n)) return null;
    let lo = n, hi = n; while (!possible.has(lo)) lo--; while (!possible.has(hi)) hi++;
    return { bad: false, msg: `No set of cards adds up to ${n}. The closest are ${lo} and ${hi}.` };
  };
  // the Flip 7 bonus travels with each score, so a house rule never changes older games
  const house = g => { const bonus = g.hr?.bonus ?? g.rs?.bonus ?? FLIP_BONUS; if (!def(g)) for (const r of g.rounds) for (const e of Object.values(r.e)) { if (bonus !== FLIP_BONUS) e.fb = bonus; else delete e.fb; if (e.dn && (g.kind !== LD || (g.hr?.minus ?? g.rs?.minus ?? true) === false)) delete e.dn; } if (g.kind === LD) for (const r of g.rounds) table(r, g.hr?.only1 ?? g.rs?.only1 ?? true); return g; };

  // ---- a game ----
  const total = (g, id, upto = g.rounds.length) => g.rounds.slice(0, upto).reduce((a, r) => a + pts(r.e[id]), 0);
  const full = (g, r) => Object.values(r.e).some(e => e.on) || g.players.every(p => has(r.e[p.id]));
  const anyScore = g => def(g) ? GAMES.any(g) : g.rounds.some(r => g.players.some(p => has(r.e[p.id])));
  const after = (g, id) => g.players[(g.players.findIndex(p => p.id === id) + 1) % g.players.length].id;
  const leaders = g => {
    if (def(g)) return GAMES.leaders(g);
    const t = g.players.map(p => total(g, p.id)), max = Math.max(...t);
    return { max, ids: max > 0 ? g.players.filter((p, i) => t[i] === max).map(p => p.id) : [] };
  };
  const newGame = (players, goal, dealer, keeper, kind, more = {}) => {
    const other = !isF7(kind), g = { v: other ? 3 : 2, ...(other || kind === LD ? { kind } : {}), ...(more.hr ? { hr: more.hr } : {}), ...(more.spec ? { spec: more.spec } : {}), ...(more.cup ? { cup: more.cup } : {}), id: more.id || uid('g'), status: 'live', players: clone(players), rounds: [], r: 0, p: '', goal, created: Date.now(), at: Date.now(), winner: null, keeper, by: keeper || '', who: {}, log: [] };
    fresh(g, dealer); if (more.id) g.rounds[0].k = 'r' + code(more.id);
    g.rs = GAMES.snap(kind || 'flip7', more.hr, more.spec);
    return g;
  };
  // the first round of a game, with nothing scored
  const lead = g => def(g) && !def(g).deals ? g.rounds[g.r].d : after(g, g.rounds[g.r].d);
  const fresh = (g, d) => { g.rounds = [{ k: uid('r'), d, e: {} }]; if (g.kind === 'catan') for (const p of g.players) g.rounds[0].e[p.id] = GAMES.START(); g.r = 0; g.p = lead(g); };
  const addRound = g => { const was = g.rounds.at(-1).k; g.rounds.push({ k: was ? 'r' + code(was) : uid('r'), d: def(g) && !def(g).deals ? g.rounds.at(-1).d : after(g, g.rounds.at(-1).d), e: {} }); g.r = g.rounds.length - 1; g.p = lead(g); };
  // what should happen next in scoring
  const step = g => {
    if (def(g)) return GAMES.step(g);
    const i = g.players.findIndex(p => p.id === g.p), order = [...g.players.slice(i + 1), ...g.players.slice(0, i)];
    const u = !Object.values(g.rounds[g.r].e).some(e => e.on) && order.find(p => !has(g.rounds[g.r].e[p.id]));
    if (u) return { k: 'next', p: u.id };
    if (!full(g, g.rounds[g.r])) return { k: 'need', p: g.p };
    const gap = g.rounds.findIndex(r => !full(g, r));
    if (gap >= 0) return { k: 'gap', r: gap, p: g.players.find(p => !has(g.rounds[gap].e[p.id])).id };
    const { max, ids } = leaders(g);
    if (max >= g.goal && ids.length === 1) return { k: 'finish', p: ids[0] };
    return { k: 'round', tied: max >= g.goal ? max : null };
  };
  // impossible card combinations across the table, in plain words
  const warnings = (g, r, id, name) => {
    const e = g.rounds[r].e[id], out = [];
    if (!has(e) || e.b || e.t != null) return out;
    const others = g.players.filter(p => p.id !== id).map(p => [p, g.rounds[r].e[p.id]]).filter(([, x]) => has(x) && !x.b && x.t == null);
    const mur = Object.values(g.rounds[r].e).some(x => x.mu); if (!mur) for (const m of e.m) { const o = others.filter(([, x]) => x.m.includes(m)); if (o.length) out.push(`There's only one ${m} card, and ${name(o[0][0])} has it too.`); }
    for (const n of e.c) { const o = others.filter(([, x]) => x.c.includes(n)); if (o.length + 1 > copies(n)) out.push(copies(n) === 1 ? `There's only one ${n} card, and ${name(o[0][0])} has it too.` : `There are only ${copies(n)} ${n}s in the deck, and ${o.length + 1} players have one.`); }
    if (!mur && e.m.includes('×2') && !e.c.length) out.push('×2 needs number cards to double.');
    return out;
  };

  // ---- two or more people scoring the same game ----
  // Each score carries the time it changed (e.u), and everything else about the game shares one time (g.s).
  const frame = g => JSON.stringify([g.rounds.map(r => [r.k, r.d, r.pen]), g.status, g.winner, g.at, g.players, g.goal, g.hr || null]);
  const bare = e => { const { c, m, b, t, f } = e || empty(); return JSON.stringify([c, m, b, e && (e.q != null || e.w || e.z || e.h) ? 0 : t, !!f, !!e?.st, !!e?.f3, !!e?.s2, !!e?.o, ...Object.keys(SPECIAL).map(k => (e?.by?.[k] || []).join('+')), !!e?.lb, !!e?.kc, !!e?.mm, !!e?.mu, e?.dn || 0, ...GAMES.extra(e)]); };
  const trim = cut => Object.fromEntries(Object.entries(cut).sort((x, y) => Math.max(0, ...Object.values(y[1])) - Math.max(0, ...Object.values(x[1])) || (x[0] < y[0] ? -1 : 1)).slice(0, 40));
  // the parts of a game that have a time of their own, in a fixed order
  const recKey = x => [x.k || x.r, x.p, x.u].join();
  const meta = g => JSON.stringify([Object.entries(g.who || {}).sort((a, b) => a[0] < b[0] ? -1 : 1), g.so || 0, g.et || 0, g.wc || '', g.re || null, !!g.x, !!g.auto, g.xt || 0, (g.rec || []).map(x => recKey(x) + (x.x ? 'x' : '')).sort()]);
  const known = g => !!g.who;                        // saved by a version that keeps those times
  // `all`: everything in g is meant to win, even over newer scores on another phone (going back to a backup)
  const stamp = (a, g, all) => {
    const t = Date.now(); if (all || frame(a) !== frame(g)) g.s = Math.max(t, (a.s || 0) + 1);
    // rounds taken away (by undo, reset or finishing) are remembered, so an older copy on another phone can't bring them back
    const cut = { ...(a.cut || {}) }; for (const r of a.rounds) if (r.k && !g.rounds.some(x => x.k === r.k)) cut[r.k] = Object.fromEntries((all ? [...new Set([...a.players, ...g.players].map(p => p.id).concat(Object.keys(r.e)))].map(id => [id, t]) : Object.entries(r.e).map(([id, e]) => [id, e.u || 0])));
    if (Object.keys(cut).length) g.cut = trim(cut);
    g.rounds.forEach((r, i) => { const o = twin(a, r, i)?.e || {}; for (const id of new Set([...Object.keys(o), ...Object.keys(r.e)])) r.e[id] = { ...(r.e[id] || empty()), u: all || bare(o[id]) !== bare(r.e[id]) ? Math.max(t, (o[id]?.u || 0) + 1, (cut[r.k]?.[id] || 0) + 1) : o[id]?.u || 0 };
      // Yahtzee boxes emptied on purpose are noted, so a phone that hasn't heard yet can't fill them in again
      if (g.kind === 'yahtzee') for (const [id, e] of Object.entries(r.e)) { const un = [...new Set([...(o[id]?.un || []), ...Object.keys(o[id]?.y || {})])].filter(k => e.y?.[k] == null); if (un.length) e.un = un; else delete e.un; } });
    // who came, who went, and when
    const who = { ...(a.who || {}), ...(g.who || {}) }, A = a.players.map(p => p.id), B = g.players.map(p => p.id), time = id => Math.max(t, ...(who[id] || []).slice(0, 2).map(v => v + 1));
    for (const id of B) if (all || !A.includes(id)) who[id] = [time(id), who[id]?.[1] || 0, ...(who[id]?.[2] ? [who[id][2]] : [])];
    for (const id of A) if (!B.includes(id)) who[id] = [who[id]?.[0] || 0, time(id), ...(who[id]?.[2] ? [who[id][2]] : [])];
    g.who = who; if (all || B.join() !== A.join()) g.so = Math.max(t, (a.so || 0) + 1);
    if (all || a.status !== g.status || a.winner !== g.winner) g.et = Math.max(t, (a.et || 0) + 1);
    if (all) g.xt = Math.max(t, (a.xt || 0) + 1);
  };
  const twin = (g, r, i) => r.k ? g.rounds.find(x => x.k === r.k) : g.rounds[i]?.k ? undefined : g.rounds[i];
  const cutKey = g => JSON.stringify(Object.entries(g.cut || {}).map(([k, c]) => [k, Object.entries(c).sort()]).sort());
  const same = (a, b) => frame(a) === frame(b) && meta(a) === meta(b) && cutKey(a) === cutKey(b) && a.rounds.every((r, i) => [...new Set([...Object.keys(r.e), ...Object.keys(b.rounds[i].e)])].every(id => bare(r.e[id]) === bare(b.rounds[i].e[id])));
  // when somebody joined and left, going by one copy. Older versions don't keep that, so the time of their last change stands in.
  const joined = (g, id) => g.who?.[id]?.[0] || (g.players.some(p => p.id === id) ? known(g) ? 1 : g.s || 1 : 0), gone = (g, id) => g.who?.[id]?.[1] || (!known(g) && !g.players.some(p => p.id === id) ? g.s || 0 : 0);
  // "Player 2" got a real name on one phone while another went on scoring the seat: the scores follow the seat
  const renames = (a, b, here) => { const m = {}; for (const g of [a, b]) for (const [id, w] of Object.entries(g.who || {})) if (w[2]) { if (here(id)) m[w[2]] = id; else if (here(w[2])) m[id] = w[2]; } return m; };
  const moveSeats = (g, m) => {
    if (!Object.keys(m).some(id => g.players.some(p => p.id === id) || g.rounds.some(r => r.e[id] || r.d === id))) return g;
    g = clone(g); const to = id => m[id] || id;
    for (const r of g.rounds) { r.d = to(r.d); for (const id of Object.keys(r.e)) if (m[id]) { if (!r.e[to(id)] || (r.e[id].u || 0) > (r.e[to(id)].u || 0)) r.e[to(id)] = r.e[id]; delete r.e[id]; } for (const e of Object.values(r.e)) { if (e.h?.by) e.h.by = to(e.h.by); if (e.by) for (const k of Object.keys(e.by)) e.by[k] = [...new Set(e.by[k].map(to))]; } }
    g.p = to(g.p); if (g.winner) g.winner = to(g.winner);
    const seen = new Set(); g.players = g.players.map(p => ({ ...p, id: to(p.id) })).filter(p => !seen.has(p.id) && seen.add(p.id)); return g;
  };
  // the first score of a round isn't a correction, so it needn't be kept once a game is over
  const trimLog = (log, status) => (status === 'live' ? log : log.filter(l => l.a !== '–')).slice(-150);
  // who won, going by scores alone; null when nobody has yet
  const pick = g => { const x = clone(g); x.status = 'live'; x.winner = null; x.r = x.rounds.length - 1; x.p = x.players[0].id; const s = step(x); return s.k === 'finish' && !s.ask ? s.p || null : null; };
  // combines two copies of a game; gives the same answer on every device
  const merge = (a, b) => {
    // who is in it now: for each person, the later of joining and leaving counts
    const ids = [...new Set([...a.players, ...b.players].map(p => p.id).concat(Object.keys(a.who || {}), Object.keys(b.who || {})))], J = id => Math.max(joined(a, id), joined(b, id)), Q = id => Math.max(gone(a, id), gone(b, id)), here = id => J(id) > 0 && J(id) >= Q(id);
    const map = renames(a, b, here); if (Object.keys(map).length) { a = moveSeats(a, map); b = moveSeats(b, map); }
    const late = a.u >= b.u ? a : b, sa = a.s || 0, sb = b.s || 0, S = sa === sb ? late : sa > sb ? a : b, O = S === a ? b : a, g = clone(late);
    for (const k of ['goal', 'hr', 's']) g[k] = clone(S[k] ?? null); g.s = S.s || 0; if (S.rs || O.rs) g.rs = clone(S.rs || O.rs);
    // ended, reopened, binned and restored each go by their own time
    const by = (t, k) => t(O) > t(S) ? O : S, E = by(x => x.et ?? (known(x) ? 0 : x.s || 0)), X = by(x => x.xt ?? (known(x) ? 0 : x.x ? x.u : 0));
    for (const k of ['status', 'winner', 'at']) g[k] = clone(E[k] ?? null);
    for (const k of ['wc', 're']) if (E[k] != null) g[k] = clone(E[k]); else delete g[k];
    for (const k of ['x', 'auto', 'keep']) if (X[k]) g[k] = true; else delete g[k];
    for (const k of ['et', 'xt', 'so']) { const v = Math.max(a[k] || 0, b[k] || 0); if (v) g[k] = v; else delete g[k]; }
    if (known(a) || known(b)) { g.who = {}; for (const id of new Set([...Object.keys(a.who || {}), ...Object.keys(b.who || {})])) { const was = a.who?.[id]?.[2] || b.who?.[id]?.[2]; g.who[id] = [J(id), Q(id), ...(was ? [was] : [])]; } for (const id of ids) if (!g.who[id] && Q(id)) g.who[id] = [J(id), Q(id)]; }
    // seats: in partner games the newest whole line-up wins, because the order decides who plays with whom
    const T = x => x.so ?? (known(x) ? 0 : x.s || 0), seat = T(O) > T(S) ? O : S, other = seat === S ? O : S, team = !!def(late)?.teams, face = id => S.players.find(p => p.id === id) || O.players.find(p => p.id === id);
    if (team && seat.players.length === 4) g.players = clone(seat.players);
    else { const list = seat.players.filter(p => here(p.id)).map(p => p.id); other.players.forEach((p, i) => { if (!here(p.id) || list.includes(p.id)) return; const before = other.players.slice(0, i).map(q => q.id).reverse().find(id => list.includes(id)); list.splice(before ? list.indexOf(before) + 1 : list.length, 0, p.id); }); g.players = clone((list.length ? list : S.players.map(p => p.id)).map(face)); }
    const cut = { ...(O.cut || {}) }; for (const [k, c] of Object.entries(S.cut || {})) { cut[k] = { ...(cut[k] || {}) }; for (const [id, t] of Object.entries(c)) cut[k][id] = Math.max(t, cut[k][id] || 0); } delete g.cut; if (Object.keys(cut).length) g.cut = trim(cut);
    const dropped = (r, id, x) => r.k && (x.u || 0) <= (cut[r.k]?.[id] ?? -1);     // it was in a round when that round was taken away
    g.rounds = S.rounds.map((r, i) => { const o = twin(O, r, i), e = Object.fromEntries(Object.entries(clone(r.e)).filter(([id, x]) => !dropped(r, id, x))); for (const [id, x] of Object.entries(o?.e || {})) if (!dropped(r, id, x)) { if (e[id]?.y && x.y && def(late)?.id === 'yahtzee') { e[id] = boxes(e[id], x); continue; } if ((x.u || 0) > (e[id]?.u || 0) || !e[id] || (x.u || 0) === (e[id].u || 0) && O === late) e[id] = clone(x); } return { ...r, e }; });
    // the other copy may have gone on to rounds this one hasn't heard of: keep them when somebody scored in them
    const more = []; { let k = g.rounds.at(-1).k, keep = 0; for (let r; k && (r = O.rounds.find(x => x.k === 'r' + code(k)));) { const e = Object.fromEntries(Object.entries(r.e).filter(([id, x]) => !dropped(r, id, x)).map(([id, x]) => [id, clone(x)])); more.push({ ...r, e }); k = r.k; if (Object.values(e).some(has)) keep = more.length; } more.length = keep; }
    // a game that is over only takes in rounds that everybody played. Anything else waits under Recovered scores.
    let grew = false; for (const r of more) { if (g.status !== 'live' && !full(g, r)) break; g.rounds.push(r); if (g.status !== 'live') grew = true; }
    g.log = trimLog([...new Map([...a.log, ...b.log].map(l => [[l.at, l.r, l.p].join(), l])).values()].sort((x, y) => x.at - y.at), g.status);
    // every score that is in one of the copies but not in this one, unless somebody took it away on purpose
    const rec = new Map(); for (const x of [...(a.rec || []), ...(b.rec || [])]) { const k = recKey(x), o = rec.get(k); if (!o || x.x) rec.set(k, x); }
    for (const c of [a, b]) c.rounds.forEach((r, i) => { const mine = twin(g, r, i); for (const [id, x] of Object.entries(r.e)) { if (!has(x) || dropped(r, id, x) || !x.u) continue; const inn = g.players.some(p => p.id === id); if (mine && inn) continue; if (team && id !== c.players[0].id || def(late)?.one && !(pts(x) > 0)) continue; if (!inn && x.u <= Q(id)) continue; const it = { ...(r.k ? { k: r.k } : {}), r: i, p: id, n: face(id)?.name || '', u: x.u, e: clone(x) }; if (!rec.has(recKey(it))) rec.set(recKey(it), it); } });
    const list = [...rec.values()].filter(x => { const e = g.rounds.find(r => r.k && r.k === x.k)?.e[x.p]; return x.x || !(e && (e.u || 0) >= x.u && g.players.some(p => p.id === x.p)); }).sort((x, y) => x.u - y.u || (recKey(x) < recKey(y) ? -1 : 1)).slice(-60); if (list.length) g.rec = list; else delete g.rec;
    g.r = Math.min(g.r, g.rounds.length - 1); if (!g.players.some(p => p.id === g.p)) g.p = g.players[0].id;
    for (const r of g.rounds) if (!g.players.some(p => p.id === r.d)) r.d = g.players[0].id;
    const out = house(GAMES.fix(g));
    if (out.winner && !out.players.some(p => p.id === out.winner)) out.winner = null;
    // scores that came in after the end: the winner is worked out again, but only when the app chose the first one
    if (out.status === 'done' && out.wc === 'a' && (grew || out.rounds.some((r, i) => { const o = twin(E, r, i)?.e || {}; return Object.keys(r.e).some(id => bare(r.e[id]) !== bare(o[id])); }))) out.winner = pick(out) || out.winner;
    if (out.auto && anyScore(out)) { delete out.auto; delete out.x; }                  // an empty game put away here, but scored somewhere else
    return out;
  };
  // Yahtzee: one person's boxes filled in on two phones. A box only one of them has is kept.
  const boxes = (x, y) => { const [n, o] = (x.u || 0) >= (y.u || 0) ? [x, y] : [y, x], e = clone(n); for (const [k, v] of Object.entries(o.y)) if (e.y[k] == null && !(n.un || []).includes(k)) e.y[k] = v; return e; };
  // undoes or redoes one step (from -> to) without touching what others changed since. `kept` gets the scores left alone for that reason
  const patch = (cur, from, to, kept = []) => {
    const g = clone(cur), P = l => JSON.stringify(l.players), F = from.players.map(p => p.id), Tn = to.players.map(p => p.id);
    for (const k of ['status', 'winner', 'at', 'goal', 'hr', 'rs', 'wc', 're']) if (JSON.stringify(from[k]) !== JSON.stringify(to[k])) { if (to[k] === undefined) delete g[k]; else g[k] = clone(to[k]); }
    if (P(from) !== P(to)) {                        // only the people this step brought in or took out
      if (P(cur) === P(from)) g.players = clone(to.players);
      else { g.players = g.players.filter(p => !F.includes(p.id) || Tn.includes(p.id)); to.players.forEach((p, i) => { if (F.includes(p.id) || g.players.some(q => q.id === p.id)) return; const before = Tn.slice(0, i).reverse().find(id => g.players.some(q => q.id === id)); g.players.splice(before ? g.players.findIndex(q => q.id === before) + 1 : 0, 0, clone(p)); }); }
      if (!g.players.length) g.players = clone(to.players);
    }
    to.rounds.forEach((r, i) => { const f = from.rounds.find(x => x.k === r.k && (r.k || from.rounds.indexOf(x) === i)); let c = f && twin(g, r, i);
      if (!f) { if (!twin(g, r, i)) g.rounds.splice(i, 0, clone(r)); return; }
      if (!c) return; if (f.d !== r.d) c.d = r.d; if (f.pen !== r.pen) { if (r.pen == null) delete c.pen; else c.pen = r.pen; }
      for (const id of new Set([...Object.keys(f.e), ...Object.keys(r.e)])) if (bare(f.e[id]) !== bare(r.e[id])) { if (bare(c.e[id]) !== bare(f.e[id])) { kept.push({ r: g.rounds.indexOf(c), p: id }); continue; } if (r.e[id]) c.e[id] = clone(r.e[id]); else delete c.e[id]; } });
    from.rounds.forEach((r, i) => { if (to.rounds.some((x, j) => r.k ? x.k === r.k : !x.k && j === i)) return; const c = twin(g, r, i); if (c && g.rounds.length > 1 && !Object.keys(c.e).some(id => has(c.e[id]) && bare(c.e[id]) !== bare(r.e[id]))) g.rounds.splice(g.rounds.indexOf(c), 1); });
    g.r = Math.min(to.r, g.rounds.length - 1); g.p = g.players.some(p => p.id === to.p) ? to.p : g.players[0].id;
    for (const r of g.rounds) if (!g.players.some(p => p.id === r.d)) r.d = g.players[0].id;
    return house(GAMES.fix(g));
  };

  // ---- ending a game, and opening it again to fix a score ----
  // how many boxes are filled in each round, to tell a correction from playing on
  const filled = g => g.rounds.map(r => g.kind === 'yahtzee' ? Object.values(r.e).reduce((n, e) => n + Object.keys(e.y || {}).length, 0) : g.players.filter(p => has(r.e[p.id])).length);
  const reopen = g => { if (g.status === 'live') return g; g.re = { at: g.at, n: filled(g), st: g.status, ...(g.winner ? { w: g.winner } : {}) }; g.status = 'live'; g.winner = null; delete g.wc; return g; };
  // true when a reopened game only had scores changed, so it keeps its old date
  const fixing = g => !!g.re && !filled(g).some((n, i) => n > (g.re.n[i] || 0));
  const close = (g, status, winner, chose = 'a') => { g.at = fixing(g) ? g.re.at : Date.now(); g.status = status; g.winner = winner || null; if (winner) g.wc = chose; else delete g.wc; delete g.re; g.log = trimLog(g.log, status); return g; };
  const waiting = g => (g?.rec || []).filter(x => !x.x);
  // a recovered score goes back where it came from; the round is made again when it's gone
  const putBack = (g, key) => {
    const x = (g.rec || []).find(x => !x.x && recKey(x) === key); if (!x) return null;
    if (!g.players.some(p => p.id === x.p)) g.players.push({ id: x.p, name: x.n || 'Player' });
    let i = x.k ? g.rounds.findIndex(r => r.k === x.k) : x.r; if (i < 0 || !g.rounds[i]) { const l = g.rounds.at(-1); g.rounds.push({ k: x.k || uid('r'), d: def(g) && !def(g).deals ? l.d : after(g, l.d), e: {} }); i = g.rounds.length - 1; }
    g.rounds[i].e[x.p] = clone(x.e); if (def(g)?.one) for (const p of g.players) if (p.id !== x.p) g.rounds[i].e[p.id] = { ...empty(), t: 0 }; x.x = true; house(GAMES.fix(g));
    if (g.status === 'done' && g.wc === 'a' && g.rounds.every(r => full(g, r))) g.winner = pick(g) || g.winner; return i;
  };

  // ---- checking data from files and other devices ----
  const ID = { test: s => /^[\w-]{1,60}$/.test(s) && s !== '__proto__' }, num = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d, now = () => Date.now();
  const cleanEntry = e => {
    if (!e || typeof e !== 'object') return null;
    const c = [...new Set((Array.isArray(e.c) ? e.c : []).filter(n => Number.isInteger(n) && n >= 0 && n <= 12))].slice(0, 7);
    const m = [...new Set((Array.isArray(e.m) ? e.m : []).filter(x => MODS.includes(x)))];
    return { c, m, b: e.b === true, t: Number.isFinite(e.t) ? Math.round(num(e.t, 0, 200, 0)) : null, ...(e.f === true ? { f: true } : {}), ...(e.st === true && e.b !== true && e.f !== true ? { st: true } : {}), ...(e.f3 === true ? { f3: true } : {}), ...(e.s2 === true ? { s2: true } : {}), ...(e.kc === true ? { kc: true } : {}), ...(e.mm === true ? { mm: true } : {}), ...(e.mu === true ? { mu: true } : {}), ...(e.b === true && Number.isInteger(e.dn) && e.dn > 1 && e.dn < 13 ? { dn: e.dn } : {}), ...cardsBy(e), ...(e.lb === true && e.f3 === true ? { lb: true } : {}), ...(e.o === true ? { o: true } : {}), ...(e.u ? { u: num(e.u, 0, 9e15, 0) } : {}) };
  };
  const cleanGame = (g, id) => {
    if (!g || typeof g !== 'object') return null; g = GAMES.fromSwitch(g);
    const base = { u: num(g.u, 0, 9e15, num(g.at, 0, 9e15, 1)), ...(g.x ? { x: true } : {}), ...(g.x && g.auto === true ? { auto: true } : {}), ...(g.keep ? { keep: true } : {}), ...(g.xt ? { xt: num(g.xt, 0, 9e15, 0) } : {}), ...(g.need ? { need: num(g.need, 0, 999, 0) } : {}) };
    if (g.gone) return { gone: true, ...(g.er === true ? { er: true } : {}), ...base };
    if (!Array.isArray(g.players) || !g.players.length || g.players.length > 40) return null;
    const own = g.v === 3 && /^x-/.test(g.kind || ''), spec = own ? GAMES.cleanSpec(g.spec) : null; if (own && !spec) return null;
    if (own && !Object.hasOwn(GAMES.defs, g.kind)) GAMES.learn(g.kind, spec);
    const hr = GAMES.cleanRules(g.kind || 'flip7', own ? { own: g.hr?.own } : g.hr), rules = { ...(hr ? { hr } : {}), ...(spec ? { spec } : {}) }, rs = GAMES.snap(g.kind || 'flip7', hr, spec, g.kind === LD && g.rs && g.rs.only1 === undefined && g.status !== 'live' ? { ...g.rs, only1: false } : g.rs); if (rs) rules.rs = rs; const D = g.v === 3 ? def({ kind: g.kind, ...rules }) : null; if (g.v === 3 && !D) return null;
    if (!played(g)) {                               // saved by the first version: final scores only
      if (!Number.isFinite(g.score)) return null;
      return { ...base, score: g.score, name: tidy(g.name), won: g.won !== false, at: num(g.at, 0, 9e15, 1), goal: num(g.goal, 1, 9999, 200), rounds: num(g.rounds, 0, 999, 0),
        players: g.players.filter(p => p && Number.isFinite(p.score)).map(p => ({ name: tidy(p.name), score: p.score })) };
    }
    if (!Array.isArray(g.rounds) || !g.rounds.length || g.rounds.length > 500) return null;
    const seen = new Set(), players = [];
    for (const p of g.players) { if (!p || !ID.test(p.id) || seen.has(p.id)) return null; seen.add(p.id); players.push({ id: p.id, name: tidy(p.name) || 'Player', ...(p.guest ? { guest: true } : {}) }); }
    const known = d => seen.has(d) ? d : players[0].id;
    const rounds = g.rounds.map(r => { const e = {}; for (const [k, v] of Object.entries(r?.e || {})) if (ID.test(k)) { const x = D ? GAMES.cleanEntry(v, D) : cleanEntry(v); if (x) e[k] = x; } return { ...(ID.test(r?.k || '') ? { k: r.k } : {}), d: known(r?.d), ...(GAMES.rolls(g.kind) && Number.isInteger(r?.pen) && r.pen >= 0 && r.pen <= 10000 ? { pen: r.pen } : {}), e }; });
    const goal = D ? D.goal ? Math.round(num(g.goal, ...D.range, D.goal)) : 0 : Math.round(num(g.goal, 10, 2000, 200));
    if (D?.teams) GAMES.settle({ players, rounds }); if (D) GAMES.fix({ kind: g.kind, players, rounds, goal, ...rules }); else house({ rounds, hr, rs, ...(g.kind === LD ? { kind: LD } : {}) });
    const status = ['live', 'done', 'early'].includes(g.status) ? g.status : 'live';
    return { v: g.v, ...(D || g.kind === LD ? { kind: g.kind } : {}), id, status, players, rounds, r: Math.round(num(g.r, 0, rounds.length - 1, 0)), p: known(g.p), goal, ...rules, ...(ID.test(g.cup || '') ? { cup: g.cup } : {}),
      created: num(g.created, 0, 9e15, now()), at: num(g.at, 0, 9e15, now()), winner: status === 'done' && seen.has(g.winner) ? g.winner : null,
      ...(g.cut && typeof g.cut === 'object' && Object.keys(g.cut).length ? { cut: Object.fromEntries(Object.entries(g.cut).filter(([k, c]) => ID.test(k) && c && typeof c === 'object').slice(0, 40).map(([k, c]) => [k, Object.fromEntries(Object.entries(c).filter(([id, t]) => ID.test(id) && Number.isFinite(t)).slice(0, 40))])) } : {}), keeper: ID.test(g.keeper) ? g.keeper : '', s: num(g.s, 0, 9e15, 0), ...base, ...(ID.test(g.by || '') ? { by: g.by } : {}),
      ...(g.who && typeof g.who === 'object' ? { who: Object.fromEntries(Object.entries(g.who).filter(([id, w]) => ID.test(id) && Array.isArray(w)).slice(0, 80).map(([id, w]) => [id, [num(w[0], 0, 9e15, 0), num(w[1], 0, 9e15, 0), ...(ID.test(w[2] || '') ? [w[2]] : [])]])) } : {}),
      ...(g.so ? { so: num(g.so, 0, 9e15, 0) } : {}), ...(g.et ? { et: num(g.et, 0, 9e15, 0) } : {}), ...(status === 'done' && (g.wc === 'a' || g.wc === 'h') ? { wc: g.wc } : {}),
      ...(status === 'live' && g.re && Number.isFinite(g.re.at) && Array.isArray(g.re.n) ? { re: { at: num(g.re.at, 0, 9e15, 0), n: g.re.n.slice(0, 500).map(n => num(n, 0, 999, 0)), st: g.re.st === 'early' ? 'early' : 'done', ...(seen.has(g.re.w) ? { w: g.re.w } : {}) } } : {}),
      ...(Array.isArray(g.rec) && g.rec.length ? { rec: g.rec.filter(x => x && ID.test(x.p) && Number.isFinite(x.u)).slice(-60).map(x => ({ ...(ID.test(x.k || '') ? { k: x.k } : {}), r: Math.round(num(x.r, 0, 500, 0)), p: x.p, n: tidy(x.n), u: num(x.u, 0, 9e15, 0), e: (D ? GAMES.cleanEntry(x.e, D) : cleanEntry(x.e)) || empty(), ...(x.x === true ? { x: true } : {}) })) } : {}),
      log: trimLog((Array.isArray(g.log) ? g.log : []).filter(l => l && ID.test(l.p)), status).map(l => ({ at: num(l.at, 0, 9e15, 0), r: num(l.r, 0, 500, 0), p: l.p, a: String(l.a).slice(0, 12), b: String(l.b).slice(0, 12), ...(l.o ? { o: (D ? GAMES.cleanEntry(l.o, D) : cleanEntry(l.o)) || empty() } : {}) })) };
  };
  // profiles and tournaments keep a time for each thing that was changed, so a new name here and a new color there both stay
  const times = d => d.f && typeof d.f === 'object' ? { f: Object.fromEntries(Object.entries(d.f).filter(([k, t]) => /^[a-z]{1,8}$/i.test(k) && Number.isFinite(t)).slice(0, 12)) } : {};
  const FIELDS = { profiles: ['name', 'aka', 'into', 'hide', 'color'], cups: ['name', 'players', 'plan', 'pts', 'end'] };
  const touch = (path, a, b, t) => { const F = FIELDS[path.split('/')[0]]; if (!F || !a || a.gone || b.gone) return b; const f = { ...(a.f || {}) }; for (const k of F) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) f[k] = t; return Object.keys(f).length ? { ...b, f } : b; };
  const blend = (path, a, b) => { const F = FIELDS[path.split('/')[0]]; if (!F || a.gone || b.gone || !a.f && !b.f) return null; const N = a.u >= b.u ? a : b, O = N === a ? b : a, g = clone(N), f = {}; for (const k of F) { const x = N.f?.[k] || 0, y = O.f?.[k] || 0; if (y > x) { if (O[k] === undefined) delete g[k]; else g[k] = clone(O[k]); } if (Math.max(x, y)) f[k] = Math.max(x, y); } if (Object.keys(f).length) g.f = f; return g; };
  const cleanDoc = (path, d) => {
    const [col, id, more] = path.split('/');
    if (more !== undefined || !ID.test(id || '') || !d || typeof d !== 'object') return null;
    if (col === 'games') return cleanGame(d, id);
    if (col === 'profiles') return tidy(d.name) ? { name: tidy(d.name), aka: [...new Set((Array.isArray(d.aka) ? d.aka : []).map(norm).filter(Boolean))].slice(0, 50), into: ID.test(d.into) && d.into !== id ? d.into : null, hide: d.hide === true, ...(Number.isInteger(d.color) && d.color >= 0 && d.color < 10 ? { color: d.color } : {}), ...times(d), u: num(d.u, 0, 9e15, 1) } : null;
    if (path === 'settings/fair') return d.from > 0 ? { from: num(d.from, 1, 9e15, 1), u: num(d.u, 0, 9e15, 1) } : null;   // when the fairer night points began
    if (path === 'settings/now') return { gid: ID.test(d.gid) ? d.gid : '', u: num(d.u, 0, 9e15, 1) };
    if (path === 'settings/main') return { tallyFrom: num(d.tallyFrom, 0, 9e15, 0), ...(d.need ? { need: num(d.need, 0, 999, 0) } : {}), team: d.team === true, bin: Math.round(num(d.bin, 0, 2000, 0)), u: num(d.u, 0, 9e15, 1) };
    const u = num(d.u, 0, 9e15, 1), seat = (Array.isArray(d.players) ? d.players : []).filter(p => p && ID.test(p.id) && tidy(p.name)).slice(0, 40).map(p => ({ id: p.id, name: tidy(p.name), ...(p.guest ? { guest: true } : {}) })), kind = k => k === 'flip7' || k === LD || Object.hasOwn(GAMES.defs, k) || /^x-[\w-]{1,50}$/.test(k);
    if (['kinds', 'setups', 'cups'].includes(col) && d.gone) return { gone: true, u };
    if (col === 'kinds') { const spec = GAMES.learn(id, d.spec); return spec ? { spec, u } : null; }            // a game somebody made
    if (col === 'setups') { if (d.kind === 'farkle' && d.hr?.stakes) d = { ...d, kind: 'stakes' }; return tidy(d.name) && kind(d.kind) ? { name: tidy(d.name), kind: d.kind, goal: Math.round(num(d.goal, 0, 1e6, 0)), players: seat, ...(GAMES.cleanRules(d.kind, d.hr) ? { hr: GAMES.cleanRules(d.kind, d.hr) } : {}), u } : null; }
    if (col === 'cups') return tidy(d.name) && seat.length ? { name: tidy(d.name), players: seat, plan: (Array.isArray(d.plan) ? d.plan : []).filter(kind).slice(0, 30), pts: (Array.isArray(d.pts) ? d.pts : []).filter(Number.isFinite).slice(0, 12).map(v => num(Math.round(v), 0, 100, 0)), at: num(d.at, 0, 9e15, u), end: num(d.end, 0, 9e15, 0), ...times(d), u } : null;
    return null;
  };

  // ---- who is who: links games to player profiles ----
  const people = profiles => {                      // profiles: {id: doc}
    const root = id => { const seen = []; while (profiles[id]?.into && profiles[profiles[id].into]) { if (seen.includes(id)) return seen.slice(seen.indexOf(id)).sort()[0]; seen.push(id); id = profiles[id].into; } return id; };       // two people merged into each other at once are still one person
    const byName = new Map(), active = Object.keys(profiles).filter(id => root(id) === id);
    for (const id of Object.keys(profiles)) for (const k of profiles[id].aka) if (!byName.has(k)) byName.set(k, root(id));
    for (const id of active) byName.set(norm(profiles[id].name), id);
    return {
      root, active, find: name => active.find(id => norm(profiles[id].name) === norm(name)),
      who(p) {                                      // -> {key, name, guest}
        if (p.id && profiles[root(p.id)]) return { key: root(p.id), name: profiles[root(p.id)].name, guest: false };
        if (!p.id && byName.has(norm(p.name))) { const id = byName.get(norm(p.name)); return { key: id, name: profiles[id].name, guest: false }; }
        return { key: 'n~' + norm(p.name), name: p.name, guest: true };
      }
    };
  };
  // one shape for old and new saved games
  const summary = (id, g, P) => {
    if (!played(g)) {
      const scores = g.players.map(p => ({ ...P.who(p), s: p.score }));
      const win = g.won ? scores.find(x => x.s === g.score && norm(x.name) === norm(P.who({ name: g.name }).name))?.key ?? scores.find(x => x.s === g.score)?.key : null;
      return { id, ...GAMES.setup('flip7', g.goal), kind: 'flip7', at: g.at, done: g.won, rounds: g.rounds, goal: g.goal, scores, winner: win, winners: win ? [win] : [], g: null };
    }
    const scores = def(g) ? GAMES.standing(g).map(x => ({ ...P.who(x.p), pid: x.p.id, s: x.s, rank: x.rank, ph: x.ph, ...(def(g).teams ? { side: x.side } : {}) })) : g.players.map(p => ({ ...P.who(p), pid: p.id, s: total(g, p.id) }));
    const w = scores.find(x => x.pid === g.winner), winners = !w ? [] : def(g)?.teams ? scores.filter(x => x.side === w.side).map(x => x.key) : [w.key];
    return { id, winners, ...GAMES.setup(g.kind || 'flip7', g.goal, g), ...(g.cup ? { cup: g.cup } : {}), kind: g.kind || 'flip7', at: g.at, done: g.status === 'done', rounds: g.rounds.length, goal: g.goal, scores, winner: scores.find(x => x.pid === g.winner)?.key ?? null, g };
  };
  const rank = (list, val) => list.map(x => ({ ...x, rank: 1 + list.filter(y => val(y) > val(x)).length }));
  const top = (sums, n) => rank(sums.flatMap(g => g.scores.filter(x => x.s > 0 && x.s >= GAMES.reach(g)).map(x => ({ ...x, at: g.at, gid: g.id }))).sort((a, b) => b.s - a.s || a.at - b.at), x => x.s).slice(0, n);

  // once somebody has reached the winning score, everyone still playing has to push their luck:
  // busting then costs them the round, but isn't held against them in the statistics
  const forced = (g, i, id) => { if (def(g)) return GAMES.forced(g, i, id); const e = g.rounds[i].e[id], p = e?.b && g.players.find(p => p.id !== id && total(g, p.id, i + 1) >= g.goal); return p || null; };
  // some imported games only had final scores, spread evenly over the rounds: those rounds never really happened
  const spread = g => g.rounds.length >= 3 && !g.rounds.some(r => Object.values(r.e).some(e => e.u)) && g.players.every(p => { const v = g.rounds.map(r => r.e[p.id]); return v.every(e => e && !e.b && !e.f && e.t != null) && Math.max(...v.map(e => e.t)) - Math.min(...v.map(e => e.t)) <= 1; });
  const stats = (sums, set) => {
    const games = [...sums].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)), M = new Map(), done = games.filter(g => g.done);
    const get = s => { if (!M.has(s.key)) M.set(s.key, { key: s.key, name: s.name, guest: s.guest, games: 0, fin: 0, wins: 0, sum: 0, best: 0, bestAt: 0, flips: 0, busts: 0, top: 0, rounds: 0, br: 0, bb: 0, vs: 0, sn: 0, frozen: 0, frozePts: 0, flip3: 0, flip3Pts: 0, flip3N: 0, flip3Bust: 0, drew: 0, gave: 0, kept: 0, gaveF: 0, gave3: 0, hit3: 0, got3: 0, out3: 0, chance: 0, chancePts: 0, killed: 0, murdered: 0, kills: 0, murders: 0, took: 0, oneWon: 0, one: 0, oneBust: 0, oneLost: 0, stops: 0, held: 0, six: 0, extra: 0, luck: Array(13).fill(0), second: 0, clutch: 0, clutchN: 0, run: 0, streak: 0, streakAt: 0 }); return M.get(s.key); };
    const R = { best: [], round: [], table: [], bust: [], come: [], close: [], heart: [], fast: [] }, fame = [], seat = { deal: [0, 0], notDeal: [0, 0], first: [0, 0], notFirst: [0, 0] }; let skipped = 0; let high = 0;
    for (const g of games) {
      const many = g.scores.length > 1, inn = !set || g.set === set;       // playing alone is never a win
      for (const s of g.scores) {
        const x = get(s); x.games++;
        if (!g.done) continue;
        x.fin++; if (many) x.vs++;
        if (inn) { x.sn++; x.sum += s.s; if (s.s >= GAMES.reach(g)) x.high = Math.max(x.high || 0, s.s); if (s.s > x.best) { x.best = s.s; x.bestAt = g.at; } if (s.s > 0) R.best.push({ v: s.s, who: s.name, at: g.at }); }
        if (!many) continue;
        if (s.key === g.winner) { x.wins++; if (++x.run > x.streak) { x.streak = x.run; x.streakAt = g.at; } } else x.run = 0;
      }
      const t = [...g.scores].sort((a, b) => b.s - a.s);
      if (inn && g.done && t.length && t[0].s > high && t[0].s >= GAMES.reach(g)) { high = t[0].s; fame.unshift({ s: high, who: t.filter(x => x.s === high).map(x => x.name), at: g.at }); }
      if (inn && g.done && t.length > 1) R.close.push({ v: t[0].s - t[1].s, who: t[0].name, note: `${t[0].s} to ${t[1].s}`, at: g.at });
      if (g.done && t.length > 1) {
        const lose = t.filter(x => x.key !== g.winner), w = t.find(x => x.key === g.winner);
        if (lose.length && lose[0].s > 0) { for (const x of lose.filter(x => x.s === lose[0].s)) { get(x).second++; if (inn) R.heart.push({ v: x.s, who: x.name, at: g.at }); } }
        if (inn && w && g.rounds > 0) R.fast.push({ v: g.rounds, who: w.name, at: g.at });
      }
      if (!g.g) continue;                           // old games have no round scores
      if (spread(g.g)) { skipped++; continue; }
      const run = {}, tot = {}; let deficit = 0, push = false;
      g.g.rounds.forEach((r, i) => {
        let sum = 0; push ||= g.g.players.some(p => total(g.g, p.id, i + 1) >= g.g.goal);
        for (const s of g.scores) {
          const e = r.e[s.pid], v = pts(e), x = get(s); if (has(e) && (!push || e.o)) { x.br++; if (e.b) x.bb++; }
          const skip = forced(g.g, i, s.pid) && !e.o; sum += v; tot[s.pid] = (tot[s.pid] || 0) + v;
          if (inn && v > 0) R.round.push({ v, who: s.name, note: `round ${i + 1}`, at: g.at });
          if (inn) x.top = Math.max(x.top, v);
          if (e?.f3) { x.flip3++; x.flip3Pts += v; if (has(e) && !skip) { x.flip3N++; if (e.b) x.flip3Bust++; } }
          for (const q of used(g.g, i, s.pid)) { x.drew++; if (q.to === s.pid) { x.kept++; continue; } x.gave++; if (q.k === 'f') x.gaveF++; if (q.k === 'kc') x.kills++; if (q.k === 'mm') x.murders++; if (q.k === 'f3' && has(r.e[q.to])) { x.gave3++; if (q.bust) x.hit3++; } }
          if (e?.f3 && has(e) && !skip && e.by?.f3?.some(q => q !== s.pid)) { x.got3++; if (e.b && !e.lb && e.by.f3.at(-1) !== s.pid) x.out3++; }
          if (e?.s2) { x.chance++; x.chancePts += v; }
          if (e?.kc) x.killed++; if (e?.mm) x.murdered++; if (e?.mu) { x.murders++; x.took += e.mn || 0; } x.murdered += e?.tk?.length || 0; if (e?.on) x.oneWon++;
          if (has(e) && e.t == null && e.c.includes(1)) { x.one++; if (e.b) x.oneBust++; x.oneLost += lost1(e); }
          if (has(e) && !skip) {
            x.rounds++;
            if (e.f && !e.b) { x.frozen++; x.frozePts += v; }
            const add = (k) => { seat[k][0] += v; seat[k][1]++; }, one = g.g.players.length > 1;
            if (one) { add(r.d === s.pid ? 'deal' : 'notDeal'); add(after(g.g, r.d) === s.pid ? 'first' : 'notFirst'); }
            if (!e.b && e.t == null) {
              const n = e.c.length; for (const c of e.c) x.luck[c]++;
              if (e.m.includes('×2') && !e.mu && !e.no && !e.tk?.includes('×2')) x.extra += e.c.reduce((a, b) => a + b, 0);
              if (!e.f && n > 0 && n < 7) { x.stops++; x.held += n; if (n === 6) x.six++; }   // chose to stop
            }
          }
          if (flip7(e)) x.flips++;
          if (skip) continue;
          if (e?.b) { x.busts++; run[s.pid] = (run[s.pid] || 0) + 1; R.bust.push({ v: run[s.pid], who: s.name, at: g.at }); } else if (has(e)) run[s.pid] = 0;
        }
        if (inn && sum > 0) R.table.push({ v: sum, who: g.scores.map(s => s.name).join(', '), note: `round ${i + 1}`, at: g.at });
        if (g.done && full(g.g, r)) deficit = Math.max(deficit, Math.max(...Object.values(tot)) - tot[g.g.winner]);
      });
      if (g.done && g.g.winner) { const x = get(g.scores.find(s => s.pid === g.g.winner)); x.clutch += pts(g.g.rounds.at(-1).e[g.g.winner]); x.clutchN++; }
      if (inn && g.scores.length > 1 && deficit > 0) R.come.push({ v: deficit, who: g.scores.find(s => s.pid === g.g.winner).name, at: g.at });
    }
    const list = [...M.values()].map(x => ({ ...x, avg: x.sn ? x.sum / x.sn : 0, pct: x.vs ? 100 * x.wins / x.vs : 0, sure: 100 * GAMES.surely(x.wins, x.vs), brate: x.br ? 100 * x.bb / x.br : 0, frate: x.rounds ? 100 * x.frozen / x.rounds : 0, f3rate: x.flip3N ? 100 * x.flip3Bust / x.flip3N : 0, hitrate: x.gave3 ? 100 * x.hit3 / x.gave3 : 0, saved3: x.got3 ? 100 * (x.got3 - x.out3) / x.got3 : 0, specials: x.frozen + x.flip3 + x.chance + x.killed + x.murders, held: x.stops ? x.held / x.stops : 0, close: x.clutchN ? x.clutch / x.clutchN : 0, lucky: Math.max(...x.luck), luckyCard: x.luck.lastIndexOf(Math.max(...x.luck)) }));
    const players = list.filter(x => !x.guest);
    // the best of a list, with everyone who shares it
    const pick = (l, v = x => x.v, low) => { const vals = l.map(v); if (!vals.length) return null; const b = low ? GAMES.least(vals) : GAMES.most(vals), w = l.filter(x => v(x) === b); return { v: b, who: [...new Set(w.map(x => x.who ?? x.name))], at: w[0].at, note: w.length === 1 ? w[0].note : undefined }; };
    const pos = (k) => { const l = players.filter(x => x[k] > 0); return pick(l, x => x[k]); };
    // averages need a few games to mean anything, once somebody has played that many
    const min = players.some(x => x.sn >= 3) ? 3 : 1, rated = k => { const l = players.filter(x => x.sn >= min && x[k] > 0); return pick(l, x => x[k]); };
    // rates need enough rounds behind them, once somebody has played that many
    const minR = 10, often = (k, low, n = 'rounds', least = minR) => { const l = players.filter(x => x[n] >= least && x[k] >= (low ? 0 : 1e-9)); return pick(l, x => x[k], low); };
    const mean = ([a, n]) => n ? a / n : 0, lucky = pos('lucky'); if (lucky) { const l = players.filter(x => x.lucky === lucky.v); lucky.card = l[0].luckyCard; }
    const streak = pos('streak'); if (streak) streak.at = players.filter(x => x.streak === streak.v)[0].streakAt;
    const sure = pick(players.filter(x => x.vs >= 10 && x.wins), x => x.sure); if (sure) sure.v = players.find(x => x.name === sure.who[0]).pct;      // ranked by the low end of its range
    return { players, min, minR, skipped, inset: done.filter(g => !set || g.set === set).length, seat: { n: seat.deal[1], deal: mean(seat.deal), notDeal: mean(seat.notDeal), first: mean(seat.first), notFirst: mean(seat.notFirst) }, finished: done.length, saved: games.length, fame,
      rec: { wins: pos('wins'), best: pick(R.best), round: pick(R.round), avg: rated('avg'), flips: pos('flips'), games: pos('games'), pct: sure, come: pick(R.come), streak, bust: pick(R.bust.filter(x => x.v > 1)), close: pick(R.close, undefined, true), table: pick(R.table), now: pos('run'), second: pos('second'), heart: pick(R.heart), fast: pick(R.fast, undefined, true), clutch: often('close', false, 'clutchN', 5),
        bold: often('brate', false, 'br'), safe: often('brate', true, 'br'), dare: often('held', false, 'stops'), chick: often('held', true, 'stops'), six: pos('six'), lucky, extra: pos('extra'), frozen: pos('frozen'), frate: often('frate'), froze: pos('frozePts'), flip3: pos('flip3'), flip3Pts: pos('flip3Pts'), f3rate: often('f3rate', false, 'flip3N'), chance: pos('chance'), chancePts: pos('chancePts'), killed: pos('killed'), murdered: pos('murdered'), kills: pos('kills'), murders: pos('murders'), took: pos('took'), oneWon: pos('oneWon'), one: pos('one'), oneLost: pos('oneLost'), specials: pos('specials'), drew: pos('drew'), gave: pos('gave'), kept: pos('kept'), gaveF: pos('gaveF'), hit3: pos('hit3'), hitrate: often('hitrate', false, 'gave3', 5), out3: pos('out3'), saved3: often('saved3', false, 'got3', 5) } };
  };

  return { out, murderer, pileOf, LD, isF7, cardsOf, lost1, give, gave, used, waiting, touch, blend, APP, reopen, fixing, close, putBack, recKey, pick, trimLog, code, SPECIAL, special, spread, house, forced, def, played, fresh, lead, MODS, MAX_ROUND, uid, clone, norm, tidy, placeholder, near, empty, has, flip7, pts, breakdown, possible, checkTyped, total, full, anyScore, after, leaders, newGame, addRound, step, stamp, merge, same, patch, warnings, cleanDoc, people, summary, rank, top, stats };
})();
if (typeof module !== 'undefined') module.exports = F7;
