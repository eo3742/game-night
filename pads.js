'use strict';
// Where scores go in: the score pad of every game, Catan's dice, and quick scoring.
// the way forward, with Bust (or whatever this game calls it) beside it so both stay in reach
const stayBtn = (g, e) => { const o = F7.out(e); return F7.def(g) ? '' : btn('stay', o === 'stayed' ? 'Stayed' : 'Stay', '', null, `id="stay" aria-pressed="${o === 'stayed'}" ${o === 'busted' || o === 'frozen' ? 'disabled' : ''}`); };
const bustBtn = (g, e) => { const d = F7.def(g), w = d ? d.bust : 'Bust'; return !w || d?.end === 'free' ? '' : btn('bust', d ? esc(w) + '!' : e?.b ? 'Busted' : 'Bust', 'danger', null, `id="bust" aria-pressed="${!!e?.b}"`) + stayBtn(g, e); };
const dock = (label, cls, off, bust = '') => `<div class="dock ${bust ? 'duo' : ''} ${bust.includes('id="stay"') ? 'trio' : ''}">${bust}${btn('next', label, cls, null, `id="next" ${off ? 'disabled' : ''}`)}</div>`;
// after moving on, the pad starts at its top again, just under the player boxes
let slid = -1e9;                                   // when the page last moved by itself: a second tap right after that would land on something else
function topPad() { const p = $('pad'), t = $('top'), y = p.getBoundingClientRect().top, h = getComputedStyle(t).position === 'sticky' ? t.offsetHeight : 0; if (y < h - 2) { scrollBy(0, y - h - 6); slid = performance.now(); } }
const toPad = () => { const p = $('pad'), t = $('top'), stick = getComputedStyle(t).position === 'sticky'; scrollBy(0, stick ? p.getBoundingClientRect().top - t.offsetHeight - 6 : t.getBoundingClientRect().top - 4); };
// games where only the winner of a round scores start each round by asking who that was
let winnerOf = ''; const roundKey = g => g.id + '|' + (g.rounds[g.r].k || g.r), chose = g => { winnerOf = roundKey(g); };
const asksWinner = g => !!F7.def(g)?.one && winnerOf !== roundKey(g) && !g.players.some(p => F7.has(g.rounds[g.r].e[p.id]));
const askWho = g => ({ uno: 'Who went out?', skipbo: 'Who emptied their stockpile?', cornhole: 'Who scored?' }[g.kind] || `Who won the ${turnWord(g.kind)}?`), whoWon = g => `<div class="keys two">${g.players.map(p => btn('won', esc(nm(p)), '', p.id, `style="${pc(hues(g.players)[p.id])}"`)).join('')}</div>`;
// Flip 7: who drew the special cards this player got, and whether a Flip 3 is what made them bust
const CARD = { f3: 'Flip 3', f: 'Freeze', s2: '2nd Chance', kc: 'Kill a Card', mm: 'Murder the Modifiers' }, DREW = k => k === 'kc' || k === 'mm' ? 'Who used ' : 'Who drew the ';
function cameFrom(g, e) {
  if (g.players.length < 2) return ''; const K = F7.special(e), me = g.p, any = g.rounds.length;
  const ask = K.filter(k => k !== 'mm' && k !== 'mu').map(k => `<div class="from" role="group" aria-label="${DREW(k)}${CARD[k]}?"><span>${DREW(k)}${CARD[k]}?</span><div>${g.players.map(p => btn('from', esc(nm(p)), '', k + ',' + p.id, `aria-pressed="${!!e.by?.[k]?.includes(p.id)}"`)).join('')}</div></div>`).join('');
  const when3 = e.b && e.f3 ? `<div class="keys two" role="group" aria-label="When they busted">${btn('late3', 'Busted on the Flip 3', '', '', `aria-pressed="${!e.lb}"`)}${btn('late3', 'Busted later', '', '1', `aria-pressed="${!!e.lb}"`)}</div>` : '';
  const L = F7.gave(g, g.r, me).filter(x => x.to !== me && x.k !== 'mm');
  return ask + when3 + `<div class="row gaverow"><p class="muted grow" style="margin:0">${L.length ? 'Gave ' + L.map(x => `${CARD[x.k]} to ${esc(nm(g.players.find(p => p.id === x.to)))}${x.bust ? ' (busted)' : ''}`).join(', ') : ''}</p>${btn('gavebox', 'Gave a card away', 'link')}</div>`;
}
function gaveBox() {
  const g = G(), me = g.players.find(p => p.id === g.p), E = g.rounds[g.r].e;
  dlg('gave', `<h2>${esc(nm(me))} drew a card for someone else</h2><p>Tap who got it. Tap again to take it back.</p>${F7.cardsOf(kindOf(g)).map(k => `<div class="from"><span>${CARD[k]}</span><div>${g.players.filter(p => p.id !== me.id).map(p => btn('gavecard', esc(nm(p)), '', k + ',' + p.id, `aria-pressed="${!!(E[p.id]?.[k] && E[p.id].by?.[k]?.includes(me.id))}"`)).join('')}</div></div>`).join('')}<p class="muted">If a Flip 3 makes them bust, tap Bust on their turn like always.</p><div class="stack">${btn('close', 'Done', 'red', 'gave')}</div>`);
}
function drawPad(g) {
  const pl = id => g.players.find(p => p.id === id), e = g.rounds[g.r].e[g.p] || F7.empty(), n = e.c.length, s = F7.step(g), W = F7.warnings(g, g.r, g.p, nm), d = g.rounds[g.r].d === g.p, ld = g.kind === F7.LD, one = ld && e.c.some(x => x > 1) && e.c.includes(1) && (g.hr?.minus ?? g.rs?.minus ?? true);
  const R = g.rounds[g.r], mid = ld && F7.murderer(R), M = mid && R.e[mid], pile = M ? F7.pileOf(R, M) : [], king = g.players.find(p => R.e[p.id]?.on), who1 = id => esc(nm(pl(id))), only = g.hr?.only1 ?? g.rs?.only1 ?? true;
  const gone = F7.out(e), notes = [gone && gone !== 'busted' ? `${esc(nm(pl(g.p)))} ${gone === 'frozen' ? 'is frozen' : 'stayed'}, so they're out until the next round.` : '', ...!ld ? [] : [
    e.mu && !e.b ? `Murder the Modifiers: tap every bonus card in their pile. That's 1 point for the card, plus ${pile.length} for the pile.${e.t != null ? ' These are added to the score you typed, so type only their number cards.' : ''}` : '',
    e.mu && e.b ? 'They busted, so their pile is gone. Tap the bonus cards they had already collected. Ones flipped after that stay with whoever got them.' : '',
    M && !e.mu && !M.b ? `${who1(mid)} has Murder the Modifiers, so bonus cards go to them, for 1 point each.` : '',
    M && !e.mu && M.b && e.tk ? `${who1(mid)} had already taken ${e.tk.join(' and ')}. If it was flipped after they busted, tap it again.` : '',
    king && king.id !== g.p ? `${who1(king.id)} got the 1 and didn't bust, so everyone else scores 0.` : '',
    e.on ? 'The 1: flip one more card, then the round ends. Everyone else scores 0. If that card makes them bust, tap Bust.' : !only && !e.b && e.c.includes(1) ? 'The 1: flip one more card, then the round ends for everyone.' : '']].filter(Boolean);
  const typed = document.activeElement?.id === 'typed' || typedMsg?.bad ? null : e.b ? '' : e.t ?? '';
  const skip = s.k === 'next' && !F7.has(e), label = s.k === 'next' ? (skip ? 'Skip to ' : 'Next: ') + esc(nm(pl(s.p))) : s.k === 'need' ? `Score ${esc(nm(pl(g.p)))} first` : s.k === 'gap' ? 'Go to round ' + (s.r + 1) : s.k === 'finish' ? 'Finish game' : `${s.tied ? `Tied at ${s.tied}: start` : 'Start'} round ${g.rounds.length + 1}`;
  if (!$('pscore') || $('pad').dataset.k !== 'flip7') $('pad').dataset.k = 'flip7', last.delete($('pad')), put($('pad'), `<div class="row who"><b class="grow" id="who"></b><input id="typed" type="text" inputmode="numeric" autocomplete="off" aria-label="Or type the round score" placeholder="Type it"><span id="score" class="big"></span></div><p class="warn" id="tmsg" aria-live="polite" hidden></p><div id="pscore" class="pads"></div><div class="links" id="plinks"></div>`);
  put($('who'), esc(nm(pl(g.p)))); put($('score'), String(F7.pts(e)));
  put($('pscore'), `<div class="nums seven" role="group" aria-label="Number cards">${[...Array(13).keys()].map(i => { const on = !e.b && e.c.includes(i); return btn('card', i, '', i, `aria-pressed="${on}" ${e.b || n === 7 && !on ? 'disabled' : ''}`); }).join('')}<span class="cnt ${n === 7 && !e.b ? 'full' : ''}" aria-hidden="true"><b>${e.b ? 0 : n}</b>of 7</span></div>
<div class="mods" role="group" aria-label="Bonus cards">${F7.MODS.map(m => btn('mod', m, '', m, `aria-pressed="${e.mu ? pile.includes(m) : !e.b && e.m.includes(m) && !(M?.b && e.tk?.includes(m))}" ${e.b && !e.mu ? 'disabled' : ''}`)).join('')}</div>
<div class="spec ${ld ? 'four' : ''}" role="group" aria-label="Special cards">${btn('freeze', 'Frozen', '', null, `id="freeze" aria-pressed="${!!e.f && !e.b}" ${e.b || n === 7 ? 'disabled' : ''}`)}${btn('special', 'Flip 3', '', 'f3', `aria-pressed="${!!e.f3}"`)}${ld ? btn('special', 'Card killed', '', 'kc', `aria-pressed="${!!e.kc}"`) + btn('murder', 'Murder mods', '', null, `aria-pressed="${!!e.mu}" aria-label="Murder the Modifiers"`) : btn('special', '2nd Chance', '', 's2', `aria-pressed="${!!e.s2}" aria-label="Second Chance"`)}</div>
${one && e.b ? `<div class="from" role="group" aria-label="Which number did they get twice?"><span>They had the 1, so they lose points. Which number did they get twice?</span><div>${[...e.c].filter(x => x > 1).sort((a, b) => a - b).map(x => btn('dup', x, '', x, `aria-pressed="${e.dn === x}"`)).join('')}</div></div>` : ''}
${notes.map(t => `<p class="muted">${t}</p>`).join('')}
${cameFrom(g, e)}
<p id="note">${hint ? esc(hint) : F7.lost1(e) ? F7.breakdown(e) : e.b ? 'Tap Bust again to bring the cards back.' : F7.has(e) ? F7.breakdown(e) : 'Tap the cards they flipped.'}<span class="vh"> ${n} of 7 number cards</span></p>
${W.map(w => `<p class="warn" role="status">${esc(w)}</p>`).join('')}
${lateNote(g)}
<div class="row acts">${fixer(g)}${btn('clear', 'Clear', '', null, F7.has(e) || F7.special(e).length || e.st ? '' : 'disabled')}${btn('undo', I.undo, 'icon', null, `aria-label="Undo" ${undo.gid === g.id && undo.past.length ? '' : 'disabled'}`)}${btn('redo', I.redo, 'icon', null, `aria-label="Redo" ${undo.gid === g.id && undo.fut.length ? '' : 'disabled'}`)}</div>
${dock(label, skip ? 'skipto' : 'main', s.k === 'need', bustBtn(g, e))}`);
  if (typed !== null) $('typed').value = typed;
  $('tmsg').hidden = !typedMsg; $('tmsg').textContent = typedMsg?.msg || '';
  put($('plinks'), btn('deal', d ? 'Dealing this round' : 'Make dealer', 'link', null, d ? 'disabled' : '') + btn('edit', 'Edit players', 'link') + padLinks(g));
}
// "Ann bid 3 and made it with 4" in plain words
function handText(g, h) {
  const p = g.players.find(p => p.id === h.by), n = GAMES.took(h, GAMES.side(g, h.by)).length;
  return `${esc(nm(p))} bid ${h.bid} and ${n >= h.bid ? `made it with ${n}.` : `only got ${n}. ${esc(pals(g, p))} get set back ${h.bid}.`}`;
}
const headline = g => { const w = g.players.find(p => p.id === g.winner); return w ? esc(pals(g, w)) + (F7.def(g)?.teams ? ' win!' : ' wins!') : g.status === 'done' ? `It's a tie!` : 'Game ended early'; };
const result = g => { const w = g.players.find(p => p.id === g.winner), L = F7.leaders(g), t = num(w ? F7.total(g, w.id) : L.max); return (w ? '' : esc(g.players.filter(p => L.ids.includes(p.id)).map(nm).join(' and ')) + ' tied with ') + `${t} points${F7.def(g)?.solo ? '' : ` in ${plural(g.rounds.length, turnWord(g.kind))}`}`; };
function turnText(g) {
  const pl = id => esc(nm(g.players.find(p => p.id === id))), R = g.rounds[g.r], many = g.players.length > 1, t = GAMES.rolls(g.kind) && GAMES.trigger(g);
  if (t) return `<b>${pl(t.id)} reached ${num(g.goal)}!</b>${many ? ' Everyone else gets one last turn.' : ''}`;
  const wild = g.kind === 'crowns' ? `<b>${['Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings'][g.r]} are wild, deal ${g.r + 3} cards.</b> ` : '';
  if (g.kind === 'setback') return `${g.goal && GAMES.sides(g).some(p => F7.total(g, p.id) >= g.goal) ? '<b>You have to bid to go out!</b> ' : ''}${pl(R.d)} deals, ${pl(F7.after(g, R.d))} bids first`;
  if (g.kind === 'tickets') return 'Tap a player, then add their trains and tickets.';
  if (g.kind === 'rummikub') return 'Add what everyone has left, and mark who went out.';
  return g.kind === 'catan' ? 'Tap a player, then add what they build.' : wild + (!many ? '' : F7.def(g).deals ? `${pl(R.d)} deals, ${pl(F7.after(g, R.d))} goes first` : `${pl(R.d)} goes first`);
}
// the table under the score pad
function board(g, on) {
  const S = GAMES.sides(g), head = `<thead><tr><th>${g.kind === 'yahtzee' ? 'Box' : F7.def(g).solo ? '' : Turn(g.kind)}</th>${S.map(p => `<th>${F7.def(g).teams ? '' : dot('', hues(g.players)[p.id])}${esc(pals(g, p))}</th>`).join('')}</tr></thead>`, foot = `<tr><th>Total</th>${S.map(p => `<td>${neat(F7.total(g, p.id))}</td>`).join('')}</tr>`;
  const E = p => g.rounds[0].e[p.id], line = (t, f) => `<tr><th>${t}</th>${S.map(p => `<td>${f(p)}</td>`).join('')}</tr>`;
  if (g.kind === 'yahtzee') {
    const box = c => line(GAMES.CAT[c], p => { const v = E(p)?.y?.[c]; return on ? btn('box', v ?? '–', '', p.id + ',' + c, `aria-label="${GAMES.CAT[c]}, ${esc(nm(p))}: ${v ?? 'empty'}. Edit"`) : v ?? '–'; });
    return `<h2>Score card</h2>${on ? '<p>Tap any box to fix it.</p>' : '<p></p>'}<div class="scroll"><table class="yt ${S.length < 5 ? 'snug' : ''}">${head}<tbody>${GAMES.UP.map(box).join('')}${line('Bonus', p => GAMES.upper(E(p)?.y) >= 63 ? GAMES.rule(F7.def(g), 'top') : `${GAMES.upper(E(p)?.y)}/63`)}${GAMES.LOW.map(box).join('')}${line('More Yahtzees', p => E(p)?.y?.yb ? GAMES.rule(F7.def(g), 'extra') * E(p).y.yb : '–')}</tbody><tfoot>${foot}</tfoot></table></div>`;
  }
  if (g.kind === 'tickets') { const sum = (p, f) => (E(p)?.a || []).filter(f).reduce((s, t) => s + GAMES.value(F7.def(g), t), 0), has = c => t => t[0] === c; return `<h2>Score card</h2><p></p><div class="scroll"><table class="yt ${S.length < 5 ? 'snug' : ''}">${head}<tbody>${line('Routes', p => num(sum(p, has('r'))))}${line('Tickets finished', p => num(sum(p, has('k'))))}${line('Tickets missed', p => num(sum(p, has('m'))))}${line('Longest path', p => GAMES.count(E(p), 'l') ? 10 : '–')}${S.some(p => GAMES.count(E(p), 's')) ? line('Stations', p => num(sum(p, has('s')))) : ''}</tbody><tfoot>${foot}</tfoot></table></div>`; }
  if (g.kind === 'catan') { const K = p => E(p)?.k || GAMES.START().k; return `<h2>On the board</h2><p></p><div class="scroll"><table class="yt ${S.length < 5 ? 'snug' : ''}">${head}<tbody>${line('Settlements', p => K(p).s)}${line('Cities', p => K(p).c)}${line('Longest road', p => K(p).road ? '+2' : '–')}${line('Largest army', p => K(p).army ? '+2' : '–')}${line('Point cards', p => K(p).v)}</tbody><tfoot>${foot}</tfoot></table></div>`; }
  const cell = (r, i, p) => { const e = r.e[p.id], t = !F7.has(e) ? '–' : e.b ? F7.def(g).bust : e.z ? 'Oinker' : e.h || g.kind === 'rummikub' ? signed(e.t) : num(F7.pts(e)) + (e.ph ? I.tick : ''); return `<td class="${e?.b || e?.z || e?.t < 0 && !F7.def(g).low ? 'b' : ''}">${on ? btn('fix', t, '', i + ',' + p.id, `aria-label="Round ${i + 1}, ${esc(nm(p))}: edit"`) : t}</td>`; };
  return `<h2>${Turn(g.kind)}s</h2>${on ? '<p>Tap any score to fix it.</p>' : '<p></p>'}<div class="scroll"><table class="${S.length < 7 ? 'snug' : ''}">${head}<tbody>${g.rounds.map((r, i) => `<tr class="${i === g.r ? 'on' : ''}"><th>${i + 1}${g.kind === 'crowns' ? ` <small>${GAMES.RANKS[i] || ''} wild</small>` : ''}</th>${S.map(p => cell(r, i, p)).join('')}</tr>`).join('')}</tbody><tfoot>${foot}${g.kind === 'phase10' ? `<tr><th>Phase</th>${S.map(p => `<td>${GAMES.phase(g, p.id) > 10 ? 'Done' : GAMES.phase(g, p.id)}</td>`).join('')}</tr>` : aim(g) ? `<tr><th>Needed</th>${S.map(p => `<td>${num(Math.max(0, g.goal - F7.total(g, p.id)))}</td>`).join('')}</tr>` : ''}</tfoot></table></div>`;
}
const fixer = g => g.rounds.length > 1 && !F7.def(g)?.solo ? btn('tofix', 'Fix a score', 'grow') : '<span class="grow"></span>';
const acts = (g, first) => `<div class="row acts">${first}${btn('undo', I.undo, 'icon', null, `aria-label="Undo" ${undo.gid === g.id && undo.past.length ? '' : 'disabled'}`)}${btn('redo', I.redo, 'icon', null, `aria-label="Redo" ${undo.gid === g.id && undo.fut.length ? '' : 'disabled'}`)}</div>`;
// High Stakes Farkle: did this player roll the dice the last one left? The points they left are added by the app
function rollOn(g) {
  if (g.kind !== 'stakes' || g.players.length < 2) return ''; const o = GAMES.offer(g, g.r, g.p), e = g.rounds[g.r].e[g.p], who = o?.from && esc(nm(o.from)); if (!o) return '';
  if (!o.inn) return `<p class="muted" style="margin:0">Nobody can continue until everyone is in the game. Still waiting for ${o.wait.map(p => esc(nm(p))).join(', ')}.</p>`;
  if (!o.left && !e?.hc) return o.out ? `<p class="muted" style="margin:0">${who} got a Farkle, so there's nothing to continue.</p>` : '';
  return `<div class="rollon"><div class="keys two" role="group" aria-label="How they started">${btn('rollon', 'Fresh dice<small>all six</small>', '', 0, `aria-pressed="${!e?.hc}"`)}${btn('rollon', `Continued<small>${o.left ? `+${num(o.left)} from ${who}` : 'nothing was left'}</small>`, '', 1, `aria-pressed="${!!e?.hc}"`)}</div><p class="muted" style="margin:0">${e?.hc ? o.left ? `Add only what ${esc(nm(g.players.find(p => p.id === g.p)))} rolled. ${who}'s ${num(o.left)} is added for you.` : 'There\'s nothing to add from the last player.' : `${who} left ${num(o.left)} points to go for.`}</p></div>`;
}
// what 3 Farkles in a row costs right now, and a way to change it for the rounds to come
const penLine = g => { const n = GAMES.penAt(g, g.r), k = GAMES.streak(g, g.p), e = g.rounds[g.r].e[g.p]; return !n ? '' : `<div class="row penline"><p class="grow ${k === 2 && !F7.has(e) ? 'warn' : 'muted'}" style="margin:0">${k === 2 && !F7.has(e) ? `${esc(nm(g.players.find(p => p.id === g.p)))} has 2 Farkles in a row. One more loses ${num(n)}.` : `3 Farkles in a row loses ${num(n)}.`}</p>${btn('penbox', 'Change', 'link', null, 'aria-label="Change the points lost for 3 Farkles in a row"')}</div>`; };
// jokers can be noted any time in the round, before or after the score
const jokers = (g, e) => `<div class="jokers">${[['jd', 'Drew a joker'], ['jr', 'Replaced a joker']].map(([k, t]) => { const n = e?.[k] || 0; return `<div class="step"><b class="grow">${t}</b>${btn('joker', '−', 'icon', k + ',-1', `aria-label="${t}: one fewer" ${n ? '' : 'disabled'}`)}<b class="big">${n}</b>${btn('joker', '+', 'icon', k + ',1', `aria-label="${t}: one more"`)}</div>`; }).join('')}</div>`;
// the score pad for every game except Flip 7
function drawPad3(g) {
  const pad = $('pad'), h = GAMES.handOf(g, g.rounds[g.r]) || {}, s = F7.step(g), pl = id => g.players.find(p => p.id === id), S = GAMES.sides(g), some = Object.keys(h).length;
  if (!$('gscore') || pad.dataset.k !== 'setback') { pad.dataset.k = 'setback'; last.delete(pad); put(pad, '<div class="row who"><b class="grow" id="who"></b><span id="score" class="big"></span></div><div id="gscore" class="pads"></div><div class="links" id="plinks"></div>'); }
  put($('who'), 'Hand ' + (g.r + 1)); put($('score'), '');
  const opt = (k, v, t) => btn('hand', t, '', k + ',' + v, `aria-pressed="${h[k] === v}"`);
  const row = k => `<div class="took"><b>${GAMES.POINTS[k]}</b><div class="keys ${k === 'jk' || k === 'gm' ? 'three' : 'two'}">${S.map((p, i) => opt(k, i, esc(pals(g, p)))).join('')}${k === 'jk' ? opt(k, 2, 'Not out') : k === 'gm' ? opt(k, 2, 'Tie') : ''}</div></div>`;
  const label = s.k === 'need' ? 'Fill in the hand first' : s.k === 'gap' ? 'Go to hand ' + (s.r + 1) : s.k === 'finish' ? `Finish: ${esc(pals(g, pl(s.p)))} win` : 'Start hand ' + (g.rounds.length + 1);
  put($('gscore'), `<b>Who won the bid?</b><div class="keys two">${g.players.map(p => opt('by', p.id, esc(nm(p)))).join('')}</div><b>How much?</b><div class="keys three">${[2, 3, 4].map(n => opt('bid', n, n)).join('')}</div><b>Who took each point?</b>${Object.keys(GAMES.POINTS).map(row).join('')}
<p id="note">${GAMES.whole(h) ? handText(g, h) : ''}</p>${acts(g, `${fixer(g)}${btn('clear', 'Clear', '', null, some ? '' : 'disabled')}`)}${dock(label, 'main', s.k === 'need')}`);
  put($('plinks'), btn('edit', 'Change dealer or rules', 'link') + padLinks(g));
}
// said under a bust (or whatever this game calls it) that came after somebody had already reached the winning score
const lateNote = g => { const q = F7.forced(g, g.r, g.p), e = g.rounds[g.r].e[g.p], w = F7.def(g)?.bust || 'bust'; return q ? `<div class="row"><p class="muted grow" style="margin:0">${e.o ? `This ${esc(w)} counts in stats.` : `${esc(nm(q))} already reached ${num(g.goal)}, so this ${esc(w)} won't count against ${esc(nm(g.players.find(p => p.id === g.p)))}'s stats.`}</p>${btn('counts', e.o ? 'Don\'t count it' : 'Count it', 'link')}</div>` : ''; };
// games where the first cards or tiles somebody lays down have to be worth enough
const layNote = g => { const n = GAMES.rule(F7.def(g), 'lay'), t = !n ? '' : g.kind === 'canasta' ? `First cards this round need: ${g.players.map(p => `${esc(nm(p))} ${GAMES.meld(g, p.id, g.r)}`).join(', ')}.` : g.kind === 'rummikub' ? `Everyone's first tiles have to add up to ${n} or more.` : `The first cards anyone puts down have to be worth ${n} or more.`; return t ? `<p class="muted" style="margin:0">${t}</p>` : ''; };
function drawPad2(g) {
  if (F7.def(g).teams) return drawPad3(g);
  const k = g.kind, d = F7.def(g), pl = id => g.players.find(p => p.id === id), me = pl(g.p), e = g.rounds[g.r].e[g.p], s = F7.step(g), pad = $('pad'), focus = document.activeElement?.id === 'typed', R = g.rounds[g.r];
  if (!$('gscore') || pad.dataset.k !== k) { pad.dataset.k = k; if (k !== 'yahtzee' && !GAMES.rolls(k)) dice = []; last.delete(pad); put(pad, `<div class="row who"><b class="grow" id="who"></b>${d.cards ? `<input id="typed" type="text" inputmode="${d.neg ? 'text' : 'numeric'}" autocomplete="off" placeholder="Type it" aria-label="${k === 'rummikub' ? 'Or type the total left on their rack' : `Or type the ${d.solo ? 'final' : d.bust ? 'turn' : turnWord(k)} score`}">` : ''}<span id="score" class="big"></span></div>${d.cards ? '<p class="warn" id="tmsg" aria-live="polite" hidden></p>' : ''}<div id="gscore" class="pads"></div><div class="links" id="plinks"></div>`); }
  put($('who'), asksWinner(g) ? askWho(g) : esc(nm(me))); put($('score'), asksWinner(g) ? '' : num(d.solo ? F7.total(g, g.p) : e?.lo ? e.t : F7.pts(e)));
  const out = k === 'rummikub' && g.players.find(p => R.e[p.id]?.w);
  const skip = s.k === 'next' && !F7.has(e), who = s.p && esc(nm(pl(s.p))), label = s.k === 'next' ? (skip ? 'Skip to ' : 'Next: ') + who : s.k === 'need' ? s.out ? 'Mark who went out first' : d.one ? 'Add the winner\'s points first' : k === 'catan' ? `First to ${g.goal} points wins` : `Score ${esc(nm(me))} first` : s.k === 'gap' ? `Go to ${turnWord(k)} ` + (s.r + 1) : s.k === 'finish' ? k === 'tickets' ? 'Finish game' : s.ask ? 'Finish game' : s.p ? `Finish: ${who} wins` : 'Finish: it\'s a tie' : s.last ? 'Start the last turns' : `${s.tied != null ? 'Tied: start' : 'Start'} ${turnWord(k)} ${g.rounds.length + 1}`;
  let h = '';
  if (asksWinner(g)) h = whoWon(g) + acts(g, fixer(g));
  else if (d.cards) {
    const wild = k === 'crowns' ? GAMES.RANKS[g.r] : '', A = e?.a || [], ph = k === 'phase10' ? GAMES.phase(g, g.p, g.r) : 0;
    const key = ([t, l, v]) => btn('tok', t === 'W' && k === 'crowns' ? '' : /^[-−]?\d+$/.test(l) && +l === v ? num(v) : `${l}<small>${k === 'tickets' ? '+' : ''}${num(v)}</small>`, '', t);
    if (k === 'uno') h += `<p class="tellme">Add up the cards everyone else is still holding.</p><div class="nums">${d.cards.slice(0, 10).map(([t, l]) => btn('tok', l, '', t)).join('')}</div><div class="keys two">${d.cards.slice(10).map(key).join('')}</div>`;
    if (k === 'crowns') h += `<p class="tellme">Add the cards left in their hand.</p><div class="keys six">${d.cards.slice(0, 11).map(([t, l, v]) => l === wild ? btn('tok', `${l}<small>wild 20</small>`, 'hot', 'W') : btn('tok', `${l}<small>${v}</small>`, '', t)).join('')}${key(d.cards[12])}</div>`;
    if (k === 'pigs') h += `<div class="keys three">${d.cards.map(key).join('')}</div>`;
    if (k === 'skipbo') h += `<p class="tellme">Add the cards left in everyone else's stockpiles. The 25 for winning is added for you.</p><div class="keys three">${d.cards.slice(1).map(key).join('')}</div>`;
    if (k === 'golf') h += `<p class="tellme">Add their cards. Skip matching columns, they're worth 0.</p><div class="keys six">${d.cards.map(key).join('')}</div>`;
    if (k === 'rummikub') h += `${btn('wentout', e?.w ? `Went out ${I.tick}` : out ? `${esc(nm(out))} went out. Tap to change` : 'Tap if they went out', 'phase', null, `aria-pressed="${!!e?.w}"`)}<p class="tellme">${e?.w ? 'Only add tiles here if nobody could go out and they had the least.' : 'Add the tiles left on their rack.'}</p><div class="nums tiles">${d.cards.map(([t, l, v]) => btn('tok', t === 'X' ? '30' : l, t === 'X' ? 'joker' : '', t, t === 'X' ? 'aria-label="Joker, 30 points"' : '')).join('')}</div>${jokers(g, e)}`;
    if (k === 'tickets') { const n = GAMES.trains(e); h += `<b>Add a route</b><div class="keys three">${d.cards.slice(0, 7).map(key).join('')}</div><b>Tickets</b><div class="keys two">${btn('ticket', 'Finished<small>adds points</small>', '', 'k')}${btn('ticket', 'Missed<small>takes points away</small>', '', 'm')}</div><div class="keys two">${btn('longest', 'Longest path<small>+10</small>', '', null, `aria-pressed="${A.includes('lp')}"`)}${key(d.cards[7])}</div>${n > 45 ? `<p class="warn">That's ${n} trains. Each player only gets 45.</p>` : ''}`; }
    if (GAMES.rolls(k)) {
      h += rollOn(g);
      const F = dice.length ? GAMES.farkle(dice, d) : null, say = !F ? 'Tap the dice you set aside from one throw.' : F.dead.length ? `${F.dead.length > 1 ? `The ${[...new Set(F.dead)].join(' and ')} don't` : `The ${F.dead[0]} doesn't`} score. Tap ${F.dead.length > 1 ? 'them' : 'it'} to take ${F.dead.length > 1 ? 'them' : 'it'} back.` : `Best score: ${F.parts.map(x => `${x[0]} (${num(x[1])})`).join(' + ')}`;
      h += `<div class="dice">${[1, 2, 3, 4, 5, 6].map(n => btn('die', DIE(n), '', n, `aria-label="Add a ${n}" ${dice.length > 5 ? 'disabled' : ''}`)).join('')}</div><div class="dice got sixes">${[0, 1, 2, 3, 4, 5].map(i => dice[i] ? btn('undie', DIE(dice[i]), F.dead.includes(dice[i]) ? 'dead' : '', i, `aria-label="Take back the ${dice[i]}"`) : '<span></span>').join('')}</div><p style="margin:0" class="${F?.dead.length ? 'warn' : ''}" role="status">${say}</p>${F ? btn('adddice', F.dead.length ? 'Every die has to score' : `Add ${num(F.pts)}`, 'line', null, F.dead.length || !F.pts ? 'disabled' : '') : ''}`;
      h += det('combos', 'Or pick from the list', `<div class="keys three">${d.cards.filter(c => c[0] !== 'T1' && (GAMES.rule(d, 'kinds') === 'set' || !/^k\d/.test(c[0]))).map(key).join('')}</div>`);
    }
    if (d.simple) { const bids = k === 'spades' && GAMES.rule(d, 'bids'), ender = k === 'skyjo' && GAMES.rule(d, 'ender'), C = bids ? d.cards.slice(2, 4) : d.cards, row = (t, f) => `<b>${t}</b><div class="nums seven slim">${Array.from({ length: 14 }, (_, i) => btn('bid', i, '', f + ',' + i, `aria-label="${t} ${i}" aria-pressed="${e?.[f] === i}"`)).join('')}</div>`;
      h += `${bids ? row('Bid', 'bd') + row('Tricks taken', 'tr') : d.help ? `<p class="tellme">${esc(ender ? 'Add everyone\'s cards, and mark who ended the round. The app doubles their points when it has to.' : d.help)}</p>` : ''}${ender ? btn('ender', e?.en ? `Ended the round ${I.tick}` : 'Tap if they ended the round', 'phase', null, `aria-pressed="${!!e?.en}"`) : ''}${C.length ? `<div class="keys ${C.length > 9 ? 'six' : bids ? 'two' : 'three'}">${C.map(key).join('')}</div>` : ''}`; }
    if (k === 'phase10') h += `<p class="tellme">${ph > 10 ? '<b>Finished all 10 phases!</b>' : `<b>Phase ${ph}:</b> ${GAMES.PHASES[ph - 1]}`}</p>${ph > 10 ? '' : btn('phase', e?.ph ? `Finished Phase ${ph} ${I.tick}` : `Tap if they finished Phase ${ph}`, 'phase', null, `aria-pressed="${!!e?.ph}"`)}<p class="tellme">Add the cards left in their hand.</p><div class="keys four">${d.cards.map(key).join('')}</div>`;
    h += `<div class="chips small">${A.map((t, i) => btn('untok', `${chipDice(d, t)}${chipDice(d, t) ? `<b>${num(GAMES.value(d, t))}</b>` : chip(d, t, wild)} ${I.x}`, '', i, `aria-label="Take back ${esc(chip(d, t, wild))}"`)).join('')}</div><p id="note">${F7.has(e) ? d.one && !F7.pts(e) ? `${esc(g.players.filter(p => F7.pts(R.e[p.id])).map(nm).join(''))} ${k === 'uno' ? 'went out' : 'won'} this round.` : GAMES.breakdown(e, d) : GAMES.toOpen(g, g.p, g.r) ? `${esc(nm(me))} needs ${num(GAMES.toOpen(g, g.p, g.r))} in one turn to get started.` : d.bust ? 'Add up what they banked this turn.' : 'Nothing added yet.'}</p>${GAMES.rolls(k) ? penLine(g) : ''}${lateNote(g)}${layNote(g)}`;
    h += acts(g, `${k === 'pigs' ? btn('oink', 'Oinker', 'grow', null, `aria-pressed="${!!e?.z}"`) : d.wentOut ? btn('out', 'Went out: 0', 'grow', null, `aria-pressed="${F7.has(e) && !F7.pts(e)}"`) : ''}${k === 'pigs' || d.wentOut ? g.rounds.length > 1 ? btn('tofix', 'Fix') : '' : fixer(g)}${btn('clear', 'Clear', '', null, F7.has(e) || e?.ph || e?.w || e?.hc || e?.jd || e?.jr || e?.en || e?.bd != null || e?.tr != null ? '' : 'disabled')}`);
  }
  if (k === 'yahtzee') {
    const y = e?.y || {}, full = dice.length === 5, up = GAMES.upper(y), most = full ? Math.max(0, ...GAMES.yAllowed(dice, y, d).boxes.filter(c => y[c] == null).map(c => GAMES.yScore(c, dice, y, d))) : 0;
    h += `<p style="margin:0" role="status">${full && GAMES.yAllowed(dice, y, d).why || (full ? 'Now pick a box.' : dice.length ? `${5 - dice.length} more ${dice.length === 4 ? 'die' : 'dice'}.` : 'Tap a box to enter its score, or tap your five dice and the app works it out.')}</p><div class="dice">${[1, 2, 3, 4, 5, 6].map(n => btn('die', DIE(n), '', n, `aria-label="Add a ${n}" ${full ? 'disabled' : ''}`)).join('')}</div><div class="dice got">${[0, 1, 2, 3, 4].map(i => dice[i] ? btn('undie', DIE(dice[i]), '', i, `aria-label="Take back the ${dice[i]}"`) : '<span></span>').join('')}</div>`;
    const box = c => { const v = y[c], ok = full && v == null && GAMES.yAllowed(dice, y, d).boxes.includes(c), can = ok ? GAMES.yScore(c, dice, y, d) : null; return btn('ybox', `<span>${GAMES.CAT[c]}</span><b>${v ?? (can == null ? '' : can ? '+' + can : 0)}</b>`, v != null ? 'done' : can ? can === most ? 'hot' : 'fine' : full && !ok ? 'no' : can === 0 ? 'nil' : '', c); };
    h += `<div class="boxes"><div>${GAMES.UP.map(box).join('')}<p class="muted" style="margin:4px 0 0">${up >= 63 ? `+${GAMES.rule(d, 'top')} bonus earned!` : `${63 - up} more for the ${GAMES.rule(d, 'top')} bonus`}</p></div><div>${GAMES.LOW.map(box).join('')}</div></div>`;
    if (y.yz === 50) h += `<div class="step"><span class="grow"><b>More Yahtzees</b><small>${GAMES.rule(d, 'extra')} each</small></span>${btn('ybonus', '−', 'icon', -1, `aria-label="One fewer" ${y.yb ? '' : 'disabled'}`)}<b class="big">${y.yb || 0}</b>${btn('ybonus', '+', 'icon', 1, 'aria-label="One more"')}</div>`;
    h += `<p id="note">${hint ? esc(hint) : ''}</p>` + acts(g, `<span class="grow muted">${GAMES.filled(g, g.p)} of 13 boxes</span>`);
  }
  if (k === 'catan') {
    const q = e?.k || GAMES.START().k, row = (c, t, v) => `<div class="step"><span class="grow"><b>${t}</b><small>${v}</small></span>${btn('piece', '−', 'icon', c + ',-1', `aria-label="One fewer: ${t}" ${q[c] ? '' : 'disabled'}`)}<b class="big">${q[c]}</b>${btn('piece', '+', 'icon', c + ',1', `aria-label="One more: ${t}" ${q[c] < GAMES.LIMIT[c] ? '' : 'disabled'}`)}</div>`;
    h += rollBox(g) + row('s', 'Settlements', '1 point each') + row('c', 'Cities', '2 points each, replaces a settlement') + `<div class="keys two">${btn('award', 'Longest road<small>2</small>', '', 'road', `aria-pressed="${q.road}"`)}${btn('award', 'Largest army<small>2</small>', '', 'army', `aria-pressed="${q.army}"`)}</div>` + row('v', 'Point cards', '1 point each, keep them secret until you win') + `<p id="note">${hint ? esc(hint) : ''}</p>` + acts(g, '<span class="grow"></span>');
  }
  if (d.end === 'free' && F7.anyScore(g)) h += btn('finish', 'Finish game');       // these end when people say so, even partway through a round
  put($('gscore'), h + (asksWinner(g) ? '' : dock(label, skip ? 'skipto' : 'main', s.k === 'need', bustBtn(g, e))));
  if ($('typed')) $('typed').hidden = asksWinner(g);
  if (d.cards) { if (!focus && !typedMsg?.bad) $('typed').value = e?.a?.length || e?.b || e?.z || e?.bd != null ? '' : (RAW(g, e) ? e?.q : e?.t) ?? ''; $('tmsg').hidden = !typedMsg; $('tmsg').textContent = typedMsg?.msg || ''; }
  const mine = R.d === g.p;
  put($('plinks'), (k === 'catan' || k === 'tickets' || d.simple && !d.deals && g.rounds.length > 1 ? '' : btn('deal', d.deals ? mine ? 'Dealing this round' : 'Make dealer' : mine ? 'Goes first' : 'Make them first', 'link', null, mine ? 'disabled' : '')) + btn('edit', 'Edit players', 'link') + padLinks(g));
}
// ---- Catan's dice: one tap rolls both, says what came up, and lines up the next player. Kept on this device only. ----
const d6 = () => { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] > 251); return b[0] % 6 + 1; };
const rolled = g => dev.roll?.gid === g.id ? dev.roll : null;
// whose roll it is: the player picked up top for the first roll, then around the table
const roller = g => { const r = rolled(g); return r && g.players.some(p => p.id === r.next) ? r.next : g.p; };
function rollBox(g) {
  const r = rolled(g), id = roller(g), pl = x => g.players.find(p => p.id === x), sum = r && r.d[0] + r.d[1], by = r && pl(r.by), many = g.players.length > 1, fresh = r && Date.now() - r.at < 700 && MOVE.on();
  return `<div class="rollbox">${r ? `<div class="rolled">${r.d.map((n, i) => `<span class="rd ${fresh ? 'tumble' : ''}" data-v="${r.n}-${i}">${DIE(n)}</span>`).join('')}<b class="big">${sum}</b><p>${by && many ? `<b>${esc(nm(by))} rolled ${sum}.</b> ` : ''}${sum === 7 ? 'Move the robber! Anyone with more than 7 cards gives back half.' : `Every ${sum} makes resources.`}</p></div>` : ''}${btn('roll', many ? `Roll for ${esc(nm(pl(id)))}` : 'Roll the dice', 'hot', null, `style="${pc(hues(g.players)[id])}"`)}${r && (many || r.log.length > 1) ? `<div class="row"><small class="grow muted">${r.log.length > 1 ? 'Last rolls: ' + r.log.join(', ') : ''}</small>${many ? btn('rollskip', `Skip ${esc(nm(pl(id)))}`, 'link') : ''}</div>` : ''}</div>`;
}
const DIE = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${{ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n].map(i => `<circle cx="${6 + i % 3 * 6}" cy="${6 + Math.floor(i / 3) * 6}" r="2.2"/>`).join('')}</svg>`;
// changes one player's entry in a game other than Flip 7
function edit2(fn, key, pid, after) {
  hint = ''; typedMsg = null;
  act(g => {
    if (pid) g.p = pid;
    const E = g.rounds[g.r].e, d = F7.def(g), e = E[g.p] ??= { c: [], m: [], b: false, t: null }; fn(e, g);
    if (d.cards && e.a) { if (e.a.length) e.t = e.a.reduce((s, x) => s + GAMES.value(d, x), 0); else { delete e.a; delete e.q; e.t = null; } }
    if (e.y) e.t = GAMES.yTotal(e.y, d); if (e.k) e.t = GAMES.cTotal(e.k);
    if (d.one) for (const p of g.players) if (p.id !== g.p) { if (e.t == null) delete E[p.id]; else E[p.id] = { c: [], m: [], b: false, t: 0 }; }
    if (e.t == null && !e.b && !e.ph && !e.w && !e.z && !e.en && e.bd == null && e.tr == null && e.q == null && !e.hc && !e.jd && !e.jr) delete E[g.p];
    GAMES.fix(g); after?.(g);
  }, key);
}

// ---- quick scoring: everybody on one screen, one number each ----
// a typed number that can't be right: the box keeps it, with the message, until it's fixed or cleared. The score stays what it was before
const refused = () => { if (!typedMsg?.bad) return false; const el = $('typed'); if (el) { el.focus({ preventScroll: true }); MOVE.shake(el); } else if ($('score')) MOVE.shake($('score')); return true; };
let before = null; const cellNow = (g, id) => [g.id, g.rounds[g.r].k || g.r, id].join();
const remember = id => { const g = G(); if (!g) return; const k = cellNow(g, id); if (before?.k !== k) before = { k, e: g.rounds[g.r].e[id] ? F7.clone(g.rounds[g.r].e[id]) : null }; };
// 1,250 and 1 250 are both 1250
const digits = s => String(s ?? '').replace('−', '-').trim().replace(/^(-?\d{1,3})(?:[,\s\u00a0\u202f'](\d{3}))+$/, m => m.replace(/[,\s\u00a0\u202f']/g, ''));
const quick = g => dev.quick && !F7.def(g)?.teams && !F7.def(g)?.solo;
const padLinks = g => `${F7.def(g)?.teams || F7.def(g)?.solo ? '' : btn('quick', dev.quick ? 'Score one at a time' : 'Quick scoring', 'link')}${btn('how', 'Rules', 'link', kindOf(g))}${btn('reset', 'Reset game', 'link bad')}`;
// The boxes at the top show everybody's score for this round. This is the number pad for whoever is picked up there.
let qt = { k: '', v: '' };                          // the number being typed, and whose it is
const qtext = g => qt.k === cellNow(g, g.p) ? qt.v : null;
function drawQuick(g) {
  const d = F7.def(g), k = kindOf(g), e = g.rounds[g.r].e[g.p], pad = $('pad'), s = F7.step(g), pl = id => g.players.find(p => p.id === id), typed = qtext(g), who = s.p && esc(nm(pl(s.p))), late = d ? !GAMES.needs(g, g.r).some(p => p.id === g.p) && !F7.has(e) : false;
  if (!$('qpad') || pad.dataset.k !== 'quick') { pad.dataset.k = 'quick'; last.delete(pad); put(pad, '<div class="row who"><b class="grow" id="who"></b><span id="score" class="big"></span></div><p class="warn" id="tmsg" aria-live="polite" hidden></p><div id="qpad" class="pads"></div><div class="links" id="plinks"></div>'); }
  put($('who'), asksWinner(g) ? askWho(g) : esc(nm(pl(g.p)))); put($('score'), asksWinner(g) ? '' : esc(typed != null && typedMsg?.bad ? typed : typed === '-' ? '−' : !F7.has(e) && !(k === 'rummikub' && e?.q != null) ? '–' : e?.b ? d?.bust || 'Bust' : neat(RAW(g, e) ? e.q ?? 0 : e?.lo ? e.t : F7.pts(e))));
  const skip = s.k === 'next' && !F7.has(e), label = s.k === 'next' ? (skip ? 'Skip to ' : 'Next: ') + who : s.k === 'need' ? s.out ? 'Mark who went out first' : `Score ${esc(nm(pl(g.p)))} first` : s.k === 'gap' ? `Go to ${turnWord(k)} ${s.r + 1}` : s.k === 'finish' ? d && who && !s.ask ? `Finish: ${who} wins` : 'Finish game' : s.last ? 'Start the last turns' : `${s.tied != null ? 'Tied: start' : 'Start'} ${turnWord(k)} ${g.rounds.length + 1}`;
  const flag = k === 'phase10' ? btn('qflag', `${e?.ph ? 'Finished' : 'Finished'}<br>phase ${GAMES.phase(g, g.p, g.r)}`, 'flag', g.p, `aria-pressed="${!!e?.ph}"`) : k === 'rummikub' ? btn('qflag', 'Went out', 'flag', g.p, `aria-pressed="${!!e?.w}"`) : k === 'skyjo' && GAMES.rule(d, 'ender') ? btn('ender', 'Ended it', 'flag', null, `aria-pressed="${!!e?.en}"`) : k === 'stakes' && (e?.hc || GAMES.offer(g, g.r, g.p)?.left) ? btn('rollon', `Conti-<br>nued ${I.tick.replace('ice tick', e?.hc ? 'ice tick' : 'vh')}`, 'flag', e?.hc ? 0 : 1, `aria-pressed="${!!e?.hc}" aria-label="Rolled the dice the last player left"`) : d?.neg ? btn('qkey', '+/−', '', 'neg', 'aria-label="Plus or minus"') : '<span></span>';
  const open = d && GAMES.toOpen(g, g.p, g.r), note = typedMsg?.bad ? '' : late ? 'Done for this game.' : e?.lo ? GAMES.breakdown(e, d) : open ? `Needs ${num(open)} in one turn to get started.` : e?.hc ? F7.has(e) ? GAMES.breakdown(e, d) : 'Type only what they rolled themselves.' : k === 'rummikub' && e?.q != null ? GAMES.breakdown(e, d) : '';
  put($('qpad'), asksWinner(g) ? whoWon(g) + acts(g, fixer(g)) : `<div class="keys three numpad" role="group" aria-label="Number pad for ${esc(nm(pl(g.p)))}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => btn('qkey', n, '', n, late ? 'disabled' : '')).join('')}${flag}${btn('qkey', 0, '', 0, late ? 'disabled' : '')}${btn('qkey', I.back, 'icon', 'back', 'aria-label="Delete"')}</div><p id="note">${esc(note)}</p>${GAMES.rolls(k) ? penLine(g) : ''}${k === 'rummikub' ? jokers(g, e) : ''}${acts(g, fixer(g))}${d?.end === 'free' && F7.anyScore(g) ? btn('finish', 'Finish game') : ''}${dock(label, skip ? 'skipto' : 'main', s.k === 'need', bustBtn(g, e))}`);
  $('tmsg').hidden = !typedMsg; $('tmsg').textContent = typedMsg?.msg || '';
  put($('plinks'), btn('edit', 'Edit players', 'link') + padLinks(g));
}

// ---- a last look before the next round ----
const wantsReview = s => { const g = G(); return dev.review !== false && (dev.review && !quick(g) || s.k === 'finish' && !quick(g) || FUN.doubts(g).length > 0) && g.players.length > 1 && !F7.def(g)?.solo && (s.k === 'round' || s.k === 'finish'); };
function review(s) {
  const g = G(), k = kindOf(g), D = FUN.doubts(g), who = s.p && g.players.find(p => p.id === s.p);
  dlg('review', `<h2>${Turn(k)} ${g.r + 1}: all correct?</h2><p>Tap a score to fix it.</p><ul class="check">${GAMES.sides(g).map(p => { const e = g.rounds[g.r].e[p.id]; return `<li>${btn('fixit', `<b>${F7.def(g)?.teams ? '' : dot('', hues(g.players)[p.id])}${esc(pals(g, p))}</b><span>${!F7.has(e) ? '–' : e.b ? esc(F7.def(g)?.bust || 'Bust') : e.lo ? `Under ${num(e.lo)}` : e.z ? 'Oinker' : signed(F7.pts(e))}${e?.ph ? I.tick : ''}</span><span class="big">${neat(F7.total(g, p.id))}</span>`, '', p.id, `aria-label="${esc(pals(g, p))}: ${show(e)}, total ${F7.total(g, p.id)}. Fix"`)}</li>`; }).join('')}</ul>${D.map(t => `<p class="warn">${esc(t)}</p>`).join('')}<div class="stack">${btn('next', s.k === 'finish' ? who ? `Yes, ${esc(pals(g, who))} won` : 'Yes, finish the game' : `Yes, start ${turnWord(k)} ${g.rounds.length + 1}`, 'red', 'sure')}${btn('close', 'Go back', '', 'review')}</div><p class="muted">You can change when this shows up in Menu.</p>`);
}
