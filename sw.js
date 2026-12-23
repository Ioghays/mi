// Програма повністю зберігається в телефоні: відкривається, навіть коли сервер (ноут чи A12) вимкнений.
// Онлайн — спершу свіжі файли з сервера; офлайн — збережені. Дані й сповіщення йдуть через хмару.
const CACHE = "mi-20261224-005254";

// Під час встановлення одразу зберігаємо всі файли програми за списком files.json (його пише build.py).
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  try {
    const list = await (await fetch("files.json", { cache: "no-store" })).json();
    await c.addAll(["./", ...list.filter((f) => f !== "files.json")]);
  } catch {
    // локальний запуск без files.json — збережемо файли по ходу роботи
  }
  await self.skipWaiting();
})()));

// Нова версія — старі копії файлів прибираємо.
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === "https://cdn.jsdelivr.net") {  // версійна адреса — не змінюється, беремо збережену
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(async () =>
        // Сервер недоступний: беремо збережене (сторінку — без ?invite та інших параметрів).
        (await caches.match(e.request, { ignoreSearch: true })) ||
        (e.request.mode === "navigate" ? caches.match("./") : Response.error()))
  );
});

// Push-сповіщення від supabase/functions/notify.
self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || "МИ", {
    body: d.body || "",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: d.tag,
    data: { url: d.url || "./" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = new URL(e.notification.data.url || "./", self.registration.scope).href;
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (all.length) {
      await all[0].focus();
      return all[0].navigate(url).catch(() => {});
    }
    return self.clients.openWindow(url);
  })());
});
