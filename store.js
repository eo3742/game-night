'use strict';
// Saves everything on this device first, then copies it to the cloud when there is one.
// Every record has a `u` time stamp and the newest copy wins, so devices can go offline and catch up later.
// Two copies of the same game are combined score by score, and nothing is written to the cloud without
// first looking at what is there (see `flush`), so people scoring together can't wipe out each other's work.
// Nothing is ever erased from here: deleting marks a record, and that mark is what gets copied.
const Store = (() => {
  const COLS = ['games', 'profiles', 'settings', 'kinds', 'setups', 'cups'], mem = new Map(), subs = [];
  // `bad` holds every item that didn't save. The page says "saved" only when it is empty, so one small save that works
  // can't hide a score that didn't. When the device is full, the undo history makes room first.
  const UNDO = 'flip7.undo', bad = new Set(), fullUp = e => /quota/i.test(e?.name || '') || e?.code === 22 || e?.code === 1014;
  const ls = {
    get ok() { return !bad.size; }, full: false,
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v, extra) {                              // extra: nice to have, so it isn't worth a warning
      try { localStorage.setItem(k, v); } catch (e) {
        let ok = false; if (fullUp(e) && !extra && ls.get(UNDO) != null) { ls.del(UNDO); try { localStorage.setItem(k, v); ok = true; } catch {} }
        if (!ok) { if (!extra) { bad.add(k); ls.full = fullUp(e); } return false; }
      }
      bad.delete(k); if (!bad.size) ls.full = false; return true;
    },
    del(k) { bad.delete(k); try { localStorage.removeItem(k); } catch {} },
    // how full this browser's storage is, 0 to 1. Browsers don't say, so this counts letters against the usual limits (iPhones allow about half)
    used() { let n = 0; for (const k of ls.keys()) n += k.length + (ls.get(k)?.length || 0); return n / (typeof navigator !== 'undefined' && /iP(hone|ad|od)|Version\/[\d.]+ .*Safari/.test(navigator.userAgent || '') ? 2.6e6 : 5.2e6); },
    keys() { try { return Object.keys(localStorage); } catch { return []; } }
  };
  const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
  let pre = 'flip7.v3.', out = new Set(), rev = 0, old = 0, cloud = null, ro = false, busy = false, timer = 0, retry = 0, wait = 0, state = 'local', remote = {}, ready = false, stale = false, lost = false, aside = new Map(), refused = 0, err = null, last = 0, damaged = 0;

  // `old` only moves when something other than a live score changes, so history and statistics aren't worked out again on every tap
  const playing = d => !!d && F7.played(d) && d.status === 'live' && !d.x && !d.gone;
  const tell = (path, prev, from, more) => { rev++; const now = mem.get(path); if (path !== 'settings/now' && from !== 'state' && !(path.startsWith('games/') && playing(now) && (!prev || playing(prev)))) old++; for (const f of subs) f(path, prev, from, more); };
  const doc = (path, d) => ls.set(pre + 'doc.' + path, JSON.stringify(d));
  // scores that didn't fit on the device are tried again each time something else is saved
  const again = () => { for (const k of [...bad]) if (k.startsWith(pre + 'doc.') && mem.has(k.slice(pre.length + 4))) doc(k.slice(pre.length + 4), mem.get(k.slice(pre.length + 4))); };
  // a record that needs a newer version of the app: shown as well as it can be, and never saved over
  const newer = d => (d?.need || 0) > F7.APP;
  const saveOut = () => ls.set(pre + 'out', JSON.stringify([...out]));
  const setState = (s, e = null) => { if (s === 'live' && !e) e = lost ? { code: 'denied' } : [...aside.values()].includes('refused') ? { code: 'aside' } : null;     // still true until it's sorted out
    if (s !== state || e?.code !== err?.code) { state = s; err = e; tell('', null, 'state'); } };

  // ---- saved data from older versions of the app ----
  // Each step takes every record from one format to the next. Add a step here when the format changes, and never edit an old one.
  // A full copy is put aside first, and records from a newer version of the app are left alone.
  const STEPS = {
    // 1 to 2: games that were thrown out for low scores stay deleted, but house rules and tournaments are now allowed
    2: docs => docs,
    // 2 to 3: every game carries the rules it was played with (cleanDoc fills them in from the rules of this version)
    3: docs => { for (const p of Object.keys(docs).sort((a, b) => b.startsWith('kinds/') - a.startsWith('kinds/'))) if (docs[p] && (p.startsWith('games/') || p.startsWith('kinds/'))) { const d = F7.cleanDoc(p, docs[p]); if (d) docs[p] = d; } return docs; },
    // 3 to 4: finished games drop the notes that only say when a score was first typed. Every correction stays
    4: docs => { for (const p of Object.keys(docs)) if (p.startsWith('games/') && docs[p]) { const d = F7.cleanDoc(p, docs[p]); if (d) docs[p] = d; } return docs; }
  };
  const SCHEMA = 4;
  function upgrade(head) {
    const at = +(ls.get(pre + 'schema') || 1); if (at >= SCHEMA) return;
    let docs = {}; for (const k of ls.keys()) if (k.startsWith(head)) docs[k.slice(head.length)] = json(ls.get(k), null);
    if (Object.keys(docs).length) {
      Backups.add(docs, 'before an update');
      for (let v = at + 1; v <= SCHEMA; v++) docs = STEPS[v](docs);
      for (const [p, d] of Object.entries(docs)) if (d) ls.set(head + p, JSON.stringify(d));
    }
    ls.set(pre + 'schema', String(SCHEMA));
  }
  function open(space) {
    pre = 'flip7.v3.' + (space ? space + '.' : '');
    const head = pre + 'doc.'; upgrade(head);
    // people's own games come first, because saved games need them
    const paths = ls.keys().filter(k => k.startsWith(head)).map(k => k.slice(head.length)).sort((a, b) => b.startsWith('kinds/') - a.startsWith('kinds/'));
    for (const path of paths) { const d = F7.cleanDoc(path, json(ls.get(head + path))); if (d) { mem.set(path, d); if (newer(d)) stale = true; } else damaged++; }
    out = new Set(json(ls.get(pre + 'out'), []));
    // another tab or window on this device
    addEventListener('storage', ev => { if (ev.key?.startsWith(head) && ev.newValue) take(ev.key.slice(head.length), json(ev.newValue), 'tab'); });
    addEventListener('online', () => { wait = 0; flush(); });
    addEventListener('offline', () => cloud && setState('offline'));
  }
  // a copy from somewhere else; kept only when it is newer
  function take(path, raw, from) {
    const unsent = out.has(path), had = mem.get(path);
    if (from === 'cloud') remote[path] = raw?.u ?? raw?.at ?? 1;
    // saved by a newer version of the app: keep it exactly as it came, and leave anything not sent yet alone until this page is reloaded
    if (newer(raw)) { if (!stale) { stale = true; setTimeout(() => tell('', null, 'state')); } if (unsent) { aside.set(path, 'newer'); return; } if (had && had.u >= raw.u) return; const d = F7.cleanDoc(path, raw); if (d) { mem.set(path, d); ls.set(pre + 'doc.' + path, JSON.stringify(raw)); tell(path, had, from, {}); } return; }
    const d = F7.cleanDoc(path, raw), hold = ro && from === 'cloud' && !unsent;      // somebody who only watches takes what the cloud says
    if (path === 'settings/fair' && d && had) { if (d.from === had.from) { if (from === 'cloud') out.delete(path), saveOut(); return; } const g = { from: Math.min(d.from, had.from), u: Math.max(d.u, had.u) + (d.from > had.from ? 1 : 0) }; mem.set(path, g); doc(path, g); if (d.from > had.from) { out.add(path); saveOut(); soon(); } return tell(path, had, from, {}); }   // the earliest date counts for everybody
    // both copies of a game may hold scores the other lacks, so combine them. That goes for binned games too
    if (d && had && !hold && F7.played(d) && had.v === d.v && !d.gone && !had.gone) {
      const m = F7.merge(had, d), g = F7.cleanDoc(path, { ...m, u: Math.max(had.u, d.u) }) || m, extra = !F7.same(g, d);
      if (F7.same(g, had) && had.u >= d.u) { if (extra && from === 'cloud') {   // a slow phone just saved an older copy over a newer one: send the scores it was missing again.
        // Two phones can also give different copies the same time. A new time makes sure the fuller one gets sent.
        if (had.u === d.u) { const h = { ...had, u: had.u + 1 }; mem.set(path, h); doc(path, h); }
         out.add(path); saveOut(); soon(); } return; }
      g.u = extra ? Math.max(had.u, d.u) + 1 : Math.max(had.u, d.u); if (extra) g.need = Math.max(g.need || 0, F7.APP);
      mem.set(path, g); doc(path, g);
      if (extra) { out.add(path); saveOut(); soon(); }      // when nothing is missing, `flush` finds that out by looking, and only then stops waiting
      return tell(path, had, from, { unsent });
    }
    // an older version of the app threw this game away because it hadn't seen the scores entered here
    if (d?.gone && !d.er && had && !had.gone && !had.x && F7.played(had) && F7.anyScore(had)) { const h = { ...had, u: d.u + 1 }; mem.set(path, h); doc(path, h); out.add(path); saveOut(); return soon(); }
    // names, colors and tournaments: each thing goes by its own time
    const both = d && had && !hold && had.u !== d.u && F7.blend(path, had, d); if (both) { const S = x => JSON.stringify([...Object.entries(x)].filter(([k]) => k !== 'u').sort()), isD = S(both) === S(d), isH = S(both) === S(had); if (isH && had.u > d.u) return; both.u = isD ? d.u : Math.max(had.u, d.u) + 1; mem.set(path, both); doc(path, both); if (!isD) { out.add(path); saveOut(); soon(); } else if (from === 'cloud') { out.delete(path); saveOut(); } return tell(path, had, from, { unsent }); }
    if (!d || had && !hold && had.u >= d.u || had && had.u === d.u) return;
    mem.set(path, d); if (from === 'cloud') { doc(path, d); out.delete(path); saveOut(); }
    tell(path, had, from, { unsent });
  }
  function put(path, doc1, u) {
    if (ro) return false;                             // a device that may only watch never shows a score nobody else has
    const had = mem.get(path), t = Math.max(Date.now(), (had?.u || 0) + 1); if (newer(had)) { stale = true; tell('', null, 'state'); return false; }
    doc1 = F7.touch(path, had, { ...doc1 }, t); const game = path.startsWith('games/'), d = F7.cleanDoc(path, { ...doc1, ...(game && F7.played(doc1) ? { need: F7.APP, ...(!!doc1.x !== !!had?.x || doc1.x && !!doc1.auto !== !!had?.auto ? { xt: t } : {}) } : {}), u: u ?? t });
    if (!d) return;
    mem.set(path, d); doc(path, d); if (bad.size) again();
    aside.delete(path); out.add(path); saveOut();
    tell(path, had, 'here'); soon(); return true;
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(flush, 250); };
  // Sends what is waiting. The cloud part looks at the copy there first and calls `mix` with it; that folds the two
  // together here and hands back what to save, or nothing when the cloud is already up to date.
  // A save that takes too long, or that is refused, steps aside so the others can go. It is tried again later.
  const SLOW = 20000, slow = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no({ slow: true }), SLOW); })]).finally(() => clearTimeout(t)); };
  async function flush() {
    if (!cloud || ro || busy || !out.size || !ready) return;
    const next = () => [...out].find(p => !aside.has(p)); if (!next()) return;
    busy = true; clearTimeout(retry); if (state === 'live') tell('', null, 'state');
    try {
      while (next() && !ro) {
        const path = next(); let sent = null, late = false;
        if (mem.has(path)) {
          try {
            await slow(cloud.set(path, raw => {
              if (late) return null;                  // an answer that came after we stopped waiting mustn't save an old copy
              if (raw) take(path, raw, 'cloud'); if (newer(raw)) return null;
              const d = mem.get(path); if (raw && raw.u === d.u) return null;
              return sent = d;
            }, F7.played(mem.get(path)) && !!mem.get('settings/main')?.team));
          } catch (e) {
            late = true;
            if (e?.slow) { aside.set(path, 'slow'); continue; }                            // look at the cloud's copy again before calling it sent
            if (e?.denied || e?.code === 'invalid_argument' || e?.code === 'permission_denied') { refused++; aside.set(path, 'refused'); if (refused > 1 || e.all) throw { denied: true }; continue; }
            throw e;
          }
          if (sent) { remote[path] = sent.u; refused = 0; }
          if (aside.get(path) === 'newer') continue;
        }
        if (!sent || mem.get(path) === sent) { out.delete(path); saveOut(); } else { out.delete(path); out.add(path); }
        last = Date.now();
      }
      wait = 0; const held = [...aside.values()]; setState('live'); tell('', null, 'state');
      if (held.includes('slow')) { for (const [p, w] of aside) if (w === 'slow') aside.delete(p); wait = 5; retry = setTimeout(flush, 5000); }
    } catch (e) {
      if (e?.denied) { ro = lost = true; setState('live'); tell('', null, 'state'); }
      else {
        const full = e?.code === 'quota_exceeded', gone = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code);
        setState(full || gone ? 'error' : 'offline', full ? { code: 'full' } : gone ? { code: 'lost' } : null);
        wait = Math.min(60, wait * 2 || 3); retry = setTimeout(flush, wait * 1000);
      }
    }
    busy = false;
  }
  // the cloud has sent everything it holds: send back whatever it is missing
  function synced() {
    ready = true; last = Date.now(); setState('live');
    if (!ro) { for (const [path, d] of mem) if (!(remote[path] >= d.u) && !newer(d)) out.add(path); saveOut(); flush(); }
    tell('', null, 'synced');
  }
  function connect(adapter, readOnly) {
    cloud = adapter; ro = !!readOnly; setState('connecting');
    adapter.start({ take: (p, d) => take(p, d, 'cloud'), synced, offline: e => setState(e?.code === 'revoked' ? 'error' : 'offline', e?.code === 'revoked' ? { code: 'lost' } : null),
      live: () => { if (ready) setState('live'); flush(); }, role(can) { const was = ro; ro = !can; if (can) lost = false; if (was !== ro) { if (!ro && ready) synced(); tell('', null, 'state'); } }, fail: code => setState('error', { code }), note: () => tell('', null, 'state') });
  }
  return {
    ls, json, open, put, connect, flush, on: f => subs.push(f), get: p => mem.get(p),
    again() { wait = 0; refused = 0; clearTimeout(retry); for (const [p, w] of aside) if (w !== 'newer') aside.delete(p); if (lost) { ro = lost = false; } err = null; if (cloud?.again) cloud.again(); return flush(); },
    all: col => { const o = {}; for (const [p, d] of mem) if (p.startsWith(col + '/')) o[p.slice(col.length + 1)] = d; return o; },
    entries: () => Object.fromEntries(mem),
    // a full second copy under another name, all of it or none of it. False when it didn't fit; nothing else has changed then
    copyTo(space) { const head = 'flip7.v3.' + space + '.', made = []; let ok = true; const save = (k, v) => { made.push(head + k); ok = ls.set(head + k, v); return ok; }; for (const [p, d] of mem) if (!save('doc.' + p, JSON.stringify(d))) break; if (ok) save('schema', String(SCHEMA)); if (!ok) for (const k of made) ls.del(k); return ok; },
    // adds what this device has to another score sheet's copy here, without replacing anything already in it. Connecting then sends whatever that one is missing
    addTo(space) { const head = 'flip7.v3.' + space + '.', made = []; for (const [p, d] of mem) { const k = head + 'doc.' + p; if (p.startsWith('settings/') || ls.get(k) != null) continue; made.push(k); if (!ls.set(k, JSON.stringify(d))) { for (const m of made) ls.del(m); return false; } } if (ls.get(head + 'schema') == null) ls.set(head + 'schema', String(SCHEMA)); return true; },
    get stale() { return stale; }, get rev() { return rev; }, get old() { return old; }, get ro() { return ro; }, set ro(v) { ro = v; }, get state() { return state; }, get err() { return err; }, get last() { return last; }, get damaged() { return damaged; }, get busy() { return busy; }, get pending() { return out.size; }, get cloud() { return !!cloud; }, get link() { return cloud; }, COLS, SCHEMA
  };
})();

// ---- backups: a full copy of everything, made by itself once a day and before anything risky ----
// Kept in this browser's IndexedDB. The last 7 daily copies stay, then one a week for 8 weeks.
const Backups = (() => {
  let db;
  const openDb = () => db ??= new Promise((yes, no) => { const r = indexedDB.open('flip7-backups', 1); r.onupgradeneeded = () => r.result.createObjectStore('b', { keyPath: 'at' }); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, f) => { const d = await openDb(); return new Promise((yes, no) => { const t = d.transaction('b', mode), r = f(t.objectStore('b')); t.oncomplete = () => yes(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  const WEEK = 6048e5;
  // which copies to drop: at = the time each was made
  // copies made before something risky are counted on their own, so a busy day can't push out the daily ones
  const extra = (ats, now, why = () => 'daily') => { const D = ats.filter(a => why(a) === 'daily'), O = ats.filter(a => why(a) !== 'daily').sort((a, b) => b - a); return [...old(D, now), ...O.slice(10)]; };
  const old = (ats, now) => { const keep = new Set(), weeks = new Set(), L = [...ats].sort((a, b) => b - a); L.slice(0, 7).forEach(a => keep.add(a)); for (const a of L) { const w = Math.floor(a / WEEK); if (now - a < 8 * WEEK && !weeks.has(w)) { weeks.add(w); keep.add(a); } } return L.filter(a => !keep.has(a)); };
  const list = async () => { try { return (await run('readonly', s => s.getAll())).map(({ docs, ...x }) => ({ ...x, games: Object.keys(docs).filter(p => p.startsWith('games/') && docs[p] && !docs[p].gone && !docs[p].x).length })).sort((a, b) => b.at - a.at); } catch { return null; } };
  const add = async (docs, why) => { try { const at = Date.now(); await run('readwrite', s => s.put({ at, why, docs: JSON.parse(JSON.stringify(docs)) })); const all = await run('readonly', s => s.getAll()), W = new Map(all.map(x => [x.at, x.why])), bad = extra([...W.keys()], at, a => W.get(a)); if (bad.length) await run('readwrite', s => { for (const a of bad) s.delete(a); }); return at; } catch { return null; } };
  return { add, list, extra, get: async at => { try { return await run('readonly', s => s.get(at)); } catch { return null; } },
    async daily(docs) { if (!Object.keys(docs).some(p => p.startsWith('games/'))) return; const l = await list(); if (l && !(l[0] && Date.now() - l[0].at < 72e6)) return add(docs, 'daily'); } };
})();

// ---- Claude's own storage, used when the page is opened as a Claude artifact ----
const claudeCloud = db => {
  const me = F7.uid('s'), sleep = t => new Promise(r => setTimeout(r, t));
  return {
    start(h) {
      const left = new Set(Store.COLS);
      for (const col of Store.COLS) db.collection(col).onSnapshot(q => {
        for (const d of q.docs) h.take(col + '/' + d.id, F7.clone(d.data()));
        if (q.metadata?.fromCache) return;
        if (left.delete(col) && !left.size) h.synced(); else if (!left.size) h.live();
      }, e => h.offline(e));
    },
    // Claude's storage has no "save only if unchanged", so when several people score, take a short turn on the game first
    async set(path, mix, shared) {
      const ref = db.doc(path);
      if (shared && ref.acquire) for (let i = 0; i < 6; i++) {
        let a; try { a = await ref.acquire({ holder: me, ttlMs: 1500 }); } catch { break; }
        if (a.acquired) break; await sleep(200 + Math.random() * 250);
      }
      let raw = null; if (ref.get) { const s = await ref.get(); raw = s.exists ? F7.clone(s.data()) : null; }
      let d = mix(raw && raw.u ? raw : null); if (d) await ref.set(F7.clone(d));
      // when several people score, look once more: somebody may have saved in the same moment
      for (let i = 0; d && shared && ref.get && i < 3; i++) { const s = await ref.get(), now = s.exists ? F7.clone(s.data()) : null; if (!now || now.u === d.u) return; d = mix(now); if (d) await ref.set(F7.clone(d)); }
    }
  };
};

// ---- Google Firebase, used outside Claude, over plain web requests. No library needed. ----
// Each device signs in without a name (Firebase "anonymous" sign-in) and gets its own id. The database rules in
// database.rules.json decide what that id may do: having the group's code lets a device watch, and nothing more.
// Changing scores needs the owner's approval, device by device.
const fireCloud = cfg => {
  const base = cfg.url.replace(/\/+$/, ''), local = ['localhost', '127.0.0.1'].includes(new URL(base).hostname), root = `${base}/flip7v2/${cfg.code}`;
  const google = (host, path) => `${local ? base + '/' : 'https://'}${host}/v1/${path}?key=${encodeURIComponent(cfg.key)}`, KEY = 'flip7.auth.' + new URL(base).host;
  let me = Store.json(Store.ls.get(KEY), null), H = null, streams = [], role = '', asks = {}, members = {}, known = false, invite = null, closed = false, again = 0;
  const post = async (url, body, form) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error?.message || r.status), { http: r.status }); return j; };
  const keep = (id, refresh, uid, secs) => { me = { id, refresh, uid, exp: Date.now() + secs * 1000 }; Store.ls.set(KEY, JSON.stringify(me)); return id; };
  async function token(fresh) {
    if (me && !fresh && me.exp - Date.now() > 12e4) return me.id;
    if (me?.refresh) try { const j = await post(google('securetoken.googleapis.com', 'token'), { grant_type: 'refresh_token', refresh_token: me.refresh }, true); return keep(j.id_token, j.refresh_token, j.user_id, +j.expires_in); } catch (e) { if (!(e.http >= 400 && e.http < 500)) throw e; }
    const j = await post(google('identitytoolkit.googleapis.com', 'accounts:signUp'), { returnSecureToken: true });
    return keep(j.idToken, j.refreshToken, j.localId, +j.expiresIn);
  }
  const call = async (path, opt = {}, twice) => {
    const r = await fetch(`${root}/${path}.json?auth=${await token(twice)}`, opt);
    if (r.status === 401 && !twice) return call(path, opt, true);
    return r;
  };
  const read = async path => { const r = await call(path); if (!r.ok) throw Object.assign(new Error('read refused'), { denied: r.status === 401 || r.status === 403 }); return r.json(); };
  const write = async (path, v) => { const r = await call(path, { method: 'PUT', body: JSON.stringify(v) }); if (!r.ok) throw Object.assign(new Error('save refused'), { denied: r.status === 401 || r.status === 403 }); };
  const stream = async (path, got, fail) => {
    const es = new EventSource(`${root}/${path}.json?auth=${await token()}`), ev = e => { const m = Store.json(e.data, null); if (m) got(m); };
    es.addEventListener('put', ev); es.addEventListener('patch', ev); es.addEventListener('auth_revoked', () => restart()); es.addEventListener('cancel', () => fail?.(true));
    es.onerror = () => { if (es.readyState === 2) restart(); fail?.(false); }; es.onopen = () => { again = 0; }; streams.push(es); return es;
  };
  // sign-ins last an hour: reconnect with a new one just before
  let timer = 0; function restart() { clearTimeout(timer); timer = setTimeout(begin, Math.min(30000, 500 * 2 ** again++)); }
  const roleIs = r => { role = r; H.role(!cfg.watch && (r === 'owner' || r === 'editor')); H.note(); };
  const tree = (o, m) => { const p = m.path.split('/').filter(Boolean); if (!p.length) return m.data || {}; const n = { ...o }; if (m.data == null) delete n[p[0]]; else n[p[0]] = m.data; return n; };
  async function begin() {
    if (closed) return; for (const s of streams) s.close(); streams = [];
    try {
      await token(); let own = await read('owner');
      if (own == null && cfg.create) { await write('owner', me.uid); own = me.uid; }
      if (own == null) return H.fail('nogroup');
      let r = own === me.uid ? 'owner' : await read('members/' + me.uid);
      if (!r) { await write('members/' + me.uid, 'viewer'); r = 'viewer'; }
      if (r === 'blocked') return H.fail('blocked');
      // an editor link carries a secret that only the owner's page hands out. The database compares it, so the owner's phone can be closed
      if (r === 'viewer' && cfg.inv && !cfg.watch) try { await write('keys/' + me.uid, cfg.inv); await write('members/' + me.uid, 'editor'); r = 'editor'; } catch (e) { if (!e.denied) throw e; }
      if (r === 'owner') invite = await read('invite').catch(e => { if (e.denied) return null; throw e; });
      roleIs(r);
      if (r === 'viewer' && !cfg.watch) await write('asks/' + me.uid, String(cfg.who || 'Someone').slice(0, 30)).catch(() => {});
      const walk = (path, v) => { if (v == null) return; const parts = path.split('/').filter(Boolean); if (parts.length === 2) { if (typeof v === 'string') H.take(parts.join('/'), Store.json(v, null)); } else if (typeof v === 'object') for (const k of Object.keys(v)) walk([...parts, k].join('/'), v[k]); };
      await stream('data', m => { walk(m.path, m.data); if (m.path === '/') H.synced(); else H.live(); }, () => H.offline());
      if (r === 'owner') { await stream('asks', m => { asks = tree(asks, m); H.note(); }); await stream('members', m => { members = tree(members, m); known = true; H.note(); }); }
      else await stream('members/' + me.uid, m => { if (m.path !== '/') return; if (m.data === 'blocked' || m.data == null) { for (const s of streams) s.close(); roleIs(''); return H.fail('blocked'); } if (m.data !== role) roleIs(m.data); });
      clearTimeout(timer); timer = setTimeout(begin, Math.max(6e4, me.exp - Date.now() - 18e4));
    } catch (e) {
      if (e.http === 400 || e.http === 403) return H.fail('key');
      if (e.denied) return H.fail('rules');
      H.offline(); restart();
    }
  }
  return {
    start(h) { H = h; begin(); }, again() { again = 0; if (!streams.some(s => s.readyState === 1)) begin(); },
    // "save only if nobody changed it since I looked"; when somebody did, combine and try again
    async set(path, mix) {
      let raw, tag;
      const look = async () => {
        const r = await call('data/' + path, { headers: { 'X-Firebase-ETag': 'true' } });     // a dropped request is tried again later, never sent without the check
        if (!r.ok) throw Object.assign(new Error('read refused'), { denied: r.status === 401 || r.status === 403 });
        tag = r.headers.get('etag'); raw = await r.json();
      };
      await look();
      for (let i = 0; i < 12; i++) {
        const d = mix(typeof raw === 'string' ? Store.json(raw, null) : null); if (!d) return;
        const r = await call('data/' + path, { method: 'PUT', headers: tag ? { 'if-match': tag } : {}, body: JSON.stringify(JSON.stringify(d)) });
        if (r.ok) return;
        if (r.status !== 412) throw Object.assign(new Error('save refused: ' + r.status), { denied: r.status === 401 || r.status === 403 });
        await look();
      }
      throw new Error('too busy');
    },
    get role() { return role; }, get asks() { return asks; }, get members() { return members; }, get known() { return known; }, get invite() { return invite; }, async open(code) { await write('invite', code); invite = code; }, get uid() { return me?.uid; },
    async allow(uid, r) { await write('members/' + uid, r); await write('asks/' + uid, null); }
  };
};
if (typeof module !== 'undefined') module.exports = { Store, Backups, claudeCloud, fireCloud };
