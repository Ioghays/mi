import * as store from "../store.js";
import { PEOPLE } from "../store.js";
import { h, today, ymd, parse, addDays, human, MONTHS_NOM, WEEKDAYS, sheet, pickFile, toast, ask } from "../util.js";
import { MOODS } from "../data.js";
import { cycleInfo } from "../cycle.js";

const COLORS = ["#e46f86", "#f0a04b", "#4fa36a", "#5a7fd6", "#9b6bd6", "#8c5a3a"];
const WHO = { both: "Ми", artur: "Артур", tanya: "Таня" };

let month = today().slice(0, 7); // YYYY-MM

export default function calendar(root, arg) {
  if (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg)) {
    month = arg.slice(0, 7);
    history.replaceState(null, "", "#calendar");
    setTimeout(() => openDay(arg), 50);
  }
  const first = parse(month + "-01");
  const start = addDays(month + "-01", -((first.getDay() + 6) % 7));
  const { set, predicted } = cycleInfo();
  const shift = (n) => {
    const d = parse(month + "-01");
    d.setMonth(d.getMonth() + n);
    month = ymd(d).slice(0, 7);
    root.replaceChildren();
    calendar(root);
  };

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    if (i === 35 && d.slice(0, 7) !== month) break;
    const photo = store.list("dayphoto", (x) => x.date === d)[0];
    const cls = ["day"];
    if (d.slice(0, 7) !== month) cls.push("out");
    if (d === today()) cls.push("today");
    if (set.has(d)) cls.push("period");
    else if (predicted.has(d)) cls.push("predicted");
    if (photo) cls.push("has-photo");
    const dots = [];
    for (const e of store.list("event", (x) => x.date === d).slice(0, 3)) dots.push(h("i.dot", { style: { background: e.data.color } }));
    if (store.list("shift", (x) => x.date === d).length) dots.push(h("i.dot.shift"));
    if (store.list("special", (x) => x.date.slice(5) === d.slice(5) && (x.data.yearly || x.date === d)).length) dots.push(h("i.dot", { style: { background: "#f5c242" } }));
    cells.push(h("button." + cls.join("."), { onclick: () => openDay(d) },
      photo && h("img", { src: photo.data.photo, alt: "", loading: "lazy" }),
      h("span", {}, parse(d).getDate()),
      h("span.dots", {}, dots)));
  }

  const monthEvents = store.list("event", (e) => e.date.startsWith(month)).sort((a, b) => (a.date + (a.data.time || "")).localeCompare(b.date + (b.data.time || "")));

  root.append(
    h("div.page-title", {}, h("h1", {}, "КАЛЕНДАР"), h("button.btn.primary", { onclick: () => editEvent(null, today()) }, "+ Подія")),
    h("div.card", {},
      h("div.cal-head", {},
        h("button.icon", { onclick: () => shift(-1), "aria-label": "Попередній місяць" }, "‹"),
        h("h2", {}, `${MONTHS_NOM[first.getMonth()]} ${first.getFullYear()}`),
        h("button.icon", { onclick: () => shift(1), "aria-label": "Наступний місяць" }, "›")),
      h("div.cal", {}, WEEKDAYS.map((w) => h("div.wd", {}, w)), cells),
      h("div.legend", {},
        h("span", {}, h("i.dot"), "подія"),
        h("span", {}, h("i.dot.shift"), "зміна"),
        h("span", {}, h("i.dot.period"), "цикл"),
        h("span", {}, h("i.dot", { style: { background: "#f5c242" } }), "пам'ятна дата"),
        h("span", {}, "фото — фоном дня"))),
    h("div.card", {}, h("h2", {}, "Події місяця"),
      monthEvents.length ? monthEvents.map(eventRow) : h("div.empty", {}, "Поки порожньо. Натисни на день, щоб додати.")));
}

function eventRow(e) {
  return h("div.ev", { onclick: () => editEvent(e) },
    h("span.bar-c", { style: { background: e.data.color } }),
    h("div.grow", {}, h("b", {}, e.data.title),
      h("div.t", {}, `${human(e.date, false)}${e.data.time ? " · " + e.data.time : ""} · ${WHO[e.data.who || "both"]}`),
      e.data.note && h("div.small.muted", {}, e.data.note)));
}

function openDay(d) {
  const photo = store.list("dayphoto", (x) => x.date === d)[0];
  const events = store.list("event", (x) => x.date === d);
  const shifts = store.list("shift", (x) => x.date === d);
  const moods = store.list("mood", (x) => x.date === d);
  const specials = store.list("special", (x) => x.date.slice(5) === d.slice(5) && (x.data.yearly || x.date === d));
  const isPeriod = store.list("period", (x) => x.date === d)[0];

  const s = sheet(human(d),
    photo
      ? h("div.day-photo", {}, h("img", { src: photo.data.photo, alt: "" }),
          h("button.btn", { onclick: () => ask("Прибрати фото дня?").then((ok) => ok && (store.remove(photo.id), s.close())) }, "Прибрати"))
      : h("button.btn.block", { style: { marginBottom: "14px" }, onclick: () => addDayPhoto(d, s) }, "📷 Додати фото дня"),
    specials.map((x) => h("div.banner", {}, `${x.data.icon || "⭐"} ${x.data.title}`)),
    h("h3", { style: { margin: "4px 0 10px" } }, "Події"),
    events.length ? events.map(eventRow) : h("p.muted.small", {}, "Немає подій"),
    h("div.grid2", { style: { margin: "8px 0 16px" } },
      h("button.btn", { onclick: () => { s.close(); editEvent(null, d); } }, "+ Подія"),
      h("button.btn", { onclick: () => { s.close(); editSpecial(d); } }, "⭐ Пам'ятна дата")),
    h("h3", { style: { margin: "4px 0 10px" } }, "Зміни"),
    shifts.length ? shifts.map((x) => h("div.ev", {},
      h("span.bar-c", { style: { background: "var(--shift)" } }),
      h("div.grow", {}, h("b", {}, `${PEOPLE[x.author]}: ${x.data.label || "Зміна"}`), h("div.t", {}, [x.data.from, x.data.to].filter(Boolean).join("–") + (x.data.source ? " · з konan_core" : ""))),
      h("button.icon", { onclick: () => { store.remove(x.id); s.close(); } }, "✕"))) : h("p.muted.small", {}, "Ніхто не працює"),
    h("button.btn.block", { style: { margin: "8px 0 16px" }, onclick: () => { s.close(); editShift(d); } }, "💼 Додати мою зміну"),
    h("button.btn.block", {
      style: { marginBottom: "16px", color: "var(--period)" },
      onclick: () => {
        isPeriod ? store.remove(isPeriod.id) : store.add("period", { date: d, author: "tanya" });
        s.close();
      },
    }, isPeriod ? "🩸 Прибрати позначку циклу" : "🩸 Позначити день циклу"),
    moods.length > 0 && h("div", {}, h("h3", { style: { margin: "4px 0 10px" } }, "Настрій того дня"),
      h("div.chips", {}, moods.map((m) => {
        const md = MOODS.find((x) => x.id === m.data.mood);
        return md && h("span.chip", {}, `${PEOPLE[m.author]}: ${md.e} ${(m.author === "tanya" && md.tF) || md.t}`);
      }))));
}

async function addDayPhoto(d, s) {
  const f = await pickFile();
  if (!f) return;
  toast("Завантажую…");
  const url = await store.uploadPhoto(f);
  for (const old of store.list("dayphoto", (x) => x.date === d)) store.remove(old.id);
  await store.add("dayphoto", { date: d, data: { photo: url } });
  s.close();
}

function editEvent(e, d) {
  const title = h("input.input", { value: e?.data.title || "", placeholder: "Кіно, вечеря, день народження…" });
  const date = h("input.input", { type: "date", value: e?.date || d });
  const time = h("input.input", { type: "time", value: e?.data.time || "" });
  const note = h("textarea.input", { value: e?.data.note || "", placeholder: "Нотатка (необов'язково)", style: { minHeight: "60px" } });
  let who = e?.data.who || "both";
  let color = e?.data.color || COLORS[0];
  const whoChips = h("div.chips");
  const drawWho = () => whoChips.replaceChildren(...Object.entries(WHO).map(([k, v]) =>
    h("button.chip" + (who === k ? ".on" : ""), { onclick: () => { who = k; drawWho(); } }, v)));
  drawWho();
  const colors = h("div.colors");
  const drawColors = () => colors.replaceChildren(...COLORS.map((c) =>
    h("button" + (color === c ? ".on" : ""), { style: { background: c }, onclick: () => { color = c; drawColors(); }, "aria-label": c })));
  drawColors();

  const s = sheet(e ? "Подія" : "Нова подія",
    h("label.field", {}, h("span", {}, "Що"), title),
    h("div.grid2", {}, h("label.field", {}, h("span", {}, "Дата"), date), h("label.field", {}, h("span", {}, "Час"), time)),
    h("div.field", {}, h("span", {}, "Для кого"), whoChips),
    h("div.field", {}, h("span", {}, "Колір"), colors),
    h("label.field", {}, h("span", {}, "Нотатка"), note),
    h("button.btn.primary.block", {
      onclick: () => {
        if (!title.value.trim()) return toast("Напиши, що за подія");
        const data = { title: title.value.trim(), time: time.value, note: note.value.trim(), who, color };
        e ? store.update(e.id, { date: date.value, data }) : store.add("event", { date: date.value, data });
        s.close();
      },
    }, "Зберегти"),
    e && h("button.btn.block.danger", { style: { marginTop: "10px" }, onclick: () => ask("Видалити подію?").then((ok) => ok && (store.remove(e.id), s.close())) }, "Видалити"));
}

export function editSpecial(d, item) {
  const title = h("input.input", { value: item?.data.title || "", placeholder: "Перший поцілунок, день народження Тані…" });
  const date = h("input.input", { type: "date", value: item?.date || d || today() });
  const icon = h("input.input", { value: item?.data.icon || "⭐", style: { width: "70px", textAlign: "center" } });
  const yearly = h("input", { type: "checkbox", checked: item ? !!item.data.yearly : true });
  const text = h("textarea.input", { value: item?.data.text || "", placeholder: "Історія цієї дати (необов'язково) — з'явиться на планеті", style: { minHeight: "90px" } });
  const s = sheet("Пам'ятна дата",
    h("label.field", {}, h("span", {}, "Назва"), title),
    h("div.row", {}, h("label.field.grow", {}, h("span", {}, "Дата"), date), h("label.field", {}, h("span", {}, "Значок"), icon)),
    h("label.row", { style: { marginBottom: "14px" } }, yearly, "Повторювати щороку і нагадувати на головній"),
    h("label.field", {}, h("span", {}, "Історія"), text),
    h("p.small.muted", {}, "⭐ Пам'ятні дати підсвічуються золотим прапорцем на планеті в «Історії»."),
    h("button.btn.primary.block", {
      onclick: () => {
        if (!title.value.trim()) return toast("Додай назву");
        const data = { title: title.value.trim(), icon: icon.value.trim() || "⭐", yearly: yearly.checked, text: text.value.trim() };
        item ? store.update(item.id, { date: date.value, data }) : store.add("special", { date: date.value, data });
        s.close();
      },
    }, "Зберегти"),
    item && h("button.btn.block.danger", { style: { marginTop: "10px" }, onclick: () => (store.remove(item.id), s.close()) }, "Видалити"));
}

function editShift(d) {
  const presets = [["День", "08:00", "20:00"], ["Ніч", "20:00", "08:00"], ["Ранок", "07:00", "15:00"], ["Вечір", "15:00", "23:00"]];
  const label = h("input.input", { value: "Зміна" });
  const from = h("input.input", { type: "time", value: "09:00" });
  const to = h("input.input", { type: "time", value: "18:00" });
  const s = sheet("Моя зміна · " + human(d, false),
    h("div.chips", { style: { marginBottom: "14px" } }, presets.map(([l, a, b]) =>
      h("button.chip", { onclick: () => { label.value = l; from.value = a; to.value = b; } }, l))),
    h("label.field", {}, h("span", {}, "Назва"), label),
    h("div.grid2", {}, h("label.field", {}, h("span", {}, "З"), from), h("label.field", {}, h("span", {}, "До"), to)),
    h("p.small.muted", {}, "У день зміни настрій автоматично стає «Працюю», якщо не обрати інший."),
    h("button.btn.primary.block", {
      onclick: () => {
        store.add("shift", { date: d, data: { label: label.value, from: from.value, to: to.value } });
        s.close();
      },
    }, "Зберегти"));
}
