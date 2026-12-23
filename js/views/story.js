import * as store from "../store.js";
import { h, human, season, today, drawSprite, loadSprite, sheet, pickFile, toast, ask, spriteName, spriteSize, OUTFITS, outfitFor } from "../util.js";
import { editSpecial } from "./calendar.js";

const STEP = 0.55; // кут між моментами на планеті, рад
const PX = 3; // розмір «пікселя» фону

const SKY = {
  winter: ["#18233f", "#3b4f7a"],
  spring: ["#ffd3df", "#c6e4ff"],
  summer: ["#7cc6ef", "#fff1c1"],
  autumn: ["#ff9f7a", "#ffe0b0"],
};
const GROUND = {
  winter: ["#f1f5fa", "#c9d5e4"],
  spring: ["#8ed36b", "#5ea44a"],
  summer: ["#5dbb5a", "#3c8a3f"],
  autumn: ["#e0a24b", "#b4762d"],
};
const LEAF = { winter: "#2f6b4f", spring: "#f6a5c0", summer: "#2f8f46", autumn: "#d4552b" };
const SEASON_UA = { winter: "Зима", spring: "Весна", summer: "Літо", autumn: "Осінь" };

let idx = 0;
let rot = 0;

// Зупинки на планеті: моменти + пам'ятні дати з календаря. ⭐ — «наша фірмова дата».
const stops = () => [
  ...store.list("moment").map((m) => ({ ...m, title: m.data.title, text: m.data.text || "", photo: m.data.photo, star: !!m.data.star })),
  ...store.list("special").map((s) => ({ ...s, title: `${s.data.icon || "⭐"} ${s.data.title}`, text: s.data.text || "", star: true, special: true })),
].sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));

const LONG = 320; // довша історія згортається під «Читати повністю»

export default function story(root, arg) {
  const list = stops();
  if (arg != null && arg !== "") idx = +arg;
  idx = Math.min(idx, Math.max(0, list.length - 1));
  const cur = list[idx];
  const seasonNow = season(cur?.date || today());

  const canvas = h("canvas");
  const stage = h("div.story-stage", {}, canvas);
  const dialog = h("div.dialog" + (cur?.star ? ".star" : ""));
  const goTo = (n) => n !== idx && n >= 0 && n < list.length && (location.hash = "story/" + n);
  const go = (d) => goTo(idx + d);

  let sx = null;
  stage.addEventListener("pointerdown", (e) => (sx = e.clientX));
  stage.addEventListener("pointerup", (e) => {
    if (sx != null && Math.abs(e.clientX - sx) > 40) go(e.clientX < sx ? 1 : -1);
    sx = null;
  });

  const starred = list.map((s, i) => [s, i]).filter(([s]) => s.star);
  root.append(...[
    h("div.page-title", {}, h("h1", {}, "НАША ІСТОРІЯ"),
      h("div.row", { style: { gap: "8px" } },
        h("button.icon", { onclick: () => allMoments(list), "aria-label": "Усі моменти" }, "📜"),
        h("button.btn.primary", { onclick: () => editMoment() }, "+ Момент"))),
    starred.length > 0 && h("div.chips.jump", {}, starred.map(([s, i]) =>
      h("button.chip" + (i === idx ? ".on" : ""), { onclick: () => goTo(i) }, s.special ? s.title : `⭐ ${s.title}`))),
    stage,
    h("div.story-ctrl", {},
      h("button.pixel-btn", { onclick: () => go(-1), disabled: idx === 0 }, "◀"),
      h("span.small.muted", { style: { fontWeight: 800 } }, list.length ? `${SEASON_UA[seasonNow]} · ${idx + 1} / ${list.length}` : SEASON_UA[seasonNow]),
      h("button.pixel-btn", { onclick: () => go(1), disabled: idx >= list.length - 1 }, "▶")),
    dialog].filter(Boolean));

  fillDialog(dialog, cur);
  return animate(canvas, list, seasonNow, outfitFor(cur?.date || today(), cur?.data?.outfit));
}

function edit(s) {
  if (s.special) editSpecial(null, s);
  else editMoment(s);
}

function fillDialog(el, m) {
  if (!m) {
    el.append(h("div.date", {}, "ПОЧАТОК"), h("h3", {}, "Тут почнеться ваша історія"),
      h("p", {}, "Додайте перший момент — як ви познайомились. Потім перше побачення, перша прогулянка, той вечір біля ялинки…"),
      h("button.btn.primary", { onclick: () => editMoment() }, "+ Перший момент"));
    return;
  }
  const p = h("p.typed");
  el.append(
    h("div.date", {}, (m.star ? "⭐ НАША ДАТА · " : "") + human(m.date).toUpperCase()),
    h("h3", {}, m.title), p);

  // Довга історія: друкуємо початок, решта — під кнопкою.
  const text = m.text;
  const long = text.length > LONG;
  const cut = text.lastIndexOf(" ", LONG);
  const shown = long ? text.slice(0, cut > 0 ? cut : LONG) + "…" : text;
  let i = 0;
  const t = setInterval(() => {
    i += 2;
    p.textContent = shown.slice(0, i);
    if (i >= shown.length) {
      clearInterval(t);
      p.classList.remove("typed");
    }
  }, 22);
  p.addEventListener("click", () => (i = shown.length));
  if (long) {
    const more = h("button.btn.block", {
      style: { marginBottom: "10px" },
      onclick: () => {
        clearInterval(t);
        p.classList.remove("typed");
        p.textContent = text;
        more.remove();
      },
    }, `Читати повністю · ${Math.max(1, Math.ceil(text.split(/\s+/).length / 180))} хв`);
    el.append(more);
  }
  if (m.photo) el.append(h("img", { src: m.photo, alt: "" }));
  if (!text && !m.photo) el.append(h("p.muted", {}, "Поки без історії — натисни «Редагувати», щоб дописати разом."));
  el.append(h("div.row", {},
    h("button.btn", { onclick: () => edit(m) }, "✎ Редагувати"),
    h("span.grow"),
    h("span.small.muted", {}, m.special ? "пам'ятна дата" : `додав(ла) ${store.PEOPLE[m.author]}`)));
}

function allMoments(list) {
  const s = sheet("Усі моменти",
    list.length ? list.map((m, i) => h("div.list-item", {},
      h("button.grow", { style: { textAlign: "left" }, onclick: () => { s.close(); location.hash = "story/" + i; } },
        h("b", {}, (m.star && !m.special ? "⭐ " : "") + m.title),
        h("div.small.muted", {}, `${human(m.date)} · ${m.text ? (m.text.length > LONG ? "велика історія" : "коротка") : "без тексту"}`)),
      h("button.icon", { onclick: () => { s.close(); edit(m); }, "aria-label": "Редагувати" }, "✎"))) : h("div.empty", {}, "Ще немає моментів"),
    h("button.btn.primary.block", { style: { marginTop: "12px" }, onclick: () => { s.close(); editMoment(); } }, "+ Новий момент"));
}

// Чернетка зберігається на пристрої під час набору — довгу історію не втратиш, якщо закриєш шторку.
const DRAFT = (id) => "mi.draft." + (id || "new");

function editMoment(m) {
  let draft = null;
  try { draft = JSON.parse(store.ls.get(DRAFT(m?.id)) || "null"); } catch {}
  const v = draft || { title: m?.data.title || "", date: m?.date || today(), text: m?.data.text || "", star: !!m?.data.star, outfit: m?.data.outfit || "auto" };
  const title = h("input.input", { value: v.title, placeholder: "Момент, який змінив усе" });
  const date = h("input.input", { type: "date", value: v.date });
  const text = h("textarea.input.story-text", { value: v.text, placeholder: "Пишіть разом: що сталося, що відчували, хто що сказав… Можна довго." });
  const star = h("input", { type: "checkbox", checked: v.star });
  const outfit = h("select.input", {}, Object.entries(OUTFITS).map(([k, t]) => h("option", { value: k, selected: (v.outfit || "auto") === k }, t)));
  const count = h("span.small.muted");
  const grow = () => {
    text.style.height = "auto";
    text.style.height = Math.max(200, text.scrollHeight + 4) + "px";
    count.textContent = `${text.value.length} символів · ${text.value.length > LONG ? "велика історія" : "коротка історія"}`;
  };
  const saveDraft = () => store.ls.set(DRAFT(m?.id), JSON.stringify({ title: title.value, date: date.value, text: text.value, star: star.checked, outfit: outfit.value }));
  for (const el of [title, date, text, star, outfit]) el.addEventListener(el === star || el === outfit ? "change" : "input", () => { saveDraft(); grow(); });

  let photo = m?.data.photo || null;
  const preview = h("div", {}, photo && h("img", { src: photo, style: { borderRadius: "14px", marginBottom: "10px" } }));
  const s = sheet(m ? "Редагувати момент" : "Новий момент",
    draft && h("div.banner", {}, "✏️ Відновлено незбережену чернетку"),
    h("label.field", {}, h("span", {}, "Назва"), title),
    h("label.field", {}, h("span", {}, "Дата (від неї залежить пора року на планеті)"), date),
    h("label.row", { style: { marginBottom: "12px", fontWeight: 700 } }, star, "⭐ Наша фірмова дата — підсвітити на планеті"),
    h("label.field", {}, h("span", {}, "У чому ми (одяг на планеті)"), outfit),
    h("label.field", {}, h("span", {}, "Історія"), text, count),
    preview,
    h("button.btn.block", {
      style: { marginBottom: "10px" },
      onclick: async () => {
        const f = await pickFile();
        if (!f) return;
        toast("Завантажую фото…");
        photo = await store.uploadPhoto(f);
        preview.replaceChildren(h("img", { src: photo, style: { borderRadius: "14px", marginBottom: "10px" } }));
      },
    }, "📷 Фото або арт"),
    h("button.btn.primary.block", {
      onclick: async () => {
        if (!title.value.trim()) return toast("Додай назву");
        const data = { title: title.value.trim(), text: text.value.trim(), photo, star: star.checked, outfit: outfit.value };
        store.ls.set(DRAFT(m?.id), "");
        if (m) await store.update(m.id, { date: date.value, data });
        else {
          const item = await store.add("moment", { date: date.value, data });
          location.hash = "story/" + stops().findIndex((x) => x.id === item.id);
        }
        s.close();
        toast("Збережено 🤍");
      },
    }, "Зберегти"),
    m && h("button.btn.block.danger", {
      style: { marginTop: "10px" },
      onclick: () => ask("Видалити момент?").then((ok) => ok && (store.remove(m.id), s.close())),
    }, "Видалити"));
  requestAnimationFrame(grow);
}

// ---------- Сцена ----------

function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

function animate(canvas, list, ssn, outfit) {
  const W = canvas.parentElement.clientWidth || 360;
  const H = 380;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const lw = Math.ceil(W / PX), lh = Math.ceil(H / PX);
  const low = new OffscreenCanvas(lw, lh);
  const lc = low.getContext("2d");
  const R = lw * 0.62;
  const cx = lw / 2, cy = lh * 0.74 + R;

  const r = rng(7);
  const props = [...Array(14)].map((_, i) => ({ a: (i / 14) * Math.PI * 2 + r() * 0.2, kind: r() < 0.65 ? "tree" : "bush", s: 0.8 + r() * 0.5 }));
  const stars = [...Array(40)].map(() => [r() * lw, r() * lh * 0.6, r()]);
  const parts = [...Array(ssn === "summer" ? 14 : 38)].map(() => ({ x: r() * lw, y: r() * lh, v: 0.15 + r() * 0.35, w: r() * 6 }));

  const target = -idx * STEP;
  let raf = 0, t0 = performance.now();

  const frame = (now) => {
    const t = (now - t0) / 1000;
    const diff = target - rot;
    const walking = Math.abs(diff) > 0.004;
    rot += diff * 0.06;

    // фон і планета в низькій роздільності → піксельно
    const g = lc.createLinearGradient(0, 0, 0, lh);
    g.addColorStop(0, SKY[ssn][0]);
    g.addColorStop(1, SKY[ssn][1]);
    lc.fillStyle = g;
    lc.fillRect(0, 0, lw, lh);
    if (ssn === "winter") {
      for (const [x, y, k] of stars) {
        lc.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + k * 9))})`;
        lc.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      lc.fillStyle = "#fdf6d8";
      lc.beginPath();
      lc.arc(lw * 0.82, lh * 0.16, 6, 0, 7);
      lc.fill();
    } else {
      lc.fillStyle = ssn === "autumn" ? "#ffd08a" : "#fff4b8";
      lc.beginPath();
      lc.arc(lw * 0.82, lh * 0.17, 7, 0, 7);
      lc.fill();
    }

    // планета з контуром
    lc.fillStyle = GROUND[ssn][1];
    lc.beginPath();
    lc.arc(cx, cy, R + 1, 0, 7);
    lc.fill();
    lc.fillStyle = GROUND[ssn][0];
    lc.beginPath();
    lc.arc(cx, cy, R, 0, 7);
    lc.fill();

    const onPlanet = (a, lift = 0) => {
      const ang = a + rot - Math.PI / 2;
      return [cx + Math.cos(ang) * (R + lift), cy + Math.sin(ang) * (R + lift), ang + Math.PI / 2];
    };
    for (const p of props) {
      const [x, y, ang] = onPlanet(p.a);
      if (y > lh + 10) continue;
      lc.save();
      lc.translate(Math.round(x), Math.round(y));
      lc.rotate(ang);
      if (p.kind === "tree") {
        lc.fillStyle = "#6b4228";
        lc.fillRect(-1, -4 * p.s, 2, 4 * p.s);
        lc.fillStyle = LEAF[ssn];
        lc.beginPath();
        lc.moveTo(0, -16 * p.s);
        lc.lineTo(-6 * p.s, -3 * p.s);
        lc.lineTo(6 * p.s, -3 * p.s);
        lc.fill();
        if (ssn === "winter") {
          lc.fillStyle = "#fff";
          lc.fillRect(-2, -16 * p.s, 4, 3);
        }
      } else {
        lc.fillStyle = ssn === "winter" ? "#dfe8f2" : LEAF[ssn];
        lc.beginPath();
        lc.arc(0, -3, 4 * p.s, Math.PI, 0);
        lc.fill();
      }
      lc.restore();
    }
    // таблички: коротка історія — маленька, довга — більша, ⭐ фірмова дата — золотий прапор, що світиться
    list.forEach((m, i) => {
      const [x, y, ang] = onPlanet(i * STEP);
      if (y > lh + 10) return;
      const on = i === idx;
      lc.save();
      lc.translate(Math.round(x), Math.round(y));
      lc.rotate(ang);
      if (m.star) {
        lc.globalAlpha = 0.25 + 0.2 * Math.sin(t * 3 + i);
        lc.fillStyle = "#ffd76a";
        lc.beginPath();
        lc.arc(4, -20, 11, 0, 7);
        lc.fill();
        lc.globalAlpha = 1;
        lc.fillStyle = "#6b4228";
        lc.fillRect(-1, -26, 2, 26);
        lc.fillStyle = on ? "#ffcf3f" : "#f5c242";
        lc.fillRect(1, -26, 11, 8);
        lc.fillStyle = "#c8901a";
        lc.fillRect(1, -19, 11, 1);
        lc.fillStyle = "#fff6c9";
        lc.fillRect(5, -24, 3, 1); lc.fillRect(6, -25, 1, 3); lc.fillRect(4, -23, 5, 1);
        if (Math.sin(t * 4 + i * 2) > 0.6) { lc.fillStyle = "#fff"; lc.fillRect(13, -29, 1, 1); lc.fillRect(-4, -22, 1, 1); }
      } else {
        const big = m.text.length > LONG;
        const sw = big ? 16 : 12, sh = big ? 9 : 7, pole = big ? 14 : 12;
        lc.fillStyle = "#6b4228";
        lc.fillRect(-1, -pole, 2, pole);
        lc.fillStyle = on ? "#e46f86" : "#f3e2c8";
        lc.fillRect(-sw / 2, -pole - sh + 3, sw, sh);
        lc.fillStyle = on ? "#fff" : "#e46f86";
        const hy = -pole - sh + 5;
        lc.fillRect(-1, hy, 1, 1); lc.fillRect(1, hy, 1, 1);
        lc.fillRect(-2, hy + 1, 5, 1); lc.fillRect(-1, hy + 2, 3, 1); lc.fillRect(0, hy + 3, 1, 1);
        if (big) { lc.fillStyle = on ? "#ffd1db" : "#d9c3a5"; lc.fillRect(-6, hy + 5, 12, 1); }
      }
      lc.restore();
    });

    // частинки пори року
    for (const p of parts) {
      p.y += p.v;
      p.x += Math.sin(t + p.w) * 0.2 + (ssn === "autumn" ? 0.15 : 0);
      if (p.y > lh) { p.y = -2; p.x = Math.random() * lw; }
      if (p.x > lw) p.x = 0;
      if (ssn === "winter") { lc.fillStyle = "#fff"; lc.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      else if (ssn === "spring") { lc.fillStyle = "#ffb6cc"; lc.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
      else if (ssn === "autumn") { lc.fillStyle = p.w > 3 ? "#d4552b" : "#e9a23b"; lc.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
      else {
        lc.fillStyle = `rgba(255,250,170,${0.5 + 0.5 * Math.sin(t * 3 + p.w)})`;
        lc.fillRect(Math.round(p.x), Math.round((p.y % (lh * 0.7)) + lh * 0.1), 1, 1);
      }
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, 0, 0, lw * PX, lh * PX);

    // ви двоє на верхівці планети
    const tn = spriteName("tanya", undefined, outfit), an = spriteName("artur", undefined, outfit);
    const f = loadSprite(tn).height || 32;
    loadSprite(an);
    const size = spriteSize(f);
    const footY = (cy - R) * PX + 3;
    const fr = walking ? [1, 0, 3, 0][Math.floor(t * 7) % 4] : 0;
    const flip = diff > 0;
    const gap = size * 0.28;
    drawSprite(ctx, tn, fr, W / 2 - gap, footY, size, flip);
    drawSprite(ctx, an, walking ? (fr + 2) % 4 : 0, W / 2 + gap, footY, size, flip);
    if (!walking) {
      ctx.font = `${Math.round(size * 0.18)}px serif`;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
      ctx.fillText("❤", W / 2, footY - size * 0.95 - Math.sin(t * 2) * 4);
      ctx.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
