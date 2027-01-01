const CACHE_NAME = 'worship-chord-v28';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=28',
  './manifest.json',
  './logo.png?v=23',
  './icon-180.png?v=23',
  './icon-192.png?v=23',
  './icon-512.png',
  './js/app.js?v=28',
  './js/i18n.js?v=28',
  './js/firebase.js?v=28',
  './js/chinese_catalog.js?v=27',
  './js/english_catalog.js?v=28',
  './js/tamil_catalog.js?v=28',
  './js/chord_diagrams.js?v=28',
  './js/projection.js?v=28',
  './js/youtube.js?v=26',
  './js/pdf.js?v=21',
  './js/sort.js',
  './js/transpose.js',
  './js/parser.js',
  './js/songs.js?v=21'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Never intercept Firebase Auth / Firestore / Google / FormSubmit external API requests
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
