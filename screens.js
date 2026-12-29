'use strict';
// What is on screen: the player boxes, the score sheet, the TV, the leaderboard and history.
// ---- drawing ----
const last = new WeakMap();
function put(el, html) {                            // change only what's different, and keep the keyboard focus
  if (last.get(el) === html) return;
  const f = document.activeElement, d = f && el.contains(f) ? f.dataset : null, k = d && (f.id ? '#' + f.id : d.act ? `[data-act="${d.act}"]${d.v != null ? `[data-v="${CSS.escape(d.v)}"]` : ''}` : '');
  MOVE.draw(el, html, x => last.delete(x)); last.set(el, html);
  if (k && document.activeElement !== f) el.querySelector(k)?.focus({ preventScroll: true });
}
const btn = (a, label, cls = '', v, more = '') => `<button class="${cls}" data-act="${a}"${v != null ? ` data-v="${esc(v)}"` : ''} ${more}>${label}</button>`;
const perRow = n => n <= 4 ? n : n <= 6 || n === 9 ? 3 : 4;
const setOf = g => GAMES.setup(kindOf(g), g.goal, g).set, highest = (k, set = setNow(k)) => kept('high-' + k + set, () => F7.isF7(k) ? F7.top(inSet(k, set), 1)[0] : GAMES.top(inSet(k, set), k, 1)[0]);

// shrinks the text in the player boxes until all of them show, however many people are playing.
// Scores all get the same size, so nobody's looks more important.
function fit() {   // the two small lines share a row in some layouts, so shrinking one makes room for the other: hence the few tries
  const box = $('players'), get = q => [...box.querySelectorAll('.tile ' + q)], big = get('.big'), nm = get('.nm'), sm = get('small:not(.wins, .vh)'); if (!big.length || !big[0].clientWidth) return;
  box.classList.remove('tight'); MOVE.settle(box); for (const el of [...big, ...nm, ...sm]) el.style.fontSize = '';
  // measured to a fraction of a pixel, because half a pixel too wide is enough to turn 200 into "2…"
  const rg = document.createRange(), wide = el => { rg.selectNodeContents(el); return rg.getBoundingClientRect().width; };
  const size = (el, low) => { const px = parseFloat(getComputedStyle(el).fontSize), w = Math.max(wide(el) + .6, el.scrollWidth); return w > el.clientWidth ? Math.max(low, Math.floor(px * (el.clientWidth - .6) / w * 10) / 10) : px; };
  const B = Math.min(...big.map(el => size(el, 14))), N = nm.map(el => size(el, 12)), M = Math.max(12.5, Math.min(...N));
  big.forEach(el => { el.style.fontSize = B + 'px'; }); for (let i = 0; i < 4; i++) { const S = Math.min(...sm.map(el => size(el, 12))); if (!sm.some(el => el.scrollWidth > el.clientWidth)) { if (!i) sm.forEach(el => { el.style.fontSize = S + 'px'; }); break; } sm.forEach(el => { el.style.fontSize = S + 'px'; }); } nm.forEach((el, i) => { el.style.fontSize = Math.min(N[i], M) + 'px'; });
  // when both small lines can't show in full, this round's score stays and "to go" steps aside. It's also in the table
  const cutOff = () => sm.some(el => el.offsetParent && el.scrollWidth > el.clientWidth); if (cutOff()) { box.classList.add('tight'); sm.forEach(el => { el.style.fontSize = ''; }); const S = Math.min(...sm.filter(el => el.offsetParent).map(el => size(el, 11))); sm.forEach(el => { el.style.fontSize = S + 'px'; }); }
}
// text grows with the phone's own text size. iPhones only tell a web page through this one font, so it is measured
function textSize() { const el = document.createElement('span'); el.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden'; document.body.append(el); const px = parseFloat(getComputedStyle(el).fontSize); el.remove(); document.documentElement.style.fontSize = CSS.supports('font', '-apple-system-body') && /iP(hone|ad|od)/.test(navigator.userAgent) && px !== 17 ? Math.min(1.5, Math.max(1, px / 17)) * 100 + '%' : ''; }
textSize(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { textSize(); fit(); } });
addEventListener('resize', fit); document.fonts?.addEventListener?.('loadingdone', fit);
function draw() {
  const g = G();
  if (tab !== 'game' && mode !== 'tv') MOVE.clear();
  document.documentElement.style.overflow = mode === 'tv' ? 'hidden' : '';
  $('tv').hidden = mode !== 'tv'; document.querySelector('main').inert = mode === 'tv';
  if (mode === 'tv') return drawTv(g);
  const k = g ? kindOf(g) : VK(), d = GAMES.defs[k], h = highest(k, g ? setOf(g) : setNow(k)), at = $('sub'), name = { board: 'Leaderboard', stats: 'Stats', history: 'History' }[tab] || title(k);
  put($('title'), name); $('title').classList.toggle('long', name.length > 11); document.body.dataset.tab = tab; at.hidden = tab !== 'game';
  const goal = !g ? '' : aim(g) ? 'first to ' + num(g.goal) : F7.def(g)?.simple && F7.def(g).low && F7.def(g).end === 'goal' ? `ends at ${num(g.goal)}, low wins` : '';
  put(at, `${g ? `<span class="where"><b>${g.status !== 'live' ? 'Game over' : where(g)}</b>${goal ? ', ' + goal : ''}</span> ` : ''}${h ? `<span class="rec">${I.won}<span class="vh">${d?.low ? 'best' : 'high'} score </span><b>${num(h.s)}</b><span class="vh"> by</span> <span class="by">${esc(h.name)}</span></span>` : g ? `<span class="rec none">no ${d?.low ? 'best' : 'high'} score yet</span>` : ''}`);
  { const [tone, text] = net(); $('net').className = tone; put($('net'), `<i></i><span>${text}</span>`); $('net').setAttribute('aria-label', text + '. Tap for details'); }
  drawAlert();
  $('newbtn').hidden = Store.ro || mode === 'watch';
  for (const b of $('tabs').children) { b.setAttribute('aria-selected', b.dataset.v === tab); b.tabIndex = b.dataset.v === tab ? 0 : -1; b.setAttribute('aria-controls', 'v-' + b.dataset.v); }
  for (const t of ['game', 'board', 'stats', 'history']) $('v-' + t).hidden = t !== tab;
  ({ game: drawGame, board: drawBoard, stats: drawStats, history: drawHistory })[tab](g);
  fit(); MOVE.count($('players'), g?.id || '', neat);
}

// what to say about how far along a game or a player is
const where = g => g.kind === 'yahtzee' ? `Turn ${Math.min(13, 1 + Math.min(...g.players.map(p => GAMES.filled(g, p.id))))} of 13` : F7.def(g)?.solo ? 'Playing' : `${Turn(g.kind)} ${g.r + 1}${g.kind === 'crowns' ? ' of 11' : F7.def(g)?.span ? ' of ' + g.goal : ''}`;
function progress(g, p, S = GAMES.standing(g)) {
  const x = S.find(x => x.p.id === p.id), e = g.rounds[g.r].e[p.id], k = g.kind;
  if (k === 'setback') return [g.status === 'done' ? x.won ? 'Winners!' : 'Next time!' : x.s >= g.goal ? 'Must bid to win' : num(g.goal - x.s) + ' to go', Math.max(0, x.s / g.goal)];
  if (k === 'phase10') return [x.ph > 10 ? 'All done!' : 'Phase ' + x.ph, (x.ph - 1) / 10];
  if (k === 'tickets') { const n = 45 - GAMES.trains(e); return [n < 0 ? 'Too many trains' : plural(n, 'train') + ' left', (45 - n) / 45]; }
  const D = F7.def(g), start = GAMES.toOpen(g, p.id); if (start && g.status === 'live') return [num(start) + ' to start', 0];
  if (D.simple && (D.low || D.end === 'free')) { const Z = GAMES.settled(g), z = Z.rounds.length && GAMES.any(g) && GAMES.standing(Z).find(x => x.p.id === p.id), top = Math.max(1, ...S.map(x => x.s)); return [z ? ord(z.rank) + ' place' : D.low ? 'Low wins' : 'High wins', D.span ? g.rounds.filter(r => F7.has(r.e[p.id])).length / g.goal : Math.max(0, x.s / (D.end === 'goal' ? g.goal : top))]; }
  if (k === 'crowns' || F7.def(g).span) { const Z = GAMES.settled(g), z = Z.rounds.length && GAMES.standing(Z).find(x => x.p.id === p.id); return [z ? ord(z.rank) + ' place' : F7.def(g).low ? 'Low wins' : 'High wins', g.rounds.filter(r => F7.has(r.e[p.id])).length / (F7.def(g).last || g.goal)]; }
  if (k === 'yahtzee') { const n = GAMES.filled(g, p.id); return [`${n} of 13`, n / 13]; }
  return [x.s >= g.goal ? 'Made it!' : GAMES.rolls(k) ? (g.goal - x.s >= 1e4 ? Math.floor((g.goal - x.s) / 1000) + 'k' : num(g.goal - x.s)) + ' left' : num(g.goal - x.s) + ' to go', Math.max(0, x.s / g.goal)];
}
const lately = (g, e) => g.kind === 'tickets' ? plural(GAMES.count(e, 'k'), 'ticket') : g.kind === 'yahtzee' ? `Top ${GAMES.upper(e?.y)}/63` : g.kind === 'catan' ? [e?.k?.road && 'Road', e?.k?.army && 'Army'].filter(Boolean).join(' + ') || '&nbsp;' : g.kind === 'setback' && F7.has(e) ? signed(e.t) + (e.t < 0 ? ' set back' : '') : !F7.has(e) ? 'No score' : e.b ? F7.def(g).bust : e.lo ? 'Under ' + num(e.lo) : e.z ? 'Oinker!' : signed(F7.pts(e)) + (e.ph ? ' ' + I.tick : '');
// how continuing has gone for each person
const contTable = P => { const L = P.filter(x => x.conts).sort((a, b) => b.conts - a.conts); return !L.length ? '<p>Tap Continued while scoring and it\'s counted here.</p>' : `<div class="scroll"><table class="lt sp"><thead><tr><th>Player</th><th>Continued</th><th>It worked</th><th>Fresh worked</th></tr></thead><tbody>${L.map(x => `<tr><td>${dot(x.key)}${esc(x.name)}</td><td>${x.conts}</td><td>${Math.round(x.crate)}%</td><td>${x.fresh ? Math.round(100 * (x.fresh - x.freshB) / x.fresh) + '%' : '–'}</td></tr>`).join('')}</tbody></table></div>`; };
// Farkles in a row, as three small marks. The third one loses points
const rowMarks = (g, id) => { if (!GAMES.rolls(g.kind) || g.status !== 'live' || !GAMES.penAt(g, g.r)) return ''; const n = GAMES.streak(g, id); return `<small class="farks" data-n="${n}"><span class="vh">${n} ${n === 1 ? 'Farkle' : 'Farkles'} in a row</span><b aria-hidden="true">Farkles</b>${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</small>`; };
// one box for each player: who, how many points, how far to go, this round, and wins against this same group
function tiles(g, on) {
  const d = F7.def(g), S = d && GAMES.standing(g), L = F7.leaders(g).ids, R = g.rounds[g.r], w = tally(g), any = g.players.some(p => w[P().who(p).key]), first = !d || d.deals ? F7.after(g, R.d) : R.d, H = hues(g.players);
  return GAMES.sides(g).map(p => {
    const e = R.e[p.id], lead = L.includes(p.id), t = F7.total(g, p.id), n = w[P().who(p).key] || 0, [say, part] = d ? progress(g, p, S) : [t >= g.goal ? 'Made it!' : g.goal - t + ' to go', t / g.goal], gone = !d && g.status === 'live' ? F7.out(e) : '';
    const now = d ? lately(g, e) : !F7.has(e) ? 'No score' : e.b ? gone ? signed(F7.pts(e)) : 'Bust' : '+' + pretty(e), none = now === 'No score' || now === '&nbsp;';
    const tag = d?.teams || g.status !== 'live' ? '' : (!d || d.deals) && R.d === p.id ? '<span class="tag">Dealer</span>' : first === p.id && !['catan', 'tickets'].includes(g.kind) && g.players.length > 1 ? '<span class="tag first">Starts</span>' : '';
    return `<button class="tile ${lead ? 'lead' : ''} ${gone ? 'gone' : ''}" style="${pc(H[p.id])}" data-act="pick" data-v="${esc(p.id)}" aria-pressed="${g.status === 'live' && !d?.teams && p.id === g.p}" ${on && !d?.teams ? '' : 'tabindex="-1"'}>${tag}${lead ? `<span class="crown">${I.crown}<span class="vh">In the lead</span></span>` : ''}<span class="nm">${esc(pals(g, p))}</span><span class="big" data-k="${esc(p.id)}" data-n="${t}" data-t="${neat(t)}">${neat(t)}</span><small class="say">${gone ? `${gone[0].toUpperCase()}${gone.slice(1)}<span class="vh">, out until the next round</span>` : say}</small>${rowMarks(g, p.id)}<span class="foot"><small class="now ${e?.b ? 'bust' : ''}">${none ? '<span class="vh">No score</span>' : now}</small>${any ? `<small class="${n ? 'wins' : 'vh'}">${I.won}${n}<span class="vh"> ${n === 1 ? 'win' : 'wins'}</span></small>` : ''}</span><span class="bar"><i style="width:${Math.min(100, Math.max(0, part) * 100).toFixed(1)}%"></i></span></button>`;
  }).join('');
}
function drawGame(g) {
  $('fixbar').hidden = true; $('turn').hidden = $('players').hidden = $('sheet').hidden = !g;
  if (!g) {
    const wait = !booted, n = liveGames().length;
    return put($('pad'), Store.ro || mode === 'watch' ? `<h2>${wait || Store.state === 'connecting' ? 'Connecting…' : 'No game yet'}</h2><p class="tellme">The scoreboard shows up here as soon as the scorekeeper starts a game.</p>`
      : `${fan()}<h2>${wait ? 'Loading…' : 'Ready to play?'}</h2>${inClaude && booted && !Store.cloud && !sums().length ? '<p class="tellme"><b>Here to watch a game?</b> Claude only shows live scores to people who are signed in. Sign in to Claude in this browser, then open the link again. A free account works.</p>' : ''}${btn('setup', 'Start a game', 'red')}${!inClaude && booted && !dev.cloud && !Object.keys(Store.all('games')).length ? `<p class="tellme"><b>Don't see your games?</b> They're saved in the place you scored them. Bring them here once and they stay.</p>${btn('cloud', 'Get my games')}` : ''}${n ? btn('tab', plural(n, 'unfinished game'), '', 'history') : ''}`);
  }
  const on = keeps(g), n = GAMES.sides(g).length, R = g.rounds[g.r], pl = id => g.players.find(p => p.id === id);
  $('players').style.setProperty('--n', perRow(n));
  { const old = on && g.status === 'live' && g.r < g.rounds.length - 1 && !F7.def(g)?.solo; $('fixbar').hidden = !old; if (old) put($('fixbar'), `<span>Fixing <b>${turnWord(kindOf(g))} ${g.r + 1}${F7.def(g)?.teams ? '' : ', ' + esc(nm(pl(g.p)))}</b></span>${btn('latest', 'Done', '', null, `aria-label="Done, back to ${turnWord(kindOf(g))} ${g.rounds.length}"`)}`); }
  put($('turn'), g.status !== 'live' ? '' : F7.def(g) ? turnText(g) : n > 1 ? `${esc(nm(pl(R.d)))} deals, ${esc(nm(pl(F7.after(g, R.d))))} draws first` : '');
  // the Dealer and First tags already say this in most games, so only screen readers need the sentence
  $('turn').classList.toggle('vh', !(['crowns', 'setback', 'tickets', 'rummikub', 'catan'].includes(g.kind) || GAMES.rolls(g.kind) && GAMES.trigger(g)));
  $('pad').style.setProperty('--pc', F7.def(g)?.teams ? 'var(--go)' : HUE[hues(g.players)[g.p] ?? 0]);
  $('players').classList.toggle('many', n > 8); $('players').classList.toggle('eight', n === 7 || n === 8); $('players').classList.toggle('quick', on && quick(g) && g.status === 'live'); $('players').classList.toggle('rows2', n > 4 && n < 7); $('players').classList.toggle('five', n === 5);
  put($('players'), tiles(g, on));
  if (n > 8 && seen !== g.p) { seen = g.p; const box = $('players'), t = box.querySelector('[aria-pressed=true]'); if (t) box.scrollLeft = t.offsetLeft - box.clientWidth / 2 + t.offsetWidth / 2; }
  if (g.status !== 'live') {
    const L = F7.leaders(g), w = pl(g.winner);
    put($('pad'), `<h2>${headline(g)}</h2><p class="tellme">${w || g.status === 'done' ? result(g) : L.ids.length ? `${esc([...new Set(L.ids.map(i => pals(g, pl(i))))].join(' and '))} led with ${neat(L.max)}` : ''}</p>${Store.ro || mode === 'watch' ? '' : (g.cup && cupNext(g.cup) ? btn('cup', 'Back to the tournament', 'red', g.cup) : '') + btn('again', 'Play again', g.cup && cupNext(g.cup) ? '' : 'red') + btn('setup', 'New game with other players') + btn('reopen', 'Go back and fix a score', '', g.id)}`);
  } else if (on) quick(g) ? drawQuick(g) : F7.def(g) ? drawPad2(g) : drawPad(g); else drawWatch(g);
  if (F7.def(g)) return put($('sheet'), recovered(g) + rulesBox(g, on) + board(g, on && g.status === 'live') + extras(g));
  const T = g.players.map(p => F7.total(g, p.id));
  const cell = (r, i, p) => { const e = r.e[p.id], t = show(e); return `<td class="${e?.b ? 'b' : ''}">${on && g.status === 'live' ? btn('fix', inRow(e), '', i + ',' + p.id, `aria-label="Round ${i + 1}, ${esc(nm(p))}: ${t}. Edit"`) : inRow(e)}</td>`; };
  put($('sheet'), `${recovered(g)}${rulesBox(g, on)}<h2>Rounds</h2>${on && g.status === 'live' ? '<p>Tap any score to fix it.</p>' : '<p></p>'}<div class="scroll"><table class="${g.players.length < 7 ? 'snug' : ''}"><thead><tr><th>Round</th>${g.players.map(p => `<th>${dot('', hues(g.players)[p.id])}${esc(nm(p))}</th>`).join('')}</tr></thead><tbody>${g.rounds.map((r, i) => `<tr class="${i === g.r ? 'on' : ''}"><th>${i + 1}</th>${g.players.map(p => cell(r, i, p)).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>Total</th>${T.map(t => `<td>${t}</td>`).join('')}</tr><tr><th>Needed</th>${T.map(t => `<td>${Math.max(0, g.goal - t)}</td>`).join('')}</tr></tfoot></table></div>${extras(g)}`);
}
// scores that didn't fit when two phones' copies were combined. Nothing is lost: each can go back, or be left out for good
function recovered(g) {
  const L = F7.waiting(g), can = !Store.ro && mode === 'play'; if (!L.length) return '';
  const d = F7.def(g), i = x => { const j = g.rounds.findIndex(r => r.k && r.k === x.k); return j < 0 ? x.r : j; };
  return `<div class="recov"><h3>Recovered scores</h3><p>These were entered on another phone and didn't fit in. They don't count unless you put them back.</p><ul class="lines">${L.map(x => { const p = g.players.find(p => p.id === x.p); return `<li><span class="grow"><b>${esc(p ? pals(g, p) : x.n || 'Somebody')}, ${turnWord(kindOf(g))} ${i(x) + 1}: ${d?.teams ? 'a whole hand' : show(x.e)}</b></span>${can ? btn('putrec', 'Put back', '', g.id + ',' + F7.recKey(x)) + btn('droprec', 'Leave out', 'link', g.id + ',' + F7.recKey(x)) : ''}</li>`; }).join('')}</ul></div>`;
}
// changes a game that may not be the one on screen, such as a finished one in History
function change(id, fn) { const a = Store.get('games/' + id); if (!a || Store.ro) return; const g = F7.clone(a); fn(g); F7.stamp(a, g); Store.put('games/' + id, g); }
// how each round added up, and every score that was changed
const openD = new Set();
const det = (k, title, body) => `<details data-k="${k}" ${openD.has(k) ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
// noted on the tap itself, because the browser's own toggle event comes later and a redraw in between would close it
document.addEventListener('click', ev => { const d = ev.target.closest?.('summary')?.parentElement; if (d?.dataset.k && !ev.defaultPrevented) d.open ? openD.delete(d.dataset.k) : openD.add(d.dataset.k); }, true);
document.addEventListener('toggle', ev => { const k = ev.target.dataset?.k; if (k) ev.target.open ? openD.add(k) : openD.delete(k); }, true);
function extras(g) {
  if (F7.def(g)?.solo) return '';
  if (F7.def(g)?.teams) return det('how', 'How each hand went', `<ul class="lines">${g.rounds.map((r, i) => { const h = GAMES.handOf(g, r); return GAMES.whole(h) ? `<li><b>Hand ${i + 1}</b><br>${handText(g, h)}${GAMES.sides(g).map(p => `<br>${esc(pals(g, p))}: ${GAMES.took(h, GAMES.side(g, p.id)).map(k => GAMES.POINTS[k]).join(', ') || 'nothing'} (${signed(r.e[p.id].t)})`).join('')}</li>` : ''; }).reverse().join('')}</ul>`);
  const by = Object.fromEntries(g.players.map(p => [p.id, nm(p)]));
  const how = g.rounds.map((r, i) => `<li><b>${Turn(kindOf(g))} ${i + 1}</b>${F7.def(g) && !F7.def(g).deals ? '' : `, ${esc(by[r.d])} dealt`}${g.players.filter(p => F7.has(r.e[p.id])).map(p => `<br>${esc(by[p.id])}: ${F7.def(g) ? GAMES.breakdown(r.e[p.id], F7.def(g)) + turnDice(r.e[p.id], F7.def(g)) : F7.breakdown(r.e[p.id])}`).join('')}</li>`).reverse().join('');
  const fixes = g.log.filter(l => l.a !== '–'), own = g.id === dev.cur && g.status === 'live' && keeps(g);
  const time = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return det('how', 'How each score added up', `<ul class="lines">${how}</ul>`) + det('log', `Score corrections (${fixes.length})`, fixes.length ? `<ul class="lines">${fixes.map(l => `<li>${time(l.at)}: ${esc(by[l.p] || 'Removed player')}, round ${l.r + 1}: ${esc(l.a)} → ${l.b === '–' ? 'cleared' : esc(l.b)}${!own || !l.o || F7.def(g)?.one || g.kind === 'rummikub' || !g.players.some(p => p.id === l.p) || fixes.findLast(x => x.r === l.r && x.p === l.p) !== l ? '' : btn('putback', 'Put back ' + esc(l.a), 'link', [l.at, l.r, l.p].join())}</li>`).reverse().join('')}</ul>` : '<p class="muted">No scores have been changed.</p>');
}

function drawWatch(g) {
  const p = g.players.find(x => x.id === g.p), e = g.rounds[g.r].e[g.p], h = F7.def(g)?.teams && GAMES.handOf(g, g.rounds[g.r]);
  put($('pad'), `<div class="row"><b class="grow" id="who">${F7.def(g)?.teams ? 'Hand ' + (g.r + 1) : esc(nm(p))}</b><span id="score" class="big">${F7.def(g)?.teams ? '' : num(F7.def(g)?.solo ? F7.total(g, g.p) : F7.pts(e))}</span></div>
<div class="chips">${F7.def(g)?.teams ? '' : F7.def(g) ? chips2(g, e) : !F7.has(e) ? 'Waiting for a score' : e.b ? `<b>Bust${F7.lost1(e) ? ' −' + F7.lost1(e) : ''}</b>` : e.t != null ? `<b>${e.t}</b>` : [...e.c].sort((a, b) => a - b).concat(e.m).map(c => `<b>${c}</b>`).join('')}${F7.def(g) ? '' : F7.special(e).map(k => k === 'f' ? '<b class="cold">Frozen</b>' : `<b class="spc">${F7.SPECIAL[k]}</b>`).join('')}</div><p id="note">${F7.def(g)?.teams ? GAMES.whole(h) ? handText(g, h) : h?.by && h.bid ? `${esc(nm(g.players.find(p => p.id === h.by)))} bid ${h.bid}. Playing it out…` : 'Bidding…' : F7.def(g) ? F7.def(g).solo ? progress(g, p)[0] : GAMES.breakdown(e, F7.def(g)) : F7.breakdown(e)}</p>
<p class="tellme"><b>You're watching live.</b> ${Store.ro ? 'Only the owner and invited editors can score.' : 'Another device is keeping score.'}</p>${Store.ro ? '' : btn('take', team() ? 'Help keep score' : 'Keep score on this device', team() ? 'red' : '')}`);
}

// the dice behind one added Farkle score, or '' when only the points are known (typed, or a pick like "3 pairs")
const facesOf = t => /~[1-6]+$/.test(t) ? t.split('~')[1] : { s1: '1', s5: '5', st: '123456', T1: '111' }[t] || (/^t[1-6]$/.test(t) ? t[1].repeat(3) : '');
const smallDice = t => { const f = facesOf(t); return f && `<span class="mini" role="img" aria-label="dice ${[...f].join(', ')}">${[...f].map(n => `<i>${DIE(+n)}</i>`).join('')}</span>`; };
const chipDice = (d, t) => GAMES.rolls(d.id) ? smallDice(t) : '';
// every throw of a turn, for the list of how scores added up
const turnDice = (e, d) => GAMES.rolls(d?.id) && !e.b && e.a?.some(facesOf) ? `<span class="throws">${e.a.map(t => smallDice(t) || `<small>${esc(chip(d, t))}</small>`).join('')}</span>` : '';
// what an added card, die, tile or train is called on its button
const chip = (d, t, wild) => d.id === 'uno' && t === 'A' ? '20' : d.id === 'uno' && t === 'W' ? '50' : d.id === 'crowns' && t === 'W' ? wild || 'Wild' : /~/.test(t) ? num(parseInt(t, 10)) : /^[km]\d+$/.test(t) && d.id === 'tickets' ? `Ticket ${signed(GAMES.value(d, t))}` : d.label[t] || t;
const chips2 = (g, e) => { const d = F7.def(g); return d.solo ? '' : !F7.has(e) ? 'Waiting for a score' : e.b ? `<b>${d.bust}</b>` : e.z ? '<b>Oinker!</b>' : e.a?.length ? e.a.map(t => `<b>${chipDice(d, t)}${chip(d, t)}</b>`).join('') : `<b>${num(e.t)}</b>`; };
function drawTv(g) {
  const el = $('tv');
  if (!g) return put(el, `<div class="hd"><span class="big">Game night</span></div><div style="display:grid;place-content:center;text-align:center;font-size:clamp(20px,5vmin,70px);font-weight:700">${Store.state === 'connecting' || !booted ? 'Connecting…' : 'Waiting for a game to start'}</div><div class="ft"><span></span>${btn('tvoff', 'Close')}</div>`);
const o = F7.def(g), S = o && GAMES.standing(g), over = g.status === 'done', live = g.status === 'live', L = F7.leaders(g).ids, R = g.rounds[g.r], w = g.players.find(p => p.id === g.winner), PL = GAMES.sides(g), n = PL.length, H = hues(g.players), T = p => F7.total(g, p.id), two = n > 8 && innerWidth > innerHeight;
  const goal = aim(g) ? 'First to ' + num(g.goal) : o.low ? g.kind === 'phase10' ? '' : (o.simple && o.end === 'goal' ? `Ends at ${num(g.goal)}. ` : '') + 'Lowest score wins' : 'Highest score wins';
  const lane = p => {
    const e = R.e[p.id], t = T(p), [say, part] = o ? progress(g, p, S) : [t >= g.goal ? 'Made it!' : g.goal - t + ' to go', t / g.goal], late = o ? g.kind === 'yahtzee' ? '' : lately(g, e) : !F7.has(e) ? '' : e.b ? 'Bust' : '+' + pretty(e), gone = !o && live ? F7.out(e) : '', now = ['&nbsp;', 'No score', '0 tickets'].includes(late) ? '' : late;
    return `<div class="t ${L.includes(p.id) ? 'lead' : ''} ${live && g.p === p.id && !o?.teams ? 'now' : ''}" data-side="${esc(p.id)}" style="${pc(H[p.id])}"><div class="who"><span class="n ${o?.teams ? 'pair' : ''}">${esc(pals(g, p))}</span><span class="g">${live && R.d === p.id && (!o || o.deals && !o.teams) ? '<b>Dealer</b> ' : ''}${live && GAMES.rolls(g.kind) && GAMES.penAt(g, g.r) && GAMES.streak(g, p.id) > 1 ? `<b>${GAMES.streak(g, p.id)} Farkles in a row</b> ` : ''}${gone ? `<b>Out: ${gone}</b> ` : ''}${say}</span></div><div class="lane"><i class="${part > 0 ? '' : 'zero'}" style="width:${(Math.min(1, Math.max(0, part)) * 100).toFixed(1)}%"></i>${L.includes(p.id) ? `<span class="crown">${I.crown}</span>` : ''}${now ? `<span class="late ${e.b ? 'bust' : ''}">${now}</span>` : ''}</div><div class="s" data-k="${esc(p.id)}" data-n="${t}" data-t="${neat(t)}">${neat(t)}</div></div>`;
  };
  MOVE.settle(el);
  put(el, `<div class="hd"><span class="big">${title(kindOf(g))}</span><span>${live ? where(g) : 'Game over'}</span><span class="goal">${goal}</span></div>
<div id="tvp" class="${two ? 'two' : ''} ${T && PL.some(p => String(neat(T(p))).length > 4) ? 'wide' : ''}" style="--n:${two ? Math.ceil(n / 2) : n}">${PL.map(lane).join('')}</div>
<div class="ft ${over ? 'over' : ''}"><span>${Store.cloud && Store.state === 'offline' ? 'No connection. Scores may be old.' : live && n > 1 && !o?.teams && !o?.solo ? `Up now: <b>${esc(nm(g.players.find(p => p.id === g.p)))}</b>` : L.length ? `${esc(PL.filter(p => L.includes(p.id)).map(p => pals(g, p)).join(' and '))} ${L.length > 1 || o?.teams ? 'are' : 'is'} in the lead` : 'Nobody has scored yet'}</span>${btn('mute', dev.sound ? I.on : I.off, 'icon', null, `aria-label="${dev.sound ? 'Mute sounds' : 'Turn sounds on'}"`)}${document.fullscreenEnabled ? btn('full', 'Full screen') : ''}${btn('tvoff', 'Close')}</div>
${over ? `<div id="tvw" style="${w ? pc(H[w.id]) : ''}"><div class="rays"></div>${w ? `<span class="crown">${I.crown}</span>` : ''}<div class="big">${headline(g)}</div><p>${result(g)}</p><ol>${(o ? S.filter(x => PL.includes(x.p) && (o.teams ? !x.won : x.p !== w)).map(x => [x.p, x.s]) : g.players.filter(p => p !== w).map(p => [p, T(p)]).sort((a, b) => b[1] - a[1])).slice(0, 6).map(([p, t]) => `<li>${esc(pals(g, p))} <b>${neat(t)}</b></li>`).join('')}</ol>${(n => n && n.games.length > 1 ? `<p class="tn"><b>Tonight</b> ${n.table.slice(0, 6).map(x => `<span>${esc(x.name)} <b>${x.pts}</b></span>`).join('')}</p>` : '')(tonight())}</div>` : ''}`);
  MOVE.count(el, 'tv' + g.id, neat);
}

const fan = (L = [7, 4, 11, 2, 9]) => `<div class="fan" aria-hidden="true">${L.map((c, i) => `<b style="${pc([1, 3, 6, 2, 0][i])};--i:${i - (L.length - 1) / 2}">${c}</b>`).join('')}</div>`, blank = (t, p) => `<div class="blank">${fan(['?', '?', '?'])}<h2>${t}</h2><p>${p}</p></div>`;
const NONE = blank('Nothing here yet', 'Finish a game to start filling this in.');
const SORT = { wins: ['Wins', x => x.wins, 'wins'], best: ['Best score', x => x.best, 'best'], avg: ['Average score', x => x.avg, 'avg'], pct: ['Win percentage', x => x.vs >= 10 ? x.sure : -1 + x.sure / 1e3, 'pct'], games: ['Games played', x => x.games, 'games'], flips: ['Flip 7s', x => x.flips, 'flips'], top: ['Best round', x => x.top, 'top'], busts: ['Busts', x => x.busts, 'busts'], brate: ['Bust rate', x => x.brate, 'brate'], frozen: ['Times frozen', x => x.frozen, 'frozen'], flip3: ['Flip 3s', x => x.flip3, 'flip3'], chance: ['Second Chances', x => x.chance, 'chance'], killed: ['Cards lost', x => x.killed, 'killed'], murders: ['Murder the Modifiers', x => x.murders, 'murders'], specials: ['All special cards', x => x.specials, 'specials'], second: ['Second places', x => x.second, 'second'] };
const fmt = (k, v) => k === 'avg' || k === 'held' ? (Math.round(v * 10) / 10).toString() : k === 'pct' || k === 'brate' || k === 'frate' ? Math.round(v) + '%' : String(v);
const picker = t => `<h2 class="vh">${t}</h2><select data-vkind="1" class="kindsel" aria-label="Game">${KINDS().map(k => `<option value="${k}" ${k === VK() ? 'selected' : ''}>${title(k)}</option>`).join('')}</select>${setPick(VK())}`;
// shown only when a game has been played in more than one way. Scores from a short game never compete with a long one
const setPick = k => { const L = setsOf(k); return L.length < 2 ? '' : `<select data-vset="${esc(k)}" class="setsel" aria-label="How it was played">${L.map(x => `<option value="${esc(x.set)}" ${x.set === setNow(k) ? 'selected' : ''}>${esc(x.name[0].toUpperCase() + x.name.slice(1))} (${plural(x.n, 'game')})</option>`).join('')}</select>`; };
const medal = r => `<span class="rk r${r}">${r}</span>`;
const SORT2 = { wins: 'Wins', best: 'Best score', avg: 'Average score', pct: 'Win percentage', games: 'Games played', second: 'Second places', streak: 'Longest streak' }, HEAD2 = { wins: 'Wins', best: 'Best', avg: 'Avg', pct: 'Win %', games: 'Games', second: '2nd', streak: 'Streak' };
const show2 = (k, v) => v == null ? '–' : k === 'avg' || k === 'pct' ? k === 'avg' ? num(Math.round(v * 10) / 10) : fmt(k, v) : num(v);
// does this game have a score to reach? Then only scores that got there go on the leaderboard
const aimed = k => F7.isF7(k) || !!GAMES.aim({ kind: k, goal: GAMES.defs[k]?.goal });
const unmet = k => aimed(k) && sumsOf(k).length ? blank('No scores yet', 'Nobody has reached the winning score. Scores show up here when someone does.') : NONE;
function drawBoard2(k) {
  const s = ST(k), d = GAMES.defs[k]; let h;
  if (seg === 'top') { const t = GAMES.top(inSet(k), k, 20); h = t.length ? `<p>${k === 'phase10' ? 'Top 20 winning scores. Low is good!' : d.low ? 'Top 20 final scores. Low is good!' : aimed(k) ? 'Top 20 scores that reached the winning score.' : 'Top 20 final scores.'}</p><div class="scroll"><table class="lt"><thead><tr><th>#</th><th>Player</th><th>Score</th><th>Date</th></tr></thead><tbody>${t.map(x => `<tr class="r${x.rank}"><td>${medal(x.rank)}</td><td>${dot(x.key)}${esc(x.name)}</td><td class="v">${num(x.s)}</td><td>${when(x.at)}</td></tr>`).join('')}</tbody></table></div>` : unmet(k); }
  if (seg === 'players') {
    const by = SORT2[sortBy] ? sortBy : 'wins', up = d.low && (by === 'best' || by === 'avg'), f = x => by === 'pct' ? x.vs >= 10 ? x.sure : -1 + x.sure / 1e3 : x[by] == null || by === 'avg' && !x.sn ? -1e12 : up ? -x[by] : x[by], rows = F7.rank(s.players.map(x => ({ ...x, best: x.high })).sort((a, b) => f(b) - f(a) || b.wins - a.wins || a.name.localeCompare(b.name)), f), cols = ['wins', 'best', 'avg'].includes(by) ? ['wins', 'best', 'avg'] : [by, 'wins', 'best'];
    h = rows.length ? `<label class="by">Rank by<select id="sortby">${Object.entries(SORT2).map(([c, v]) => `<option value="${c}" ${c === by ? 'selected' : ''}>${v}</option>`).join('')}</select></label><div class="scroll" style="margin-top:8px"><table class="lt"><thead><tr><th>#</th><th>Player</th>${cols.map(c => `<th>${HEAD2[c]}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr class="r${x.rank}"><td>${medal(x.rank)}</td><td>${btn('person', dot(x.key) + esc(x.name), 'who', x.key)}</td>${cols.map(c => `<td class="${c === by ? 'v' : ''}">${c === 'avg' && !x.sn ? '–' : show2(c, x[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted">${d.low ? 'In this game a low score is better. ' : aimed(k) ? 'Best only counts scores that reached the winning score. ' : ''}${by === 'pct' ? 'Fewer than 10 games come last, and more games count for more. ' : ''}Wins and win percentage count every way it's been played. Guests aren't ranked.</p>` : NONE;
  }
  if (seg === 'fame') h = s.fame.length ? `<p>Everyone who has held the best score ever, newest first.</p><ol class="list">${s.fame.map((x, i) => `<li><b>${esc(x.who.join(' and '))} with ${num(x.s)}</b><small>${when(x.at)}${i ? '' : ', still the record'}</small></li>`).join('')}</ol>` : unmet(k);
  if (seg === 'cups') h = cupList();
  put($('v-board'), `<div class="seg" role="tablist">${[['top', 'Top 20'], ['players', 'Players'], ['fame', 'Records'], ['cups', 'Cups']].map(([c, t]) => btn('seg', t, '', c, `role="tab" aria-selected="${c === seg}"`)).join('')}</div>${seg === 'cups' ? '<h2 class="vh">Tournaments</h2>' : picker('Leaderboard')}${h}`);
}
const UNIT = (f, v) => f === 'pts' ? num(v) + (v === 1 ? ' point' : ' points') : f === 'avg' || f === 'pct' ? show2(f, v) : f === 'try' ? v + ' tries' : f ? plural(v, f) : num(v);
// one stat on one line: what it is, who has it, and the number
const stat = (t, blurb, v, who, sub) => { const [, n, u] = String(v ?? '–').match(/^([+−]?[\d.,]+%?|[×+]\d+|–)\s*(.*)$/s) || [0, v, '']; return `<li><div><p>${t}</p>${blurb ? `<p class="blurb">${blurb}</p>` : ''}${v == null ? '<p class="hold">Not yet</p>' : `<p class="hold"><b>${who}</b>${sub ? `<span class="sub">${sub}</span>` : ''}</p>`}</div><div class="big">${n}${u ? ` <small>${u}</small>` : ''}</div></li>`; };
const holders = w => w.slice(0, 3).map(n => { const k = P().find(n); return (k ? dot(k) : '') + esc(n); }).join(', ') + (w.length > 3 ? ` and ${w.length - 3} more` : '');
function drawStats2(k, parts) {
  const s = ST(k), tile = ([t, x, f, blurb, sub]) => stat(t, blurb, x && UNIT(f, x.v), x && holders(x.who), x && esc([x.note, sub, x.at ? when(x.at) : ''].filter(Boolean).join(', ')));
  put($('v-stats'), parts + picker('Stats') + (s.saved ? `<p>From ${plural(s.finished, 'finished game')}${s.inset < s.finished ? `. Scores are from the ${num(s.inset)} played this way` : ''}.</p>${s.sections.map(([h, l]) => `<h2>${h}</h2><ul class="recs">${l.map(tile).join('')}</ul>`).join('')}${k === 'stakes' ? contTable(s.players) : ''}${GAMES.chase(GAMES.defs[k]) ? `<p class="muted">Once someone reaches the winning score, everyone else has to push their luck, so those ${turnWord(k)}s don't count in the ${esc(GAMES.defs[k].bust)} rate.</p>` : ''}` : NONE));
}
// each edition of Flip 7 only offers the cards it has
const sortsFor = k => Object.fromEntries(Object.entries(SORT).filter(([x]) => k === F7.LD ? x !== 'chance' : !['killed', 'murders'].includes(x)));
function drawBoard() {
  if (!F7.isF7(VK())) return drawBoard2(VK()); const K = VK(), sorts = sortsFor(K);
  if (!sorts[sortBy]) sortBy = 'wins';
  const s = ST(K); let h;
  if (seg === 'top') { const t = F7.top(inSet(K), 20); h = t.length ? `<p>Top 20 scores that reached the winning score.</p><div class="scroll"><table class="lt"><thead><tr><th>#</th><th>Player</th><th>Score</th><th>Date</th></tr></thead><tbody>${t.map(x => `<tr class="r${x.rank}"><td>${medal(x.rank)}</td><td>${dot(x.key)}${esc(x.name)}</td><td class="v">${x.s}</td><td>${when(x.at)}</td></tr>`).join('')}</tbody></table></div>` : unmet(K); }
  if (seg === 'players') {
    const f = SORT[sortBy], rows = F7.rank(s.players.map(x => ({ ...x, best: x.high ?? null })).sort((a, b) => f[1](b) - f[1](a) || b.wins - a.wins || b.best - a.best || a.name.localeCompare(b.name)), f[1]);
    const cols = ['wins', 'best', 'avg'].includes(sortBy) ? ['wins', 'best', 'avg'] : [sortBy, 'wins', 'best'], short = { wins: 'Wins', best: 'Best', avg: 'Avg', pct: 'Win %', games: 'Games', flips: 'Flip 7s', top: 'Round', busts: 'Busts', brate: 'Bust %', frozen: 'Frozen', flip3: 'Flip 3', chance: 'Chances', killed: 'Killed', murders: 'Murders', specials: 'Special', second: '2nd' };
    h = rows.length ? `<label class="by">Rank by<select id="sortby">${Object.entries(sorts).map(([k, v]) => `<option value="${k}" ${k === sortBy ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label><div class="scroll" style="margin-top:8px"><table class="lt"><thead><tr><th>#</th><th>Player</th>${cols.map(c => `<th>${short[c]}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr class="r${x.rank}"><td>${medal(x.rank)}</td><td>${btn('person', dot(x.key) + esc(x.name), 'who', x.key)}</td>${cols.map(c => `<td class="${c === sortBy ? 'v' : ''}">${x[c] == null ? '–' : fmt(c, x[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted">Best only counts scores that reached the winning score. Averages, wins and win percentage count finished games only.${sortBy === 'pct' ? ' Fewer than 10 games come last, and more games count for more.' : ''} Guests aren't ranked.</p>` : NONE;
  }
  if (seg === 'fame') h = s.fame.length ? `<p>Everyone who has held the all-time high score, newest first.</p><ol class="list">${s.fame.map((x, i) => `<li><b>${esc(x.who.join(' and '))} with ${x.s}</b><small>${when(x.at)}${i ? '' : ', still the record'}</small></li>`).join('')}</ol>` : unmet(K);
  if (seg === 'cups') h = cupList();
  put($('v-board'), `<div class="seg" role="tablist">${[['top', 'Top 20'], ['players', 'Players'], ['fame', 'Records'], ['cups', 'Cups']].map(([k, t]) => btn('seg', t, '', k, `role="tab" aria-selected="${k === seg}"`)).join('')}</div>${seg === 'cups' ? '<h2 class="vh">Tournaments</h2>' : picker('Leaderboard')}${h}`);
}
// a short line under any stat whose name a 7 year old wouldn't get
const BLURB = {
  'Best average': 'Usually scores the most in a game.',
  'Best win percentage': 'Wins the most often. It takes 10 games to count.',
  'Biggest comeback': 'Was this far behind, then won!',
  'Biggest round, whole table': 'Everyone\'s points in one round, added up.',
  'Heartbreaker': 'The biggest score that still lost.',
  'Clutch closer': 'Scores the most in the round that wins the game. It takes 5 wins.',
  'Highest freeze rate': 'Gets frozen the most often.',
  'Flip 3 trouble': 'Busts the most often in rounds with a Flip 3.',
  'Drew the most': 'Drew the most special cards, kept or given away.',
  'Got the 1 the most': 'The 1 ends the round after one more card.',
  'Lost the most to the 1': 'Busted while holding the 1, so they lost points.',
  'Lost the most cards': 'Had the most cards killed.',
  'Card killer': 'Used Kill a Card on other people the most.',
  'Modifier murderer': 'Got Murder the Modifiers the most.',
  'Only one to score': 'Got the 1 and didn\'t bust, so everyone else got 0.',
  'Flip 3s that worked': 'Gave someone a Flip 3 and it made them bust.',
  'Best aim': 'Their Flip 3s make people bust the most often.',
  'Flip 3 victim': 'Busted the most on a Flip 3 someone gave them.',
  'Flip 3 survivor': 'Gets through a Flip 3 from someone else the most often.',
  'Highest bust rate': 'Busts the most often.',
  'Lowest bust rate': 'Busts the least often.',
  'Daredevil': 'Keeps flipping the longest before stopping.',
  'Chicken': 'Stops flipping the soonest.',
  'So close': 'Stopped at 6 cards. One more could have been a Flip 7!',
  'Lucky card': 'The number card someone gets the most.',
  '×2 master': 'Gets the most extra points from ×2 cards.',
  'Dealer\'s luck': 'Do people score more when they deal?',
  'Going first': 'Do people score more when they go first?'
};
// everybody's action cards side by side
function specialTable(players, ld) {
  const L = players.filter(x => x.specials).sort((a, b) => b.specials - a.specials || (a.name < b.name ? -1 : 1));
  return L.length ? `<div class="scroll"><table class="lt sp"><thead><tr><th>Player</th><th>Frozen</th><th>Flip 3</th>${ld ? '<th>Killed</th><th>Murders</th>' : '<th>2nd Chance</th>'}</tr></thead><tbody>${L.map(x => `<tr><td>${dot(x.key)}${esc(x.name)}</td><td>${x.frozen}</td><td>${x.flip3}</td>${ld ? `<td>${x.killed}</td><td>${x.murders}</td>` : `<td>${x.chance}</td>`}</tr>`).join('')}</tbody></table></div>` : `<p>Tap Frozen, Flip 3 or ${ld ? 'the other special cards' : '2nd Chance'} while scoring and they're counted here.</p>`;
}
// special cards each person drew, what they did with them, and how their Flip 3s turned out
function gaveTable(players, ld) {
  const L = players.filter(x => x.drew).sort((a, b) => b.drew - a.drew || (a.name < b.name ? -1 : 1));
  return L.length ? `<div class="scroll"><table class="lt sp"><thead><tr><th>Player</th><th>Drew</th><th>Gave</th><th>Kept</th><th>Flip 3 busts</th></tr></thead><tbody>${L.map(x => `<tr><td>${dot(x.key)}${esc(x.name)}</td><td>${x.drew}</td><td>${x.gave}</td><td>${x.kept}</td><td>${x.gave3 ? `${x.hit3} of ${x.gave3}` : '–'}</td></tr>`).join('')}</tbody></table></div>` : `<p>While scoring, tap who drew a ${ld ? 'special card' : 'Flip 3, Freeze or 2nd Chance'} and it's counted here.</p>`;
}
function drawStats() {
  const k = VK(), parts = `<div class="seg" role="tablist">${[['now', 'Lately'], ['me', 'My numbers'], ['rec', 'Records']].map(([v, t]) => btn('part', t, '', v, `role="tab" aria-selected="${v === part}"`)).join('')}</div>`;
  if (part !== 'rec') return put($('v-stats'), parts + { now: latelyView, me: meView }[part]());
  if (!F7.isF7(k)) return drawStats2(k, parts);
  const s = ST(k), ld = k === F7.LD, r = s.rec;
  const c = (t, x, f = v => v, sub) => stat(t, BLURB[t], x && f(x.v), x && holders(x.who), x && esc([x.note, sub, x.at ? when(x.at) : ''].filter(Boolean).join(', ')));
  const rds = s.minR > 1 ? `at least ${s.minR} rounds` : '', a1 = v => fmt('avg', v), pc = v => fmt('pct', v), Q = s.seat;
  const vs = (t, x, y, on, off) => stat(t, BLURB[t], many ? a1(x) : null, on, `${a1(y)} ${off}`);
  const few = s.min > 1 ? `at least ${s.min} games` : '', many = Q.n >= 30;
  put($('v-stats'), parts + picker('Stats') + (s.saved ? `<h2>All-time records</h2><p>From ${plural(s.finished, 'finished game')}${s.saved > s.finished ? ` and ${s.saved - s.finished} ended early` : ''}${s.inset < s.finished ? `. Scores are from the ${num(s.inset)} played this way` : ''}.</p><ul class="recs">${c('Most wins', r.wins)}${c('Highest game score', r.best)}${c('Highest round', r.round)}${c('Best average', r.avg, v => fmt('avg', v), few)}${c('Most Flip 7s', r.flips)}${c('Most games played', r.games)}${c('Best win percentage', r.pct, v => fmt('pct', v))}</ul>
<h2>Fun stats</h2><ul class="recs">${c('Biggest comeback', r.come, v => v + ' behind')}${c('Longest winning streak', r.streak)}${c('Most busts in a row', r.bust)}${c('Closest game', r.close, v => v + (v === 1 ? ' point' : ' points'))}${c('Biggest round, whole table', r.table)}${c('On a winning streak now', r.now, v => plural(v, 'win'))}${c('Heartbreaker', r.heart)}${c('Always second', r.second, v => plural(v, 'time'))}${c('Fastest win', r.fast, v => plural(v, 'round'))}${c('Clutch closer', r.clutch, v => a1(v) + ' points')}</ul>
<h2>Special cards</h2>${specialTable(s.players, ld)}<ul class="recs">${c('Most special cards', r.specials)}${c('Frozen most', r.frozen, v => plural(v, 'time'))}${c('Highest freeze rate', r.frate, pc, rds)}${c('Most points while frozen', r.froze)}${c('Most Flip 3s', r.flip3)}${c('Flip 3 trouble', r.f3rate, pc)}${c('Most points with a Flip 3', r.flip3Pts)}${ld ? c('Got the 1 the most', r.one, v => plural(v, 'time')) + c('Only one to score', r.oneWon, v => plural(v, 'time')) + c('Lost the most to the 1', r.oneLost, v => plural(v, 'point')) + c('Lost the most cards', r.killed, v => plural(v, 'card')) + c('Modifier murderer', r.murders, v => plural(v, 'time')) + c('Took the most bonus cards', r.took, v => plural(v, 'card')) + c('Lost the most bonus cards', r.murdered, v => plural(v, 'card')) : c('Most Second Chances', r.chance) + c('Most points with a Second Chance', r.chancePts)}</ul>
<h2>Cards given away</h2>${gaveTable(s.players, ld)}${s.players.some(x => x.drew) ? `<ul class="recs">${c('Drew the most', r.drew, v => plural(v, 'card'))}${c('Gave away the most', r.gave, v => plural(v, 'card'))}${c('Kept the most', r.kept, v => plural(v, 'card'))}${c('Froze people the most', r.gaveF, v => plural(v, 'time'))}${ld ? c('Card killer', r.kills, v => plural(v, 'card')) : ''}${c('Flip 3s that worked', r.hit3, v => plural(v, 'time'))}${c('Best aim', r.hitrate, pc, 'at least 5 Flip 3s given')}${c('Flip 3 victim', r.out3, v => plural(v, 'time'))}${c('Flip 3 survivor', r.saved3, pc, 'at least 5 Flip 3s from others')}</ul>` : ''}
<h2>Busts</h2><ul class="recs">${c('Highest bust rate', r.bold, pc, rds)}${c('Lowest bust rate', r.safe, pc, rds)}</ul>
<h2>Cards and seats</h2><ul class="recs">${c('Daredevil', r.dare, v => a1(v) + ' cards')}${c('Chicken', r.chick, v => a1(v) + ' cards')}${c('So close', r.six, v => plural(v, 'time'))}${c('Lucky card', r.lucky, () => r.lucky.card, r.lucky ? 'got it ' + plural(r.lucky.v, 'time') : '')}${c('×2 master', r.extra, v => '+' + v)}${vs('Dealer\'s luck', Q.deal, Q.notDeal, 'points when dealing', 'points when not dealing')}${vs('Going first', Q.first, Q.notFirst, 'points when going first', 'points when not first')}</ul>
<p class="muted">Flip 7s, rounds, busts and comebacks need round-by-round scores, so older games don't count toward them. Card stats need the cards to be tapped, not a typed score. Once someone has the winning score, everyone else has to push their luck, so that round doesn't count in bust rates.${s.skipped ? ` ${plural(s.skipped, 'game')} with final scores split evenly across rounds ${s.skipped === 1 ? 'is' : 'are'} left out of round stats.` : ''}</p>` : NONE));
}
function drawHistory(g) {
  const tabs = `<div class="seg" role="tablist">${[['games', 'Games'], ['nights', 'Game nights']].map(([v, t]) => btn('hseg', t, '', v, `role="tab" aria-selected="${v === hseg}"`)).join('')}</div>`;
  if (hseg === 'nights') return put($('v-history'), tabs + nightsView());
  const all = sums(), names = new Map(); for (const s of all) for (const x of s.scores) names.set(x.key, x.name);
  const live = liveGames(), can = !Store.ro && mode === 'play';
  let l = all.filter(s => (!hist.game || s.kind === hist.game) && (!hist.who || s.scores.some(x => x.key === hist.who)) && (!hist.kind || (hist.kind === 'done' ? s.done : hist.kind === 'early' ? !s.done : hist.who ? s.winners.includes(hist.who) : s.done)));
  const max = s => Math.max(0, ...s.scores.map(x => x.s)), byRank = s => [...s.scores].sort((a, b) => F7.isF7(s.kind) ? b.s - a.s : a.rank - b.rank), gap = s => { const t = byRank(s); return t.length > 1 ? Math.abs(t[0].s - t[1].s) : 1e9; };
  l.sort({ new: (a, b) => b.at - a.at, old: (a, b) => a.at - b.at, high: (a, b) => max(b) - max(a), close: (a, b) => gap(a) - gap(b), long: (a, b) => b.rounds - a.rounds }[hist.sort]);
  const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`, sc = s => (GAMES.defs[s.kind]?.teams ? GAMES.teamup(byRank(s)) : byRank(s)).map(x => ({ ...x, s: neat(x.s) })).map(x => x.name + ' ' + x.s).join(', ');
  const bin = Object.entries(Store.all('games')).filter(([, x]) => x.x && !x.gone && !x.auto).sort((a, b) => b[1].u - a[1].u);
  put($('v-history'), `${tabs}${live.length ? `<h2 class="first">Unfinished games</h2><ul class="list">${live.map(x => `<li class="row"><div class="grow"><b>${esc(x.players.map(nm).join(', '))}</b><small>${title(kindOf(x))}${F7.def(x)?.solo ? '' : `, ${F7.def(x)?.teams ? 'hand' : turnWord(kindOf(x))} ${x.rounds.length}`}, ${when(x.u)}</small><small>${esc(GAMES.sides(x).map(p => neat(F7.total(x, p.id))).join(', '))}</small></div>${can ? btn('resume', 'Resume', 'main', x.id) + btn('bin', I.x, 'icon', x.id, 'aria-label="Delete this game"') : ''}</li>`).join('')}</ul>` : ''}
<h2 class="${live.length ? '' : 'vh'}">Finished games</h2>${all.length ? `<div class="filters"><select id="h-game" aria-label="Game">${opt('', 'Every game', hist.game)}${KINDS().map(k => opt(k, title(k), hist.game)).join('')}</select><select id="h-who" aria-label="Player">${opt('', 'Everyone', hist.who)}${[...names].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => opt(k, n, hist.who)).join('')}</select><select id="h-kind" aria-label="Type">${opt('', 'Any result', hist.kind)}${opt('done', 'Finished', hist.kind)}${opt('early', 'Ended early', hist.kind)}${opt('won', hist.who ? 'Won by them' : 'Won', hist.kind)}</select><select id="h-sort" aria-label="Sort">${[['new', 'Newest'], ['old', 'Oldest'], ['high', 'Highest score'], ['close', 'Closest'], ['long', 'Most rounds']].map(x => opt(...x, hist.sort)).join('')}</select></div>
<p class="muted">${plural(l.length, 'game')}</p><ol class="list">${l.slice(0, hist.n).map(s => { const w = s.scores.find(x => x.key === s.winner), t = byRank(s)[0], tie = s.done && !w; const D = GAMES.defs[s.kind], top = tie ? byRank(s).filter(x => x.rank === 1).map(x => x.name).join(' and ') : D?.teams ? GAMES.teamup(byRank(s)).find(x => x.rank === 1).name : (w || t).name; return `<li>${btn('game', `<span class="hx"><b>${tie || D?.teams ? '' : dot((w || t).key)}${esc(top)} ${w ? 'won' : tie ? 'tied' : 'led'} with ${neat((w || t).s)}</b><small class="day">${when(s.at)}</small></span><small>${title(s.kind)}${D?.solo ? '' : `, ${plural(s.rounds, turnWord(s.kind))}`}${s.done ? '' : ', ended early'}</small><small class="all">${esc(sc(s))}</small>`, 'open', s.id)}</li>`; }).join('')}</ol>${l.length > hist.n ? btn('more', 'Show more', '', null, 'style="width:100%;margin-top:10px"') : ''}` : NONE}
${binMin() ? `<p class="muted">Flip 7 games where nobody reached ${binMin()}, and other games that ended early, are removed automatically. Restore one from Recently deleted to keep it, or turn this off in Menu.</p>` : ''}${bin.length && can ? det('bin', `Recently deleted (${bin.length})`, `${!binMin() && bin.some(([, x]) => x.status !== 'live' && poor(x, 200)) ? btn('unbin', `Restore the ${plural(bin.filter(([, x]) => x.status !== 'live' && poor(x, 200)).length, 'low-scoring game')}`, '', null, 'style="width:100%"') : ''}<ul class="list">${bin.slice(0, 30).map(([id, x]) => { const s = F7.summary(id, x, P()); return `<li class="row"><div class="grow"><b>${esc(sc(s))}</b><small>${title(s.kind)}, deleted ${when(x.u)}</small></div>${btn('restore', 'Restore', '', id)}</li>`; }).join('')}</ul>`) : ''}`);
}
const setTab = t => { tab = t; draw(); };
