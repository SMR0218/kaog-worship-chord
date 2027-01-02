const CACHE_NAME = 'worship-chord-v38';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=38',
  './manifest.json',
  './logo.png?v=23',
  './icon-180.png?v=23',
  './icon-192.png?v=23',
  './icon-512.png',
  './covers/cover-01.jpg',
  './covers/cover-02.jpg',
  './covers/cover-03.jpg',
  './covers/cover-04.jpg',
  './covers/cover-05.jpg',
  './covers/cover-06.jpg',
  './covers/zh-08.jpg',
  './covers/zh-09.jpg',
  './covers/cover-07.jpg',
  './covers/cover-08.jpg',
  './covers/cover-09.jpg',
  './covers/cover-10.jpg',
  './covers/cover-11.jpg',
  './covers/en-06.jpg',
  './covers/en-07.jpg',
  './covers/en-08.jpg',
  './covers/ta-01.jpg',
  './covers/ta-02.jpg',
  './covers/ta-03.jpg',
  './covers/ta-04.jpg',
  './covers/ta-05.jpg',
  './covers/ta-06.jpg',
  './covers/ta-07.jpg',
  './covers/ta-08.jpg',
  './covers/ms-01.jpg',
  './covers/ms-02.jpg',
  './covers/ms-03.jpg',
  './covers/ms-04.jpg',
  './covers/ms-05.jpg',
  './covers/ms-06.jpg',
  './covers/ms-07.jpg',
  './covers/ms-08.jpg',
  './js/app.js?v=38',
  './js/i18n.js?v=37',
  './js/firebase.js?v=37',
  './js/roster_parser.js?v=37',
  './js/setlist_parser.js?v=37',
  './js/chinese_catalog.js?v=27',
  './js/english_catalog.js?v=28',
  './js/malay_catalog.js?v=37',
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
