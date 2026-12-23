import * as store from "./store.js";
import { h, today } from "./util.js";
import home from "./views/home.js";
import story from "./views/story.js";
import calendar from "./views/calendar.js";
import questions from "./views/questions.js";
import more from "./views/more.js";
import { SIGNALS } from "./data.js";
import { ensurePush } from "./push.js";
import { watchUpdates } from "./update.js";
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

// Екран входу: на iPhone програма з екрана «Додому» має окреме сховище від Safari, тож посилання вставляють тут.
function loginScreen(reason) {
  const input = h("input.input", { placeholder: "Встав своє посилання-запрошення", autocomplete: "off" });
  const msg = h("p.small", { style: { color: "var(--period)" } },
    reason === "BAD_INVITE" ? "Це посилання не підійшло. Перевір, що вставлено повністю." :
    reason === "NO_SESSION" ? "" : "Не вдалося з'єднатися: " + reason);
  const go = async () => {
    msg.textContent = "Входжу…";
    try {
      await store.loginWithInvite(input.value);
      location.reload();
    } catch (err) {
      msg.textContent = err.message === "BAD_INVITE" ? "Це посилання не підійшло. Перевір, що вставлено повністю." : "Помилка: " + err.message;
    }
  };
  input.addEventListener("keydown", (e) => e.key === "Enter" && go());
  return h("div.card", { style: { textAlign: "center" } },
    h("div", { style: { fontSize: "56px" } }, "💌"),
    h("h2", { style: { justifyContent: "center" } }, "Вхід у МИ"),
    h("p.muted", {}, "Встав своє особисте посилання-запрошення один раз — і програма запам'ятає, хто ти."),
    input, msg,
    h("button.btn.primary.block", { style: { marginTop: "10px" }, onclick: go }, "Увійти"));
}

async function start() {
  watchUpdates();
  try {
    await store.init();
  } catch (e) {
    view.append(loginScreen(e.message));
    return;
  }
  const me = store.getMe();
  if (!store.list("visit", (i) => i.date === today() && i.author === me).length) {
    store.add("visit", { date: today() });
  }
  route();
  if (store.isOffline()) showToast("📴 Немає інтернету — показую збережене. Зміни зачекають на зв'язок.");
  // Офлайн/push-воркер реєструємо після першого рендеру, щоб не гальмувати старт.
  if ("serviceWorker" in navigator) {
    setTimeout(() => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
      ensurePush({ ask: false }).then((ok) => ok && rerender(), () => {});
    }, 1500);
  }
}

start();
