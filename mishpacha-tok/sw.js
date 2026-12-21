// שומר את קובצי האפליקציה עצמה, כדי שהיא תיפתח גם בלי אינטרנט.
// רשת קודם: כל עדכון באפליקציה מגיע מיד, והעותק השמור משמש רק כשאין חיבור.
const SHELL = "mishpacha-tok-shell-v1";
const LIBS = ["https://www.gstatic.com/firebasejs/", "https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  const lib = LIBS.some((p) => req.url.startsWith(p));
  if (!sameOrigin && !lib) return; // סרטונים ונתונים מטופלים בנפרד
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    try {
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: sameOrigin })) || Response.error();
    }
  })());
});
