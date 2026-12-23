import * as store from "../store.js";
import { PEOPLE, partnerOf } from "../store.js";
import { h, today, human, diffDays, plural, sheet, pickFile, toast, avatar, spriteName, STYLES, currentStyle } from "../util.js";
import { DATE_IDEAS } from "../data.js";
import { editSpecial } from "./calendar.js";
import { pushStatus, ensurePush } from "../push.js";
import wardrobe from "./wardrobe.js";

const PAGES = {
  capsule: { e: "⏳", t: "Капсула часу", d: "Лист, що відкриється в обрану дату", fn: capsule },
  jar: { e: "🫙", t: "Банка компліментів", d: "Записки, коли сумно", fn: jar },
  tasks: { e: "📝", t: "Завдання", d: "Попроси партнера про щось", fn: tasks },
  goals: { e: "🎯", t: "Наші цілі", d: "Що робимо разом", fn: goals },
  dreams: { e: "🌠", t: "Карта мрій", d: "Мрії з картинками", fn: dreams },
  dice: { e: "🎲", t: "Ідея побачення", d: "Кидай кубик", fn: dice },
  draw: { e: "🎨", t: "Малювати разом", d: "На одному полотні на відстані", fn: draw },
  watch: { e: "🍿", t: "Дивитися разом", d: "Серіали у WParty", fn: watch },
  dates: { e: "⭐", t: "Пам'ятні дати", d: "Свої дати й нагадування", fn: dates },
  wardrobe: { e: "👕", t: "Гардероб", d: "У чому ми на планеті", fn: wardrobe },
  settings: { e: "⚙️", t: "Налаштування", d: "Дата, тема, хто я", fn: settings },
};

export default function more(root, arg) {
  const page = PAGES[arg];
  if (page) {
    root.append(h("div.page-title", {},
      h("button.icon", { onclick: () => (location.hash = "more"), "aria-label": "Назад" }, "‹"),
      h("h1", {}, page.t.toUpperCase()), h("span", { style: { width: "36px" } })));
    return page.fn(root);
  }
  const unread = store.list("compliment", (c) => c.data.to === store.getMe() && !c.data.opened).length;
  const myTasks = store.list("task", (t) => t.data.to === store.getMe() && !t.data.done).length;
  const badge = { jar: unread, tasks: myTasks };
  root.append(
    h("div.page-title", {}, h("h1", {}, "ЩЕ ✨")),
    h("div.tiles", {}, Object.entries(PAGES).map(([k, p]) =>
      h("button.tile", { onclick: () => (location.hash = "more/" + k) },
        h("span", {}, p.e), h("b", {}, p.t, badge[k] ? ` · ${badge[k]}` : ""), h("small", {}, p.d)))));
}

// Простий список із галочками для завдань і цілей.
function checklist(root, kind, { placeholder, filter = () => true, extra = () => ({}), meta = () => null, sections }) {
  const input = h("input.input", { placeholder });
  const add = () => {
    const text = input.value.trim();
    if (!text) return;
    store.add(kind, { data: { text, ...extra() } });
    input.value = "";
  };
  input.addEventListener("keydown", (e) => e.key === "Enter" && add());
  const row = (it) => h("div.list-item", {},
    h("button.check" + (it.data.done ? ".on" : ""), { onclick: () => store.update(it.id, { data: { done: !it.data.done } }) }, it.data.done ? "✓" : ""),
    h("div.grow" + (it.data.done ? ".done-text" : ""), {}, it.data.text, meta(it) && h("div.small.muted", {}, meta(it))),
    h("button.icon", { onclick: () => store.remove(it.id), "aria-label": "Видалити" }, "✕"));
  const sorted = (f) => store.list(kind, f).sort((a, b) => !!a.data.done - !!b.data.done || b.created_at.localeCompare(a.created_at));
  root.append(h("div.card", {}, h("div.row", {}, h("div.grow", {}, input), h("button.btn.primary", { onclick: add }, "+"))));
  for (const [title, f] of sections || [["", filter]]) {
    const items = sorted(f);
    root.append(h("div.card", {}, title && h("h2", {}, title), items.length ? items.map(row) : h("div.empty", {}, "Поки порожньо")));
  }
}

function tasks(root) {
  const me = store.getMe();
  const partner = partnerOf(me);
  checklist(root, "task", {
    placeholder: `Завдання для ${PEOPLE[partner] === "Таня" ? "Тані" : "Артура"}…`,
    extra: () => ({ to: partner }),
    meta: (t) => (t.data.done ? "виконано ✓" : `від ${PEOPLE[t.author]}`),
    sections: [["Мені", (t) => t.data.to === me], ["Від мене", (t) => t.data.to === partner]],
  });
}

function goals(root) {
  root.append(h("div.banner", {}, "🎯 Великі й маленькі цілі пари: накопичити на подорож, разом бігати, прочитати книгу…"));
  checklist(root, "goal", { placeholder: "Нова спільна ціль…", meta: (g) => `додав(ла) ${PEOPLE[g.author]}` });
}

function capsule(root) {
  const letters = store.list("capsule").sort((a, b) => a.date.localeCompare(b.date));
  root.append(
    h("div.banner", {}, "Напиши лист у майбутнє. До дати відкриття його не зможе прочитати ніхто — навіть ти."),
    h("button.btn.primary.block", { style: { marginBottom: "14px" }, onclick: writeLetter }, "✉️ Написати лист"),
    letters.length
      ? letters.map((l) => {
          const left = diffDays(today(), l.date);
          const open = left <= 0;
          return h("div.card", { onclick: open ? () => sheet(`Лист від ${PEOPLE[l.author]}`, h("p.small.muted", {}, `написано ${human(l.created_at.slice(0, 10))}`), h("p", { style: { whiteSpace: "pre-wrap", fontSize: "17px" } }, l.data.text)) : null },
            h("div.row", {}, h("span", { style: { fontSize: "30px" } }, open ? "💌" : "🔒"),
              h("div.grow", {}, h("b", {}, `${PEOPLE[l.author]} → ${l.data.to === "both" ? "нам" : PEOPLE[l.data.to]}`),
                h("div.small.muted", {}, open ? `відкрито ${human(l.date)} · натисни, щоб прочитати` : `відкриється ${human(l.date)} · через ${left} ${plural(left, "день", "дні", "днів")}`))));
        })
      : h("div.card.empty", {}, "Ще немає листів"));
}

function writeLetter() {
  const me = store.getMe();
  const text = h("textarea.input", { placeholder: "Привіт з минулого…", style: { minHeight: "160px" } });
  const date = h("input.input", { type: "date", value: `${+today().slice(0, 4) + 1}${today().slice(4)}` });
  let to = partnerOf(me);
  const chips = h("div.chips");
  const draw = () => chips.replaceChildren(...[[partnerOf(me), PEOPLE[partnerOf(me)]], ["both", "Нам обом"]].map(([k, v]) =>
    h("button.chip" + (to === k ? ".on" : ""), { onclick: () => { to = k; draw(); } }, v)));
  draw();
  const s = sheet("Лист у майбутнє",
    h("div.field", {}, h("span", {}, "Кому"), chips),
    h("label.field", {}, h("span", {}, "Відкрити"), date),
    h("label.field", {}, h("span", {}, "Лист"), text),
    h("button.btn.primary.block", {
      onclick: () => {
        if (!text.value.trim()) return toast("Лист порожній");
        if (date.value <= today()) return toast("Обери дату в майбутньому");
        store.add("capsule", { date: date.value, data: { text: text.value.trim(), to } });
        s.close();
        toast("Запечатано 🔒");
      },
    }, "Запечатати"));
}

function jar(root) {
  const me = store.getMe();
  const partner = partnerOf(me);
  const forMe = store.list("compliment", (c) => c.data.to === me && !c.data.opened);
  const note = h("div");
  const input = h("textarea.input", { placeholder: `Що тобі подобається в ${PEOPLE[partner] === "Таня" ? "Тані" : "Артурі"}?`, style: { minHeight: "70px" } });
  root.append(
    h("div.card", { style: { textAlign: "center" } },
      h("div.jar", {
        onclick: () => {
          const c = forMe[Math.floor(Math.random() * forMe.length)];
          if (!c) return toast("Банка порожня — попроси наповнити 🙈");
          note.replaceChildren(h("div.note", {}, c.data.text));
          store.update(c.id, { data: { opened: true } });
        },
      }, "🫙"),
      h("b", {}, forMe.length ? `Тут ${forMe.length} ${plural(forMe.length, "записка", "записки", "записок")} для тебе` : "Для тебе поки немає записок"),
      h("div.small.muted", {}, "Тисни на банку, коли сумно"),
      note),
    h("div.card", {}, h("h2", {}, `Кинути записку для ${PEOPLE[partner] === "Таня" ? "Тані" : "Артура"}`),
      input,
      h("button.btn.primary.block", {
        style: { marginTop: "10px" },
        onclick: () => {
          if (!input.value.trim()) return;
          store.add("compliment", { data: { text: input.value.trim(), to: partner } });
          input.value = "";
          toast("Записка в банці 💌");
        },
      }, "Кинути в банку"),
      h("p.small.muted", {}, `У банці для ${PEOPLE[partner] === "Таня" ? "Тані" : "Артура"}: ${store.list("compliment", (c) => c.data.to === partner && !c.data.opened).length}`)));
}

function dreams(root) {
  const list = store.list("dream").sort((a, b) => !!a.data.done - !!b.data.done);
  root.append(
    h("button.btn.primary.block", { style: { marginBottom: "14px" }, onclick: () => editDream() }, "+ Мрія"),
    list.length
      ? h("div.dream-grid", {}, list.map((d) => h("button.dream" + (d.data.done ? ".done" : ""), { onclick: () => editDream(d) },
          d.data.photo && h("img", { src: d.data.photo, alt: "" }), h("b", {}, d.data.text))))
      : h("div.card.empty", {}, "Додайте мрії з картинками: море, своя квартира, собака, концерт…"));
}

function editDream(d) {
  const text = h("input.input", { value: d?.data.text || "", placeholder: "Поїхати до моря" });
  let photo = d?.data.photo || null;
  const prev = h("div", {}, photo && h("img", { src: photo, style: { borderRadius: "14px", marginBottom: "10px", maxHeight: "200px", width: "100%", objectFit: "cover" } }));
  const s = sheet(d ? "Мрія" : "Нова мрія",
    h("label.field", {}, h("span", {}, "Мрія"), text), prev,
    h("button.btn.block", {
      style: { marginBottom: "10px" },
      onclick: async () => {
        const f = await pickFile();
        if (!f) return;
        toast("Завантажую…");
        photo = await store.uploadPhoto(f);
        prev.replaceChildren(h("img", { src: photo, style: { borderRadius: "14px", marginBottom: "10px", maxHeight: "200px", width: "100%", objectFit: "cover" } }));
      },
    }, "📷 Картинка"),
    h("button.btn.primary.block", {
      onclick: () => {
        if (!text.value.trim()) return toast("Опиши мрію");
        const data = { text: text.value.trim(), photo };
        d ? store.update(d.id, { data }) : store.add("dream", { data });
        s.close();
      },
    }, "Зберегти"),
    d && h("button.btn.block", { style: { marginTop: "10px" }, onclick: () => { store.update(d.id, { data: { done: !d.data.done } }); s.close(); } }, d.data.done ? "Ще не здійснилась" : "✓ Здійснилась!"),
    d && h("button.btn.block.danger", { style: { marginTop: "10px" }, onclick: () => (store.remove(d.id), s.close()) }, "Видалити"));
}

function dice(root) {
  const ideas = () => [...DATE_IDEAS, ...store.list("idea").map((i) => i.data.text)];
  const cube = h("div.dice", {}, "🎲");
  const out = h("div.q", { style: { fontSize: "19px", fontWeight: 800, textAlign: "center", minHeight: "56px" } }, "Кинь кубик");
  const input = h("input.input", { placeholder: "Своя ідея побачення…" });
  root.append(
    h("div.card", {}, cube, out,
      h("button.btn.primary.block", {
        onclick: () => {
          cube.classList.remove("roll");
          void cube.offsetWidth;
          cube.classList.add("roll");
          const all = ideas();
          setTimeout(() => (out.textContent = all[Math.floor(Math.random() * all.length)]), 300);
        },
      }, "Кинути")),
    h("div.card", {}, h("h2", {}, "Свої ідеї"),
      h("div.row", {}, h("div.grow", {}, input), h("button.btn.primary", {
        onclick: () => {
          if (!input.value.trim()) return;
          store.add("idea", { data: { text: input.value.trim() } });
          input.value = "";
        },
      }, "+")),
      store.list("idea").map((i) => h("div.list-item", {}, h("div.grow", {}, i.data.text), h("button.icon", { onclick: () => store.remove(i.id) }, "✕")))));
}

function draw(root) {
  const COLORS = ["#2d2424", "#e46f86", "#f0a04b", "#f5c242", "#4fa36a", "#5a7fd6", "#9b6bd6", "#ffffff"];
  let color = COLORS[1];
  let size = 6;
  const canvas = h("canvas");
  const wrap = h("div.draw-wrap", {}, canvas);
  const pal = h("div.palette");
  const drawPal = () => pal.replaceChildren(...COLORS.map((c) =>
    h("button" + (c === color ? ".on" : ""), { style: { background: c }, onclick: () => { color = c; drawPal(); }, "aria-label": c })),
    h("button", { style: { background: "var(--card-2)", width: "auto", borderRadius: "99px", padding: "0 12px", fontWeight: 800 }, onclick: () => { size = size === 6 ? 14 : size === 14 ? 3 : 6; drawPal(); } }, `● ${size}`));
  drawPal();
  root.append(
    h("div.banner", {}, store.isCloud() ? "Малюйте одночасно — штрихи партнера з'являються наживо." : "Спільне малювання запрацює, коли підключимо хмару. Поки можна малювати самому."),
    wrap, pal,
    h("div.grid2", {},
      h("button.btn", { onclick: () => { clear(); ch.send({ clear: true }); } }, "🧽 Очистити"),
      h("button.btn.primary", {
        onclick: () => canvas.toBlob(async (b) => {
          toast("Зберігаю в календар…");
          const url = await store.uploadPhoto(b);
          store.add("dayphoto", { date: today(), data: { photo: url } });
        }, "image/png"),
      }, "💾 У фото дня")));

  const W = 600, H = 800;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.lineCap = ctx.lineJoin = "round";
  const clear = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); };
  clear();
  const line = (s) => {
    ctx.strokeStyle = s.c;
    ctx.lineWidth = s.w;
    ctx.beginPath();
    ctx.moveTo(s.a[0], s.a[1]);
    ctx.lineTo(s.b[0], s.b[1]);
    ctx.stroke();
  };
  const ch = store.channel("draw", (m) => (m.clear ? clear() : line(m)));
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  let last = null;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = pos(e);
    const key = "mi.drawPing";
    if (Date.now() - Number(store.ls.get(key) || 0) > 10 * 60 * 1000) { // не частіше, ніж раз на 10 хв
      store.ls.set(key, String(Date.now()));
      store.add("signal", { data: { type: "draw" } });
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!last) return;
    const p = pos(e);
    const s = { a: last, b: p, c: color, w: size };
    line(s);
    ch.send(s);
    last = p;
  });
  canvas.addEventListener("pointerup", () => (last = null));
  return () => ch.close();
}

function watch(root) {
  const cfg = store.config();
  const url = h("input.input", { value: cfg.wparty, type: "url" });
  root.append(
    h("div.card", { style: { textAlign: "center" } },
      h("div", { style: { fontSize: "70px" } }, "🍿"),
      h("p", {}, "Відкрий кімнату у WParty і надішли посилання — дивіться серіал синхронно."),
      h("a.btn.primary.block", { href: cfg.wparty, target: "_blank", rel: "noopener", style: { textDecoration: "none" } }, "Відкрити WParty"),
      h("button.btn.block", {
        style: { marginTop: "10px" },
        onclick: () => { store.add("signal", { data: { type: "watch" } }); toast("Покликав(ла) дивитися 🍿"); },
      }, "📣 Покликати дивитися")),
    h("div.card", {}, h("label.field", {}, h("span", {}, "Посилання на WParty або вашу кімнату"), url),
      h("button.btn.block", { onclick: () => { store.setConfig({ wparty: url.value.trim() }); toast("Збережено"); } }, "Зберегти")));
}

function dates(root) {
  const list = store.list("special").sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));
  root.append(
    h("button.btn.primary.block", { style: { marginBottom: "14px" }, onclick: () => editSpecial(today()) }, "+ Дата"),
    h("div.card", {}, list.length
      ? list.map((s) => h("div.list-item", { onclick: () => editSpecial(null, s) },
          h("span", { style: { fontSize: "26px" } }, s.data.icon || "⭐"),
          h("div.grow", {}, h("b", {}, s.data.title), h("div.small.muted", {}, human(s.date) + (s.data.yearly ? " · щороку" : "")))))
      : h("div.empty", {}, "Перший поцілунок, дні народження, день, коли сказали «кохаю»…")));
}

function settings(root) {
  const cfg = store.config();
  const start = h("input.input", { type: "date", value: cfg.start });
  const theme = store.ls.get("mi.theme") || "auto";
  const setTheme = (t) => {
    store.ls.set("mi.theme", t);
    t === "auto" ? document.documentElement.removeAttribute("data-theme") : (document.documentElement.dataset.theme = t);
    root.replaceChildren();
    more(root, "settings");
  };
  root.append(
    h("div.card", {},
      h("h2", {}, "Ми разом з"),
      start,
      h("button.btn.block", { style: { marginTop: "10px" }, onclick: () => { store.setConfig({ start: start.value }); toast("Збережено"); } }, "Зберегти дату"),
      h("p.small.muted", {}, "Перший день рахується як день 1.")),
    h("div.card", {}, h("h2", {}, "Стиль героїв"),
      h("div.style-pick.two", {}, Object.entries(STYLES).map(([k, v]) =>
        h("button" + (currentStyle() === k ? ".on" : ""), {
          onclick: () => { store.setConfig({ style: k }); toast(`Стиль: ${v}`); },
        }, h("span.duo", {}, avatar(spriteName("tanya", k), 44), avatar(spriteName("artur", k), 44)), v))),
      h("p.small.muted", {}, "Змінюється у віджеті «Ми» та на планеті в «Історії» для вас обох.")),
    h("div.card", {}, h("h2", {}, "Тема"),
      h("div.chips", {}, [["auto", "Як у телефоні"], ["light", "Світла"], ["dark", "Темна"]].map(([k, v]) =>
        h("button.chip" + (theme === k ? ".on" : ""), { onclick: () => setTheme(k) }, v)))),
    h("div.card", {}, h("h2", {}, "Хто я"),
      store.isCloud()
        ? h("div", {}, h("p", {}, `Ти увійшов(ла) як ${PEOPLE[store.getMe()]}.`),
            h("button.btn.block", { onclick: () => store.logout() }, "Вийти (увійти іншим посиланням)"))
        : h("div.chips", {}, Object.entries(PEOPLE).map(([k, v]) =>
            h("button.chip" + (store.getMe() === k ? ".on" : ""), { onclick: () => { store.setMe(k); root.replaceChildren(); more(root, "settings"); } }, v)))),
    h("div.card", {}, h("h2", {}, "🔔 Сповіщення"),
      (() => {
        const st = pushStatus();
        if (st === "on") return h("div", {},
          h("p.small", {}, "Увімкнено: поцілунки, «скучаю», малювання, завдання й записки приходять, навіть коли програма закрита."),
          h("button.btn.block", {
            onclick: () => { store.add("signal", { data: { type: "test" } }); toast("Надіслано — за кілька секунд прийде сповіщення 🔔"); },
          }, "🔔 Надіслати перевірку собі"),
          h("p.small.muted", {}, "Вібрація й звук — як у Параметри iPhone → Сповіщення → МИ."));
        if (st !== "off") return h("p.small.muted", {}, st);
        return h("button.btn.primary.block", {
          onclick: () => ensurePush({ ask: true }).then(() => { toast("Сповіщення увімкнено 🔔"); root.replaceChildren(); more(root, "settings"); }, (e) => toast(e.message)),
        }, "Увімкнути сповіщення");
      })()),
    h("div.card", {}, h("h2", {}, "📲 Встановити на iPhone"),
      h("ol.small", { style: { margin: 0, paddingLeft: "20px" } },
        h("li", {}, "Відкрий своє посилання в Safari."),
        h("li", {}, "Тисни «Поділитися» (квадрат зі стрілкою) → «На екран Додому»."),
        h("li", {}, "Запускай МИ з іконки — так працюють сповіщення і повний екран."))),
    h("div.card", {}, h("h2", {}, "Хмара"),
      h("p.small", {}, store.isCloud() ? "☁️ Підключено — усе синхронізується між вашими телефонами." : "📱 Демо-режим: дані лише на цьому пристрої. Підключимо Supabase — і все поїде між вами."),
      h("button.btn.block", {
        onclick: () => {
          const all = ["config", "moment", "event", "dayphoto", "period", "shift", "mood", "signal", "qanswer", "topic", "capsule", "compliment", "task", "goal", "dream", "idea", "special", "visit"].flatMap((k) => store.list(k));
          const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(all, null, 1)], { type: "application/json" })), download: `mi-backup-${today()}.json` });
          a.click();
        },
      }, "⬇️ Резервна копія (JSON)")),
    h("p.small.muted", { style: { textAlign: "center" } }, "МИ · зроблено з любов'ю 🤍"));
}
