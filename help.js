'use strict';
// The Rules page, and asking Claude about a rule.
// ---- rules: how to score each game, and a box for asking Claude anything else about it ----
// Asking works on the Claude page only, on the Claude account of whoever is asking. Player names are never sent.
let asker = null, asking = null; const talk = {};                 // talk: the questions and answers so far, by game, until the page closes
const ruleText = (o, v) => o.c ? o.c.find(c => c[0] === v)?.[1] : o.n ? num(v) : v ? 'Yes' : 'No';
// the rules in use for a game: the one being played or set up when it is that game, otherwise what a new one would start with
function rulesNow(k) {
  const d = GAMES.defs[k], g = G(), live = !$('setup') && g && kindOf(g) === k, hr = live ? nowRules(g) : $('setup') && su.kind === k ? su.hr : houseFor(k);
  return { D: live ? F7.def(g) : d, hr, open: live ? GAMES.opening(F7.def(g)) : hr.open ?? GAMES.opening(d), goal: live ? g.goal : d ? d.goal : 200, mine: GAMES.options(k).filter(o => hr[o.k] !== undefined && hr[o.k] !== o.v), own: hr.own || [] };
}
function howTo(k) {
  const { D, hr, open, mine: L, own } = rulesNow(k);
  dlg('howd', `<h2>Rules</h2><label class="rule">Game<select id="rulegame">${KINDS().map(x => `<option value="${esc(x)}" ${x === k ? 'selected' : ''}>${esc(title(x))}</option>`).join('')}</select></label><h3>How to score</h3><ol class="steps">${FUN.how(k, D, open).map(t => `<li>${esc(t)}</li>`).join('')}</ol>${L.length || own.length ? `<h3>House rules</h3><ul class="lines">${L.map(o => `<li>${esc(o.t)}: <b>${esc(ruleText(o, hr[o.k]))}</b></li>`).join('')}${own.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<h3>Ask a question</h3><div id="qa" data-k="${esc(k)}"></div><div id="qform"></div><div class="stack">${btn('close', 'Close', '', 'howd')}</div>`, () => asking?.abort());
  if (inClaude && asker === null) claude.use('sample').then(f => { asker = f || false; drawForm(); }).catch(() => { asker = false; drawForm(); });
  drawQa(k); drawForm();
}
function drawQa(k) {
  if ($('qa')?.dataset.k !== k) return;
  put($('qa'), (talk[k] || []).map(x => `<div class="q"><b>${esc(x.q)}</b><p class="a" ${x.busy ? 'aria-busy="true"' : ''}>${esc(x.a || (x.busy ? 'Looking it up…' : ''))}</p>${x.err ? `<p class="warn">${esc(x.err)}</p>` : ''}${x.src?.length ? `<p class="muted">From ${x.src.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join(', ')}</p>` : ''}</div>`).join(''));
}
function drawForm() {
  const f = $('qform'), k = $('qa')?.dataset.k; if (!f) return;
  if (!inClaude || asker === false) return put(f, '<p>Asking questions works when you open this page in Claude and sign in.</p>');
  const L = talk[k] || [], busy = !!asking, typed = $('qtext')?.value || '';
  put(f, `${L.length ? '' : `<div class="pick">${FUN.tryAsking(k).map(q => btn('askq', esc(q), '', esc(q))).join('')}</div>`}<div class="stack"><textarea id="qtext" rows="2" maxlength="400" aria-label="Your question about ${esc(title(k))}" placeholder="${L.length ? 'Ask something else' : 'Type your question'}" enterkeyhint="send"></textarea>${busy ? btn('askstop', 'Stop', '') : btn('askq', 'Ask', 'red')}</div><p class="muted">Claude answers, and it can get things wrong. If it matters, check the rule book.${L.length ? '' : ' It uses your own Claude account, and asks you first.'}</p>`);
  if (typed && !$('qtext').value) $('qtext').value = typed;
}
// what Claude is told before the question: this game's rules as the app scores them, and nothing about who is playing
function briefing(k) {
  const { D, hr, open, goal, mine, own } = rulesNow(k), all = GAMES.options(k).filter(o => !mine.includes(o) && !o.note);
  return `A family is playing ${title(k)} right now and has a question about the rules. Answer it for them.

How to answer:
- Start with the answer itself, such as "Yes" or "No, you have to draw first". Then add one or two short sentences if they help. Stay under 70 words.
- Use simple words that a 7 year old can follow. Plain text only: no headings, lists, bold or links.
- The rules below are the ones this family uses. If they answer the question, go by them, even if the official rules differ. When a house rule decides it, say so.
- For anything they don't cover, use the official rules of ${title(k)}. If you can search and you aren't sure, check the publisher's rules or another trustworthy rules page first.
- If families or editions really do differ, say what the official rule is, then the other common way. If you can't find out, say you aren't sure. Never make up a rule.
- Only answer questions about games. For anything else, say that you can only help with game rules.

How this family scores ${title(k)}:
${FUN.how(k, D, open).map(t => '- ' + t).join('\n')}${goal ? `\n- This game is played to ${num(goal)}${D?.span ? ' ' + turnWord(k) + 's' : ''}.` : ''}
House rules they changed: ${mine.length || own.length ? mine.map(o => `${o.t}: ${ruleText(o, hr[o.k])}`).concat(own).join('; ') : 'none'}.
${all.length ? `Usual settings: ${all.map(o => `${o.t}: ${ruleText(o, o.v)}`).join('; ')}.` : ''}`;
}
const ASKERR = { rate_limited: 'That\'s too many questions for now. Wait a bit, then try again.', session_expired: 'You\'re signed out of Claude. Sign in again, then ask.', refused: 'Claude couldn\'t answer that one. Try asking it another way.', empty_completion: 'No answer came back. Try asking it another way.', not_granted: 'Claude wasn\'t allowed to answer. To change that, reload the page and ask again.', sampling_disabled: 'This Claude account can\'t answer questions here.' };
async function askRule(q) {
  const k = $('qa')?.dataset.k; q = String(q || $('qtext')?.value || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!k || asking) return; if (!q) { $('qtext')?.focus(); return; }
  const L = talk[k] ??= [], x = { q, a: '', busy: true }, ctl = asking = new AbortController(); if ($('qtext')) $('qtext').value = '';
  const before = L.filter(y => y.a && !y.err).slice(-6).flatMap(y => [{ role: 'user', content: y.q }, { role: 'assistant', content: y.a }]); L.push(x);
  const say = t => t.replace(/\*\*|__|^#+ /gm, ''); drawQa(k); drawForm(); $('qa')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  try {
    if (asker === null) asker = await claude.use('sample') || false;
    if (!asker) throw { code: 'not_granted' };
    const web = !!(await asker.limits?.().catch(() => null))?.webSearch;
    const r = await asker([{ role: 'user', content: briefing(k) }, ...before, { role: 'user', content: q }], { cache: false, signal: ctl.signal, ...(web ? { webSearch: true } : {}), onText: ({ text }) => { x.a = say(text); const el = $('qa')?.dataset.k === k && $('qa').lastElementChild?.querySelector('.a'); if (el) { el.textContent = x.a; last.delete($('qa')); } } });
    x.a = say(r.text); if (r.truncated) x.err = 'The answer was cut short. Try a smaller question.';
    x.src = (Array.isArray(r.sources) ? r.sources : []).filter(s => /^https?:\/\//.test(s?.url || '')).slice(0, 3).map(s => ({ url: s.url, title: String(s.title || new URL(s.url).hostname).slice(0, 60) }));
    announce(x.a);
  } catch (e) {
    const c = e?.code; if (c === 'refused') x.a = ''; else if (e?.text) x.a = say(e.text);
    if (c === 'cancelled') { if (!x.a) x.err = 'Stopped.'; } else x.err = ASKERR[c] || 'That didn\'t go through. Check your connection and try again.';
    if (['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(c)) asker = false;
  }
  x.busy = false; if (asking === ctl) asking = null; drawQa(k); drawForm();
}
