// «Гардероб»: у чому кожен з вас на кожну пору року й подію. Колір можна взяти прямо з фото — тапом по одягу.
import * as store from "../store.js";
import { PEOPLE } from "../store.js";
import { h, sheet, pickFile, toast, OUTFITS, currentStyle } from "../util.js";
import { TOPS, BOTTOMS, SLEEVES, outfitOf, heroSheet } from "../hero.js";

let who = null;
const SLOTS = Object.keys(OUTFITS).filter((k) => k !== "auto");

const describe = (o) => {
  const top = TOPS[o.top] || {};
  return [top.t, top.dress ? null : BOTTOMS[o.bottom || "pants"]].filter(Boolean).join(" · ");
};

function figure(who, o, scale = 2) {
  const c = h("canvas.figure", { width: 32 * scale, height: 32 * scale });
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(heroSheet(who, o), 0, 0, 32, 32, 0, 0, 32 * scale, 32 * scale);
  return c;
}

export default function wardrobe(root) {
  who ||= store.getMe();
  const box = h("div");
  const draw = () => box.replaceChildren(
    h("div.chips", { style: { marginBottom: "14px" } }, ["tanya", "artur"].map((p) =>
      h("button.chip" + (who === p ? ".on" : ""), { onclick: () => { who = p; draw(); } }, PEOPLE[p]))),
    h("div.banner", {}, "Одяг на планеті й у віджеті змінюється сам за місяцем. Тут налаштовуєте, у чому саме ви ходите. Колір можна взяти з фото."),
    currentStyle() === "detail" ? h("div.banner", {}, "Зараз увімкнено «Детальний» стиль: у ньому поки 4 готові образи на пори року (пляж — літній, вечірка — весняний). Свої фасони й кольори нижче діють у «Класичному»; детальні перемалюю, коли опишете свій одяг.") : "",
    h("div.card", {}, SLOTS.map((slot) => {
      const o = outfitOf(who, slot);
      const custom = !!store.config().wardrobe?.[who]?.[slot];
      return h("button.list-item.slot", { onclick: () => editOutfit(who, slot) },
        figure(who, o),
        h("div.grow", { style: { textAlign: "left" } }, h("b", {}, OUTFITS[slot]),
          h("div.small.muted", {}, describe(o) + (custom ? " · ваш" : " · стандартний"))),
        h("span.muted", {}, "›"));
    })));
  draw();
  root.append(box);
}

function editOutfit(who, slot) {
  const o = { ...outfitOf(who, slot) };
  o.sleeves ||= TOPS[o.top]?.sleeves;
  o.bottom ||= "pants";
  const preview = h("canvas.figure", { width: 128, height: 128 });
  const controls = h("div");
  let target = "topColor";
  let photoCanvas = null;
  let lastPhoto = null;

  // Gemini у хмарі дивиться на фото й повертає фасон і кольори.
  const scan = async (btn) => {
    btn.disabled = true;
    btn.textContent = "Дивлюся на фото…";
    try {
      const jpeg = lastPhoto.toDataURL("image/jpeg", 0.8).split(",")[1];
      const r = await store.invoke("scan-outfit", { image: jpeg });
      if (!r.ok) throw new Error(r.error);
      const a = r.outfit;
      const allowed = (k) => !TOPS[k]?.only || TOPS[k].only === who;
      if (allowed(a.top)) o.top = a.top;
      o.sleeves = TOPS[o.top]?.fixed ? TOPS[o.top].sleeves : a.sleeves || TOPS[o.top]?.sleeves;
      if (a.bottom && (who === "tanya" || a.bottom !== "skirt")) o.bottom = a.bottom;
      for (const k of ["topColor", "bottomColor", "shoes", "detail", "collar"]) if (/^#[0-9a-f]{6}$/i.test(a[k] || "")) o[k] = a[k].toLowerCase();
      render();
      toast("✨ " + (a.note || "Готово"));
    } catch (e) {
      toast("Не вийшло: " + e.message);
      btn.disabled = false;
      btn.textContent = "✨ Розпізнати автоматично";
    }
  };

  // Анімація кроку в прев'ю, поки шторка відкрита.
  let f = 0;
  const tick = () => {
    if (!preview.isConnected && f > 2) return;
    const ctx = preview.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 128, 128);
    ctx.drawImage(heroSheet(who, o), (Math.floor(f / 8) % 4) * 32, 0, 32, 32, 0, 0, 128, 128);
    f++;
    requestAnimationFrame(tick);
  };

  const fields = () => {
    const top = TOPS[o.top] || {};
    const list = [];
    if (o.top !== "bare") list.push(["topColor", top.dress ? "Сукня" : "Верх"]);
    if (!top.dress) list.push(["bottomColor", "Низ"]);
    list.push(["shoes", "Взуття"]);
    if (["hoodie", "shirt", "coat"].includes(o.top)) list.push(["detail", { hoodie: "Шнурки", shirt: "Ґудзики", coat: "Пояс" }[o.top]]);
    if (o.top === "jacket") list.push(["collar", "Футболка під курткою"]);
    return list;
  };

  const render = () => {
    const top = TOPS[o.top] || {};
    const chips = (dict, key, filter = () => true) => h("div.chips", { style: { marginBottom: "12px" } },
      Object.entries(dict).filter(filter).map(([k, v]) =>
        h("button.chip" + (o[key] === k ? ".on" : ""), {
          onclick: () => {
            o[key] = k;
            if (key === "top") o.sleeves = TOPS[k].sleeves; // новий фасон — його рукави за замовчуванням
            render();
          },
        }, typeof v === "string" ? v : v.t)));
    controls.replaceChildren(
      h("div.field", {}, h("span", {}, "Фасон"), chips(TOPS, "top", ([, v]) => !v.only || v.only === who)),
      !top.fixed && o.top !== "puffer" ? h("div.field", {}, h("span", {}, "Рукави"), chips(SLEEVES, "sleeves")) : "",
      !top.dress ? h("div.field", {}, h("span", {}, "Низ"), chips(BOTTOMS, "bottom", ([k]) => who === "tanya" || k !== "skirt")) : "",
      h("div.field", {}, h("span", {}, "Кольори — тисни 🎯, потім тапни по фото"),
        h("div.colors-grid", {}, fields().map(([key, label]) => {
          const input = h("input", { type: "color", value: o[key] || "#ffffff", oninput: (e) => { o[key] = e.target.value; } });
          return h("div.color-row" + (target === key ? ".on" : ""), {},
            input, h("span.grow", {}, label),
            h("button.icon", { onclick: () => { target = key; render(); }, "aria-label": "Взяти колір з фото" }, "🎯"));
        }))),
      photoCanvas && store.isCloud() ? h("button.btn.primary.block", { style: { marginTop: "12px" }, onclick: (e) => scan(e.currentTarget) }, "✨ Розпізнати автоматично") : "",
      photoCanvas ? h("div.photo-pick", {}, photoCanvas) : "");
  };

  const pick = (e) => {
    const r = photoCanvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * photoCanvas.width);
    const y = Math.round(((e.clientY - r.top) / r.height) * photoCanvas.height);
    const d = photoCanvas.getContext("2d").getImageData(Math.max(0, x - 3), Math.max(0, y - 3), 7, 7).data;
    let rr = 0, gg = 0, bb = 0;
    for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; }
    const n = d.length / 4;
    o[target] = "#" + [rr, gg, bb].map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join("");
    const keys = fields().map(([k]) => k);
    target = keys[(keys.indexOf(target) + 1) % keys.length]; // далі — наступна річ
    render();
  };

  const s = sheet(`${PEOPLE[who]} · ${OUTFITS[slot]}`,
    h("div.preview-stage", {}, preview),
    h("button.btn.block", {
      style: { marginBottom: "14px" },
      onclick: async () => {
        const file = await pickFile();
        if (!file) return;
        const img = await createImageBitmap(file);
        const k = Math.min(1, 900 / Math.max(img.width, img.height));
        photoCanvas = h("canvas", { width: Math.round(img.width * k), height: Math.round(img.height * k), onclick: pick });
        photoCanvas.getContext("2d").drawImage(img, 0, 0, photoCanvas.width, photoCanvas.height);
        target = fields()[0][0];
        lastPhoto = photoCanvas;
        render();
        toast(store.isCloud() ? "Тисни «✨ Розпізнати» або тапай по одягу сам" : "Тапни по верху, потім по низу й взуттю");
      },
    }, "📷 Фото в цьому одязі"),
    controls,
    !store.isCloud() ? h("p.small.muted", {}, "✨ Автоматичне розпізнавання одягу працює, коли ви увійшли за своїм посиланням.") : "",
    h("button.btn.primary.block", {
      onclick: async () => {
        const all = store.config().wardrobe || {};
        await store.setConfig({ wardrobe: { ...all, [who]: { ...(all[who] || {}), [slot]: { ...o } } } });
        s.close();
        toast("Збережено — переодягнулись 👕");
      },
    }, "Зберегти"),
    store.config().wardrobe?.[who]?.[slot] && h("button.btn.block", {
      style: { marginTop: "10px" },
      onclick: async () => {
        const all = store.config().wardrobe || {};
        const mine = { ...(all[who] || {}) };
        delete mine[slot];
        await store.setConfig({ wardrobe: { ...all, [who]: mine } });
        s.close();
      },
    }, "Повернути стандартний"));
  render();
  tick();
}

