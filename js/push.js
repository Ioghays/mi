// Web Push: телефон підписується, підписка лягає записом kind=push,
// а серверна функція supabase/functions/notify шле на неї поцілунки, «скучаю» тощо.
import { CONFIG } from "../config.js";
import * as store from "./store.js";

export function pushStatus() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return /iPhone|iPad/.test(navigator.userAgent)
      ? "Спершу додай МИ на екран «Додому» (Safari → Поділитися → На екран Додому) і відкрий звідти."
      : "Цей браузер не підтримує сповіщення.";
  }
  if (!store.isCloud() || !CONFIG.VAPID_PUBLIC_KEY) return "Запрацює після підключення хмари.";
  if (Notification.permission === "granted") return "on";
  if (Notification.permission === "denied") return "Сповіщення заборонені в налаштуваннях телефона.";
  return "off";
}

const b64 = (s) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob((s + pad).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
};

export async function enablePush() {
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Дозвіл не надано");
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(CONFIG.VAPID_PUBLIC_KEY) }));
  // Один запис на пристрій: id з хешу адреси підписки.
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint));
  const id = "push-" + [...new Uint8Array(hash)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (store.get(id)) await store.update(id, { data: sub.toJSON() });
  else await store.add("push", { id, data: sub.toJSON() });
}
