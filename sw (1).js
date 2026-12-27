// SoundBoost service worker: lets the app install and open offline.
// It tries the network first, so updates show quickly. Saved songs are kept in
// IndexedDB by offline.js, and My Downloads works without internet.
const CACHE = 'soundboost-v2';
const SHELL = [
  './', 'index.html', 'style.css', 'upload.css', 'script.js', 'extras.js', 'offline.js',
  'config.js', 'downloads.html', 'downloads.js', 'library.html', 'library.js',
  'icon-192.png', 'icon-512.png'
];

self.addEventListener('install', (e) => {
  // Cache each file on its own, so one missing file does not stop the rest
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;   // leave Supabase, ads and Audiomack alone

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
