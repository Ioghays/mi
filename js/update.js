// Автооновлення: на iPhone програма з екрана «Додому» не перезавантажується, а «прокидається» зі старим кодом.
// Кожна збірка має номер (js/version.js, його пише tools/build.py); при старті й поверненні на екран
// порівнюємо його зі свіжим version.json і, якщо вийшла нова версія, перезавантажуємось.
import { VERSION } from "./version.js";

const KEY = "mi.reloadedFor";

async function check() {
  if (VERSION === "dev") return;
  try {
    const res = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    const { v } = await res.json();
    if (!v || v === VERSION) return;
    // Захист від нескінченного перезавантаження, якщо телефон усе ще дає стару копію.
    if (sessionStorage.getItem(KEY) === v) return;
    sessionStorage.setItem(KEY, v);
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update().catch(() => {});
    location.reload();
  } catch {
    // офлайн — перевіримо наступного разу
  }
}

export function watchUpdates() {
  check();
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
}
