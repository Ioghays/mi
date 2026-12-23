// Сховище МИ: усе лежить як «записи» одного типу {id, kind, date, author, data}.
// Без config.js працює локально (демо на одному телефоні), з ним — через Supabase.
import { CONFIG } from "../config.js";

const LS_ITEMS = "mi.items";
const LS_ME = "mi.me";
const LS_CACHE = "mi.cloudCache"; // остання копія хмари — на випадок без інтернету
let offline = false;
export const isOffline = () => offline;

let items = [];
let sb = null;
// localStorage може бути недоступний (приватний режим, вбудований перегляд) — тоді працюємо в пам'яті.
export const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
let me = ls.get(LS_ME) || "artur";
const listeners = new Set();

export const PEOPLE = { artur: "Артур", tanya: "Таня" };
export const partnerOf = (who) => (who === "artur" ? "tanya" : "artur");
export const getMe = () => me;
export const isCloud = () => !!sb;

export function setMe(who) {
  me = who;
  ls.set(LS_ME, who);
  emit();
}

export function onChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function emit(changed) {
  listeners.forEach((cb) => cb(changed));
}

// randomUUID є лише на HTTPS; на запасній http-адресі — свій варіант.
const uid = () => crypto.randomUUID?.() ?? "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export async function init() {
  if (!CONFIG.SUPABASE_URL) {
    items = JSON.parse(ls.get(LS_ITEMS) || "[]");
    return;
  }
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm");
  sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

  // Посилання-запрошення: ?invite=base64("email:пароль") — входимо і прибираємо його з адреси.
  const invite = new URLSearchParams(location.search).get("invite");
  if (invite) {
    history.replaceState(null, "", location.pathname + location.hash);
    await loginWithInvite(invite);
  }
  // Без інтернету — показуємо останню збережену копію (лише перегляд), замість екрана входу.
  const cached = ls.get(LS_CACHE);
  const offlineCopy = () => {
    if (!cached || !ls.get(LS_ME)) return false;
    items = JSON.parse(cached);
    me = ls.get(LS_ME);
    offline = true;
    return true;
  };
  let session = null;
  try {
    session = (await sb.auth.getSession()).data.session;
  } catch {}
  if (!session) {
    if (!navigator.onLine && offlineCopy()) return;
    throw new Error("NO_SESSION");
  }
  const who = CONFIG.USERS[session.user.email?.toLowerCase()];
  if (!who) {
    await sb.auth.signOut();
    throw new Error("NO_SESSION");
  }
  me = who; // хто ти — завжди з акаунта, ніколи «за замовчуванням»
  ls.set(LS_ME, me);

  const { data, error } = await sb.from("items").select("*").order("created_at");
  if (error) {
    if (offlineCopy()) return;
    throw error;
  }
  items = data;
  ls.set(LS_CACHE, JSON.stringify(items));
  await signPhotos();
  setInterval(() => signPhotos(true), (SIGN_TTL / 2) * 1000); // оновлюємо посилання, поки програма відкрита

  sb.channel("items")
    .on("postgres_changes", { event: "*", schema: "public", table: "items" }, (p) => {
      if (p.eventType === "DELETE") items = items.filter((i) => i.id !== p.old.id);
      else {
        items = items.filter((i) => i.id !== p.new.id);
        items.push(p.new);
      }
      ls.set(LS_CACHE, JSON.stringify(items));
      emit(p.eventType === "DELETE" ? p.old : p.new);
      signPhotos();
    })
    .subscribe();
}

// Вхід за посиланням (або самим кодом з нього): стара сесія завжди замінюється, помилка не ховається.
export async function loginWithInvite(text) {
  const token = (String(text).match(/invite=([^&#\s]+)/) || [, String(text).trim()])[1];
  let email, password;
  try {
    [email, ...password] = atob(decodeURIComponent(token)).split(":");
    password = password.join(":");
  } catch {
    throw new Error("BAD_INVITE");
  }
  if (!email || !password) throw new Error("BAD_INVITE");
  await sb.auth.signOut();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error("BAD_INVITE");
}

export async function logout() {
  if (sb) await sb.auth.signOut();
  ls.set(LS_ME, "");
  location.reload();
}

function saveLocal() {
  if (!sb) ls.set(LS_ITEMS, JSON.stringify(items));
}

// Фото лежать у закритому сховищі: у записах — «sb://шлях», а показуємо тимчасові посилання (діють добу).
const signed = new Map();
const SIGN_TTL = 60 * 60 * 24;
export const photoUrl = (v) => (typeof v === "string" && v.startsWith("sb://") ? signed.get(v.slice(5)) || "" : v);

async function signPhotos(force = false) {
  if (!sb) return;
  const refs = new Set();
  const walk = (o) => {
    for (const v of Object.values(o || {})) {
      if (typeof v === "string" && v.startsWith("sb://")) refs.add(v.slice(5));
      else if (v && typeof v === "object") walk(v);
    }
  };
  items.forEach((i) => walk(i.data));
  const todo = [...refs].filter((p) => force || !signed.has(p));
  if (!todo.length) return;
  const { data } = await sb.storage.from("photos").createSignedUrls(todo, SIGN_TTL);
  (data || []).forEach((d) => d.signedUrl && signed.set(d.path, d.signedUrl));
  emit();
}

export function list(kind, filter) {
  return items.filter((i) => i.kind === kind && (!filter || filter(i)));
}

export const get = (id) => items.find((i) => i.id === id);

export async function add(kind, { date = null, data = {}, author = me, id = uid() } = {}) {
  const item = { id, kind, date, author, data, created_at: new Date().toISOString() };
  items.push(item);
  saveLocal();
  emit(item);
  if (sb) {
    const { error } = await sb.from("items").insert(item);
    if (error) console.error(error);
  }
  return item;
}

export async function update(id, patch) {
  const item = get(id);
  if (!item) return;
  if (patch.data) patch = { ...patch, data: { ...item.data, ...patch.data } };
  Object.assign(item, patch);
  saveLocal();
  emit(item);
  if (sb) {
    const { error } = await sb.from("items").update(patch).eq("id", id);
    if (error) console.error(error);
  }
}

export async function remove(id) {
  const item = get(id);
  items = items.filter((i) => i.id !== id);
  saveLocal();
  emit(item);
  if (sb) await sb.from("items").delete().eq("id", id);
}

// Налаштування пари — один запис kind=config з фіксованим id.
export function config() {
  return { start: CONFIG.START_DATE, wparty: "https://wparty.net", ...(get("config")?.data || {}) };
}

export async function setConfig(patch) {
  if (get("config")) return update("config", { data: patch });
  return add("config", { id: "config", data: patch });
}

// Фото стискаємо на телефоні: у хмару йде ~200-400 КБ замість 3-5 МБ.
export async function uploadPhoto(file) {
  const max = sb ? 1600 : 900;
  const blob = await compress(file, max, sb ? 0.82 : 0.7);
  if (!sb) {
    return await new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.readAsDataURL(blob);
    });
  }
  const path = `${uid()}.jpg`;
  const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = await sb.storage.from("photos").createSignedUrl(path, SIGN_TTL);
  signed.set(path, data.signedUrl);
  return "sb://" + path;
}

async function compress(file, max, quality) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob(ok, "image/jpeg", quality));
}

// Виклик хмарної функції (наприклад, scan-outfit) від імені залогіненого.
export async function invoke(name, body) {
  if (!sb) throw new Error("Потрібна хмара");
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) throw error;
  return data;
}

// Миттєві події без запису в базу (спільне малювання).
export function channel(name, onMsg) {
  if (!sb) return { send() {}, close() {} };
  const ch = sb.channel(name, { config: { broadcast: { self: false } } });
  ch.on("broadcast", { event: "m" }, ({ payload }) => onMsg(payload)).subscribe();
  return {
    send: (payload) => ch.send({ type: "broadcast", event: "m", payload }),
    close: () => sb.removeChannel(ch),
  };
}
