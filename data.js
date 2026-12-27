'use strict';
// Files, backups, how saving is going, two phones changing one score, installing, and cloud sync.
// ---- export and import ----
// does something that can't be taken back, but only once a full copy has been put aside. When that copy can't be made, it stops and says so
async function safely(why, fn) {
  if (await Backups.add(Store.entries(), why)) return fn();
  ask('No backup could be made', 'This browser didn\'t let the app keep a copy first, so nothing has been changed yet. Save a copy to a file, then try again.', [['Save a copy to a file', 'red', exportData], ['Go on without a backup', 'danger', fn]]);
}
async function exportData() {
  const data = JSON.stringify({ app: 'flip7', version: 4, exported: new Date().toISOString(), device: { sound: dev.sound, anim: dev.anim, goal: dev.goal }, docs: Store.entries(), stats: Object.fromEntries(KINDS().map(k => [k, ST(k).players.map(({ key, run, ...x }) => x)])) }, null, 1);
  dev.filed = Date.now(); saveDev();
  const d = new Date(), name = `flip7-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  if (inClaude) {
    try { const dl = await claude.use('downloads'); if (!dl) throw 0; await dl.save({ filename: name, data: new Blob([data], { type: 'application/json' }) }); toast('Exported your data.'); }
    catch { ask('Couldn\'t save a file', 'You can copy the data and paste it into a note or an email instead.', [['Copy data', 'red', () => copy(data)]]); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const copy = t => navigator.clipboard?.writeText(t).then(() => toast('Copied.'), () => toast('Copying was blocked. Select the text and copy it by hand.'));
function importData() { dlg('import', `<h2>Import data</h2><p>Choose a file you exported from this app, or paste its contents. Nothing changes until it has been checked.</p><div class="stack"><input type="file" id="ifile" accept=".json,application/json" style="padding:8px" aria-label="Export file"><input id="itext" placeholder="Or paste the data here" aria-label="Pasted data" autocomplete="off">${btn('check', 'Check pasted data')}${btn('close', 'Cancel', '', 'import')}</div>`); }
// `at`: when it comes from the Backups list instead of a file
function checkImport(text, at) {
  const j = Store.json(text, null), good = {}; let bad = 0;
  if (!j) return ask('That file can\'t be read', 'It isn\'t complete, or it isn\'t a score sheet file. Nothing was changed.', [], 'OK');
  if (j.app !== 'flip7' || !j.docs || typeof j.docs !== 'object') return ask('That isn\'t a score sheet file', 'Nothing was changed. Pick a file made with Save a copy to a file.', [], 'OK');
  if (j.version > 4) return ask('That file is from a newer version', 'Reload this page to get the newest version of the app, then try again. Nothing was changed.', [], 'OK');
  for (const [p, d] of Object.entries(j.docs).sort((a, b) => b[0].startsWith('kinds/') - a[0].startsWith('kinds/'))) { const c = F7.cleanDoc(p, d); if (c) good[p] = c; else bad++; }
  const n = (c, f = () => true) => Object.keys(good).filter(p => p.startsWith(c) && !good[p].gone && !good[p].x && f(good[p])).length, games = n('games/'), people = n('profiles/', d => !d.into);
  if (!games && !people) return ask('Nothing to import', 'The file has no games or players that can be read. Nothing was changed.', [], 'OK');
  // what is in there and not here (or in the bin), what is newer there, and what going back would undo
  const G1 = Object.keys(good).filter(p => p.startsWith('games/') && !good[p].gone && !good[p].x), away = p => { const h = Store.get(p); return !h || h.gone || h.x; }, both = (h, d) => h && d && !h.gone && !d.gone && F7.played(h) && F7.played(d) && h.v === d.v;
  const lost = G1.filter(away), fresher = G1.filter(p => !away(p) && good[p].u > Store.get(p).u && (!both(Store.get(p), good[p]) || F7.total && JSON.stringify(good[p].rounds) !== JSON.stringify(Store.get(p).rounds)));
  const extras = Object.keys(good).filter(p => !p.startsWith('games/') && !p.startsWith('settings/') && !good[p].gone && (!Store.get(p) || Store.get(p).gone)), ppl = extras.filter(p => p.startsWith('profiles/') && !good[p].into).length;
  const later = Object.entries(Store.all('games')).filter(([id, g]) => !g.gone && !g.x && !good['games/' + id]).length, changed = G1.filter(p => !away(p) && JSON.stringify([good[p].status, good[p].winner, good[p].players, (good[p].rounds || []).map?.(r => Object.entries(r.e).map(([k, e]) => [k, F7.pts(e)]).sort())]) !== JSON.stringify([Store.get(p).status, Store.get(p).winner, Store.get(p).players, (Store.get(p).rounds || []).map?.(r => Object.entries(r.e).map(([k, e]) => [k, F7.pts(e)]).sort())])).length;
  const done = said => { shut('import'); shut('backups'); shut('menu'); adopt(); setTab('history'); toast(said); };
  const bring = () => safely(at ? 'before bringing games back' : 'before bringing in a file', () => {
    for (const p of [...extras].sort((a, b) => b.startsWith('kinds/') - a.startsWith('kinds/'))) Store.put(p, good[p]);
    for (const p of lost) { const h = Store.get(p); Store.put(p, { ...(both(h, good[p]) ? F7.merge(h, good[p]) : good[p]), x: false, auto: undefined, keep: true }); }
    for (const p of fresher) { const h = Store.get(p); Store.put(p, both(h, good[p]) ? F7.merge(h, good[p]) : good[p]); }
    { const f = good['settings/fair'], h = Store.get('settings/fair'); if (f && !(h?.from <= f.from)) Store.put('settings/fair', { from: f.from }); }   // game nights keep the points they were given
    done([lost.length && `Brought back ${plural(lost.length, 'game')}`, fresher.length && `updated ${plural(fresher.length, 'game')}`, ppl && `added ${plural(ppl, 'player')}`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) + '.');
  });
  const back = () => safely('before going back to a backup', () => {
    for (const [p, d] of Object.entries(Store.entries())) if (!good[p]) { if (p.startsWith('games/') && !d.gone) Store.put(p, { ...d, x: true, auto: undefined }); else if (p.startsWith('profiles/')) Store.put(p, { ...d, hide: true }); }
    // everything that comes back gets a new time, so scores typed since then on any phone can't push it out again
    for (const [p, d] of Object.entries(good)) { if (p === 'settings/now' || p === 'settings/fair') continue; const g = F7.clone(d), h = Store.get(p); if (both(h, g)) F7.stamp(h, g, true); Store.put(p, g); }
    if (j.device) { dev.sound = j.device.sound !== false; dev.anim = j.device.anim !== false; dev.goal = +j.device.goal || 200; saveDev(); }
    done(`Back to ${at ? when(at) : 'that file'}: ${plural(games, 'game')}.`);
  });
  const some = lost.length + fresher.length + extras.length, src = at ? 'this backup' : 'this file', undoes = [changed && `${plural(changed, 'game')} ${changed === 1 ? 'goes' : 'go'} back to how ${changed === 1 ? 'it was' : 'they were'} then`, later && `${plural(later, 'newer game')} ${later === 1 ? 'moves' : 'move'} to Recently deleted`].filter(Boolean).join(', and ');
  ask(some ? 'What do you want to bring back?' : 'Nothing is missing', `${at ? 'The backup' : 'The file'} has ${plural(games, 'game')} and ${plural(people, 'player')}.${bad ? ` ${plural(bad, 'damaged record')} will be skipped.` : ''} ${some ? `${[lost.length && `${plural(lost.length, 'game')} ${lost.length === 1 ? 'isn\'t' : 'aren\'t'} here now`, fresher.length && `${plural(fresher.length, 'game')} ${fresher.length === 1 ? 'has' : 'have'} newer scores there`, ppl && `${plural(ppl, 'player')} ${ppl === 1 ? 'is' : 'are'} new`].filter(Boolean).join(', ') || 'Some saved setups or games you made aren\'t here'}. Bringing them back changes nothing else.` : `Everything in ${src} is already here.`}${undoes ? ` Going back to ${src} is different: ${undoes}.` : ''}`,
    [...(some ? [[lost.length ? `Bring back ${plural(lost.length, 'missing game')}` : fresher.length ? `Update ${plural(fresher.length, 'game')}` : 'Bring them in', 'red', bring]] : []), ...(undoes ? [[`Go back to ${src}`, '', back]] : [])], some || undoes ? 'Cancel' : 'OK');
}

// ---- how saving is going, in plain words: [colour, short text, full explanation] ----
function net() {
  const n = Store.pending, ch = plural(n, 'change'), e = Store.err?.code;
  if (Store.stale) return ['bad', 'Reload to update', 'A newer version of this app is being used on another phone. Reload this page to get it. Until then, scores for that game can\'t be changed here, so nothing gets lost.'];
  if (!ls.ok) return ['bad', ls.full ? 'Device full, not saving' : 'Not saving', ls.full ? 'This browser has run out of room, so new scores aren\'t being saved on this device.' : 'This browser is blocking storage, so scores will be lost when you close the page. Try another browser, or turn off private browsing.'];
  if (e === 'aside') return ['warn', '1 change not accepted', 'The shared storage turned down one change. It\'s still saved on this device, and everything else is being shared. Tap Try again now.'];
  if (e === 'denied') return ['bad', `${n ? ch + ' not sent' : 'Watching only'}`, `This device isn't allowed to change scores any more. ${n ? `${ch[0].toUpperCase() + ch.slice(1)} made here ${n === 1 ? 'is' : 'are'} saved on this device only.` : 'You can still watch.'}`];
  if (e) return ['bad', 'Sync problem', { full: 'The shared storage is full. Scores are still saved on this device.', lost: 'This page lost its connection to the shared scores. Scores are still saved on this device. Reload the page to reconnect.', key: 'Google didn\'t accept the API key. Check it, and check that Anonymous sign-in is turned on in Firebase.', rules: 'The database refused this device. Check that the rules from database.rules.json are published in Firebase.', nogroup: 'This link doesn\'t lead to a score sheet any more. Ask for a new one.', blocked: 'The owner removed this device. Ask them for a new link.' }[e] || 'Something went wrong with syncing. Scores are still saved on this device.'];
  if (!Store.cloud) return booted ? ['ok', 'Saved on this device', inClaude ? 'Everything is saved on this device.' : 'Everything is saved in this one place only. Turn on Cloud sync to have it everywhere.'] : ['wait', 'Connecting', 'Looking for your shared scores.'];
  if (Store.state === 'offline') return ['warn', n ? `Offline, ${ch} saved here` : 'Offline', `You're offline. ${Store.ro ? 'Scores will catch up when you reconnect.' : 'Keep scoring: everything is saved on this device and will sync when you reconnect.'}`];
  if (Store.state === 'connecting') return ['wait', 'Connecting', 'Looking for your shared scores.'];
  if (Store.ro) return ['ok', 'Watching live', dev.cloud && !dev.cloud.watch ? 'Waiting for the owner to let this device change scores. You can watch until then.' : 'You can watch here. Only the owner and people they made editors can keep score.'];
  if (n || Store.busy) return ['wait', 'Syncing…', `${n ? ch[0].toUpperCase() + ch.slice(1) : 'Changes'} on the way to your other devices. Already saved on this one.`];
  return ['ok', 'Synced', 'Saved on this device and synced to your others.'];
}
// A bar under the title when something has been wrong for more than a moment, saying what it means and what to do.
let trouble = { key: '', since: 0, shown: false, hide: '' };
function drawAlert() {
  const [tone, short, long] = net(), slow = tone === 'wait' && Store.cloud, room = tone === 'ok' && kept('used', () => ls.used()) > .8 && !Store.ro, key = tone === 'ok' ? room ? 'room' : '' : slow ? 'slow' : tone + (Store.err?.code || Store.state), el = $('alert'), now = Date.now();
  if (key !== trouble.key) { if (!key && trouble.shown && Store.cloud) toast(Store.ro ? 'Back online. Scores are up to date.' : 'Back online. Everything is saved and shared.'); trouble = { key, since: now, shown: false, hide: key && trouble.hide === key ? key : '' }; }
  const show = key && trouble.hide !== key && now - trouble.since >= (tone === 'bad' ? 0 : slow ? 20000 : 4000) && !(tone === 'bad' && short === 'Watching only'); el.hidden = !show; $('net').classList.toggle('brief', !!show); if (!show) return; trouble.shown = true; el.className = tone === 'bad' ? 'bad' : '';
  const n = Store.pending, since = Store.last ? ` Last updated ${new Date(Store.last).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}.` : '';
  if (room) return put(el, `<p><b>This device is nearly full.</b> Save a copy to a file now, then empty Recently deleted to make room.</p>${btn('export', 'Save a copy')}${btn('emptybin', 'Empty it')}${btn('alerthide', I.x, 'icon', null, 'aria-label="Hide this message"')}`);
  const text = Store.stale ? long : Store.err?.code === 'aside' ? esc(long) : tone === 'bad' ? long : slow ? `<b>Still ${Store.state === 'connecting' ? 'connecting' : 'sending'}.</b> ${Store.ro ? 'The scores here may be old.' + since : 'The connection is slow. Your scores are safe on this device.'}` : Store.ro ? `<b>No connection.</b> The scores here may be old.${since}` : `<b>No connection.</b> ${n ? `${n === 1 ? '1 change is' : num(n) + ' changes are'} saved on this device and will be shared when you're back online.` : 'Keep scoring. It all saves on this device and is shared when you\'re back online.'}`;
  put(el, `<p>${tone === 'bad' ? esc(text) : text}</p>${Store.stale || Store.err?.code === 'lost' ? btn('reload', 'Reload') : Store.cloud ? btn('retry', 'Try again') : ''}${tone === 'bad' && !Store.stale ? btn('net', 'What to do') : btn('alerthide', I.x, 'icon', null, 'aria-label="Hide this message"')}`);
}
setInterval(() => { if (!$('alert').hidden || trouble.key) drawAlert(); }, 2000);
function netInfo() {
  const [tone, t, long] = net(), e = Store.err?.code, stuck = tone === 'bad' || tone === 'warn' || Store.state === 'offline';
  dlg('netd', `<h2>${esc(t)}</h2><p>${esc(long)}</p>${Store.last ? `<p class="muted">Last synced ${new Date(Store.last).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}.</p>` : ''}${Store.damaged ? `<p class="muted">${plural(Store.damaged, 'saved record')} couldn't be read. ${Store.damaged === 1 ? 'It was' : 'They were'} left alone, not deleted.</p>` : ''}<div class="stack">${Store.cloud && stuck && e !== 'lost' ? btn('retry', 'Try again now', 'red') : ''}${e === 'lost' || Store.stale ? btn('reload', 'Reload the page', 'red') : ''}${['key', 'rules', 'nogroup', 'blocked'].includes(e) ? btn('cloud', 'Check cloud sync') : ''}${ls.full || e === 'full' ? btn('emptybin', 'Empty Recently deleted to make room') : ''}${stuck ? btn('export', 'Save a copy to a file') + btn('backups', 'Open backups') : ''}${btn('close', 'Close', '', 'netd')}</div>`);
}
// screen readers hear the score a moment after the last change, not on every tap
let sayT; const announce = t => { clearTimeout(sayT); sayT = setTimeout(() => { $('say').textContent = t; }, 700); };

// ---- two people changing the same score ----
let mine = {};
const cellKey = (g, i, id) => (g.rounds[i].k || i) + '|' + (F7.def(g)?.teams ? 'all' : id);
function mark(a, g) {
  const p = g.players.find(x => x.id === g.p); if (F7.def(g)?.teams !== true && p) announce(`${nm(p)}: ${show(g.rounds[g.r].e[p.id])}. Total ${F7.total(g, p.id)}`);
  g.rounds.forEach((r, i) => { for (const id of Object.keys(r.e)) if (a.rounds[i]?.e[id]?.u !== r.e[id].u) mine[cellKey(g, i, id)] = { at: Date.now(), v: show(r.e[id]), e: F7.clone(r.e[id]) }; });
}
function clash(a, b, from, more) {
  if (from === 'here' || !a || !b || !F7.played(a) || !F7.played(b) || b.status !== 'live' || Store.ro) return;
  b.rounds.forEach((r, i) => { for (const p of b.players) {
    const k = cellKey(b, i, p.id), m = mine[k], now = show(r.e[p.id]); if (!m || m.v === now || show(a.rounds.find((x, j) => x.k ? x.k === r.k : j === i)?.e[p.id]) !== m.v || !(more?.unsent || Date.now() - m.at < 15000)) continue;
    delete mine[k]; if (F7.def(b)?.teams || GAMES.defs[b.kind]?.one) return toast('Someone else just changed this round too. Check it.');
    toast(`Two people scored ${nm(p)}'s ${turnWord(kindOf(b))} ${i + 1}. Kept ${now}, not your ${m.v}.`, `Use ${m.v}`, () => act(g => { const c = g.rounds.find((x, j) => x.k ? x.k === r.k : j === i); if (c) { c.e[p.id] = F7.clone(m.e); GAMES.fix(g); } }));
  } });
}

// ---- backups ----
async function backupList() {
  const L = await Backups.list();
  dlg('backups', `<h2>Backups</h2><p>A copy of everything is made by itself once a day, and before big changes. Copies stay on this device, so save one to a file now and then too.</p>${!L ? '<p class="warn">This browser doesn\'t allow backups. Save a copy to a file instead.</p>' : L.length ? `<ul class="list">${L.map(b => `<li class="row tint"><div class="grow"><b>${when(b.at)}, ${new Date(b.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</b><small>${plural(b.games, 'game')}, ${esc(b.why)}</small></div>${Store.ro ? '' : btn('restoreb', 'Open', '', b.at)}</li>`).join('')}</ul>` : '<p>No backups yet.</p>'}<div class="stack">${L ? btn('backnow', 'Back up now') : ''}${btn('export', 'Save a copy to a file')}${btn('close', 'Close', 'main', 'backups')}</div>`);
}

// ---- installing as an app, when hosted outside Claude ----
let installer = null; addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installer = ev; });
const installable = () => !inClaude && /^https?:$/.test(location.protocol) && !matchMedia('(display-mode:standalone)').matches && !navigator.standalone;

// ---- cloud sync outside Claude ----
function linkUp() {
  const c = dev.cloud, start = () => { Store.connect(fireCloud({ ...c, who: dev.who }), c.watch || !(c.create || c.role === 'owner' || c.role === 'editor')); draw(); };
  if (!c.watch && !c.create && !dev.who) return whoAsk(start); start();
}
let whoThen; const whoAsk = f => { whoThen = f; dlg('who', `<h2>What's your name?</h2><p>The owner sees it when you ask to help keep score.</p><div class="stack"><input id="whoname" maxlength="20" aria-label="Your name" autocomplete="name">${btn('whook', 'Continue', 'red')}</div>`, () => { const n = whoThen; whoThen = null; n?.(); }); };
let asked = '';
// with "Let helpers in without asking" on, this phone says yes by itself. Never to a device that was blocked, so it waits for that list first
const letting = new Set();
// turns the editor link on or off. If Firebase still has the older rules, this phone lets people in itself while the app is open
async function openDoor(on) {
  const L = Store.link; if (L?.role !== 'owner') return;
  try { await L.open(on ? newCode() : null); dev.autoin = false; saveDev(); if (on) toast('Done. The link works even when your phone is closed.'); }
  catch (e) { if (on && !e.denied) toast('That didn\'t go through. Check your connection and try again.'); else { dev.autoin = on; saveDev(); if (on) letAll(L); } }
  if ($('share')) share();
}
const RULES = 'https://github.com/eo3742/game-night/blob/main/database.rules.json';
function newRules() { dlg('newr', `<h2>One update in Firebase</h2><p>The older rules only let people in while your app is open. Do this once:</p><ol class="tips"><li>Copy the new rules with the button below.</li><li>In Firebase, open Realtime Database, then the Rules tab.</li><li>Delete what's there, paste, and tap Publish.</li><li>Come back here and tap "I've published them".</li></ol><p class="warn" id="newrmsg" role="status"></p><div class="stack">${btn('copyrules', 'Copy the new rules', 'main')}${btn('rulesdone', 'I\'ve published them', 'red')}${btn('close', 'Close', '', 'newr')}</div>`); }
async function rulesDone() { await openDoor(true); if (Store.link?.invite) shut('newr'); else $('newrmsg').textContent = 'Firebase is still using the older rules. Make sure you tapped Publish, wait a few seconds, then try again.'; }
async function copyRules() { try { const r = await fetch('database.rules.json', { cache: 'no-store' }); if (!r.ok) throw 0; await navigator.clipboard.writeText(await r.text()); toast('Rules copied.'); } catch { ask('Couldn\'t copy them', 'Open the rules page and copy them from there instead.', [['Copy the page\'s address', 'red', () => copy(RULES)]]); } }
function letAll(L) {
  if (!L.known) return;
  for (const [id, n] of Object.entries(L.asks || {})) { if (L.members[id] === 'blocked' || letting.has(id)) continue; letting.add(id); L.allow(id, 'editor').then(() => { toast(`${n} can change scores now.`); }, () => {}).finally(() => { letting.delete(id); if ($('share') && !inClaude) share(); }); }
}
// tells the owner when someone wants to help keep score
function knock() { const L = Store.link; if (L?.role !== 'owner') return; if (dev.autoin && !L.invite) return letAll(L); const a = Object.entries(L.asks || {}).filter(([id]) => L.members[id] !== 'blocked'), k = a.map(x => x[0]).join(); if (k && k !== asked) toast(`${a.at(-1)[1]} wants to help keep score.`, 'Decide', () => { shareMode = 'join'; share(); }); asked = k; if ($('share') && !inClaude) share(); }
function crew() {
  const L = Store.link; if (shareMode !== 'join') return '';
  if (L?.role !== 'owner') return L?.role === 'editor' ? '<p class="muted">You can help score, but only the owner\'s phone can let other people in.</p>' : `<div class="alert2"><p class="warn"><b>Not connected yet, so nobody can be let in.</b> ${esc(net()[2])}</p>${btn('retry', 'Try again')}</div>`;
  const M = L.members || {}, A = L.asks || {};
  return `<label class="set"><span>Let helpers in without asking<small>${L.invite ? 'Anyone who opens the Help score link can change scores right away. Your phone can be closed.' : dev.autoin ? 'Works only while this app is open on your phone, because Firebase still has the older rules.' : 'Anyone who opens the Help score link can change scores right away.'}</small></span><input type="checkbox" role="switch" data-autoin="1" ${L.invite || dev.autoin ? 'checked' : ''}></label>${dev.autoin && !L.invite ? `<div class="alert2">${btn('newrules', 'Make it work with my phone closed')}</div>` : ''}${Object.keys(A).length ? `<h3>Waiting for your OK</h3><ul class="list">${Object.entries(A).map(([id, n]) => `<li class="row tint"><b class="grow">${esc(n)}</b>${btn('letin', 'Allow', 'main', id + ',editor')}${btn('letin', 'No', '', id + ',blocked')}</li>`).join('')}</ul>` : ''}${Object.values(M).includes('editor') ? `<p class="muted">${plural(Object.values(M).filter(r => r === 'editor').length, 'other device')} can change scores. ${btn('letout', 'Stop them all', 'link')}</p>` : ''}`;
}
function cloud() {
  const c = dev.cloud;
  const have = `<label class="rule">Help score link<input id="havelink" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the link here"></label><p class="warn" id="havemsg" role="status"></p>${btn('getgames', 'Open my games here', 'red')}`, where = '<p class="muted">On the phone or browser that has your games: Menu, Let people help score, then copy the link.</p>';
  dlg('cloud', c ? `<h2>Cloud sync</h2><p>${c.watch ? 'This device only watches.' : { owner: 'You own this score sheet.', editor: 'You can change scores.', viewer: 'Waiting for the owner to let you change scores.' }[Store.link?.role] || 'Connecting.'} ${esc(net()[2])}</p><p>${plural(sums().length, 'finished game')} here.</p>${det('other', 'Missing games?', `<p>They may be in a different score sheet. Paste its Help score link to switch to it. The games here are added to it.</p>${where}<div class="stack">${have}</div>`)}<div class="stack">${Store.link?.role === 'owner' ? btn('freshlink', 'Make new links') : ''}${btn('unsync', 'Turn off on this device', 'danger')}${btn('close', 'Close', '', 'cloud')}</div>`
    : `<h2>Cloud sync</h2><h3>Already have games somewhere else?</h3><p>Safari, the Home Screen icon and each phone start out empty. Paste your link once, and your games show up here and stay.</p>${where}<div class="stack">${have}</div>${det('first', 'First time setting this up', `<p>Do this once, on one device. It starts a new score sheet with whatever is on this device.</p><p>Copy the <b>firebaseConfig</b> block from your Firebase project and paste it here. The README shows where it is, and the rules to add first.</p><div class="stack"><textarea id="fbconf" rows="4" aria-label="Firebase config" placeholder="apiKey: &quot;AIza…&quot;, databaseURL: &quot;https://…firebaseio.com&quot;" autocomplete="off">${CONFIG.firebase ? esc(`apiKey: "${CONFIG.apiKey}", databaseURL: "${CONFIG.firebase}"`) : ''}</textarea><p class="warn" id="fbmsg" role="status"></p>${btn('sync', 'Turn on')}</div>`)}<div class="stack">${btn('close', 'Cancel', '', 'cloud')}</div>`);
}
const newCode = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 30]).join('');
