'use strict';
// What every button does, typing, following the live game, and starting up. Loaded last.
// ---- buttons ----
const R0 = g => g.rounds[g.r].e[g.p];
const entry = g => g.rounds[g.r].e[g.p] ??= F7.empty();
const go = m => { mode = m; try { history.replaceState(null, '', location.pathname + location.search + (m === 'play' ? '' : '#' + m)); } catch {} draw(); };
const ACT = {
  tab: v => setTab(v), seg: v => { seg = v; draw(); }, part: v => { part = v; draw(); }, hseg: v => { hseg = v; hist.n = 30; draw(); }, mecopy: () => copy(meText(meData())), night: v => { shut('win'); nightShow(v); }, recap: recapShare, recaptext: v => copy(recapText(nightList().find(n => n.id === v))), menu, share, players: managePlayers, export: exportData, import: importData, cloud,
  close: v => shut(v), answer: v => { const f = askList[v]?.[2]; shut('ask'); f?.(); },
  mute() { dev.sound = !dev.sound; saveDev(); unlock(); draw(); },
  pick: v => { const g = G(); if (!g || F7.def(g)?.teams || refused()) return; chose(g); soft(g => { g.p = v; }); },
  // quick scoring: the first key after moving to somebody starts their number again
  qkey(k) {
    const g = G(), key = cellNow(g, g.p), e = R0(g); let v = qt.k === key ? qt.v : ''; if (qt.k !== key) { before = null; remember(g.p); if (k === 'back' || k === 'neg') v = !F7.has(e) || e.b ? '' : String(RAW(g, e) ? e.q ?? '' : e.lo || e.mu && e.t != null ? e.t : F7.pts(e)); }
    if (k === 'back') v = v.slice(0, -1); else if (k === 'neg') v = v[0] === '-' ? v.slice(1) : '-' + v; else if (v.replace('-', '').length < 7) v = (v === '0' ? '' : v === '-0' ? '-' : v) + k;
    qt = { k: key, v }; if (v === '-') { typedMsg = null; return draw(); } typeIn(v, g.p);
  },
  putrec(v) { const [id, ...k] = v.split(','); let r; change(id, g => { r = F7.putBack(g, k.join()); }); if ($('detail')?.open) detail(id); draw(); const g = Store.get('games/' + id); toast(g.status === 'live' ? 'Put back.' : 'Put back. Check the winner.'); },
  droprec(v) { const [id, ...k] = v.split(','); change(id, g => { const x = g.rec?.find(x => F7.recKey(x) === k.join()); if (x) x.x = true; }); if ($('detail')?.open) detail(id); draw(); },
  achmore(id) { dlg('achd', `<h2>Achievements</h2><ul class="cheers">${earned(id).map(x => `<li class="ach" style="${pc(hueOf(x.key))}"><b>${esc(x.name)}: ${x.t}</b> ${esc(x.say)}</li>`).join('')}</ul>`); },
  latest() { soft(g => { g.r = g.rounds.length - 1; const need = F7.def(g) ? GAMES.needs(g, g.r) : g.players; g.p = (need.find(p => !F7.has(g.rounds[g.r].e[p.id])) || g.players.find(p => p.id === g.p)).id; }); toPad(); },
  putback(v) { const [at, r, p] = v.split(','), g = G(), l = g.log.find(x => x.at === +at && x.r === +r && x.p === p); if (!l || !g.rounds[+r]) return; act(g => { const E = g.rounds[+r].e; if (l.o) E[p] = F7.clone(l.o); else delete E[p]; GAMES.fix(g); g.r = +r; g.p = p; }); toast(`Put back ${l.a}.`, 'Undo', () => ACT.undo()); },
  alerthide() { trouble.hide = trouble.key; draw(); },
  changegame() { su.pick = true; drawSetup(); $('setup').scrollTop = 0; },
  pickfor() { const b = new Uint32Array(1); do crypto.getRandomValues(b); while (b[0] >= 2 ** 32 - 2 ** 32 % su.list.length); const p = su.list[b[0] % su.list.length]; su.dealer = p.id; drawSetup(); toast(`${nm(p)} ${!GAMES.defs[su.kind] || GAMES.defs[su.kind].deals ? 'deals' : 'goes'} first.`); announce(`${nm(p)} first`); },
  kind(v) { su.pick = false; su.kind = v; su.goal = goalFor(v); su.hr = houseFor(v); if ($('sgoal')) $('sgoal').dataset.k = ''; drawSetup(); },
  tok(v) { edit2((e, g) => { e.b = false; delete e.z; if (!e.a) { e.t = null; delete e.q; } e.a = [...(e.a || (g.kind === 'skipbo' ? ['B'] : [])), v]; }); },
  wentout() { edit2((e, g) => { const on = !e.w; for (const p of g.players) if (g.rounds[g.r].e[p.id]) delete g.rounds[g.r].e[p.id].w; if (on) e.w = true; else if (!e.a && e.q == null) e.t = null; }); },
  won(id) { const g = G(); chose(g); soft(g => { g.p = id; }); },
  ender() { edit2((e, g) => { const on = !e.en; for (const p of g.players) if (g.rounds[g.r].e[p.id]) delete g.rounds[g.r].e[p.id].en; if (on) e.en = true; }); },
  bid(v) { const [f, n] = v.split(','); edit2(e => { if (e[f] === +n) delete e[f]; else e[f] = +n; if (!e.a) e.t = null; }); },
  tofix() { const s = $('sheet'); scrollTo(0, scrollY + s.getBoundingClientRect().top - (getComputedStyle($('top')).position === 'sticky' && innerWidth < 820 ? $('top').offsetHeight : 0) - 8); s.classList.add('point'); setTimeout(() => s.classList.remove('point'), 1600); s.querySelector('tr.on button, td button')?.focus({ preventScroll: true }); },
  oink() { edit2(e => { const on = !e.z; delete e.z; e.b = false; delete e.a; e.t = null; if (on) { e.z = true; e.t = 0; } }); },
  longest() { edit2(e => { const a = e.a || []; if (!e.a) e.t = null; e.a = a.includes('lp') ? a.filter(t => t !== 'lp') : [...a, 'lp']; }); },
  hue(id) { const x = Store.get('profiles/' + id), now = hueOf(id), of = i => P().active.filter(p => p !== id && hueOf(p) === i && !Store.get('profiles/' + p).hide).map(p => Store.get('profiles/' + p).name).join(', '); dlg('huebox', `<h2>${esc(x.name)}'s color</h2><p>It marks them everywhere, from the score boxes to the TV.</p><div class="hues">${HUE.map((c, i) => btn('sethue', `<b>${HUENAME[i]}</b><small>${esc(of(i))}</small>`, '', id + ',' + i, `style="${pc(i)}" aria-pressed="${i === now}"`)).join('')}</div>`); },
  sethue(v) { const [id, i] = v.split(','); Store.put('profiles/' + id, { ...Store.get('profiles/' + id), color: +i }); shut('huebox'); if ($('people')) people(); draw(); },
  ticket(c) { dlg('box', `<h2>${c === 'k' ? 'Finished a ticket' : 'Missed a ticket'}</h2><p>How many points is it worth?</p><div class="nums" style="margin-top:12px">${Array.from({ length: 25 }, (_, i) => btn('gotit', i + 1, '', c + (i + 1))).join('')}</div><div class="stack">${btn('close', 'Cancel', '', 'box')}</div>`); },
  gotit(v) { shut('box'); ACT.tok(v); },
  counts() { act(g => { const e = entry(g); if (e.o) delete e.o; else e.o = true; }); },
  untok(v) { edit2(e => { e.a = (e.a || []).filter((_, i) => i !== +v); }); },
  out() { edit2((e, g) => { const on = F7.has(e) && !e.t; delete e.a; e.t = on ? null : 0; if (g.kind === 'phase10' && GAMES.phase(g, g.p, g.r) <= 10) { if (on) delete e.ph; else e.ph = true; } }); },
  hand(v) { const [k, x] = v.split(','), y = k === 'by' ? x : +x; act(g => { const r = g.rounds[g.r], h = { ...GAMES.handOf(g, r) }; if (h[k] === y) delete h[k]; else h[k] = y; if (Object.keys(h).length) GAMES.setHand(g, r, h); else r.e = {}; GAMES.fix(g); }); },
  rollon(v) { edit2(e => { if (!!e.hc === (v === '1')) return; if (v === '1') { e.hc = true; if (!e.a && e.t != null) e.q = e.t; } else { if (!e.a) e.t = e.q ?? null; delete e.hc; delete e.q; delete e.cy; } }); qt = { k: '', v: '' }; draw(); },
  joker(v) { const [k, n] = v.split(','); edit2(e => { const x = Math.max(0, Math.min(20, (e[k] || 0) + +n)); if (x) e[k] = x; else delete e[k]; }); },
  penbox() { const g = G(), now = GAMES.penAt(g, g.r); dlg('penb', `<h2>3 Farkles in a row</h2><p>How many points does it lose? It counts from round ${g.r + 1} on. Earlier rounds keep what they had.</p><div class="keys three">${[250, 500, 750, 1000, 1500, 2000].map(n => btn('penset', num(n), '', n, `aria-pressed="${n === now}"`)).join('')}</div><label class="rule num">Another amount<input id="penv" type="number" inputmode="numeric" value="${now}"></label><div class="stack">${btn('penset', 'Save', 'red')}${btn('close', 'Cancel', '', 'penb')}</div>`); },
  penset(v) { const n = Math.round(+(v || $('penv').value)); if (!(n >= 0 && n <= 10000) || !v && $('penv').value === '') return toast('Use a number from 0 to 10,000.'); shut('penb'); act(g => { GAMES.adopt(g, { ...nowRules(g), pen: n }); GAMES.fix(g); }); toast(n ? `3 Farkles in a row now loses ${num(n)}.` : 'No points lost for 3 Farkles in a row.'); },
  ownadd(_, b) { const el = b.closest('.ownrow').querySelector('input'), t = el?.value.replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim(); if (!t) return el?.focus(); reRule(el, (hr, k) => { hr.own = [...new Set([...(hr.own || []), t])].slice(0, 12); dev.ownrules = { ...dev.ownrules, [k]: [...new Set([...(dev.ownrules?.[k] || []), t])].slice(-24) }; saveDev(); }); },
  owndel(t, b) { reRule(b, (hr, k) => { hr.own = (hr.own || []).filter(x => x !== t); dev.ownrules = { ...dev.ownrules, [k]: (dev.ownrules?.[k] || []).filter(x => x !== t) }; saveDev(); }); },
  phase() { edit2(e => { if (e.ph) delete e.ph; else e.ph = true; }); },
  adddice() { const F = GAMES.farkle(dice, F7.def(G())), t = F.pts + '~' + [...dice].sort().join(''); if (!F.pts || F.dead.length) return; dice = []; ACT.tok(t); },
  die(v) { if (dice.length < (GAMES.rolls(kindOf(G())) ? 6 : 5)) dice.push(+v); hint = ''; draw(); }, undie(v) { dice.splice(v, 1); draw(); },
  ybox(c) {
    const y = G().rounds[0].e[G().p]?.y || {}; if (y[c] != null || dice.length !== 5) return ACT.box(G().p + ',' + c);
    const D = F7.def(G()), can = GAMES.yAllowed(dice, y, D); if (!can.boxes.includes(c)) { hint = can.why; return draw(); }
    const v = GAMES.yScore(c, dice, y, D), more = dice.every(x => x === dice[0]) && y.yz === 50;
    const me = nm(G().players.find(p => p.id === G().p)); dice = []; yput(e => { e.y = { ...e.y, [c]: v, ...(more ? { yb: (y.yb || 0) + 1 } : {}) }; }); hint = `${me}, ${GAMES.CAT[c]}: ${v} points${more ? `, plus ${GAMES.rule(D, 'extra')} for another Yahtzee!` : ''}`; draw();
  },
  box(v) {
    const [p, c] = v.split(','), g = G(), was = g.rounds[0].e[p]?.y?.[c]; if (p !== g.p) soft(g => { g.p = p; });
    dlg('box', `<h2>${GAMES.CAT[c]}</h2><p>${esc(nm(g.players.find(x => x.id === p)))}. ${{ k3: 'Add up all five dice, or 0.', k4: 'Add up all five dice, or 0.', ch: 'Add up all five dice.' }[c] || 'Pick the score.'}</p><div class="nums" style="margin-top:12px">${GAMES.choices(c).filter(n => n || c !== 'ch').map(n => btn('yset', n, '', p + ',' + c + ',' + n, `aria-pressed="${was === n}"`)).join('')}</div><div class="stack">${was != null ? btn('yset', 'Empty this box', '', p + ',' + c + ',') : ''}${btn('close', 'Cancel', '', 'box')}</div>`);
  },
  yset(v) { const [p, c, n] = v.split(','), g = G(), had = g.rounds[0].e[p]?.y?.[c] != null, set = e => { const y = { ...e.y }; if (n === '') delete y[c]; else y[c] = +n; if (y.yz !== 50) delete y.yb; e.y = Object.keys(y).length ? y : undefined; if (!e.y) { delete e.y; e.t = null; } }; shut('box'); dice = []; if (had || n === '') return edit2(set); yput(set); hint = `${nm(g.players.find(x => x.id === p))}, ${GAMES.CAT[c]}: ${n} points`; draw(); },
  ybonus(v) { edit2(e => { e.y = { ...e.y, yb: Math.max(0, Math.min(12, (e.y.yb || 0) + +v)) }; if (!e.y.yb) delete e.y.yb; }); },
  piece(v) {
    const [c, n] = v.split(','); let said = '';
    edit2(e => { const k = e.k ||= GAMES.START().k; k[c] = Math.max(0, Math.min(GAMES.LIMIT[c], k[c] + +n)); if (c === 'c' && +n > 0 && k.s > 0) { k.s--; said = 'Swapped a settlement for a city.'; } if (c === 'c' && +n < 0 && k.s < 5) k.s++; });
    hint = said; draw();
  },
  roll() {
    const g = G(); if (!g || !keeps(g) || g.status !== 'live') return;
    const r = rolled(g), id = roller(g), d = [d6(), d6()], sum = d[0] + d[1];
    dev.roll = { gid: g.id, by: id, next: F7.after(g, id), d, n: (r?.n || 0) + 1, at: Date.now(), log: [...(r?.log || []), sum].slice(-8) }; saveDev();
    hint = ''; if (g.p !== id) soft(g => { g.p = id; }); sound('dice'); draw(); announce(`${nm(g.players.find(p => p.id === id))} rolled ${sum}.${sum === 7 ? ' Move the robber.' : ''}`);
  },
  rollskip() { const g = G(), r = g && rolled(g); if (!r) return; dev.roll = { ...r, next: F7.after(g, roller(g)) }; saveDev(); draw(); },
  award(v) { let from = ''; edit2((e, g) => { const k = e.k ||= GAMES.START().k, on = !k[v]; k[v] = on; if (on) for (const p of g.players) { const o = g.rounds[0].e[p.id]; if (p.id !== g.p && o?.k?.[v]) { o.k = { ...o.k, [v]: false }; o.t = GAMES.cTotal(o.k); from = nm(p); } } }); hint = from ? `Took it from ${from}.` : ''; draw(); },
  fix(v) { const i = v.indexOf(','); if (refused()) return; soft(g => { g.r = +v.slice(0, i); g.p = v.slice(i + 1); }); chose(G()); toPad(); },
  card(v) {
    v = +v; const had = G().rounds[G().r].e[G().p]?.c.includes(v); typedMsg = null;
    hint = had ? `Took back the ${v}. If it was a second ${v}, tap Bust.` : '';
    act(g => { const e = entry(g); e.b = false; e.t = null; e.c = had ? e.c.filter(x => x !== v) : [...e.c, v]; });
  },
  mod(v) {
    hint = ''; typedMsg = null;
    act(g => {
      const R = g.rounds[g.r], e = entry(g), M = R.e[F7.murderer(R)];
      if (e.mu) { const on = F7.pileOf(R, e).includes(v); for (const x of e.b ? [e] : Object.values(R.e)) x.m = x.m.filter(y => y !== v); if (!on) e.m = [...e.m, v]; return; }      // the pile, wherever each card was tapped
      e.b = false; if (!M || M.b) e.t = null;                       // it goes to the pile, so a typed score stays as it is
      if (M?.b && M.m.includes(v)) { M.m = M.m.filter(y => y !== v); if (!e.m.includes(v)) e.m = [...e.m, v]; return; }       // it was flipped after the bust, so it was never in the pile
      e.m = e.m.includes(v) ? e.m.filter(x => x !== v) : [...e.m, v];
    });
  },
  bust() { if (F7.def(G())) return edit2(e => { e.b = !e.b; delete e.z; if (e.b) { delete e.a; if (e.hc) delete e.q; e.t = null; } }); hint = ''; typedMsg = null; act(g => { const e = entry(g); if (!e.b && e.mu) e.m = F7.pileOf(g.rounds[g.r], e).slice(); e.b = !e.b; delete e.dn; delete e.st; }); },
  // done for this round, so the player boxes can show who is still playing
  stay() { hint = ''; typedMsg = null; act(g => { const e = entry(g); if (e.st) { delete e.st; if (!F7.has(e) && !F7.special(e).length) delete g.rounds[g.r].e[g.p]; } else if (!F7.out(e)) e.st = true; }); },
  special(k) { hint = ''; typedMsg = null; act(g => { const e = entry(g); if (e[k]) { delete e[k]; if (e.by) { delete e.by[k]; if (!Object.keys(e.by).length) delete e.by; } if (k === 'f3') delete e.lb; } else { e[k] = true; if (k === 'kc') hint = 'Was it a card you tapped? Tap it again to take it off.'; } }); },
  dup(n) { act(g => { const e = entry(g); if (e.dn === +n) delete e.dn; else e.dn = +n; }); },
  from(v) { const [k, id] = v.split(','); act(g => { F7.give(g, g.r, k, id, g.p); }); },
  late3(v) { act(g => { const e = entry(g); if (v) e.lb = true; else delete e.lb; }); },
  gavebox() { gaveBox(); },
  // Murder the Modifiers: whoever has the card collects everybody's bonus cards. There's only one, so it can only be with one person
  murder() { hint = ''; typedMsg = null; act(g => { const E = g.rounds[g.r].e, e = entry(g), on = !e.mu; for (const x of Object.values(E)) delete x.mu; if (on) e.mu = true; }); },
  gavecard(v) { const [k, id] = v.split(','); act(g => { const on = F7.give(g, g.r, k, g.p, id), e = g.rounds[g.r].e[id]; if (!on && !e.by?.[k]) { delete e[k]; if (!F7.has(e) && !F7.special(e).length && !e.st) delete g.rounds[g.r].e[id]; } }); gaveBox(); },
  freeze() { hint = ''; typedMsg = null; act(g => { const e = entry(g); if (e.f) { delete e.f; if (e.by) { delete e.by.f; if (!Object.keys(e.by).length) delete e.by; } } else { e.f = true; delete e.st; } }); },
  clear() { if (F7.def(G())?.teams) return act(g => { g.rounds[g.r].e = {}; GAMES.fix(g); }); if (F7.def(G())) return edit2(e => { for (const k of ['a', 'ph', 'w', 'q', 'z', 'en', 'bd', 'tr', 'hc', 'cy', 'jd', 'jr']) delete e[k]; e.b = false; e.t = null; }); hint = ''; typedMsg = null; act(g => { delete g.rounds[g.r].e[g.p]; }); },
  undo: () => jump('past', 'fut'), redo: () => jump('fut', 'past'),
  next(sure) {
    sure = sure === 'sure'; shut('review');
    if (refused()) return;                          // looked at before the box loses focus, so a number that was turned down can't slip through
    const s = F7.step(G()); if (G().status !== 'live' || sure && s.k !== 'round' && s.k !== 'finish') return;
    if (document.activeElement?.id === 'typed') document.activeElement.blur();
    if (s.k === 'next') { soft(g => { g.p = s.p; }); topPad(); } else if (s.k === 'gap') { soft(g => { g.r = s.r; g.p = s.p; }); topPad(); }
    else { if (!sure && wantsReview(s)) return review(s); hint = ''; if (s.k === 'round') { act(F7.addRound); topPad(); } if (s.k === 'finish') { if (s.ask) { const g = G(); return ask('Who got there first?', 'Two people passed the winning score in the same hand. The dealer counts last.', s.ask.map(id => [nm(g.players.find(p => p.id === id)), id === s.p ? 'red' : '', () => act(g => { F7.close(g, 'done', id, 'h'); })]), 'Go back'); } act(g => { F7.close(g, 'done', s.p); }); } }
  },
  deal: () => act(g => { if (F7.def(g) && !F7.def(g).deals) { for (const r of g.rounds) r.d = g.p; return; } const r = g.rounds[g.r]; r.d = g.p; for (let i = g.r + 1; i < g.rounds.length; i++) g.rounds[i].d = F7.after(g, g.rounds[i - 1].d); if (!g.players.some(p => F7.has(r.e[p.id]))) g.p = F7.after(g, g.p); }),
  edit: () => setup(true), setup: () => { shut('win'); setup(false); },
  new() {
    const g = G(); if (!g || g.status !== 'live' || !F7.anyScore(g) || !keeps(g)) return setup(false);
    ask('Start a new game?', 'What should happen to the game you\'re playing now?', [...(binMin() && F7.def(g) && F7.step(g).k !== 'finish' ? [['End it without saving (it isn\'t finished)', 'danger', () => { setup(false); su.end = true; }]] : binMin() && !F7.def(g) && F7.leaders(g).max < binMin() ? [[`End it without saving (nobody has ${binMin()})`, 'danger', () => { setup(false); su.end = true; }]] : [['Save its scores and end it', 'red', () => { setup(false); su.end = true; }]]), ['Keep it to finish later', '', () => setup(false)], ...(binMin() ? [] : [['End it without saving', '', () => { setup(false); su.drop = true; }]])]);
  },
  again() { const g = G(); shut('win'); if (!g || g.status === 'live') return; startGame(g.players, g.goal, nextDealer(g), kindOf(g), { hr: GAMES.cleanRules(kindOf(g), { ...GAMES.starters(kindOf(g)), ...g.hr }), spec: g.spec, id: 'g' + F7.code(g.id + g.at) }); },
  reopen(v) { for (const d of ['win', 'detail']) shut(d); const g = Store.get('games/' + v); openGame(v); if (g.status !== 'live') act(x => { F7.reopen(x); }); },
  resume: v => openGame(v),
  bin(v) { ask('Delete this game?', 'It leaves your history and stats. You can restore it from Recently deleted in History.', [['Delete game', 'danger', () => { Store.put('games/' + v, { ...Store.get('games/' + v), x: true, auto: undefined }); shut('detail'); }]]); },
  restore: v => { Store.put('games/' + v, { ...Store.get('games/' + v), x: false, auto: undefined, keep: true }); toast('Game restored.'); },
  reset() { ask('Reset this game?', 'Every round is cleared. Undo brings it back, and a copy goes to Recently deleted in History.', [['Reset game', 'danger', () => {
    const g = G(); if (F7.anyScore(g)) { const id = F7.uid('g'); Store.put('games/' + id, { ...F7.clone(g), id, x: true }); }
    act(x => F7.fresh(x, x.rounds[0].d)); }]]); },
  take() { if (team()) { go('play'); return follow(), draw(); } ask('Keep score on this device?', 'The device keeping score now will switch to watching.', [['Keep score here', 'red', () => { go('play'); openGame(dev.cur); }]]); },
  tv() { shut('menu'); go('tv'); }, tvoff() { if (document.fullscreenElement) document.exitFullscreen(); go('play'); follow(); draw(); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => toast('Full screen isn\'t allowed here.')); },
  team(v) { Store.put('settings/main', { tallyFrom: 0, ...Store.get('settings/main'), team: v === '1' }); share(); }, smode: v => { shareMode = v; share(); }, copy,
  person, game: detail, more() { hist.n += 30; draw(); },
  seat(v) { const [i, d] = v.split(',').map(Number), l = su.list; [l[i], l[i + d]] = [l[i + d], l[i]]; drawSetup(); },
  unseat(v) { su.list.splice(v, 1); drawSetup(); }, sit(v) { su.list.push({ id: v, name: Store.get('profiles/' + v).name }); drawSetup(); },
  addp: () => seat($('addname').value, su.guest), go: applySetup,
  tally() { ask('Reset the win tally?', 'The wins shown during games start again from 0. This also happens by itself when different people play. Lifetime wins and game history stay.', [['Reset tally', 'danger', () => { Store.put('settings/main', { ...Store.get('settings/main'), tallyFrom: Date.now() }); shut('menu'); }]]); },
  hide(v) { const d = Store.get('profiles/' + v); Store.put('profiles/' + v, { ...d, hide: !d.hide }); managePlayers(); },
  check: () => checkImport($('itext').value),
  unsync() { ask('Turn off cloud sync?', 'This device keeps a copy of everything, but stops sending and receiving changes.', [['Turn off', 'danger', () => { if (!dev.cloud.watch) for (const [p, d] of Object.entries(Store.entries())) ls.set('flip7.v3.doc.' + p, JSON.stringify(d)); else dev.cur = ''; dev.cloud = dev.cloud.watch && dev.mine || null; delete dev.mine; ls.set('flip7.migrated', '1'); saveDev(); location.reload(); }]]); }
};
Object.assign(ACT, {
  askq: askRule, askstop: () => asking?.abort(),
  net: netInfo, retry() { shut('netd'); Store.again(); toast('Trying again…'); }, reload: () => location.reload(), how: howTo,
  emptybin() { ask('Empty Recently deleted?', 'Those games can\'t be restored after this. A backup is made first.', [['Empty it', 'danger', () => safely('before emptying Recently deleted', () => { for (const [id, g] of Object.entries(Store.all('games'))) if (g.x && !g.gone && !g.auto) Store.put('games/' + id, { gone: true, er: true }); shut('netd'); })]]); },
  unbin() { let n = 0; for (const [id, g] of Object.entries(Store.all('games'))) if (g.x && !g.gone && g.status !== 'live' && poor(g, 200)) { Store.put('games/' + id, { ...g, x: false, keep: true }); n++; } toast(`Restored ${plural(n, 'game')}.`); },
  quick() { dev.quick = !dev.quick; saveDev(); typedMsg = null; $('pad').dataset.k = ''; last.delete($('pad')); draw(); },
  qflag(id) {
    const g = G(), k = kindOf(g), set = fn => F7.def(g) ? edit2(fn, null, id) : act(g => { g.p = id; fn(g.rounds[g.r].e[id] ??= F7.empty(), g); });
    set((e, g) => { if (k === 'phase10') { if (e.ph) delete e.ph; else e.ph = true; } else if (k === 'rummikub') { const on = !e.w; for (const p of g.players) if (g.rounds[g.r].e[p.id]) delete g.rounds[g.r].e[p.id].w; if (on) e.w = true; else if (e.q == null) e.t = null; } else { e.b = !e.b; delete e.z; if (F7.def(g)) { delete e.a; if (e.hc) delete e.q; e.t = null; } } }); qt = { k: '', v: '' };
  },
  fixit(id) { shut('review'); soft(g => { g.p = id; }); chose(G()); toPad(); },
  finish() { ask('Finish this game?', 'The scores are saved and the winner is picked.', [['Finish game', 'red', () => act(g => { if (g.status !== 'live') return; const { ids } = F7.leaders(g); if (!g.players.some(p => F7.has(g.rounds.at(-1).e[p.id])) && g.rounds.length > 1) { g.rounds.pop(); g.r = Math.min(g.r, g.rounds.length - 1); } F7.close(g, 'done', ids.length === 1 ? ids[0] : null); })]]); },
  useset(id) { const x = Store.get('setups/' + id); if (!GAMES.defs[x.kind] && !F7.isF7(x.kind)) return toast('That game was deleted.'); Object.assign(su, { pick: false, kind: x.kind, goal: x.goal || goalFor(x.kind), hr: { ...GAMES.starters(x.kind), ...x.hr }, list: F7.clone(x.players), dealer: '' }); if ($('sgoal')) $('sgoal').dataset.k = ''; drawSetup(); },
  keepset() { dlg('setname', `<h2>Save this setup</h2><p>Keeps the game, players, winning score and house rules.</p><div class="stack"><input id="setnm" maxlength="20" aria-label="Name" placeholder="Friday night" autocomplete="off">${btn('setsave', 'Save', 'red')}${btn('close', 'Cancel', '', 'setname')}</div>`); $('setnm').focus(); },
  setsave() { const name = F7.tidy($('setnm').value); if (!name) return toast('Give it a name first.'); const same = Object.entries(Store.all('setups')).find(([, x]) => !x.gone && F7.norm(x.name) === F7.norm(name)); Store.put('setups/' + (same?.[0] || F7.uid('s')), { name, kind: su.kind, goal: $('sgoal') ? +$('sgoal').value || 0 : 0, players: su.list.map(p => ({ id: p.id, name: nm(p), ...(p.guest ? { guest: true } : {}) })), hr: su.hr }); shut('setname'); drawSetup(); toast(same ? `Updated ${name}.` : `Saved ${name}.`); },
  setdel(id) { Store.put('setups/' + id, { gone: true }); mineList(); }, mine: mineList,
  maker: () => mkNew(), mkedit: mkNew, mkmore() { mkRead(true); mk.btns.push(['', '']); drawMaker(); }, mksave: mkSave,
  mkdel(id) { ask(`Delete ${title(id)}?`, 'Games you already played stay in your history.', [['Delete', 'danger', () => { Store.put('kinds/' + id, { gone: true }); mineList(); }]]); },
  players: managePlayers,
  merge(v) { const all = Store.all('profiles'); ask(`Merge ${all[v].name} into…`, `Pick the name to keep. You'll see what changes first.`, P().active.filter(id => id !== v).sort((a, b) => F7.near(all[b].name, all[v].name) - F7.near(all[a].name, all[v].name) || all[a].name.localeCompare(all[b].name)).map(id => [all[id].name, '', () => mergeAsk(v, id)])); },
  mergeto(v) { const [a, b] = v.split(','), n = id => counts()[id]?.games || 0; n(a) > n(b) ? mergeAsk(b, a) : mergeAsk(a, b); },
  split(id) { Store.put('profiles/' + id, { ...Store.get('profiles/' + id), into: null }); managePlayers(); toast(`${Store.get('profiles/' + id).name} is separate again.`); },
  cups() { shut('menu'); seg = 'cups'; setTab('board'); }, cup(id) { shut('win'); cupShow(id); },
  newcup() { nc = { name: 'Game night', who: (dev.last || []).filter(p => !p.guest && Store.get('profiles/' + p.id)).map(p => P().root(p.id)), plan: [] }; newCup(); },
  ncwho(id) { nc.who = nc.who.includes(id) ? nc.who.filter(x => x !== id) : [...nc.who, id]; newCup(); }, ncgame(k) { if (nc.plan.length < 30) nc.plan.push(k); newCup(); }, ncdrop(i) { nc.plan.splice(i, 1); newCup(); },
  ncsave() { const id = F7.uid('c'), name = F7.tidy($('cupname').value) || 'Game night'; Store.put('cups/' + id, { name, players: nc.who.map(x => ({ id: x, name: Store.get('profiles/' + x).name })), plan: nc.plan, pts: $('cuppts').value ? $('cuppts').value.split(',').map(Number) : [], at: Date.now() }); shut('newcup'); cupShow(id); },
  cupplay(id) { const c = Store.get('cups/' + id), t = cupNext(id), g = G(), k = t.next; if (!k || !F7.isF7(k) && !GAMES.defs[k]) return cupShow(id); const open = () => { shut('cupd'); setup(false); Object.assign(su, { kind: k, goal: goalFor(k), hr: houseFor(k), list: F7.clone(c.players), dealer: c.players[t.games.length % c.players.length].id, cup: id }); if ($('sgoal')) $('sgoal').dataset.k = ''; drawSetup(); }; if (g && g.status === 'live' && F7.anyScore(g) && keeps(g)) return ask('Finish your other game first?', 'You have a game going. It will wait for you in History under Unfinished games.', [['Carry on', 'red', open]]); open(); },
  cupgo(v) { shut('cupd'); openGame(v.split(',')[1]); },
  cupskip(id) { const c = Store.get('cups/' + id), n = cupNext(id).todo[0]?.i; Store.put('cups/' + id, { ...c, plan: c.plan.filter((_, i) => i !== n) }); cupShow(id); },
  cupadd(id) { ask('Add a game', 'It goes at the end.', picked().map(k => [title(k), '', () => { const c = Store.get('cups/' + id); Store.put('cups/' + id, { ...c, plan: [...c.plan, k] }); cupShow(id); }])); },
  cupend(id) { const t = cupNext(id); ask('Finish the tournament?', t.left ? `${plural(t.left, 'game')} won't be played.` : 'The winner is picked from the points so far.', [['Finish it', 'red', () => { Store.put('cups/' + id, { ...Store.get('cups/' + id), end: Date.now() }); cupShow(id); sound('win'); confetti(); }]]); },
  cupdel(id) { ask('Delete this tournament?', 'The games you played in it stay in your history.', [['Delete', 'danger', () => { Store.put('cups/' + id, { gone: true }); shut('cupd'); draw(); }]]); },
  backups: backupList, async backnow() { const ok = await Backups.add(Store.entries(), 'made by you'); await backupList(); toast(ok ? 'Backed up.' : 'The backup didn\'t work. Save a copy to a file instead.'); },
  async restoreb(at) { const b = await Backups.get(+at); if (!b) return toast('That backup can\'t be opened.'); checkImport(JSON.stringify({ app: 'flip7', version: 4, docs: b.docs }), +at); },
  install() { if (installer) { installer.prompt(); installer = null; return shut('menu'); } dlg('inst', `<h2>Install this app</h2><ol class="steps"><li>On an iPhone or iPad, open this page in Safari, tap Share, then Add to Home Screen.</li><li>On Android, open the browser menu, then tap Install app or Add to Home screen.</li><li>On a computer, use Chrome or Edge and click the install button in the address bar.</li></ol><p>After the first visit it opens without internet.</p><div class="stack">${btn('close', 'Close', 'main', 'inst')}</div>`); },
  cloud, whook() { const n = F7.tidy($('whoname').value); if (!n) return $('whoname').focus(); dev.who = n; saveDev(); shut('who'); },
  async letin(v) { const [id, r] = v.split(','); try { await Store.link.allow(id, r); toast(r === 'editor' ? 'They can change scores now.' : 'They can\'t change scores.'); } catch { toast('That didn\'t go through. Check your connection and try again.'); } },
  newrules: newRules, rulesdone: rulesDone, copyrules: copyRules,
  helpers() { shareMode = 'join'; share(); },
  letout() { ask('Stop everyone else from scoring?', dev.autoin || Store.link?.invite ? 'They can still watch. This also turns off letting helpers in without asking.' : 'They can still watch.', [['Stop them', 'danger', async () => { try { if (Store.link.invite) await openDoor(false); dev.autoin = false; saveDev(); if (Store.link.invite) throw 0; if ($('share')) share(); for (const [id, r] of Object.entries(Store.link.members)) if (r === 'editor') await Store.link.allow(id, 'viewer'); } catch { toast('That didn\'t go through. Try again.'); } }]]); },
  // opens a score sheet that was set up somewhere else, and takes along anything that was only saved here
  getgames() {
    const x = linkIn($('havelink').value), say = t => { $('havemsg').textContent = t; };
    if (!x) return say('That isn\'t a link from this app. Copy the Help score link and paste all of it.'); if (x.bad) return say('Part of that link is missing. Copy it again.');
    if (x.watch) return say('That\'s a link for watching only. Copy the Help score link instead.');
    if (dev.cloud && !dev.cloud.watch && dev.cloud.code === x.link.code) return say('You already have that score sheet open.');
    const n = Object.values(Store.all('games')).filter(g => !g.gone && !g.x).length, go = () => {
      if (!dev.cloud?.watch && !Store.addTo(x.link.code)) return ask('Not enough room', 'This device is too full, so nothing was changed. Empty Recently deleted, then try again.', [], 'OK');
      if (dev.cloud && !dev.cloud.watch) dev.mine = dev.cloud; dev.cloud = x.link; dev.cur = ''; saveDev(); location.reload();
    };
    n && !dev.cloud?.watch ? ask('Open your other games here?', `The ${plural(n, 'game')} on this device ${n === 1 ? 'is' : 'are'} added to them. Games in both places show up once.`, [['Open them', 'red', go]]) : go();
  },
  sync() {
    const pasted = linkIn($('fbconf').value); if (pasted) { $('havelink').value = $('fbconf').value; return ACT.getgames(); }
    const t = $('fbconf').value, u = okUrl(t.match(/databaseURL["']?\s*:\s*["'](https?:\/\/[^\s"',]+)/)?.[1] || t.match(/https?:\/\/[^\s"',]*(?:firebaseio\.com|firebasedatabase\.app)/)?.[0] || ''), key = t.match(/apiKey["']?\s*:\s*["']([\w-]+)["']/)?.[1] || t.match(/AIza[\w-]{20,}/)?.[0], say = x => { $('fbmsg').textContent = x; };
    if (!u) return say('There\'s no databaseURL in that. In Firebase, create the Realtime Database first, then copy the config again.'); if (!key) return say('There\'s no apiKey in that. Copy the whole firebaseConfig block.');
    const code = newCode(); if (!Store.copyTo(code)) return say('There isn\'t enough room on this device to turn on sync, so nothing was changed. Save a copy to a file, then empty Recently deleted and try again.'); dev.cloud = { url: u, code, key, watch: false, create: true }; saveDev(); location.reload();
  },
  freshlink() { ask('Make new links?', 'Your scores move to a new private address. Every link you shared stops getting updates, and everyone needs a new one.', [['Make new links', 'red', () => { const code = newCode(); if (!Store.copyTo(code)) return ask('Not enough room', 'This device is too full to make new links, so nothing was changed. Empty Recently deleted, then try again.', [], 'OK'); dev.cloud = { ...dev.cloud, code, create: true }; saveDev(); location.reload(); }]]); }
});
// A shaky or impatient double tap counts once. Buttons that move the game along ignore a second tap right after the first, and
// so does a pop-up that has only just opened under the finger. Cards, dice and point buttons still take every tap.
// Yahtzee: fills in an empty box, then picks up whoever goes next, as one step that Undo takes back
function yput(fn) { edit2(fn, null, null, g => { const s = GAMES.step(g); if (s.k === 'next') g.p = s.p; }); topPad(); }
const ONCE = new Set(['penset', 'ownadd', 'next', 'go', 'again', 'answer', 'finish', 'gotit', 'yset', 'ybox', 'adddice', 'addp', 'cupplay', 'cupskip', 'ncsave', 'setsave', 'mksave', 'keepset', 'restore', 'putback', 'fixit', 'deal', 'roll', 'rollskip']);
let tapped = { at: -1e9 }, popped = -1e9;
const repeat = (a, ev) => { const t = performance.now(), again = t - slid < 350 && Math.hypot(ev.clientX - tapped.x, ev.clientY - tapped.y) < 60 || ONCE.has(a) && (tapped.a === a && t - tapped.at < 350 || t - popped < 250); if (!again) tapped = { a, at: t, x: ev.clientX, y: ev.clientY }; return again; };
document.addEventListener('click', ev => { const b = ev.target.closest('[data-act]'); if (!b || b.disabled || ev.isTrusted && repeat(b.dataset.act, ev)) return; ACT[b.dataset.act]?.(b.dataset.v, b); if (b.isConnected && b.getAttribute('aria-pressed') === 'true' && b.matches('.nums button,.mods button')) MOVE.turn(b); });
// the TV's buttons step aside when nobody is touching it
let idle; const stir = () => { $('tv').classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => $('tv').classList.add('idle'), 4000); };
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, stir, { passive: true }); stir();
// a typed score, from the pad or from quick scoring (then `pid` and `text` are given)
const RAW = (g, e) => !!e?.hc || g.kind === 'rummikub' || g.kind === 'skyjo' && GAMES.rule(F7.def(g), 'ender');      // typed as what is left on the table; the score is worked out from it
function typeIn(text, pid) {
  const v = digits(text), g = G(), o = F7.def(g), id = pid || g.p, note = $('tmsg'); if (v === '-') return; remember(id);
  const bad = v === '' ? null : o ? GAMES.check(o, v) : F7.checkTyped(v, g.hr), key = 'typed' + id; hint = '';
  const say = () => { if (note) { note.hidden = !bad; note.textContent = bad?.msg || ''; } };
  if (bad?.bad) {                                    // back to the score from before this number was started
    const was = before.e; if (JSON.stringify(g.rounds[g.r].e[id] || null) !== JSON.stringify(was)) act(g => { if (pid) g.p = pid; const R = g.rounds[g.r].e; if (was) R[id] = F7.clone(was); else delete R[id]; if (o?.one) for (const p of g.players) if (p.id !== id) delete R[p.id]; if (F7.def(g)) GAMES.fix(g); }, key);
    typedMsg = bad; draw(); say(); $('typed')?.setAttribute('aria-invalid', 'true'); return;
  }
  $('typed')?.removeAttribute('aria-invalid');
  if (o) edit2((e, g) => { delete e.a; delete e.z; e.b = false; e.t = v === '' ? null : +v; if (RAW(g, e)) { if (v === '') delete e.q; else e.q = +v; } }, key, pid);
  else act(g => { if (pid) g.p = pid; const R = g.rounds[g.r].e, f = Object.fromEntries(F7.special(R[id]).map(k => [k, true])); if (R[id]?.by && Object.keys(f).length) f.by = R[id].by; if (R[id]?.st) f.st = true; const m = F7.murderer(g.rounds[g.r]) && R[id]?.m.length ? R[id].m : []; if (v === '' && !Object.keys(f).length && !m.length) delete R[id]; else R[id] = { ...F7.empty(), m, t: v === '' ? null : +v, ...f }; }, key);
  typedMsg = bad; draw(); say();
}
document.addEventListener('input', ev => { if (ev.target.id === 'typed') typeIn(ev.target.value); });
document.addEventListener('pointerdown', ev => { if (ev.target.closest?.('.numpad')) ev.preventDefault(); });   // keeps the number being typed in focus
// typing over a score replaces it, so the old number is selected first
document.addEventListener('focusin', ev => { if (ev.target.id === 'typed' || ev.target.id === 'sgoal') { const el = ev.target, v = el.value; el.select(); setTimeout(() => { if (document.activeElement === el && el.value === v) el.select(); }); } });
document.addEventListener('focusout', ev => { if (ev.target.id === 'typed') lastKey = null; });
document.addEventListener('keydown', ev => {
  // arrow keys move between tabs, as screen reader and keyboard users expect
  const tb = ev.target.closest?.('[role=tablist] [role=tab]'), by = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[ev.key];
  if (tb && by) { ev.preventDefault(); const L = [...tb.parentElement.querySelectorAll('[role=tab]')], i = L.indexOf(tb), n = L[Math.abs(by) > 1 ? by < 0 ? 0 : L.length - 1 : (i + by + L.length) % L.length], q = `[data-act="${n.dataset.act}"][data-v="${n.dataset.v}"]`; n.click(); document.querySelector(`[role=tablist] ${q}`)?.focus(); return; }
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.target.id === 'qtext') { ev.preventDefault(); askRule(); return; }
  // quick scoring with a keyboard: type the number, press Enter for the next person
  { const g = tab === 'game' && mode === 'play' && !topBox() && G(); if (g && g.status === 'live' && keeps(g) && quick(g) && !asksWinner(g) && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) {
    const k = /^\d$/.test(ev.key) ? ev.key : ev.key === 'Backspace' ? 'back' : ev.key === '-' && F7.def(g)?.neg ? 'neg' : ''; if (k) { ev.preventDefault(); return ACT.qkey(k); }
    if (ev.key === 'Enter' && !ev.repeat && (ev.target === document.body || ev.target.closest?.('.tile,.numpad'))) { ev.preventDefault(); if (!$('next')?.disabled) ACT.next(); return; } } }
  if (ev.key === 'Enter' && !ev.isComposing) { if (ev.target.id === 'typed') { ev.preventDefault(); ACT.next(); } if (ev.target.id === 'addname') { ev.preventDefault(); ACT.addp(); } if (ev.target.dataset?.hrnew) { ev.preventDefault(); ACT.ownadd('', ev.target); } }
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z' && ev.target.tagName !== 'INPUT') { ev.preventDefault(); ev.shiftKey ? ACT.redo() : ACT.undo(); }
});
document.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset;
  if (d.vset) { vset[d.vset] = t.value; draw(); }
  if (d.who) { who = t.value; draw(); } if (d.span) { span = t.value === 'all' ? '' : t.value; draw(); }
  if (d.level) { dev.level = +t.value; saveDev(); draw(); }
  if (d.vkind) { vk = t.value; every = false; draw(); }
  if (d.lately) { every = !t.value; if (t.value) vk = t.value; draw(); }
  if (t.id === 'sortby') { sortBy = t.value; draw(); }
  if (t.id?.startsWith('h-')) { hist = { ...hist, [t.id.slice(2)]: t.value, n: 30 }; draw(); }
  if (d.review) { if (t.value === 'auto') delete dev.review; else dev.review = t.value === 'all'; saveDev(); }
  if (d.set === 'bin') { Store.put('settings/main', { ...Store.get('settings/main'), bin: t.checked ? 200 : 0 }); sweep(); draw(); }
  else if (d.set) { dev[d.set] = t.checked; saveDev(); unlock(); draw(); }
  if (d.rule) { const o = GAMES.options(t.closest('#setup') ? su.kind : kindOf(G())).find(x => x.k === d.rule), v = o.n ? Math.round(+String(t.value).replace('−', '-')) : o.c ? o.c.find(c => String(c[0]) === t.value)?.[0] : t.checked; if (o.n && !(t.value !== '' && v >= o.n[0] && v <= o.n[1])) { toast(`${o.t} needs to be a whole number from ${num(o.n[0])} to ${num(o.n[1])}.`); t.value = (t.closest('#setup') ? su.hr : nowRules(G()))[o.k] ?? o.v; return; } reRule(t, (hr, k) => { hrOpen.add(k + o.k); if (v === o.v && o.start === undefined) delete hr[o.k]; else hr[o.k] = v; }); }
  if (d.autoin) openDoor(t.checked);
  if (d.high) ACT.kind(t.checked ? 'stakes' : 'farkle');
  if (d.hron) reRule(t, (hr, k) => { const o = GAMES.options(k).find(x => x.k === d.hron); if (typeof o.v === 'boolean') { if (t.checked === o.v) delete hr[o.k]; else hr[o.k] = t.checked; } else if (t.checked) { hrOpen.add(k + o.k); if (o.start) hr[o.k] = o.start; } else { hrOpen.delete(k + o.k); if (o.start !== undefined) hr[o.k] = o.v; else delete hr[o.k]; } });
  if (d.hrown) reRule(t, (hr, k) => { hr.own = (hr.own || []).filter(x => x !== d.hrown); if (t.checked) hr.own.push(d.hrown); dev.ownrules = { ...dev.ownrules, [k]: [...new Set([...(dev.ownrules?.[k] || []), d.hrown])] }; saveDev(); });
  if (d.hrall) reRule(t, (hr, k) => { const was = dev.hrkeep?.[k]; if (t.checked) { const { open, ...old } = was || {}; dev.hrkeep = { ...dev.hrkeep }; delete dev.hrkeep[k]; for (const x of Object.keys(hr)) if (x !== 'open') delete hr[x]; Object.assign(hr, old); } else { dev.hrkeep = { ...dev.hrkeep, [k]: F7.clone(hr) }; const p = GAMES.plain(k, hr); for (const x of Object.keys(hr)) delete hr[x]; Object.assign(hr, p); } saveDev(); });
  if (t.id === 'rulegame') { asking?.abort(); howTo(t.value); }
  if (d.mk) mkRead();
  if (d.dealer) { su.dealer = d.dealer; drawSetup(); }
  if (t.id === 'isguest') su.guest = t.checked;
  if (t.id === 'ifile' && t.files[0]) checkImport(await t.files[0].text());
  if (d.rename != null && F7.tidy(t.value)) {        // a "Player 1" seat gets a real person
    const p = su.list[d.rename], name = F7.tidy(t.value);
    if (su.list.some(x => x !== p && F7.norm(nm(x)) === F7.norm(name))) return toast(`${name} is already in the list.`);
    const id = profile(name); if (su.edit) su.list[d.rename] = { ...p, name, guest: true }; else su.list[d.rename] = { id, name };
    if (su.edit) act(g => { for (const r of g.rounds) { if (r.e[p.id]) { r.e[id] = r.e[p.id]; delete r.e[p.id]; } if (r.d === p.id) r.d = id; } if (g.p === p.id) g.p = id; g.players = g.players.map(x => x.id === p.id ? { id, name } : x); g.who = { ...g.who, [id]: [Date.now(), 0, p.id] }; }), su.list[d.rename] = { id, name };
    if (su.dealer === p.id) su.dealer = id; drawSetup();
  }
  if (d.name) {
    const name = F7.tidy(t.value), x = Store.get('profiles/' + d.name), other = P().find(name); if (!name) { t.value = x.name; return; }
    if (other && other !== d.name) { t.value = x.name; return ask(`${name} already exists`, `Are they the same person? Merging moves ${x.name}'s games to ${name}. You can split them again later.`, [['Merge them', 'red', () => merge(d.name, other)]]); }
    Store.put('profiles/' + d.name, { ...x, name, aka: [...x.aka, F7.norm(x.name)] }); toast(`Renamed ${x.name} to ${name}.`);
  }
});

// ---- following the live game ----
let told = '';
function follow() {
  const now = Store.get('settings/now')?.gid, g = G(); if (!now || now === dev.cur || !Store.get('games/' + now)) return;
  const to = Store.get('games/' + now); if (to.gone || to.x) return;
  if (mode === 'play' && !Store.ro && g && g.status === 'live' && g.keeper === dev.id) return;
  // somebody helping with a game that is still going stays in it, and is offered the new one
  if (mode === 'play' && !Store.ro && team() && g && g.status === 'live' && booted) { if (told !== now) { told = now; toast(`${title(kindOf(to))} was started on another phone.`, 'Go there', () => { dev.cur = now; saveDev(); shut('win'); draw(); }); } return; }
  dev.cur = now; saveDev(); shut('win');
}
let queued = false; const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
Store.on((path, prev, from, more) => {
  if (from === 'synced') { booted = true; adopt(); sweep(); fairStart(); const g = G(); if (g && keeps(g) && g.keeper && !Store.get('settings/now')?.gid) point(g.id); }
  if (from !== 'here') follow();
  if (path === 'games/' + dev.cur) { react(prev, Store.get(path), from); clash(prev, Store.get(path), from, more); }
  if (from === 'state') { const r = Store.link?.role; if (r && dev.cloud && dev.cloud.role !== r) { dev.cloud.role = r; saveDev(); } knock(); }   // remembered, so the owner can score offline too
  from === 'here' ? draw() : later();
});
addEventListener('hashchange', () => { const c = dev.cloud?.code; readHash(); if (dev.cloud?.code !== c) return location.reload(); follow(); draw(); });
addEventListener('resize', () => { if (mode === 'tv') draw(); });
const awake = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', awake); awake();

// the fairer night points count from one day for everybody. It is saved once, on its own, and the earliest date wins
const fairStart = () => { if (!Store.ro && !Store.get('settings/fair')) Store.put('settings/fair', { from: Date.now() }); };
setTimeout(() => { if (!Store.ro) Backups.daily(Store.entries()); }, 6000);
// a copy outside this device is the only thing that survives a lost phone, so say so once in a while
setTimeout(() => { if (Store.ro || mode !== 'play' || sums().length < 5 || G()?.status === 'live' && F7.anyScore(G())) return; const t = Math.max(dev.filed || 0, dev.nagged || 0); if (Date.now() - t < 30 * 864e5) return; dev.nagged = Date.now(); saveDev(); toast(dev.filed ? 'It\'s been a month since you saved a copy to a file.' : 'Your scores have never been saved to a file.', 'Save one', exportData); }, 9000);
migrate(); adopt(); saveDev(); follow(); if (!inClaude && !dev.cloud) { sweep(); fairStart(); } draw();
if (asklink) { const l = asklink; asklink = null; ask('Follow somebody else\'s scoreboard?', 'This device keeps your own scores online. Opening this link switches it to theirs. Your scores stay saved online and on this device, and turning sync on again brings them back.', [['Switch to theirs', 'red', () => { dev.mine = dev.cloud; dev.cloud = l; dev.cur = ''; saveDev(); location.reload(); }]], 'Stay with mine'); }
if (inClaude) (async () => {
  try {
    const [db, user] = await Promise.all([claude.use('db'), Promise.race([claude.use('user'), new Promise(r => setTimeout(r, 5000))])]);
    if (db) Store.connect(claudeCloud(db), (await user?.can('data.write')) === false);
  } catch {}
  setTimeout(() => { booted = true; if (!Store.cloud) fairStart(); draw(); }, db0());
})();
else {
  if (dev.cloud) linkUp();
  if (dev.resync) { delete dev.resync; saveDev(); setTimeout(() => ask('Cloud sync was made safer', 'It now needs sign-in, so a shared link can\'t be used to change your scores. Your scores are all still on this device. Set sync up again to reconnect your other devices.', [['Set it up', 'red', cloud]], 'Later'), 400); }
  navigator.storage?.persist?.().catch(() => {});
  if (/^https?:$/.test(location.protocol)) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; const i = document.createElement('link'); i.rel = 'apple-touch-icon'; i.href = 'icon-180.png'; document.head.append(l, i); navigator.serviceWorker?.register('sw.js').catch(() => {}); }
}
function db0() { return Store.cloud ? 8000 : 0; }
