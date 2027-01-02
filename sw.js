/* Çevrimdışı çalışma: uygulama dosyalarını önbelleğe alır. /api istekleri asla önbelleğe alınmaz.
   Önbellek adındaki sayı uygulamanın sürüm numarasıdır: her yayında app.js'teki VERSION ile BİRLİKTE bir artırılır
   (uygulama, yeni sürüm çıkıp çıkmadığını bu dosyadaki sayıya bakarak anlar). */
const CACHE = 'pd-v26';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'core.js', 'seed.js', 'maas.js', 'gh.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/api/') >= 0) return;
  // Önce ağ (güncel sürüm), ağ yoksa önbellek. Tarayıcının kendi önbelleği atlanır ("no-cache": sunucuya her seferinde sorulur,
  // değişmediyse dosya yeniden indirilmez); böylece yeni yüklenen sürüm bir sonraki açılışta hemen gelir.
  const net = () => { try { return fetch(e.request, { cache: 'no-cache' }); } catch (err) { return fetch(e.request); } };
  e.respondWith(net().then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
