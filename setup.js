'use strict';
// Boxes that open over the page: starting a game, house rules, making your own game, the menu and sharing.
// ---- dialogs ----
// Pop-ups come up from the bottom on a phone. Each has an X at the top that stays in reach, so a plain Close button at the
// end isn't needed as well. Questions ('ask') keep their Cancel, because there it's one of the answers.
function dlg(id, html, onClose) {
  let d = $(id); if (!d) { d = document.createElement('dialog'); d.id = id; document.body.append(d); d.addEventListener('close', () => { if (d.open) return;   /* it was opened again before the browser got round to saying it closed */ d.done?.(); d.done = null; MOVE.leave(d); }); }
  if (!['ask', 'win', 'nightd'].includes(id)) html = `<button class="x icon" data-act="close" data-v="${id}" aria-label="Close">${I.x}</button>` + html.replace(new RegExp(`<button class="(main)?" data-act="close" data-v="${id}" >(Close|Cancel)</button>`), '').replace(/<div class="stack"><\/div>/g, '');
  if (!d.open) popped = performance.now();
  d.done = onClose || d.done; const y = d.scrollTop; put(d, html); d.scrollTop = y; if (!d.open) { d.tabIndex = -1; d.showModal(); hold(); d.focus({ preventScroll: true }); d.scrollTop = 0; } return d;
}
const shut = id => $(id)?.close();
// the phone's Back button closes the box that is open instead of leaving the app
let stacked = false; const topBox = () => [...document.querySelectorAll('dialog[open]')].at(-1);
const hold = () => { if (stacked || inClaude) return; stacked = true; try { history.pushState({ box: 1 }, ''); } catch { stacked = false; } };
addEventListener('popstate', () => { if (!stacked) return; stacked = false; const d = topBox(); if (d) { d.close(); if (topBox()) hold(); } });
let askList = [];
function ask(title, text, opts, cancel = 'Cancel') {
  askList = opts; dlg('ask', `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="stack">${opts.map((o, i) => btn('answer', esc(o[0]), o[1], i)).join('')}${btn('close', cancel, '', 'ask')}</div>`);
}
let toastT; function toast(t, label, fn) { clearTimeout(toastT); const el = $('toast'); el.innerHTML = `<span>${esc(t)}</span>${label ? `<button>${esc(label)}</button>` : ''}`; if (label) el.lastChild.onclick = () => { el.hidden = true; fn(); }; el.hidden = false; try { el.hidePopover?.(); el.showPopover?.(); } catch {} toastT = setTimeout(() => { el.hidden = true; }, 7000); }

// everyone's place, each with a bar in their own color. rows: {name, sub, t, rank, won, h, part}
const places = rows => `<ol class="stand">${rows.map(x => `<li class="${x.won ? 'w' : ''}" style="${pc(x.h)};--w:${Math.round(Math.min(1, Math.max(0, x.part || 0)) * 100)}%"><span>${x.rank}</span><b>${esc(x.name)}${x.sub ? `<small>${x.sub}</small>` : ''}</b><span class="big">${neat(x.t)}</span></li>`).join('')}</ol>`;
const share01 = (t, all, low) => { const hi = Math.max(1, ...all), lo = Math.min(0, ...all); return low ? 1 - (t - lo) / (hi - lo || 1) * .85 : (t - lo) / (hi - lo || 1); };
// one line for a personal best or a winning streak, and up to two for achievements when they're turned on
function cheer(id) {
  const c = PERSONAL.cheers(sums(), id).map(x => `<li style="${pc(hueOf(x.key))}">${x.k === 'best' ? `<b>${esc(x.name)}'s best ever!</b> ${num(x.v)}, was ${num(x.was)}` : `<b>${esc(x.name)}:</b> ${x.v} wins in a row!`}</li>`), A = dev.ach ? earned(id) : [];
  return c.length || A.length ? `<ul class="cheers">${c.join('')}${A.slice(0, 2).map(x => `<li class="ach" style="${pc(hueOf(x.key))}"><b>${esc(x.name)}: ${x.t}</b> ${esc(x.say)}</li>`).join('')}${A.length > 2 ? `<li>${btn('achmore', `${A.length - 2} more`, 'link', id)}</li>` : ''}</ul>` : '';
}
const earned = id => { const s = sums().find(x => x.id === id); return !s ? [] : s.scores.filter(x => !x.guest).flatMap(x => PERSONAL.achievements(sums(), x.key, title).filter(q => q.id === id).map(q => ({ ...q, key: x.key, name: x.name }))); };
function winner(g, fresh) {
  const w = g.players.find(p => p.id === g.winner), k = kindOf(g), d = F7.def(g); if (!w && !d) return;
  const L = d ? GAMES.standing(g).filter(x => GAMES.sides(g).includes(x.p)).map(x => ({ p: x.p, t: x.s, rank: x.rank, ph: x.ph })) : F7.rank(g.players.map(p => ({ p, t: F7.total(g, p.id) })).sort((a, b) => b.t - a.t), x => x.t), h = highest(k, setOf(g)), wins = tally(g), H = d?.low ? 'best' : 'high', C = hues(g.players), all = L.map(x => x.t);
  const rec = h && h.gid === g.id && fresh ? `New ${H} score!` : h ? `${H === 'best' ? 'Best' : 'High'} score: ${num(h.s)} by ${esc(h.name)}` : '';
  const rows = L.map(x => ({ name: pals(g, x.p), t: x.t, rank: d?.teams && x.rank > 1 ? 2 : x.rank, won: x.p === w || d?.teams && x.rank === 1, h: C[x.p.id], part: share01(x.t, all, d?.low), sub: [d?.teams ? x.rank === 1 ? 'Bid it and made it' : '' : wins[P().who(x.p).key] ? plural(wins[P().who(x.p).key], 'win') : '', x.ph ? x.ph > 10 ? 'finished all 10' : 'on Phase ' + x.ph : ''].filter(Boolean).join(', ') }));
  dlg('win', `<div class="hero" style="${w ? pc(C[w.id]) : ''}"><div class="rays"></div>${w ? `<span class="crown">${I.crown}</span>` : ''}<h2>${headline(g)}</h2><p>${result(g)}</p>${rec ? `<p class="recline ${h.gid === g.id && fresh ? 'new' : ''}">${rec}</p>` : ''}</div>${fresh ? cheer(g.id) : ''}${places(rows)}${(n => n && n.games.length > 1 ? btn('night', `<b>${n.leaders.length > 1 ? 'Tied for the lead' : 'In the lead'} tonight:</b> ${esc(names(n.leaders))} with ${plural(n.leaders[0].pts, 'point')}`, 'tonight', n.id) : '')(tonight())}<div class="stack end">${keeps(g) ? (g.cup && cupNext(g.cup) ? btn('cup', 'Back to the tournament', 'red', g.cup) : '') + btn('again', 'Play again', g.cup && cupNext(g.cup) ? '' : 'red') + `<div class="row">${btn('reopen', 'Fix a score', 'quiet grow', g.id)}${btn('close', 'Close', 'quiet grow', 'win')}</div>` : btn('close', 'Close', 'quiet', 'win')}</div>`).classList.toggle('fresh', !!fresh);
}

// choosing players: for a new game, or to change the one being played
let su = null;
const goalFor = k => dev.goals?.[k] || (k === 'flip7' ? dev.goal || 200 : F7.isF7(k) ? 200 : GAMES.defs[k].goal || 0);
function setup(edit) {
  const g = G(), from = g?.players || dev.last || [];
  const kind = edit ? kindOf(g) : g ? kindOf(g) : KINDS().includes(dev.kind) ? dev.kind : 'flip7';
  su = { edit, kind, goal: edit ? g.goal : goalFor(kind), guest: false, pick: false, hr: edit ? nowRules(g) : houseFor(kind), cup: '', list: F7.clone(from).filter(p => edit || !p.guest || !F7.placeholder(p.name)), dealer: edit ? g.rounds[g.r].d : g ? nextDealer(g) : '' };
  drawSetup();
}
// what the folded options are set to, in a few words
const optSay = goal => { const D = GAMES.defs[su.kind], n = num(goal || su.goal), L = GAMES.changed(su.kind, su.hr); return [!D || D.goal ? su.kind === 'golf' ? n + ' holes' : D?.span ? n + ' rounds' : D?.low ? 'ends at ' + n : 'first to ' + n : '', L ? plural(L, 'house rule') : ''].filter(Boolean).join(', '); };
function drawSetup() {
  const all = Store.all('profiles'), inn = new Set(su.list.map(p => P().root(p.id))), n = id => counts()[id]?.games || 0, D = GAMES.defs[su.kind], T = D?.teams, lock = T && su.edit, deals = !D || D.deals, hasGoal = !D || D.goal;
  const rest = P().active.filter(id => !all[id].hide && !inn.has(id)).sort((a, b) => n(b) - n(a) || all[a].name.localeCompare(all[b].name));
  if (!su.list.some(p => p.id === su.dealer)) su.dealer = su.list[0]?.id || '';
  const SH = hues(su.list), typed = $('addname')?.value || '', goal = $('sgoal')?.dataset.k === su.kind ? $('sgoal').value : null;
  const turns = su.kind !== 'catan' && su.kind !== 'tickets', first = deals ? su.edit ? 'Deals this round' : 'Deals first' : 'Goes first';
  const opts = det('opts', `Options<small>${esc(optSay(goal))}</small>`, `${hasGoal ? `<label class="muted">${su.kind === 'golf' ? 'Holes to play' : D?.span ? `Rounds to play. The ${D.low ? 'lowest' : 'highest'} score wins.` : D?.low ? 'The game ends when someone reaches this. The lowest score wins.' : 'Points to win'}<input id="sgoal" data-k="${su.kind}" type="number" inputmode="numeric"></label>` : `<p class="muted">${{ crowns: 'Plays 11 rounds. The lowest score wins.', phase10: 'First to finish all 10 phases wins. The lowest score breaks a tie.', yahtzee: 'Fill all 13 boxes. The highest score wins.', tickets: 'Add everything up at the end, or as you play. The highest score wins.' }[su.kind] || `Play as long as you like, then tap Finish game. The ${D.low ? 'lowest' : 'highest'} score wins.`}</p>`}
${ruleForm()}${su.edit || !su.list.length ? '' : btn('keepset', 'Save this setup for next time', 'link')}`);
  dlg('setup', `<h2>${su.edit ? 'Edit players' : 'New game'}</h2>${su.edit ? '' : gamePick()}${su.pick ? '' : `<div class="row seathead"><p class="grow">${su.list.length ? 'In the order you sit.' + (turns ? ` Tap a circle for who ${deals ? 'deals' : 'goes'} first.` : '') : 'Add everyone who is playing.'}</p>${turns && su.list.length > 1 && !su.edit ? btn('pickfor', 'Pick for us', 'link') : ''}</div>
<ul id="seats">${su.list.map((p, i) => `<li><input type="radio" name="dl" data-dealer="${esc(p.id)}" ${p.id === su.dealer ? 'checked' : ''} aria-label="${esc(nm(p))} ${deals ? 'deals' : 'goes first'}" ${su.kind === 'catan' || su.kind === 'tickets' ? 'hidden' : ''}>${p.guest && F7.placeholder(p.name) ? `<input class="grow" data-rename="${i}" aria-label="Name" placeholder="${esc(p.name)}" maxlength="20" autocomplete="off">` : `<span class="nm">${dot('', SH[p.id])}${esc(nm(p))}${p.guest ? ' (guest)' : ''}${turns && p.id === su.dealer ? `<small>${first}</small>` : ''}</span>`}${T ? `<small class="side">Team ${i % 2 + 1}</small>` : ''}${lock ? '' : btn('seat', I.up, 'icon', i + ',-1', `aria-label="Move ${esc(nm(p))} up" ${i ? '' : 'disabled'}`) + btn('seat', I.down, 'icon', i + ',1', `aria-label="Move ${esc(nm(p))} down" ${i < su.list.length - 1 ? '' : 'disabled'}`) + btn('unseat', I.x, 'icon', i, `aria-label="Remove ${esc(nm(p))}"`)}</li>`).join('')}</ul>
${T ? `<p class="muted">${su.list.length === 4 ? `Partners sit across from each other: <b>${esc(nm(su.list[0]))} & ${esc(nm(su.list[2]))}</b> against <b>${esc(nm(su.list[1]))} & ${esc(nm(su.list[3]))}</b>.` : `Setback needs 4 players. You have ${su.list.length}.`} Your team has to win the bid and make it to go out.</p>` : ''}
${lock ? '' : `${rest.length ? `<h3>Saved players</h3><div class="pick">${rest.map(id => btn('sit', '+ ' + esc(all[id].name), '', id)).join('')}</div>` : ''}
<h3>Add someone new</h3><div class="row" style="margin-top:8px"><input id="addname" maxlength="20" placeholder="Name" aria-label="Name" autocomplete="off" autocapitalize="words" enterkeyhint="done">${btn('addp', 'Add', 'main')}</div><label class="set"><span>Guest, don't save this player</span><input type="checkbox" role="switch" id="isguest" ${su.guest ? 'checked' : ''}></label>`}
${!su.edit && GAMES.rolls(su.kind) ? `<label class="set"><span>High stakes<small>You can roll the dice the last player left, and add their points to yours.</small></span><input type="checkbox" role="switch" data-high="1" ${su.kind === 'stakes' ? 'checked' : ''}></label>` : ''}${opts}<div class="stack end">${btn('go', su.edit ? 'Save changes' : 'Start game', 'red')}${btn('close', 'Cancel', '', 'setup')}</div>`}`);
  if ($('addname')) $('addname').value = typed; if ($('sgoal')) $('sgoal').value = goal || su.goal;
}
function seat(name, guest, then) {
  name = F7.tidy(name); if (!name) return;
  if (su.list.some(p => F7.norm(nm(p)) === F7.norm(name))) return toast(`${name} is already in the list.`);
  const add = p => { su.list.push(p); if ($('addname')) $('addname').value = ''; su.guest = false; if ($('isguest')) $('isguest').checked = false; drawSetup(); then ? then() : $('addname').focus(); };
  if (guest) return add({ id: F7.uid('g'), name, guest: true });
  const have = P().find(name), like = !have && similar(name), all = Store.all('profiles');
  const mk = () => { const id = profile(name); add({ id, name: Store.get('profiles/' + id).name }); };
  if (!like || su.list.some(p => p.id === like)) return mk();
  ask(`Is that ${all[like].name}?`, `You already have a player called ${all[like].name}. Using the same player keeps their stats together.`, [[`Yes, use ${all[like].name}`, 'red', () => add({ id: like, name: all[like].name })], [`No, add ${name} as someone new`, '', mk]]);
}
function applySetup() {
  const D = GAMES.defs[su.kind], [lo, hi] = D ? D.range || [0, 0] : [10, 2000], goal = $('sgoal') ? Math.round(+$('sgoal').value) : 0; if (!(goal >= lo && goal <= hi)) return toast(`${D?.span ? su.kind === 'golf' ? 'Holes' : 'Rounds' : 'Points to win'} needs to be from ${num(lo)} to ${num(hi)}.`);
  if (F7.norm($('addname')?.value)) return seat($('addname').value, su.guest, applySetup);      // a name still in the box is playing too
  if (!su.list.length) { toast('Add somebody first.'); return $('addname')?.focus(); }
  if (D?.teams && su.list.length !== 4) return toast(`${D.name} needs 4 players. You have ${su.list.length}.`);
  const list = su.list.map(p => ({ id: p.id, name: nm(p), ...(p.guest ? { guest: true } : {}) })), dealer = su.dealer;
  dev.last = list; saveDev();
  const hr = GAMES.cleanRules(su.kind, su.hr);
  if (!su.edit) { const { end, drop, kind, cup } = su; keepRules(kind, hr); shut('setup'); if (drop) { const g = G(); if (g) Store.put('games/' + g.id, { ...g, x: true }); } else if (end) endGame(); const spec = /^x-/.test(kind) ? Store.get('kinds/' + kind)?.spec : null; return startGame(list, goal, dealer, kind, { hr, spec, cup }); }
  const g = G(), out = g.players.filter(p => !list.some(x => x.id === p.id) && g.rounds.some(r => F7.has(r.e[p.id])));
  const was = JSON.stringify([g.hr || null, g.rounds.map(r => r.pen)]), save = () => { act(g => {
    if (g.kind === 'catan') for (const p of list) g.rounds[0].e[p.id] ??= GAMES.START();
    if (!F7.def(g)?.solo && !F7.def(g)?.teams) for (const p of list) if (!g.players.some(x => x.id === p.id)) g.rounds.forEach((r, i) => { if (i < g.rounds.length - 1 && !r.e[p.id]) r.e[p.id] = { ...F7.empty(), t: 0 }; }); // rounds they missed count as 0
    g.players = list; g.goal = goal; GAMES.adopt(g, hr); g.rounds[g.r].d = dealer; if (F7.def(g) && !F7.def(g).deals) for (const r of g.rounds) r.d = dealer;
    for (const r of g.rounds) if (!list.some(p => p.id === r.d)) r.d = list[0].id;
    for (let i = g.r + 1; i < g.rounds.length; i++) g.rounds[i].d = F7.def(g) && !F7.def(g).deals ? dealer : F7.after(g, g.rounds[i - 1].d);
    if (!list.some(p => p.id === g.p)) g.p = list[0].id;
    if (JSON.stringify([g.hr || null, g.rounds.map(r => r.pen)]) !== was) { const c = F7.cleanDoc('games/' + g.id, g); if (c) g.rounds = c.rounds; }          // work every score out again with the new rules
  }); shut('setup'); };
  out.length ? ask(`Remove ${out.map(nm).join(' and ')}?`, 'Their scores leave this game. Undo brings them back.', [['Remove', 'danger', save]]) : save();
}

function menu() {
  const can = !Store.ro, tick = (k, t, on, small) => `<label class="set"><span>${t}${small ? `<small>${small}</small>` : ''}</span><input type="checkbox" role="switch" data-set="${k}" ${on ? 'checked' : ''}></label>`, go = (a, i, t, v) => btn(a, `${I[i]}<span class="grow">${t}</span>${I.go}`, '', v), group = (h, x) => `${h ? `<h3>${h}</h3>` : ''}<div class="rows">${x}</div>`;
  dlg('menu', `<h2>Menu</h2>${group('', go('share', 'share', 'Share the live scoreboard') + (can && !inClaude ? go('helpers', 'people', 'Let people help score') : '') + go('tv', 'tv', 'TV scoreboard') + go('how', 'book', 'Rules and questions', G() ? kindOf(G()) : VK()))}
${can ? group('', go('players', 'people', 'Manage players') + go('cups', 'cup', 'Tournaments') + go('mine', 'cards', 'My games and saved setups')) : ''}
${group('Scoring', tick('quick', 'Quick scoring', dev.quick, 'One number for each person, on a number pad.') + `<label class="set stackd"><span>Check scores before a new round</span><select data-review="1" aria-label="Check scores before a new round">${[['auto', 'If something looks off'], ['all', 'Every round'], ['off', 'Never']].map(([v, t]) => `<option value="${v}" ${v === (dev.review == null ? 'auto' : dev.review ? 'all' : 'off') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` + (can ? tick('bin', 'Remove low-scoring games', binMin() > 0, 'Moves Flip 7 games where nobody reached 200, and unfinished games, to Recently deleted.') : ''))}
${group('My numbers', `<label class="set stackd"><span>How much to show</span><select data-level="1" aria-label="How much to show">${[1, 2, 3].map(n => `<option value="${n}" ${n === (dev.level || 1) ? 'selected' : ''}>${LEVEL[n]}</option>`).join('')}</select></label>` + tick('ach', 'Achievements', dev.ach, 'Things to reach, all about your own games.') + tick('charts', 'Charts', dev.charts, 'One line, for one person at a time.'))}
${group('Sound and movement', tick('sound', 'Sound effects', dev.sound) + tick('anim', 'Animations', dev.anim))}
${group('Your data', (inClaude ? '' : go('cloud', 'cloud', 'Cloud sync')) + (installable() ? go('install', 'phone', 'Install this app') : '') + go('backups', 'box', 'Backups') + go('export', 'save', 'Save a copy to a file') + (can ? go('import', 'open', 'Bring in a file') + go('tally', 'reset', 'Reset win tally') : ''))}
<p class="muted">${esc(net()[2])}</p>${inClaude ? '' : '<p class="muted">Website version 35</p>'}`);
}
let shareMode = 'watch';
function share() {
  const local = !inClaude && !dev.cloud, base = inClaude ? CONFIG.artifact : location.href.split('#')[0], url = inClaude && shareMode !== 'tv' ? base : `${base}#${shareMode}${inClaude ? '' : '~' + b64([dev.cloud?.url, dev.cloud?.code, dev.cloud?.key, ...(shareMode === 'join' && Store.link?.invite ? [Store.link.invite] : [])].join('|'))}`;
  if (local) return dlg('share', `<h2>Share the live scoreboard</h2><p>This copy only saves on this device. Turn on cloud sync so other phones and TVs can follow along.</p><div class="stack">${btn('cloud', 'Set up cloud sync', 'red')}${btn('close', 'Close', '', 'share')}</div>`);
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const modes = [['watch', 'Watch'], ['tv', 'TV'], ...(Store.ro ? [] : [['join', 'Help score']])];
  const who = Store.ro ? '' : `<h3>Who can keep score</h3><div class="seg">${[['0', 'One device'], ['1', 'All editors']].map(([k, t]) => btn('team', t, '', k, `role="tab" aria-selected="${(k === '1') === team()}"`)).join('')}</div><p class="muted">${team() ? 'You and every editor can enter scores at the same time.' : 'One device scores at a time. An editor can take over, but not score alongside you.'} Viewers can never change scores.</p>`;
  dlg('share', `<h2>Share the live scoreboard</h2><div class="seg">${modes.map(([k, t]) => btn('smode', t, '', k, `role="tab" aria-selected="${k === shareMode}"`)).join('')}</div><p>${{ watch: 'Scan to follow the game on another phone or tablet. Viewers can\'t change scores.', tv: 'Open this on the TV or big monitor. It follows the game you score on your phone.', join: inClaude ? 'For people you\'ve invited as editors. Anyone else who opens it can only watch.' : 'They can watch right away. ' + (Store.link?.invite ? 'They can change scores right away too, even when your phone is closed.' : dev.autoin ? 'They can change scores right away too, while this app is open.' : 'Changing scores needs your OK: you\'ll see a message here when they open it.') }[shareMode]}</p>${inClaude ? '' : crew()}<div id="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><p class="url" id="url">${esc(url)}</p>${inClaude ? `<h3>If the code opens Claude but not the score</h3><ol class="tips"><li>Copy the link below and text it to them.</li><li>They hold down on the link and copy it, then paste it into the address bar in Safari or Chrome.</li><li>They sign in to Claude there. A free account works.</li></ol><p class="muted">Claude only shows live scores to people who are signed in.${shareMode === 'join' ? ' To let someone help score, invite them as an editor with the Share button at the top.' : ''}</p>` : ''}${who}<div class="stack">${btn('copy', 'Copy link', 'main', url)}${btn('close', 'Close', '', 'share')}</div>`);
}

// tapping a name anywhere in Stats or the Leaderboard opens that person's own page
function person(key) { if (tab === 'board') { every = false; vk = VK(); } who = key; dev.me = key; saveDev(); part = 'me'; setTab('stats'); scrollTo(0, 0); }
function detail(id) {
  const d = Store.get('games/' + id); if (!d) return; const s = F7.summary(id, d, P()), w = s.scores.find(x => x.key === s.winner), g = s.g;
  dlg('detail', `<h2>${w ? esc(GAMES.defs[s.kind]?.teams ? GAMES.teamup(s.scores).find(x => x.rank === 1).name : w.name) + ' won' : s.done ? 'It\'s a tie' : 'Ended early'}</h2><p>${title(s.kind)}, ${when(s.at)}${GAMES.defs[s.kind]?.solo ? '' : `, ${plural(s.rounds, turnWord(s.kind))}`}${s.goal && !GAMES.defs[s.kind]?.span && !GAMES.defs[s.kind]?.low ? `, first to ${num(s.goal)}` : ''}</p>${places((s.kind === 'flip7' ? F7.rank([...s.scores].sort((a, b) => b.s - a.s), x => x.s) : GAMES.defs[s.kind].teams ? GAMES.teamup(s.scores).map(x => ({ ...x, rank: x.rank > 1 ? 2 : 1, key: x.rank === 1 ? s.winner : '' })) : s.scores).map((x, i, A) => ({ name: x.name, t: x.s, rank: x.rank, won: x.key === s.winner, h: hueOf(x.key) ?? i, part: share01(x.s, A.map(y => y.s), GAMES.defs[s.kind]?.low), sub: x.ph ? x.ph > 10 ? 'Finished all 10' : 'On Phase ' + x.ph : '' })))}
${g ? recovered(g) : ''}${g && F7.def(g) ? board(g, false) + extras(g) : g ? `<div class="scroll" style="padding:0;margin-top:12px"><table><thead><tr><th>Round</th>${g.players.map(p => `<th>${esc(nm(p))}</th>`).join('')}</tr></thead><tbody>${g.rounds.map((r, i) => `<tr><th>${i + 1}</th>${g.players.map(p => `<td class="${r.e[p.id]?.b ? 'b' : ''}">${inRow(r.e[p.id])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${extras(g)}` : '<p class="muted">Round scores weren\'t saved for this older game.</p>'}
<div class="stack">${!Store.ro && mode === 'play' ? (g ? btn('reopen', 'Reopen to fix a score', '', id) : '') + btn('bin', 'Delete this game', '', id) : ''}${btn('close', 'Close', 'main', 'detail')}</div>`);
}

// ---- choosing a game, its house rules, and saved setups ----
function gamePick() {
  const all = picked(), played = all.filter(k => sumsOf(k).length).slice(0, 6), AZ = [...KINDS()].filter(k => title(k) !== 'Other game').sort((a, b) => title(a).localeCompare(title(b))), sets = Object.entries(Store.all('setups')).filter(([, x]) => !x.gone);
  const cup = su.cup && Store.get('cups/' + su.cup), time = k => { const m = kept('mins-' + k, () => FUN.usual(sumsOf(k)) || 0); return m ? `about ${m} min` : ''; }, one = k => btn('kind', `${title(k)}${time(k) ? `<small>${time(k)}</small>` : ''}`, '', k, `aria-pressed="${k === su.kind}"`);
  const head = `${cup ? `<p><b>${esc(cup.name)}</b>, game ${FUN.table({ ...cup, id: su.cup }, sums(), P()).games.length + 1} of ${Math.max(cup.plan.length, 1)}</p>` : ''}`;
  if (!su.pick) return `${head}<div class="gameline">${btn('changegame', `<span><b>${title(su.kind)}</b><small>${time(su.kind) ? `Usually ${time(su.kind)}` : 'Tap to pick another game'}</small></span><span class="chg">Change</span>`)}${btn('how', 'Rules', 'link', su.kind)}</div>`;
  return `${head}${sets.length ? `<h3>Saved setups</h3><div class="pick">${sets.map(([id, x]) => btn('useset', `${esc(x.name)}<small>${title(x.kind)}</small>`, 'two', id)).join('')}</div>` : ''}${played.length ? `<h3>Played most</h3><div class="kinds" role="group" aria-label="Games you play most">${played.map(one).join('')}</div>` : ''}<h3>Every game, A to Z</h3><div class="kinds" role="group" aria-label="Which game">${AZ.map(one).join('')}${btn('maker', '+ Make a game', 'dash')}</div>`;
}
// The house rules a new game starts with: what was used last time, or the usual ones. Turning them all off keeps them in `dev.hrkeep`.
const houseFor = k => ({ ...GAMES.starters(k), ...dev.rules?.[k] });
const keepRules = (kind, hr) => { dev.rules = { ...dev.rules, [kind]: hr || {} }; saveDev(); };
// the rules of a game being played, with today's amount for 3 Farkles in a row
const nowRules = g => ({ ...GAMES.moved(g), ...g.hr, ...(GAMES.rolls(g.kind) ? { pen: GAMES.penAt(g, g.r) } : {}) });
const hrOpen = new Set();                          // rules switched on but still at their usual value
// A switch for every rule. The same list is used when starting a game and under "House rules" while playing. `L`: `kind`, `hr`, and whether a game is on
function ruleList({ kind, hr, live }) {
  const O = GAMES.options(kind), val = o => hr[o.k] ?? o.v, off = !!dev.hrkeep?.[kind] && !GAMES.changed(kind, hr), isOn = o => typeof o.v === 'boolean' ? !!val(o) : val(o) !== o.v || hrOpen.has(kind + o.k), own = hr.own || [], spare = (dev.ownrules?.[kind] || []).filter(t => !own.includes(t));
  const field = o => o.c ? `<label class="rule"><span class="vh">${esc(o.t)}</span><select data-rule="${esc(o.k)}">${o.c.map(c => `<option value="${esc(c[0])}" ${c[0] === val(o) ? 'selected' : ''}>${esc(c[1])}</option>`).join('')}</select></label>` : `<label class="rule num"><span>${o.k === 'pen' ? live ? 'Points lost, from this round on' : 'Points lost' : 'Points'}</span><input data-rule="${esc(o.k)}" type="${o.n[0] < 0 ? 'text' : 'number'}" inputmode="${o.n[0] < 0 ? 'text' : 'numeric'}" value="${val(o)}"></label>`;
  const usual = o => typeof o.v === 'boolean' || !o.v ? '' : `<small>Usually ${o.c ? esc(o.c.find(c => c[0] === o.v)?.[1]) : num(o.v)}</small>`;
  const one = o => { const on = isOn(o); return `<div class="hrule"><label class="set"><span>${esc(o.t)}${on ? '' : usual(o)}</span><input type="checkbox" role="switch" data-hron="${esc(o.k)}" ${on ? 'checked' : ''}></label>${on && typeof o.v !== 'boolean' ? field(o) : ''}</div>`; };
  const main = O.filter(o => !o.card && o.k !== 'open').sort((a, b) => (b.start !== undefined) - (a.start !== undefined)), cards = O.filter(o => o.card), many = cards.filter(o => val(o) !== o.v).length;
  return `<label class="set hrall"><span><b>Use house rules</b><small>${off ? 'Off. Your rules are kept for when you turn this back on.' : live ? 'Changes count for the whole game, except where it says otherwise.' : 'They\'re remembered for next time.'}</small></span><input type="checkbox" role="switch" data-hrall="1" ${off ? '' : 'checked'}></label>${off ? '' : `${main.map(one).join('')}${[...own.map(t => [t, 1]), ...spare.map(t => [t, 0])].map(([t, on]) => `<div class="hrule mine"><label class="set"><span>${esc(t)}</span><input type="checkbox" role="switch" data-hrown="${esc(t)}" ${on ? 'checked' : ''}></label>${btn('owndel', I.x, 'icon', t, `aria-label="Remove this rule"`)}</div>`).join('')}<div class="row ownrow"><input data-hrnew="1" maxlength="100" placeholder="Write your own rule" aria-label="Write your own rule" autocomplete="off" enterkeyhint="done">${btn('ownadd', 'Add')}</div><p class="muted">Rules you write are reminders. They don't change the scoring.</p>${cards.length ? det('worth', `What things are worth${many ? ` (${many} changed)` : ''}`, `<div class="worth">${cards.map(o => `<label class="rule num">${esc(o.t)}<input data-rule="${esc(o.k)}" type="text" inputmode="text" value="${val(o)}"></label>`).join('')}</div>`) : ''}`}`;
}
function ruleForm() {
  const o = GAMES.options(su.kind).find(o => o.k === 'open'), n = GAMES.changed(su.kind, su.hr);
  return (o ? `<label class="rule num">${esc(o.t)} (0 for none)<input data-rule="open" type="number" inputmode="numeric" value="${su.hr.open ?? o.v}"></label>` : '') + det('rules', `House rules<small>${n ? `${n} on` : 'none on'}</small>`, ruleList({ kind: su.kind, hr: su.hr, live: su.edit }));
}
// the same switches during a game, just under the score pad. People who are watching see which ones are on
function rulesBox(g, on) {
  const k = kindOf(g), hr = nowRules(g), n = GAMES.changed(k, hr), can = on && g.status === 'live'; if (!can && !n) return '';
  const say = GAMES.options(k).filter(o => o.k !== 'open' && (hr[o.k] ?? o.v) !== o.v).map(o => `${esc(o.t)}${typeof o.v === 'boolean' ? hr[o.k] ? '' : ': no' : ': ' + esc(ruleText(o, hr[o.k]))}`).concat((hr.own || []).map(esc));
  return `<div class="hrbox">${det('hr', `House rules<small>${n ? `${n} on` : 'none on'}</small>`, can ? ruleList({ kind: k, hr, live: true }) : `<ul class="lines">${say.map(t => `<li>${t}</li>`).join('')}</ul>`)}</div>`;
}
// changes the rules of the box the switch is in: the new game being set up, or the game being played
function reRule(el, fn) {
  if (el.closest('#setup')) { fn(su.hr, su.kind); return drawSetup(); }
  const g = G(); if (!g || !keeps(g)) return; const k = kindOf(g), hr = F7.clone(nowRules(g)); fn(hr, k);
  act(g => { GAMES.adopt(g, hr); const c = F7.cleanDoc('games/' + g.id, g); if (c) g.rounds = c.rounds; }); const now = G(); keepRules(k, now.hr); draw();
}

// ---- games people make themselves ----
let mk = null;
const mkNew = id => { const q = id && Store.get('kinds/' + id)?.spec; mk = { id: id || F7.uid('x-'), old: !!q, name: '', end: 'goal', goal: 100, low: false, one: false, deals: true, neg: false, instant: false, bust: '', help: '', open: '', ...F7.clone(q || {}), btns: q ? F7.clone(q.btns) : [['', ''], ['', ''], ['', '']] }; drawMaker(); };
function drawMaker() {
  const chk = (k, t, sub) => `<label class="set"><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" role="switch" data-mk="${k}" ${mk[k] ? 'checked' : ''}></label>`;
  dlg('maker', `<h2>${mk.old ? 'Change your game' : 'Make a game'}</h2><p>For any game that isn't in the list.</p><label class="rule">Name<input data-mk="name" maxlength="24" value="${esc(mk.name)}" autocomplete="off"></label>
<label class="rule">When does it end?<select data-mk="end">${[['goal', 'When someone reaches a score'], ['rounds', 'After a number of rounds'], ['free', 'Whenever we say so']].map(([v, t]) => `<option value="${v}" ${mk.end === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
${mk.end === 'free' ? '' : `<label class="rule num">${mk.end === 'rounds' ? 'How many rounds?' : 'What score?'}<input data-mk="goal" type="number" inputmode="numeric" value="${esc(mk.goal ?? '')}"></label>`}
<label class="rule">Who wins?<select data-mk="low"><option value="">The highest score</option><option value="1" ${mk.low ? 'selected' : ''}>The lowest score</option></select></label>
${mk.low ? '' : chk('one', 'Only the winner of each round scores')}${mk.end === 'goal' && !mk.low ? chk('instant', 'The game stops the moment someone gets there') : ''}${chk('deals', 'The dealer changes each round')}${chk('neg', 'People can lose points')}
${mk.low ? '' : `<label class="rule num">Points needed in one ${mk.turn || 'round'} to get started (optional)<input data-mk="open" type="number" inputmode="numeric" value="${esc(mk.open ?? '')}"></label>`}
<h3>Quick buttons</h3><p class="muted">Optional. Points that come up a lot, like "Bonus" for 50. You can always type a score too.</p><div class="mkb">${mk.btns.map((b, i) => `<input data-mk="b${i}" maxlength="24" placeholder="Name" aria-label="Button ${i + 1} name" value="${esc(b[0])}" autocomplete="off"><input data-mk="v${i}" placeholder="Points" aria-label="Button ${i + 1} points" inputmode="text" value="${esc(b[1])}" autocomplete="off">`).join('')}</div>${mk.btns.length < 20 ? btn('mkmore', '+ Another button', 'link') : ''}
<label class="rule">Word for a turn that scores nothing (optional)<input data-mk="bust" maxlength="12" placeholder="Bust" value="${esc(mk.bust || '')}" autocomplete="off"></label><label class="rule">How to score it (optional)<input data-mk="help" maxlength="300" value="${esc(mk.help || '')}" autocomplete="off"></label>
<p class="warn" id="mkmsg" role="status"></p><div class="stack">${btn('mksave', 'Save this game', 'red')}${btn('close', 'Cancel', '', 'maker')}</div>`);
}
function mkRead(quiet) {
  const el = [...document.querySelectorAll('#maker [data-mk]')], was = mk.end + mk.low;
  for (const x of el) { const k = x.dataset.mk; if (/^[bv]\d+$/.test(k)) mk.btns[+k.slice(1)][k[0] === 'b' ? 0 : 1] = x.value; else mk[k] = x.type === 'checkbox' ? x.checked : k === 'low' ? !!x.value : k === 'goal' || k === 'open' ? (x.value === '' ? '' : +x.value) : x.value; }
  if (!quiet && was !== mk.end + mk.low) drawMaker();
}
function mkSave() {
  mkRead(true); const say = t => { $('mkmsg').textContent = t; }, name = F7.tidy(mk.name), B = mk.btns.filter(b => String(b[0]).trim() || String(b[1]).trim());
  if (!name) return say('Give your game a name first.');
  if (KINDS().some(k => k !== mk.id && F7.norm(title(k)) === F7.norm(name))) return say(`There's already a game called ${name}. Pick another name.`);
  if (mk.end !== 'free' && !(Number.isInteger(mk.goal) && mk.goal > 0)) return say(mk.end === 'rounds' ? 'Type how many rounds you play, like 10.' : 'Type the score that ends the game, like 100.');
  if (mk.open !== '' && !mk.low && !(Number.isInteger(mk.open) && mk.open >= 0)) return say('Points needed to get started has to be a whole number, like 50. Leave it empty if there isn\'t one.');
  if (mk.open && mk.one) return say('Points needed to get started doesn\'t work when only the winner scores. Clear one of them.');
  for (const b of B) { const v = Number(String(b[1]).replace('−', '-')); if (!String(b[0]).trim()) return say(`The button worth ${b[1]} needs a name.`); if (String(b[1]).trim() === '' || !Number.isInteger(v)) return say(`The button "${b[0]}" needs a whole number of points.`); b[1] = v; }
  const spec = GAMES.cleanSpec({ ...mk, name, btns: B, goal: +mk.goal }); if (!spec) return say('Something is missing. Check the name and the score.');
  Store.put('kinds/' + mk.id, { spec }); shut('maker'); toast(`Saved ${name}.`); if (su && $('setup')) { ACT.kind(mk.id); } else if ($('mined')) mineList();
}
function mineList() {
  const K = Object.entries(Store.all('kinds')).filter(([, x]) => !x.gone), S = Object.entries(Store.all('setups')).filter(([, x]) => !x.gone);
  dlg('mined', `<h2>My games</h2>${K.length ? `<ul class="list">${K.map(([id, x]) => `<li class="row tint"><b class="grow">${esc(x.spec.name)}</b>${btn('mkedit', 'Change', 'link', id)}${btn('mkdel', 'Delete', 'link', id)}</li>`).join('')}</ul>` : '<p>You haven\'t made any yet.</p>'}<div class="stack">${btn('maker', '+ Make a game')}</div><h2 style="margin-top:22px">Saved setups</h2>${S.length ? `<ul class="list">${S.map(([id, x]) => `<li class="row tint"><div class="grow"><b>${esc(x.name)}</b><small>${title(x.kind)}: ${esc(x.players.map(nm).join(', '))}</small></div>${btn('setdel', 'Delete', 'link', id)}</li>`).join('')}</ul>` : '<p>When you start a game, tap Save this setup for next time to keep its players and rules.</p>'}<div class="stack">${btn('close', 'Close', 'main', 'mined')}</div>`);
}
