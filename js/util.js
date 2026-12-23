// Дати (лише локальний час, без UTC-зсувів), DOM-хелпери, шторки та спрайти.
import * as store from "./store.js";
import { heroByName } from "./hero.js";

export const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s, n) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const today = () => ymd();

export const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
export const MONTHS_NOM = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень", "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];
export const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

export const human = (s, withYear = true) => {
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? " " + d.getFullYear() : ""}`;
};

export function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return "щойно";
  if (m < 60) return `${m} хв тому`;
  if (m < 60 * 24) return `${Math.round(m / 60)} год тому`;
  return `${Math.round(m / 1440)} дн тому`;
}

export function season(s) {
  const m = parse(s).getMonth();
  if (m === 11 || m < 2) return "winter";
  if (m < 5) return "spring";
  if (m < 8) return "summer";
  return "autumn";
}

export function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}

// h("div.card", {onclick}, ...children)
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split(".");
  const el = document.createElement(name || "div");
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k === "html") el.innerHTML = v;
    else if (k === "src") el.src = store.photoUrl(v); // фото з закритого сховища → тимчасове посилання
    else if (k in el && k !== "list") el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(kid));
  }
  return el;
}

export function sheet(title, ...content) {
  const close = () => {
    wrap.classList.remove("open");
    setTimeout(() => wrap.remove(), 250);
  };
  const wrap = h("div.sheet-wrap", { onclick: (e) => e.target === wrap && close() },
    h("div.sheet", {},
      h("div.sheet-head", {}, h("h3", {}, title), h("button.icon", { onclick: close, "aria-label": "Закрити" }, "✕")),
      h("div.sheet-body", {}, ...content)));
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add("open"));
  return { close, body: wrap.querySelector(".sheet-body") };
}

// Замість confirm(): той блокується у вбудованих переглядачах.
export function ask(text, yes = "Так, видалити") {
  return new Promise((ok) => {
    let answered = false;
    const done = (v) => {
      answered = true;
      ok(v);
      s.close();
    };
    const s = sheet(text,
      h("div.grid2", {},
        h("button.btn", { onclick: () => done(false) }, "Скасувати"),
        h("button.btn.primary", { onclick: () => done(true) }, yes)));
    s.body.closest(".sheet-wrap").addEventListener("click", (e) => !answered && e.target === e.currentTarget && ok(false));
  });
}

export function toast(text) {
  const t = h("div.toast", {}, text);
  document.body.append(t);
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => {
    t.classList.remove("show");
    setTimeout(() => t.remove(), 300);
  }, 2400);
}

export function pickFile(accept = "image/*") {
  return new Promise((ok) => {
    const i = h("input", { type: "file", accept, onchange: () => ok(i.files[0] || null) });
    i.click();
  });
}

// Спрайти: смужка 4 квадратні кадри у sprites/<name>.png. Розмір кадру = висота PNG,
// тож 32x32, 64x64 чи більші підхоплюються без змін коду.
const sheets = {};
export function loadSprite(name) {
  if (name.startsWith("hero:")) return heroByName(name); // збирається з гардероба, не з файлу
  if (!sheets[name]) {
    sheets[name] = new Image();
    sheets[name].src = `sprites/${name}.png`;
  }
  return sheets[name];
}

// Стиль героїв обирається в налаштуваннях: класичний (32px, за замовчуванням) або детальний (112px).
export const STYLES = { classic: "Класичний", detail: "Детальний" };
export const currentStyle = (style = store.config().style) => (style === "detail" || style === "hd" ? "detail" : "classic");
// Гардероб «Класичного» стилю: образ за місяцем або обраний для моменту. «Детальний» поки лише зимовий.
export const OUTFITS = { auto: "За порою року", winter: "Зима · пуховики", spring: "Весна · кофти", summer: "Літо · футболки",
  autumn: "Осінь · тренч і бомбер", beach: "Пляж", party: "Вечірка · біле" };
const BY_MONTH = ["winter", "winter", "spring", "spring", "summer", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
export const outfitFor = (date, chosen) => (chosen && chosen !== "auto" && OUTFITS[chosen] ? chosen : BY_MONTH[parse(date).getMonth()]);
// «Детальний»: 4 сезони готовими PNG (пляж — літній, вечірка — весняний образ, поки не намалювали окремо).
const DETAIL = { winter: "", spring: "_spring", summer: "_summer", autumn: "_autumn", beach: "_summer", party: "_spring" };
export const spriteName = (who, style, outfit = "winter") =>
  currentStyle(style) === "detail" ? who + (DETAIL[outfit] ?? "") : `hero:${who}:${outfit || "winter"}`;

// Екранний розмір кадру: маленькі спрайти збільшуємо, великі малюємо 1:1.
export const spriteSize = (f) => (f <= 32 ? f * 3 : f <= 80 ? f * 2 : f);

const ready = (img) => img instanceof HTMLCanvasElement || (img.complete && img.height > 0);

// size — висота кадру на екрані в пікселях канвасу; (x, y) — точка під ногами.
export function drawSprite(ctx, name, frame, x, y, size, flip = false) {
  const img = loadSprite(name);
  if (!ready(img)) return;
  const f = img.height;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, frame * f, 0, f, f, -size / 2, -size, size, size);
  ctx.restore();
}

// Статичний портрет (голова й плечі) для аватарок.
export function avatar(name, size = 96) {
  const c = h("canvas.avatar", { width: size, height: size });
  const ctx = c.getContext("2d");
  const img = loadSprite(name);
  const draw = () => {
    // Де в кадрі голова: класичний 32px (верхні 2/3 кадру), детальний 112px (верхня п'ятина).
    const f = img.height;
    const [x, y, w, hh] = f <= 64 ? [4 / 32, 2 / 32, 24 / 32, 22 / 32] : [0.32, 0.02, 0.36, 0.36];
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, x * f, y * f, w * f, hh * f, 0, size * 0.08, size, size * hh / w);
  };
  ready(img) ? draw() : img.addEventListener("load", draw, { once: true });
  return c;
}
