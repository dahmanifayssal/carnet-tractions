/* Réseau d'abord, copie locale en secours : l'appli s'ouvre aussi sans connexion au parc. */
const CACHE = "carnet-tractions-v1";
const FICHIERS = ["./", "style.css", "app.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("carnet-tractions-") && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => await caches.match(e.request, { ignoreSearch:true, cacheName:CACHE }) || (e.request.mode === "navigate" ? caches.match("./", { cacheName:CACHE }) : Response.error())));
});
