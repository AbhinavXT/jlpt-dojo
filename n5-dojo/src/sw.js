// Offline cache for the installed app (build.py copies this next to n5-dojo.html and stamps the version).
// The app page is cached on install; PDFs and audio are cached the first time you open them.
const CACHE = "n5dojo-__VERSION__";
const CORE = ["n5-dojo.html", "manifest.webmanifest", "n5-dojo-icon.svg", "n5-dojo-icon-maskable.svg", "n5-dojo-icon-192.png", "n5-dojo-icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("n5dojo-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // GitHub sync etc. go straight to the network
  // the app page: network first (so updates arrive), cache when offline; everything else: cache first
  const page = u.pathname.endsWith("/n5-dojo.html") || u.pathname.endsWith("/");
  e.respondWith(page
    ? fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put("n5-dojo.html", c)); return r; }).catch(() => caches.match("n5-dojo.html"))
    : caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })));
});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow("n5-dojo.html#today"))); });
