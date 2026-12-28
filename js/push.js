// Web Push: телефон підписується, підписка лягає записом kind=push,
// а серверна функція supabase/functions/notify шле на неї поцілунки, «скучаю», малювання тощо.
import { CONFIG } from "../config.js";
import * as store from "./store.js";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const standaloneIOS = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;

// «Увімкнено» — лише коли підписка саме цього пристрою (і цієї адреси програми) лежить у базі.
// Підписка прив'язана до адреси: після зміни посилання стара в базі є, а нова іконка нічого не отримує.
const DEVICE_KEY = "mi-push-id";
const deviceId = () => { try { return localStorage.getItem(DEVICE_KEY); } catch { return null; } };
export const subscribed = () => {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const id = deviceId();
  return !!id && store.get(id)?.author === store.getMe();
};

export function pushStatus() {
  if (!pushSupported()) {
    return standaloneIOS() || /iPhone|iPad/.test(navigator.userAgent)
      ? "Відкрий МИ з іконки на екрані «Додому» (Safari → Поділитися → На екран Додому) — у вкладці Safari iPhone сповіщень не дає."
      : "Цей браузер не підтримує сповіщення.";
  }
  if (!store.isCloud() || !CONFIG.VAPID_PUBLIC_KEY) return "Запрацює, коли ти увійдеш за своїм посиланням.";
  if (Notification.permission === "denied") return "Сповіщення для МИ вимкнені: Параметри iPhone → Сповіщення → МИ → Дозволити.";
  return subscribed() ? "on" : "off";
}

const b64 = (s) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob((s + pad).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
};

const withTimeout = (p, ms, text) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(text)), ms))]);

// ask=true — з кнопки (iPhone питає дозвіл лише після тапу); ask=false — тихе відновлення при запуску.
export async function ensurePush({ ask = false } = {}) {
  if (!pushSupported() || !store.isCloud() || !CONFIG.VAPID_PUBLIC_KEY) return false;
  if (Notification.permission !== "granted") {
    if (!ask) return false;
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Дозвіл не надано");
  }
  navigator.serviceWorker.register("sw.js").catch(() => {});
  const reg = await withTimeout(navigator.serviceWorker.ready, 10000, "Фонова частина ще не запустилась — спробуй ще раз за хвилину");
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(CONFIG.VAPID_PUBLIC_KEY) }));
  // Один запис на пристрій: id з хешу адреси підписки.
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint));
  const id = "push-" + [...new Uint8Array(hash)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  const mine = store.get(id);
  if (!mine) await store.add("push", { id, data: sub.toJSON() });
  else if (mine.author !== store.getMe() || mine.data.endpoint !== sub.endpoint) await store.update(id, { author: store.getMe(), data: sub.toJSON() });
  try { localStorage.setItem(DEVICE_KEY, id); } catch {}
  return true;
}

// Сумісність зі старим кодом налаштувань.
export const enablePush = () => ensurePush({ ask: true });
