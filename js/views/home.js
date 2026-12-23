import * as store from "../store.js";
import { PEOPLE, partnerOf } from "../store.js";
import { h, today, addDays, diffDays, human, ago, plural, parse, WEEKDAYS, avatar, sheet, pickFile, toast, spriteName, outfitFor } from "../util.js";
import { MOODS, SIGNALS, QUESTIONS } from "../data.js";
import { cycleInfo } from "../cycle.js";

const LS_SEEN = "mi.seenSignal";

export const daysTogether = () => diffDays(store.config().start, today()) + 1;
export const questionOfDay = () => QUESTIONS[(daysTogether() - 1) % QUESTIONS.length];

export function moodOf(who) {
  const shiftToday = store.list("shift", (i) => i.author === who && i.date === today()).length > 0;
  const last = store.list("mood", (i) => i.author === who).sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
  // Якщо сьогодні зміна, а настрій не оновлювали з учора — «Працюю» автоматично.
  if (shiftToday && (!last || last.date < today())) return { ...MOODS.find((m) => m.id === "work"), auto: true };
  if (!last) return { e: "🙂", t: "Ще не обрано" };
  return MOODS.find((m) => m.id === last.data.mood) || { e: "🙂", t: "—" };
}

const moodLabel = (m, who) => (who === "tanya" && m.tF) || m.t;

// Портрет: картинка з art/, якщо є, інакше піксельний спрайт.
function portrait(who) {
  const ring = h("div.ring");
  const img = h("img", { src: `art/${who}.png`, alt: PEOPLE[who], style: { width: "100%", height: "100%", objectFit: "cover" } });
  img.onerror = () => img.replaceWith(avatar(spriteName(who, undefined, outfitFor(today())), 96));
  ring.append(img);
  return ring;
}

function coupleWidget() {
  const cfg = store.config();
  const n = daysTogether();
  const person = (who) =>
    h("div.person", {}, h("div", { style: { position: "relative" } }, portrait(who), h("span.mood", {}, moodOf(who).e)), PEOPLE[who]);
  // Своє фото → AI-арт art/couple.png → намальована ялинка.
  const bg = h("img.bgphoto", { src: cfg.widgetPhoto || "art/couple.png", alt: "" });
  bg.onerror = () => {
    if (bg.src.endsWith("scene_tree.png")) return bg.remove();
    bg.classList.add("pixel");
    bg.src = "art/scene_tree.png";
  };
  return h("div.couple", {},
    bg,
    person("tanya"),
    h("div.together", {}, h("span.heart", {}, "❤️"), h("b", {}, n), h("small", {}, plural(n, "день разом", "дні разом", "днів разом"))),
    person("artur"),
    h("button.edit", { onclick: editWidget, "aria-label": "Змінити фото" }, "✎"));
}

function editWidget() {
  const cfg = store.config();
  const s = sheet("Фото віджета",
    h("p.muted.small", {}, "Фон за вашими кружечками. Якщо не обрати — береться art/couple.png."),
    h("button.btn.primary.block", {
      onclick: async () => {
        const f = await pickFile();
        if (!f) return;
        toast("Завантажую…");
        await store.setConfig({ widgetPhoto: await store.uploadPhoto(f) });
        s.close();
      },
    }, "📷 Обрати фото"),
    cfg.widgetPhoto && h("button.btn.block.danger", { style: { marginTop: "10px" }, onclick: () => { store.setConfig({ widgetPhoto: null }); s.close(); } }, "Прибрати фото"));
}

function weekStrip() {
  const t = parse(today());
  const monday = addDays(today(), -((t.getDay() + 6) % 7));
  const { set, predicted } = cycleInfo();
  return h("div.week", {}, [...Array(7)].map((_, i) => {
    const d = addDays(monday, i);
    const dots = [];
    if (store.list("event", (e) => e.date === d).length) dots.push(h("i.dot"));
    if (store.list("shift", (e) => e.date === d).length) dots.push(h("i.dot.shift"));
    if (set.has(d) || predicted.has(d)) dots.push(h("i.dot.period"));
    if (store.list("dayphoto", (e) => e.date === d).length) dots.push(h("i.dot.photo"));
    return h("button" + (d === today() ? ".today" : ""), { onclick: () => (location.hash = "calendar/" + d) },
      WEEKDAYS[i], h("b", {}, parse(d).getDate()), h("span.dots", {}, dots));
  }));
}

function incoming() {
  const me = store.getMe();
  const seen = store.ls.get(LS_SEEN) || "";
  const last = store.list("signal", (i) => i.author !== me && i.created_at > seen).sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
  if (!last) return null;
  const s = SIGNALS[last.data.type] || SIGNALS.kiss;
  const text = (last.author === "tanya" && s.tF) || s.t;
  const el = h("div.incoming", {
    onclick: () => {
      store.ls.set(LS_SEEN, last.created_at);
      el.remove();
    },
  }, h("span.big", {}, s.e), h("div.grow", {}, h("b", {}, `${PEOPLE[last.author]} ${text}`), h("div.small.muted", {}, ago(last.created_at) + " · натисни, щоб сховати")));
  return el;
}

function signalsCard() {
  const send = (type, e) => (ev) => {
    store.add("signal", { data: { type } });
    const r = ev.currentTarget.getBoundingClientRect();
    const f = h("div.fly", { style: { left: r.left + r.width / 2 - 22 + "px", top: r.top + "px" } }, e);
    document.body.append(f);
    setTimeout(() => f.remove(), 1300);
    navigator.vibrate?.(30);
    toast(`Надіслано ${PEOPLE[partnerOf(store.getMe())]} ${e}`);
  };
  return h("div.card", {}, h("h2", {}, "Надіслати"),
    h("div.signals", {}, Object.entries(SIGNALS).filter(([, s]) => !s.hidden).map(([k, s]) => h("button", { onclick: send(k, s.e) }, h("span", {}, s.e), s.btn))));
}

function moodsCard() {
  const me = store.getMe();
  const card = (who) => {
    const m = moodOf(who);
    return h("button.mood-card", { onclick: who === me ? pickMood : null },
      h("div.e", {}, m.e), h("b", {}, moodLabel(m, who)),
      h("span.small.muted", {}, PEOPLE[who] + (m.auto ? " · за графіком" : who === me ? " · змінити" : "")));
  };
  return h("div.card", {}, h("h2", {}, "Як ми", h("span.sub", {}, "лишається, доки не зміниш")),
    h("div.moods", {}, card("tanya"), card("artur")));
}

function pickMood() {
  const me = store.getMe();
  const s = sheet("Як ти зараз?",
    h("div.mood-grid", {}, MOODS.map((m) =>
      h("button", { onclick: () => { store.add("mood", { date: today(), data: { mood: m.id } }); s.close(); } },
        h("span", {}, m.e), moodLabel(m, me)))));
}

function questionCard() {
  return h("div.card.qday", { onclick: () => (location.hash = "questions"), style: { cursor: "pointer" } },
    h("h2", {}, "💬 Питання дня"), h("div.q", { style: { fontSize: "16px", margin: 0 } }, questionOfDay()));
}

// Найближчі круглі дати, річниці, свої дати та цикл.
function upcoming() {
  const cfg = store.config();
  const n = daysTogether();
  const out = [];
  const dayN = (k) => addDays(cfg.start, k - 1);
  for (const step of [100, 500, 1000]) {
    const k = Math.ceil((n + 1) / step) * step;
    out.push({ date: dayN(k), title: `${k} днів разом`, icon: "🎉" });
  }
  const s = parse(cfg.start);
  for (let y = s.getFullYear() + 1; y <= s.getFullYear() + 30; y++) {
    const d = `${y}-${cfg.start.slice(5)}`;
    if (d > today()) {
      out.push({ date: d, title: `${y - s.getFullYear()} ${plural(y - s.getFullYear(), "рік", "роки", "років")} разом`, icon: "💍" });
      break;
    }
  }
  for (const it of store.list("special")) {
    let d = it.date;
    if (it.data.yearly) while (d < today()) d = `${+d.slice(0, 4) + 1}${d.slice(4)}`;
    if (d >= today()) out.push({ date: d, title: it.data.title, icon: it.data.icon || "⭐" });
  }
  for (const c of store.list("capsule", (i) => i.date > today())) out.push({ date: c.date, title: "Відкриється капсула часу", icon: "⏳" });
  const cyc = cycleInfo();
  if (cyc.next) out.push({ date: cyc.next, title: "Очікуються місячні", icon: "🩸" });
  for (const e of store.list("event", (i) => i.date >= today() && diffDays(today(), i.date) <= 7)) {
    out.push({ date: e.date, title: e.data.title, icon: "📌" });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  const uniq = out.filter((o, i) => out.findIndex((x) => x.title === o.title && x.date === o.date) === i).slice(0, 6);

  return h("div.card", {}, h("h2", {}, "Попереду"),
    uniq.map((o) => {
      const left = diffDays(today(), o.date);
      return h("div.milestone", {}, h("span.n", {}, left === 0 ? "СЬОГОДНІ" : `${left} дн`),
        h("div.grow", {}, h("b", {}, `${o.icon} ${o.title}`), h("div.small.muted", {}, human(o.date))));
    }));
}

function yearAgo() {
  const d = addDays(today(), -365);
  const p = store.list("dayphoto", (i) => i.date === d)[0] || store.list("moment", (i) => i.date === d && i.data.photo)[0];
  if (!p) return null;
  return h("div.card", {}, h("h2", {}, "📸 Рік тому сьогодні", h("span.sub", {}, human(d))),
    h("img.memory-photo", { src: p.data.photo, alt: "" }));
}

const PLANT = [
  { min: 0, e: "🌱", t: "Паросток" },
  { min: 3, e: "🌿", t: "Листочки" },
  { min: 10, e: "🪴", t: "Кущик" },
  { min: 30, e: "🌳", t: "Деревце" },
  { min: 100, e: "🌸", t: "Квітуче дерево" },
];

function plantCard() {
  const by = {};
  for (const v of store.list("visit")) (by[v.date] ||= new Set()).add(v.author);
  const both = Object.values(by).filter((s) => s.size === 2).length;
  const stage = PLANT.findLast((p) => both >= p.min);
  const next = PLANT.find((p) => p.min > both);
  const pct = next ? ((both - stage.min) / (next.min - stage.min)) * 100 : 100;
  return h("div.card.plant", {}, h("span.pot", {}, stage.e),
    h("div.grow", {}, h("b", {}, `Наша рослинка: ${stage.t}`),
      h("div.small.muted", { style: { margin: "2px 0 8px" } },
        next ? `Росте, коли ви обоє заходите в день. Ще ${next.min - both} ${plural(next.min - both, "день", "дні", "днів")} до «${next.t}»` : "Виросла повністю 🌸"),
      h("div.bar", {}, h("i", { style: { width: pct + "%" } }))));
}

export default function home(root) {
  root.append(...[
    h("div.page-title", {}, h("h1", {}, "МИ ♥"), h("button.icon", { onclick: () => (location.hash = "more/settings"), "aria-label": "Налаштування" }, "⚙️")),
    weekStrip(),
    incoming(),
    coupleWidget(),
    signalsCard(),
    moodsCard(),
    questionCard(),
    upcoming(),
    yearAgo(),
    plantCard()].filter(Boolean));
}
