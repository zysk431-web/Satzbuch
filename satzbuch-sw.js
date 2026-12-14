/* Satzbuch – Service Worker: macht die App offline nutzbar.
   Bei einer neuen Version VERSION hochzählen, dann holt sich das Handy die neuen Dateien. */
const VERSION = 'satzbuch-v13';
/* Eindeutige Dateinamen (satzbuch-…), damit sich Satzbuch und Ruhepol auf GitHub nie gegenseitig überschreiben. */
const SHELL = ['./', './index.html', './satzbuch.webmanifest', './satzbuch-icon-192.png', './satzbuch-icon-512.png', './satzbuch-apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Nur eigene alte Speicher löschen – andere Apps unter derselben github.io-Adresse (z. B. Ruhepol) nicht anfassen
      .then(keys => Promise.all(keys.filter(k => k.startsWith('satzbuch-') && k !== VERSION && k !== 'satzbuch-fonts').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Schriften von Google: einmal laden, dann aus dem Speicher
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('satzbuch-fonts').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); c.put(req, res.clone()); return res; }
      catch (err) { return new Response('', { status: 504 }); }
    }));
    return;
  }

  if (url.origin !== location.origin) return;

  // Eigene Dateien: sofort aus dem Speicher, im Hintergrund aktualisieren
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
    const net = fetch(req).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || new Response('Offline', { status: 503 });
  }));
});
