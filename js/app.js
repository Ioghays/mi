import * as store from "./store.js";
import { h, today } from "./util.js";
import home from "./views/home.js";
import story from "./views/story.js";
import calendar from "./views/calendar.js";
import questions from "./views/questions.js";
import more from "./views/more.js";
import { SIGNALS } from "./data.js";
import { toast as showToast } from "./util.js";

let theme = null;
try { theme = localStorage.getItem("mi.theme"); } catch {}
if (theme && theme !== "auto") document.documentElement.dataset.theme = theme;

const VIEWS = { home, story, calendar, questions, more };
const view = document.getElementById("view");
let current = null;
let cleanup = null;

function route() {
  const [tab, arg] = (location.hash.slice(1) || "home").split("/");
  current = VIEWS[tab] ? tab : "home";
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === current));
  render(arg);
  window.scrollTo(0, 0);
}

function render(arg) {
  cleanup?.();
  view.replaceChildren();
  cleanup = VIEWS[current](view, arg) || null;
}

document.querySelectorAll("#tabs button").forEach((b) =>
  b.addEventListener("click", () => (location.hash = b.dataset.tab)));
window.addEventListener("hashchange", route);

// Перемальовуємо поточну вкладку, коли щось змінилось (у тому числі в партнера).
// Поцілунок чи «скучаю» від партнера, поки програма відкрита: тост + вібрація (на Android).
store.onChange((it) => {
  if (it?.kind !== "signal" || it.author === store.getMe() || Date.now() - new Date(it.created_at) > 60000) return;
  const s = SIGNALS[it.data.type] || SIGNALS.kiss;
  showToast(`${s.e} ${store.PEOPLE[it.author]} ${(it.author === "tanya" && s.tF) || s.t}`);
  navigator.vibrate?.([80, 60, 80]);
});

// Якщо людина саме щось друкує у вкладці — чекаємо, поки вийде з поля.
let pending = 0;
const rerender = () => render(location.hash.split("/")[1]);
store.onChange(() => {
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => {
    const a = document.activeElement;
    if (view.contains(a) && /INPUT|TEXTAREA/.test(a.tagName)) a.addEventListener("blur", rerender, { once: true });
    else rerender();
  });
});

async function start() {
  try {
    await store.init();
  } catch (e) {
    view.append(h("div.card.empty", {},
      h("h2", {}, "💌 Потрібне посилання"),
      h("p", {}, e.message === "NO_SESSION"
        ? "Відкрий своє особисте посилання-запрошення один раз, і програма запам'ятає тебе."
        : "Не вдалося з'єднатися: " + e.message)));
    return;
  }
  const me = store.getMe();
  if (!store.list("visit", (i) => i.date === today() && i.author === me).length) {
    store.add("visit", { date: today() });
  }
  route();
  // Офлайн/push-воркер реєструємо після першого рендеру, щоб не гальмувати старт.
  if ("serviceWorker" in navigator) setTimeout(() => navigator.serviceWorker.register("sw.js").catch(() => {}), 1500);
}

start();
