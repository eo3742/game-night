'use strict';
// Keeps a copy of the app on the device so it opens with no internet. It never touches scores.
const NAME = 'flip7-app-30', FILES = ['./', 'index.html', 'style.css', 'config.js', 'qrcode.js', 'games.js', 'core.js', 'store.js', 'fun.js', 'insight.js', 'personal.js', 'motion.js', 'base.js', 'screens.js', 'pads.js', 'setup.js', 'data.js', 'help.js', 'pages.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts.css'];
let stuck = 0;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('flip7-app-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), mine = u.origin === location.origin && FILES.some(f => new URL(f, registration.scope).pathname === u.pathname);
  if (e.request.method !== 'GET' || !mine) return;
  // the newest version when it comes quickly, the saved copy when it doesn't. Either way the saved copy is brought up to date
  const net = fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(NAME).then(x => x.put(e.request, c))); } return r; }), kept = () => caches.match(e.request, { ignoreSearch: true });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise((yes, no) => { const t = setTimeout(async () => { stuck = Date.now(); const r = await kept(); if (r) yes(r); }, Date.now() - stuck < 60000 ? 100 : 2000);      // once the line is known to be stuck, the other files don't wait again
    net.then(r => { stuck = 0; clearTimeout(t); yes(r); }, async err => { clearTimeout(t); const r = await kept(); r ? yes(r) : no(err); }); }));
});
