'use strict';
// Everything that moves: redrawing without flicker, numbers that count up, confetti, and the small shakes and pops.
// Nothing here changes a score. If someone asks their device for less movement, it all switches off.
const MOVE = (() => {
  let allowed = () => true;
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), on = () => allowed() && !calm.matches && document.visibilityState === 'visible';

  // ---- redrawing ----
  // Changes the page to match new markup and leaves everything that is already right alone, so colors can fade, bars can
  // slide, focus stays put and nothing blinks. `touched` hears about every element whose content was rewritten.
  const tag = n => n.nodeType === 1 ? [n.nodeName, n.id, n.dataset?.act, n.dataset?.v, n.getAttribute('class')?.split(' ')[0]].join('|') : '#' + n.nodeType;
  function match(x, y, touched) {
    if (x.nodeType !== 1) { if (x.data !== y.data) x.data = y.data; return; }
    for (const a of [...x.attributes]) if (!y.hasAttribute(a.name)) x.removeAttribute(a.name);
    for (const a of y.attributes) if (x.getAttribute(a.name) !== a.value) x.setAttribute(a.name, a.value);
    touched(x); morph(x, y, touched);
    if (x.nodeName === 'INPUT' && (x.type === 'checkbox' || x.type === 'radio')) x.checked = y.hasAttribute('checked');
    else if (x.nodeName === 'INPUT' && x.type !== 'file' || x.nodeName === 'TEXTAREA') { const v = x.nodeName === 'INPUT' ? y.getAttribute('value') || '' : y.textContent; if (x.value !== v) x.value = v; }
    else if (x.nodeName === 'SELECT' && x.value !== y.value) x.value = y.value;
  }
  function morph(old, now, touched) {
    let x = old.firstChild;
    for (let y = now.firstChild, next; y; y = next) {
      next = y.nextSibling; const t = tag(y); let z = x;
      while (z && tag(z) !== t) z = z.nextSibling;
      if (!z) { old.insertBefore(y, x); continue; }
      while (x !== z) { const gone = x; x = x.nextSibling; gone.remove(); }
      match(x, y, touched); x = x.nextSibling;
    }
    while (x) { const gone = x; x = x.nextSibling; gone.remove(); }
  }
  function draw(el, html, touched) { const t = document.createElement('template'); t.innerHTML = html; morph(el, t.content, touched); }

  // ---- numbers that count to their new value ----
  // Markup holds the real number and data-n; this only plays the way there. `write` turns a number into text.
  const at = new Map();
  function count(root, scope, write) {
    for (const el of root.querySelectorAll('[data-n]')) {
      const key = scope + '|' + el.dataset.k, to = +el.dataset.n, s = at.get(key);
      if (!s || !on()) { at.set(key, { v: to, to }); continue; }
      if (s.el === el && s.to === to && s.run) { el.textContent = write(s.v); continue; }
      if (s.v === to) { s.to = to; s.el = el; continue; }
      const from = s.v, t0 = performance.now(), ms = Math.min(700, 260 + Math.abs(to - from) * 6), id = Symbol();
      Object.assign(s, { el, to, run: id }); el.textContent = write(from);
      const step = now => {
        if (s.run !== id) return; const p = Math.min(1, Math.max(0, (now - t0) / ms)); s.v = p === 1 ? to : Math.round(from + (to - from) * (1 - (1 - p) ** 3));
        if (el.isConnected) el.textContent = write(s.v); if (p < 1) requestAnimationFrame(step); else s.run = null;
      };
      requestAnimationFrame(step);
    }
  }
  const settle = root => { for (const el of root.querySelectorAll('[data-n]')) if (el.dataset.t) el.textContent = el.dataset.t; };

  // ---- paper ----
  let sheet = null, bits = [], prev = 0;
  function stage() {
    if (!sheet) { sheet = document.createElement('canvas'); sheet.className = 'conf'; sheet.setAttribute('aria-hidden', 'true'); if (sheet.showPopover) sheet.popover = 'manual'; document.body.append(sheet); }
    const d = Math.min(2, devicePixelRatio || 1); if (sheet.width !== innerWidth * d || sheet.height !== innerHeight * d) { sheet.width = innerWidth * d; sheet.height = innerHeight * d; }
    try { sheet.hidePopover?.(); } catch {} try { sheet.showPopover?.(); } catch {}      // back on top of any pop-up
    return d;
  }
  function run() {
    if (prev) return; prev = performance.now();
    const step = now => {
      if (!sheet) { prev = 0; return; }
      const c = sheet.getContext('2d'), d = sheet.width / innerWidth, dt = Math.min(.034, (now - prev) / 1000); prev = now; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
      bits = bits.filter(b => {
        if ((b.wait -= dt) > 0) return true; b.age += dt; if (b.age > b.life || b.y > innerHeight + 30) return false;
        const drag = Math.exp(-b.drag * dt); b.vx = b.vx * drag + Math.sin(b.age * b.sway + b.a) * 26 * dt; b.vy = b.vy * drag + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; b.f += b.flip * dt;
        c.save(); c.globalAlpha = Math.min(1, (b.life - b.age) / .45); c.translate(b.x, b.y); c.rotate(b.a); c.scale(1, Math.cos(b.f)); c.fillStyle = b.c;
        if (b.round) { c.beginPath(); c.arc(0, 0, b.w / 2, 0, 7); c.fill(); } else c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        c.restore(); return true;
      });
      if (bits.length) requestAnimationFrame(step); else { prev = 0; clear(); }
    };
    requestAnimationFrame(step);
  }
  function clear() { bits = []; sheet?.remove(); sheet = null; }
  const R = (a, b) => a + Math.random() * (b - a);
  const bit = (x, y, ang, v, c, big, wait = 0, life = 4) => ({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, c: c[Math.random() * c.length | 0], w: big * R(.55, 1), h: big * R(.9, 1.6), round: Math.random() < .18, a: R(0, 6), f: R(0, 6), spin: R(-5, 5), flip: R(4, 11), sway: R(2, 5), g: 900, drag: 1.7, age: 0, life: life * R(.75, 1), wait });
  // two shots from the bottom corners, then a second, smaller pair
  function party(colors) {
    if (!on()) return; stage(); const W = innerWidth, H = innerHeight, big = Math.max(8, Math.min(W, H) / 62), n = Math.round(Math.min(110, 45 + W / 12)), v = Math.sqrt(H) * 96;
    for (const [side, late, part] of [[0, 0, 1], [1, .08, 1], [0, .5, .35], [1, .6, .35]]) for (let i = 0; i < n * part; i++) { const a = side ? R(-2.25, -1.72) : R(-1.42, -.89); bits.push(bit(side ? W + 8 : -8, H * R(.86, 1), a, v * R(.5, 1.12), colors, big, late + R(0, .14), 3)); }
    run();
  }
  // a small pop from the middle of one thing on the page
  function pop(el, colors, n = 22) {
    if (!on() || !el) return; const b = el.getBoundingClientRect(); if (!b.width) return; stage();
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.15, .15), k = bit(b.x + b.width / 2 + Math.cos(a) * b.width * .5, b.y + b.height / 2 + Math.sin(a) * b.height * .5, a, R(200, 460), colors, Math.max(7, Math.min(16, b.height / 9)), 0, .7); k.g = 300; k.drag = 5; bits.push(k); }
    run();
  }
  // ---- one-off moves ----
  const play = (el, frames, o) => { if (on() && el?.animate) el.animate(frames, o); };
  const shake = el => play(el, [0, -7, 6, -5, 3, -1, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: 'ease-out' });
  const bump = el => play(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: .35 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  // a card turning over, already part way round on its first frame so it never blinks out
  const turn = el => play(el, [{ transform: 'perspective(320px) rotateY(58deg) translateY(-5px)' }, { transform: 'perspective(320px) rotateY(-9deg) translateY(-3px)', offset: .62 }, { transform: 'none' }], { duration: 230, easing: 'ease-out' });
  const chill = el => play(el, [{ boxShadow: '0 0 0 0 #8fd0ff' }, { boxShadow: '0 0 0 7px #8fd0ff', offset: .3 }, { boxShadow: '0 0 0 14px #8fd0ff00' }], { duration: 620, easing: 'ease-out' });
  // a pop-up that has just closed slides away instead of vanishing. It's only a picture by then: nothing in it works.
  function leave(d) {
    if (!on() || !d.animate || !d.isConnected) return d.remove();
    d.classList.remove('fresh'); d.id = ''; d.inert = true; d.setAttribute('aria-hidden', 'true'); for (const x of d.querySelectorAll('[id]')) x.removeAttribute('id'); for (const x of d.querySelectorAll('[data-act]')) x.removeAttribute('data-act'); d.classList.add('leave');
    const dim = document.createElement('div'); dim.className = 'scrim'; if (!document.querySelector('dialog[open]')) d.before(dim); dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 210, fill: 'forwards' });
    const low = innerWidth < 600, a = d.animate(low ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: low ? 210 : 130, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }), end = () => { d.remove(); dim.remove(); }; a.onfinish = a.oncancel = end; setTimeout(end, 400);
  }
  return { draw, count, settle, party, pop, clear, shake, bump, turn, chill, leave, on, rule: f => { allowed = f; } };
})();
