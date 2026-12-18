// Cache-first app shell. Bump CACHE_NAME on EVERY change to a precached file,
// or the installed app keeps serving the old bundle.

const CACHE_NAME = 'ppl-v31';

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './src/core/program.js',
  './src/core/dates.js',
  './src/core/schema.js',
  './src/core/sets.js',
  './src/core/nutrition.js',
  './src/core/backup.js',
  './src/core/techniques.js',
  './src/core/demos.js',
  './src/core/timer.js',
  './src/core/plans.js',
  './src/core/foods.js',
  './src/core/recipes.js',
  './src/core/shopping.js',
  './src/core/records.js',
  './src/core/progression.js',
  './src/core/history.js',
  './src/core/bodyweight.js',
  './src/core/energy.js',
  './src/core/targets.js',
  './src/core/water.js',
  './src/core/stalls.js',
  './src/core/estimate.js',
  './src/data/store.js',
  './src/ui/dom.js',
  './src/ui/workout.js',
  './src/ui/protein.js',
  './src/ui/recipes.js',
  './src/ui/shopping.js',
  './src/ui/backup-ui.js',
  './src/ui/technique.js',
  './src/ui/timer-bar.js',
  './src/ui/plan.js',
  './src/ui/history.js',
  './src/ui/body.js',
  './src/ui/water.js',
  './fonts/Geist-Variable.woff2',
  './fonts/GeistMono-Variable.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './demos/incline-db-press.webp',
  './demos/flat-db-machine-press.webp',
  './demos/seated-db-shoulder-press.webp',
  './demos/cable-lateral-raise.webp',
  './demos/overhead-triceps-extension.webp',
  './demos/triceps-pushdown.webp',
  './demos/machine-chest-press-dips.webp',
  './demos/db-lateral-raise.webp',
  './demos/pullup-wide-lat-pulldown.webp',
  './demos/chest-supported-row.webp',
  './demos/seated-cable-row-wide.webp',
  './demos/face-pull.webp',
  './demos/rear-delt-fly.webp',
  './demos/db-cable-curl.webp',
  './demos/barbell-chest-supported-row.webp',
  './demos/lat-pulldown-neutral.webp',
  './demos/single-arm-db-row.webp',
  './demos/incline-db-curl.webp',
  './demos/hammer-curl.webp',
  './demos/back-squat.webp',
  './demos/leg-press.webp',
  './demos/bulgarian-split-squat.webp',
  './demos/leg-extension.webp',
  './demos/standing-calf-raise.webp',
  './demos/hanging-leg-raise.webp',
  './demos/romanian-trap-bar-deadlift.webp',
  './demos/lying-leg-curl.webp',
  './demos/hip-thrust-back-extension.webp',
  './demos/leg-press-feet-high.webp',
  './demos/seated-calf-raise.webp',
  './demos/cable-crunch.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  // Navigations: serve the shell so a deep link or refresh works offline.
  // The landing page under about/ is its own document, so it falls through to
  // the cache-then-network path below instead.
  if (request.mode === 'navigate' && !new URL(request.url).pathname.includes('/about/')) {
    event.respondWith(
      caches.match('./index.html').then((cached) => cached || fetch(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
