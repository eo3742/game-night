'use strict';
// What every screen shares: this device, reading saved games, changing the game with undo, player names and colors, and sound.
const $ = id => document.getElementById(id), ls = Store.ls;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const when = t => { const d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const num = n => (n < 0 ? '−' : '') + Math.abs(Number(n)).toLocaleString('en-US'), ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
// partners share one column, headed with both names
const pals = (g, p) => F7.def(g)?.teams ? g.players.filter(x => GAMES.side(g, x.id) === GAMES.side(g, p.id)).map(nm).join(' & ') : nm(p), turnWord = k => GAMES.defs[k]?.turn || 'round', Turn = k => turnWord(k)[0].toUpperCase() + turnWord(k).slice(1), aim = g => F7.def(g) ? GAMES.aim(g) : g.goal, picked = () => { const m = {}; for (const s of sums()) m[s.kind] = (m[s.kind] || 0) + 1; return KINDS().sort((a, b) => (m[b] || 0) - (m[a] || 0)); }, signed = n => (n < 0 ? '−' : '+') + num(Math.abs(n)), neat = n => (n < 0 ? '−' : '') + num(Math.abs(n));
// every game that can be picked: the built-in ones, then the ones people made (deleted ones stay while they have history)
const KINDS = () => ['flip7', 'liquid', ...Object.keys(GAMES.defs).filter(k => !/^x-/.test(k) || (d => d && !d.gone)(Store.get('kinds/' + k)) || sums().some(x => x.kind === k))], kindOf = g => g?.kind || 'flip7', title = k => k === 'flip7' ? 'Flip 7' : k === 'liquid' ? 'Flip 7 Liquid Death' : GAMES.defs[k]?.name || 'Other game';
const inClaude = !!window.claude?.use;
const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = { back: ico('<path d="M9 5h11.500v14H9l-6-7zM12.500 9.500l5 5M17.500 9.500l-5 5"/>'), won: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 2h11v2.5H22c0 4.6-1.7 7.300-5.3 7.9A5.2 5.2 0 0 1 13.6 15v3.200H17V22H7v-3.800h3.400V15a5.200 5.200 0 0 1-3.100-2.600C3.700 11.800 2 9.100 2 4.500h4.500zm-1.900 4.700c.3 1.500.9 2.500 1.900 3.100zm14.800 0-1.900 3.100c1-.6 1.600-1.600 1.900-3.100z"/></svg>', crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 7.2 7 11l5-7 5 7 4.5-3.8L19.6 19H4.4z"/></svg>', cup: ico('<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.2 4.6 3.7 5M16 6h3.5c0 3-1.2 4.6-3.7 5M12 14v3.5M8.5 20h7"/>'), go: ico('<path d="m9 5 7 7-7 7"/>'), menu: ico('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  share: ico('<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7.5h14V12"/>'), book: ico('<path d="M12 6.5C10 5 7 4.5 4 4.5v13c3 0 6 .5 8 2 2-1.5 5-2 8-2v-13c-3 0-6 .5-8 2zM12 6.5v13"/>'), tv: ico('<path d="M3.5 5h17v11.5h-17zM8.5 20h7"/>'), people: ico('<circle cx="9" cy="8.5" r="3.5"/><path d="M3 19.5c.4-3.7 2.8-5.5 6-5.5s5.6 1.8 6 5.5M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.5 14.3c2 .7 3.2 2.4 3.5 5.2"/>'), cards: ico('<path d="M9.5 4h9a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 8 16.5v-11A1.5 1.5 0 0 1 9.5 4zM8 7.5 4.5 8.4l2.6 11.9 8-1.8"/>'), cloud: ico('<path d="M7 18.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.5 1.3 3.9 3.9 0 0 1-.6 7.7z"/>'), phone: ico('<path d="M7.5 3h9v18h-9zM11 18h2"/>'), box: ico('<path d="M4 8.5h16V20H4zM3 4.5h18v4H3zM9.5 12.5h5"/>'), save: ico('<path d="M12 4v11M8 11.5l4 4 4-4M5 19.5h14"/>'), open: ico('<path d="M12 15.5v-11M8 8l4-4 4 4M5 19.5h14"/>'), reset: ico('<path d="M4.5 5v5h5M5 10a7.5 7.5 0 1 1-.5 4"/>'),
  undo: ico('<path d="M4 9h10a6 6 0 0 1 0 12H9M8 4 3.5 9 8 14"/>'), redo: ico('<path d="M20 9H10a6 6 0 0 0 0 12h5M16 4l4.5 5L16 14"/>'), tick: '<svg class="ice tick" viewBox="0 0 24 24" role="img" aria-label="finished the phase"><path d="m4 13 5 5L20 6"/></svg>', up: ico('<path d="m5 15 7-7 7 7"/>'), down: ico('<path d="m5 9 7 7 7-7"/>'), x: ico('<path d="M6 6l12 12M18 6 6 18"/>'),
  killed: '<svg class="ice act2" viewBox="0 0 24 24" role="img" aria-label="Card killed"><path d="M6 3h12v18H6zM9.500 9l5 6M14.500 9l-5 6"/></svg>', murder: '<svg class="ice act3" viewBox="0 0 24 24" role="img" aria-label="Murder the Modifiers"><path d="M12 7v10M7 12h10M4 20L20 4"/></svg>',
  on: ico('<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'), flip3: '<svg class="ice act3" viewBox="0 0 24 24" role="img" aria-label="Flip 3"><path d="M4 9h9v12H4zM8 9V6h9v12h-4M12 6V3h9v12h-4"/></svg>', chance: '<svg class="ice act2" viewBox="0 0 24 24" role="img" aria-label="Second Chance"><path d="M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 1.700c0 3.300-2 6.800-9 11.800z"/></svg>', ice: '<svg class="ice" viewBox="0 0 24 24" role="img" aria-label="frozen"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 3.5l3 3 3-3M9 20.5l3-3 3 3"/></svg>', off: ico('<path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/>') };

// ---- this device ----
const DEV = 'flip7.device';
const dev = { id: F7.uid('d'), sound: true, anim: true, goal: 200, cur: '', cloud: null, ...Store.json(ls.get(DEV), {}) };
// only what changed here is written, so another tab's settings (and the game it has open) stay as they are
let devWas = F7.clone(dev); const saveDev = () => { const now = { ...Store.json(ls.get(DEV), {}) }; for (const k of new Set([...Object.keys(dev), ...Object.keys(devWas)])) if (JSON.stringify(dev[k]) !== JSON.stringify(devWas[k]) || !(k in now)) { if (dev[k] === undefined) delete now[k]; else now[k] = dev[k]; } devWas = F7.clone(dev); ls.set(DEV, JSON.stringify(now)); };
let mode = 'play', tab = 'game', seg = 'top', sortBy = 'wins', part = 'now', every = true, who = '', span = '', vset = {}, hist = { game: '', who: '', kind: '', sort: 'new', n: 30 };
let hseg = 'games', vk = '', dice = [], seen = '', undo = { gid: '', past: [], fut: [] }, lastKey = null, hint = '', typedMsg = null, booted = !inClaude;

// links: #watch and #tv, or #join~, #watch~ and #tv~ followed by the cloud address when hosted outside Claude
const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb64 = s => { try { return atob(s.replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; } };
const okUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(x.hostname) ? x.origin : ''; } catch { return ''; } };
let asklink = null;
// a Help score, Watch or TV link that was pasted in. The home screen icon and the browser keep separate storage, and links never open in the icon, so pasting is the only way there
function linkIn(text) {
  const x = text.match(/#(watch|tv|join)~([\w-]+)/); if (!x) return null;
  const [url, code, key, inv] = unb64(x[2]).split('|');
  return okUrl(url) && /^[\w-]{16,60}$/.test(code || '') && /^[\w-]{1,80}$/.test(key || '') ? { watch: x[1] !== 'join', link: { url: okUrl(url), code, key, watch: false, ...(/^[\w-]{16,60}$/.test(inv || '') ? { inv } : {}) } } : { bad: true };
}
function readHash() {
  const [m, data] = location.hash.slice(1).split('~');
  if (data && !inClaude && ['watch', 'tv', 'join'].includes(m)) {
    const [url, code, key, inv0] = unb64(data).split('|'), inv = m === 'join' && /^[\w-]{16,60}$/.test(inv0 || '') ? inv0 : '';
    if (inv && dev.cloud?.code === code && dev.cloud.url === url && !dev.cloud.watch && dev.cloud.inv !== inv) { dev.cloud = { ...dev.cloud, inv }; saveDev(); }   // already here, now with the editor link
    if (okUrl(url) && /^[\w-]{16,60}$/.test(code || '') && /^[\w-]{1,80}$/.test(key || '') && !(dev.cloud?.code === code && dev.cloud.url === url && (m !== 'join' || !dev.cloud.watch))) {
      const link = { url: okUrl(url), code, key, watch: m !== 'join', ...(inv ? { inv } : {}) };
      if (dev.cloud && !dev.cloud.watch) asklink = link; else { dev.cloud = link; dev.cur = ''; saveDev(); }      // this device has scores of its own online: ask before leaving them
    }
    history.replaceState(null, '', location.pathname + location.search + (m === 'join' ? '' : '#' + m));
  }
  mode = m === 'tv' ? 'tv' : m === 'watch' ? 'watch' : 'play';
}
readHash();
// sync set up before sign-in existed: keep everything on this device, and ask for it to be set up again
if (dev.cloud && !dev.cloud.key && !inClaude) { const from = 'flip7.v3.' + dev.cloud.code + '.doc.'; if (!dev.cloud.watch) for (const k of ls.keys()) if (k.startsWith(from)) ls.set('flip7.v3.doc.' + k.slice(from.length), ls.get(k)); dev.cloud = null; dev.resync = true; saveDev(); }
if (dev.ones === 1000 && !dev.rules?.farkle) { dev.rules = { ...dev.rules, farkle: { ones: 1000 } }; delete dev.ones; }
// High Stakes was a switch in Farkle for a day; whoever left it on goes on with High Stakes Farkle
if (dev.rules?.farkle?.stakes !== undefined) { const { stakes, ...hr } = dev.rules.farkle; dev.rules = { ...dev.rules, farkle: hr, ...(stakes && !dev.rules.stakes ? { stakes: hr } : {}) }; if (stakes) { if (dev.kind === 'farkle') dev.kind = 'stakes'; if (dev.goals?.farkle) dev.goals = { stakes: dev.goals.farkle, ...dev.goals }; } }
Store.open(dev.cloud?.code || '');
if (dev.cloud) Store.ro = !!dev.cloud.watch;

// ---- reading ----
let memo = {};
const cached = (k, f) => { if (memo.rev !== Store.rev) memo = { rev: Store.rev }; return memo[k] ??= f(); };
let memoOld = {}; const kept = (k, f) => { if (memoOld.rev !== Store.old) memoOld = { rev: Store.old }; return memoOld[k] ??= f(); };   // survives live scoring
const P = () => kept('P', () => F7.people(Store.all('profiles')));
const nm = p => P().who(p).name || 'Player';
// team: everyone who may edit can score at once, each looking at whichever player they like (sel)
const team = () => !!Store.get('settings/main')?.team;
let sel = null;
const G = () => {
  const g = Store.get('games/' + dev.cur); if (!g || !F7.played(g) || g.x || g.gone) return null;
  if (mode !== 'play' || Store.ro || !team() && g.keeper !== dev.id) return g;            // whoever keeps score picks the player on their own screen, so a second tab can't move it
  if (!sel || sel.gid !== g.id || sel.n !== g.rounds.length || sel.r >= g.rounds.length || !g.players.some(p => p.id === sel.p)) sel = { gid: g.id, n: g.rounds.length, r: g.r, p: g.p };
  return { ...g, r: sel.r, p: sel.p };
};
const look = g => { sel = { gid: g.id, n: g.rounds.length, r: g.r, p: g.p }; };
const keeps = g => mode === 'play' && !Store.ro && (!g || !g.keeper || g.keeper === dev.id || team());
// Off unless somebody turns it on in Menu: ended games nobody did well in are left out, then moved to Recently deleted
// (restoring one keeps it for good). Every game is kept otherwise.
const binMin = () => Store.get('settings/main')?.bin || 0;
const poor = (g, min) => !(F7.played(g) && g.status === 'live') && (F7.def(g) ? g.status === 'early' : (F7.played(g) ? F7.leaders(g).max : g.score) < min);
const low = g => !g.keep && binMin() > 0 && poor(g, binMin());
function sweep() {
  if (Store.ro) return; const now = Store.get('settings/now')?.gid;
  for (const [id, g] of Object.entries(Store.all('games'))) if (!g.x && !g.gone && id !== dev.cur && id !== now && low(g)) Store.put('games/' + id, { ...g, x: true });
}
const sums = () => kept('sums', () => { const p = P(), a = Store.all('games'); return Object.keys(a).filter(id => !a[id].x && !a[id].gone && !(F7.played(a[id]) && a[id].status === 'live') && !low(a[id])).map(id => F7.summary(id, a[id], p)); });
const sumsOf = k => kept('sums-' + k, () => sums().filter(s => s.kind === k));
// the ways a game has been played (9 holes, to 200...), most played first. Scores and records are only compared within one of them
const setsOf = k => kept('sets-' + k, () => { const m = new Map(); for (const s of sumsOf(k)) { const x = m.get(s.set) || { set: s.set, name: s.setn, n: 0 }; x.n++; m.set(s.set, x); } return [...m.values()].sort((a, b) => b.n - a.n || (a.set < b.set ? -1 : 1)); });
const setNow = k => setsOf(k).some(x => x.set === vset[k]) ? vset[k] : setsOf(k)[0]?.set || '', inSet = (k, set = setNow(k)) => kept('in-' + set, () => sumsOf(k).filter(s => s.set === set));
const ST = k => { const set = setNow(k); return kept('stats-' + k + set, () => F7.isF7(k) ? F7.stats(sumsOf(k), set) : GAMES.stats(sumsOf(k), k, set)); };
// the kind of game shown on the Leaderboard and Stats tabs
const VK = () => vk || (G() ? kindOf(G()) : dev.kind && KINDS().includes(dev.kind) ? dev.kind : 'flip7');
const counts = () => kept('counts', () => { const m = {}; for (const s of sums()) for (const x of s.scores) { const c = m[x.key] ??= { games: 0, wins: 0 }; c.games++; if (s.scores.length > 1 && s.winners.includes(x.key)) c.wins++; } return m; });
const liveGames = () => Object.values(Store.all('games')).filter(g => F7.played(g) && g.status === 'live' && !g.x && !g.gone && g.id !== dev.cur).sort((a, b) => b.u - a.u);
// wins shown beside each name: only what this same group has won since they started playing together
const tally = g => { const k = kindOf(g), keys = [...new Set(g.players.map(p => P().who(p).key))].sort(), until = g.status === 'live' ? Infinity : g.at; return kept(['tally', k, until, ...keys].join('|'), () => FUN.session(keys, sums(), k, Store.get('settings/main')?.tallyFrom || 0, until)); };

// ---- changing the game ----
const show = e => !F7.has(e) ? '–' : e.b ? F7.lost1(e) ? 'Bust −' + F7.lost1(e) : F7.def(G())?.bust || 'Bust' : e.z ? 'Oinker' : e.lo ? `${e.t}, not enough to start` : F7.pts(e) + (e.f ? ' frozen' : '');
const pretty = e => F7.has(e) && e.f && !e.b ? F7.pts(e) + I.ice : show(e);
const inRow = e => pretty(e) + (e?.f3 ? I.flip3 : '') + (e?.s2 ? I.chance : '') + (e?.kc ? I.killed : '') + (e?.mm || e?.mu ? I.murder : '');       // in the table there's room for every special card
// undo is a convenience, so it never takes much room: the oldest steps go first, and it is skipped when the device is full
const saveUndo = () => { let n = 40, s; do { s = JSON.stringify({ ...undo, past: undo.past.slice(-n), fut: undo.fut.slice(-n) }); n = n >> 1; } while (s.length > 1e5 && n); if (s.length > 1e5) ls.del('flip7.undo'); else ls.set('flip7.undo', s, true); };
let undoTimer; const laterUndo = () => { clearTimeout(undoTimer); undoTimer = setTimeout(saveUndo, 400); };
addEventListener('pagehide', saveUndo);
{ const u = Store.json(ls.get('flip7.undo'), null); if (u && [u.past, u.fut].every(l => Array.isArray(l) && l.every(x => x?.a && x.b))) undo = u; }
const stack = id => { if (undo.gid !== id) { undo = { gid: id, past: [], fut: [] }; lastKey = null; } };
// notes every score that changed, so corrections can be looked up later
function logDiff(a, b, key) {
  b.log = a.log.slice(); if (F7.def(b)?.solo || F7.def(b)?.teams) return;
  b.rounds.forEach((r, i) => { for (const p of b.players) {
    const x = show(a.rounds[i]?.e[p.id]), y = show(r.e[p.id]); if (x === y) continue;
    const l = b.log.at(-1);
    const was = a.rounds[i]?.e[p.id], o = F7.has(was) ? (({ u, ...e }) => e)(was) : undefined;
    if (l && l.r === i && l.p === p.id && Date.now() - l.at < 30000) { b.log[b.log.length - 1] = { ...l, b: y, at: Date.now() }; if (l.a === y) b.log.pop(); }
    else b.log.push({ at: Date.now(), r: i, p: p.id, a: x, b: y, ...(o ? { o } : {}) });
  } });
}
function act(fn, key = null) {
  const a = G(); if (!a || !keeps(a)) return;
  stack(a.id);
  const g = F7.clone(a); fn(g); F7.house(g); F7.stamp(a, g); mark(a, g); logDiff(a, g); if (!team() || !g.keeper) g.keeper = dev.id;
  // a step is the game before and after, so undoing it leaves other people's changes alone
  if (!key || key !== lastKey || !undo.past.length) { undo.past.push({ a: JSON.stringify(a), b: '' }); if (undo.past.length > 80) undo.past.shift(); }
  undo.past.at(-1).b = JSON.stringify(g); lastKey = key; undo.fut = []; look(g);
  Store.put('games/' + g.id, g); point(g.id); laterUndo();
}
// moving around the score sheet: saved so viewers can follow, but not an undo step
function soft(fn) { const a = G(); if (!a || !keeps(a)) return; const g = F7.clone(a); fn(g); lastKey = null; hint = ''; typedMsg = null; before = null; qt = { k: '', v: '' }; dice = []; look(g); team() ? draw() : Store.put('games/' + g.id, g); }
function jump(from, to) {
  const a = G(); if (!a || !keeps(a) || undo.gid !== a.id || !undo[from].length) return;
  const s = undo[from].pop(); undo[to].push(s); const x = JSON.parse(s.a), y = JSON.parse(s.b), kept = [], g = from === 'past' ? F7.patch(a, y, x, kept) : F7.patch(a, x, y, kept);
  F7.stamp(a, g); logDiff(a, g); if (!team()) g.keeper = dev.id; look(g);
  lastKey = null; hint = ''; typedMsg = null; Store.put('games/' + g.id, g); laterUndo();
  if (kept.length) { const k = kept[0], p = g.players.find(p => p.id === k.p); toast(`${p ? nm(p) : 'That'}'s score was changed since. Kept ${show(g.rounds[k.r]?.e[k.p])}.`); }
}
const point = id => { if (Store.get('settings/now')?.gid !== id) Store.put('settings/now', { gid: id }); };
function openGame(id) { dropEmpty(id); dev.cur = id; saveDev(); stack(id); const g = G(); if (g && !Store.ro) { mode = 'play'; if (g.keeper !== dev.id && !team()) Store.put('games/' + id, { ...F7.clone(g), keeper: dev.id }); point(id); } hint = ''; typedMsg = null; sweep(); setTab('game'); }
// a game that was opened here and never scored is put away, not erased. If somebody scored it on another phone, it comes straight back
const dropEmpty = keep => { const g = G(); if (g && g.id !== keep && g.status === 'live' && !g.re && (g.by || g.keeper) === dev.id && !F7.anyScore(g)) Store.put('games/' + g.id, { ...g, x: true, auto: true }); };
function startGame(players, goal, dealer, kind = 'flip7', more = {}) {
  if (more.id && Store.get('games/' + more.id)) { const x = Store.get('games/' + more.id); if (x.status === 'live' && !x.x && !x.gone && Date.now() - x.created < 6e5) return openGame(x.id); delete more.id; }   // somebody else already started it
  const g = F7.newGame(players, goal, dealer, dev.id, kind, more); dev.kind = kind; dev.goals = { ...dev.goals, [kind]: goal }; if (kind === 'flip7') dev.goal = goal; vk = ''; dice = [];
  Store.put('games/' + g.id, g); openGame(g.id); scrollTo(0, 0);
}
// ends the current game early (or as a win, when somebody already has one) so its scores are kept
function endGame() {
  act(g => { if (F7.def(g)) { const s = F7.step(g); F7.close(g, s.k === 'finish' ? 'done' : 'early', s.k === 'finish' ? s.p : null); return; }
    const { max, ids } = F7.leaders(g), won = max >= g.goal && ids.length === 1 && g.rounds.every(r => F7.full(g, r));
    F7.close(g, won ? 'done' : 'early', won ? ids[0] : null); });
}
const nextDealer = g => F7.after(g, g.rounds.at(-1).d);

// ---- players ----
const slug = s => 'p-' + ([...F7.norm(s)].map(c => /[a-z0-9]/.test(c) ? c : c.codePointAt(0).toString(36)).join('').slice(0, 40) || 'x');
function profile(name, u) {
  name = F7.tidy(name); const have = P().find(name);
  if (have) { const d = Store.get('profiles/' + have); if (d.hide) Store.put('profiles/' + have, { ...d, hide: false }); return have; }
  let id = slug(name); if (Store.get('profiles/' + id)) id = F7.uid('p');
  // the color fewest people have
  const n = HUE.map(() => 0); for (const x of P().active) n[hueOf(x)]++;
  Store.put('profiles/' + id, { name, aka: [], into: null, hide: false, ...(u ? {} : { color: n.indexOf(Math.min(...n)) }) }, u); return id;
}
const similar = name => { const all = Store.all('profiles'); return P().active.find(id => F7.norm(all[id].name) !== F7.norm(name) && F7.near(all[id].name, name)); };
// games saved by the first version only have names: give each name a profile
function adopt() {
  if (Store.ro) return;
  const names = new Map();
  for (const g of Object.values(Store.all('games'))) if (!F7.played(g) && !g.x && !g.gone) for (const p of g.players) if (P().who(p).guest && !F7.placeholder(p.name) && p.name) names.set(F7.norm(p.name), p.name);
  for (const n of names.values()) profile(n, 1);
}
// brings over what the first version kept in this browser; the old copy is left where it is
function migrate() {
  if (ls.get('flip7.migrated') || dev.cloud) return;
  const H = Store.json(ls.get('flip7-games-v1'), null), S = Store.json(ls.get('flip7-score-v1'), null);
  for (const g of H?.top || []) if (g?.id && !Store.get('games/' + g.id)) Store.put('games/' + g.id, g, g.at || 1);
  for (const [id, g] of Object.entries(H?.out || {})) if (g) Store.put('games/' + id, g, g.at || 1); else if (Store.get('games/' + id)) Store.put('games/' + id, { ...Store.get('games/' + id), gone: true, er: true });
  if (S?.players?.length && Array.isArray(S.rounds)) {
    const map = {}, players = S.players.map((p, i) => { const name = F7.tidy(p.name) || 'Player ' + (i + 1), guest = F7.placeholder(name); map[p.id] = guest ? F7.uid('g') + i : profile(name, 1); return { id: map[p.id], name, ...(guest ? { guest: true } : {}) }; });
    const twice = new Set(); for (const p of players) { if (twice.has(p.id)) { const i = players.indexOf(p); p.id = map[S.players[i].id] = F7.uid('g') + i; p.guest = true; } twice.add(p.id); }
    const has = S.rounds.some(r => S.players.some(p => F7.has(r?.[p.id])));
    if (has) {
      const id = /^[\w-]+$/.test(S.gid || '') ? S.gid : F7.uid('g');
      Store.put('games/' + id, { v: 2, id, status: S.won != null ? 'done' : 'live', winner: map[S.won] ?? null, players, goal: S.goal || 200, r: S.r || 0, p: map[S.p], created: Date.now(), at: Date.now(), keeper: dev.id, log: [],
        rounds: S.rounds.map(r => ({ d: map[r.d], e: Object.fromEntries(S.players.filter(p => r[p.id]).map(p => [map[p.id], r[p.id]])) })) });
      dev.cur = id;
    }
    dev.last = players; if (S.goal) dev.goal = S.goal; saveDev();
  }
  ls.set('flip7.migrated', '1');
}

// ---- sound and confetti ----
let ac; const unlock = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const tone = (f, at, len, type = 'triangle', to = f, vol = .18) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
function sound(k) {
  if (!dev.sound || !ac || ac.state !== 'running') return;
  if (k === 'bust') { tone(300, 0, .5, 'sawtooth', 70, .12); tone(90, .1, .5, 'triangle', 45); }
  if (k === 'dice') [0, .07, .16, .3, .42].forEach((t, i) => tone(520 - i * 55, t, .06, 'square', 180, .05));
  if (k === 'ice') [2400, 1900, 1500, 1200].forEach((f, i) => tone(f, i * .06, .3, 'sine', f * .8, .1));
  if (k === 'flip') [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * .07, .25));
  if (k === 'win') [[523, 0], [523, .15], [523, .3], [698, .45], [880, .7], [1047, .95], [1397, 1.2]].forEach(([f, t], i) => { tone(f, t, i === 6 ? 1.2 : .35); tone(f / 2, t, .3, 'square', f / 2, .04); });
}
MOVE.rule(() => dev.anim);
const HUE = ['#ff7b5f', '#5bb6ff', '#bfe04a', '#ff8ecb', '#4ed69c', '#b9a0ff', '#ffa53a', '#36ccd6', '#dcb68c', '#dddbea'], HUENAME = ['Coral', 'Sky blue', 'Lime', 'Pink', 'Mint', 'Lilac', 'Orange', 'Teal', 'Sand', 'Silver'];
// Everybody keeps one color everywhere. It's the one saved with their name, or for names saved before colors existed, their
// place in the list. Two people with the same color in one game: the later seat borrows a free one.
const hueOf = key => kept('hues', () => { const all = Store.all('profiles'), m = new Map(), old = P().active.filter(id => all[id].color == null).sort(); for (const id of P().active) m.set(id, all[id].color ?? old.indexOf(id) % 8); return m; }).get(key);
const hues = ps => { const m = {}, used = new Set(); for (const p of ps) { let h = hueOf(P().who(p).key); if (h != null && !used.has(h)) { m[p.id] = h; used.add(h); } } for (const p of ps) if (m[p.id] == null) { let h = [...HUE.keys()].find(x => !used.has(x)) ?? ps.indexOf(p) % HUE.length; m[p.id] = h; used.add(h); } return m; };
const pc = h => `--pc:${HUE[h ?? 0]}`, dot = (key, h = hueOf(key)) => `<i class="dot" style="${h == null ? '' : pc(h)}"></i>`;
function confetti(g) {
  const h = g && hues(g.players)[g.winner]; MOVE.party(['#ffc928', '#d42a2a', '#8a3fd1', ...HUE.slice(0, 6).filter((_, i) => i !== h)]);
}
// plays when a new thing happens in the game on screen, whichever device it happened on
function react(a, b, from) {
  if (!a || !b || !F7.played(a) || !F7.played(b) || b.gone || b.x) return;
  if (a.status === 'live' && b.status === 'done' && (a.re || Date.now() - b.at > 6e5)) { if (from === 'here' && a.re) toast(b.at === a.re.at ? `Saved. It keeps its date, ${when(b.at)}.` : 'Saved with today\'s date, because you played on.'); announce(headline(b).replace(/&#39;/g, "'")); return; }      // a correction, or an old game that has only just arrived: nothing to cheer
  if (a.status === 'live' && b.status === 'done') { sound('win'); if (mode === 'tv' || tab === 'game') { if (mode !== 'tv') winner(b, true); confetti(b); } announce(`${headline(b).replace(/&#39;/g, "'")} ${b.players.map(p => `${nm(p)} ${F7.total(b, p.id)}`).join(', ')}`); return; }
  if (from !== 'here' && b.status !== 'live' && a.status === b.status && (F7.waiting(b).length > F7.waiting(a).length || a.players.some(p => b.players.some(q => q.id === p.id) && F7.total(a, p.id) !== F7.total(b, p.id)))) toast('Scores arrived after this game ended. Check the winner.');
  else if (from !== 'here' && b.status === 'live' && F7.waiting(b).length > F7.waiting(a).length && keeps(b)) toast('A score from another phone didn\'t fit in. It\'s under Recovered scores.');
  if (a.status === 'done' && b.status === 'live') document.getElementById('win')?.close();
  if (from === 'here' && !undo.past.length) return;
  const move = (id, f) => requestAnimationFrame(() => { const el = document.querySelector(mode === 'tv' ? `#tvp [data-side="${CSS.escape(id)}"]` : `#players .tile[data-v="${CSS.escape(id)}"]`); if (el) f(el); });
  b.rounds.forEach((r, i) => { for (const p of b.players) { const x = a.rounds[i]?.e[p.id], y = r.e[p.id], win = el => { MOVE.bump(el); MOVE.pop(el, [HUE[hues(b.players)[p.id]], '#ffc928', '#fff3cf']); }; if (y?.b && !x?.b || y?.z && !x?.z || y?.h && y.t < 0 && !(x?.t < 0) && b.players.indexOf(p) < 2) { sound('bust'); move(p.id, MOVE.shake); } else if (y?.ph && !x?.ph || y?.y?.yz === 50 && x?.y?.yz !== 50 || (y?.y?.yb || 0) > (x?.y?.yb || 0) || y?.k && x?.k && (y.k.road && !x.k.road || y.k.army && !x.k.army)) { sound('flip'); move(p.id, win); } else if (y?.f && !x?.f) { sound('ice'); move(p.id, MOVE.chill); } else if (F7.flip7(y) && !F7.flip7(x)) { sound('flip'); move(p.id, win); } } });
}
