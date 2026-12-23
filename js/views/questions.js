import * as store from "../store.js";
import { PEOPLE, partnerOf } from "../store.js";
import { h, today, human, sheet, toast } from "../util.js";
import { QUESTIONS } from "../data.js";
import { questionOfDay } from "./home.js";

export default function questions(root) {
  const me = store.getMe();
  const partner = partnerOf(me);
  const q = questionOfDay();
  const answers = store.list("qanswer", (a) => a.date === today());
  const mine = answers.find((a) => a.author === me);
  const theirs = answers.find((a) => a.author === partner);

  const input = h("textarea.input", { placeholder: "Твоя відповідь…", value: mine?.data.text || "" });
  const save = () => {
    const text = input.value.trim();
    if (!text) return toast("Напиши хоч пару слів 🙂");
    mine ? store.update(mine.id, { data: { text } }) : store.add("qanswer", { date: today(), data: { q, text } });
    toast("Збережено");
  };

  const partnerBlock = theirs
    ? mine
      ? h("div.answer", {}, h("b", {}, PEOPLE[partner]), theirs.data.text)
      : h("div.answer.muted", {}, `🙈 ${PEOPLE[partner]} вже відповідає — напиши своє, щоб побачити`)
    : h("div.answer.muted", {}, `${PEOPLE[partner]} ще не відповідає`);

  const topics = store.list("topic").sort((a, b) => !!a.data.done - !!b.data.done || b.created_at.localeCompare(a.created_at));
  const topicInput = h("input.input", { placeholder: "Що хочеш обговорити?" });
  const addTopic = () => {
    const text = topicInput.value.trim();
    if (!text) return;
    store.add("topic", { data: { text } });
    topicInput.value = "";
  };
  topicInput.addEventListener("keydown", (e) => e.key === "Enter" && addTopic());

  const archive = store.list("qanswer", (a) => a.date < today()).reduce((acc, a) => {
    (acc[a.date] ||= []).push(a);
    return acc;
  }, {});
  const archiveDates = Object.keys(archive).sort().reverse().slice(0, 20);

  root.append(
    h("div.page-title", {}, h("h1", {}, "ПИТАННЯ"), h("button.btn", { onclick: randomQuestion }, "🎲 Випадкове")),
    h("div.card.qday", {},
      h("h2", {}, "💬 Питання дня", h("span.sub", {}, human(today(), false))),
      h("div.q", {}, q),
      input,
      h("button.btn.primary.block", { style: { marginTop: "10px" }, onclick: save }, mine ? "Оновити відповідь" : "Відповісти"),
      partnerBlock),
    h("div.card", {},
      h("h2", {}, "🗒 Треба обговорити", h("span.sub", {}, "ваші питання")),
      h("div.row", { style: { marginBottom: "6px" } }, h("div.grow", {}, topicInput), h("button.btn.primary", { onclick: addTopic }, "+")),
      topics.length
        ? topics.map((t) => h("div.list-item", {},
            h("button.check" + (t.data.done ? ".on" : ""), { onclick: () => store.update(t.id, { data: { done: !t.data.done } }) }, t.data.done ? "✓" : ""),
            h("div.grow" + (t.data.done ? ".done-text" : ""), {}, t.data.text, h("div.small.muted", {}, PEOPLE[t.author])),
            h("button.icon", { onclick: () => store.remove(t.id), "aria-label": "Видалити" }, "✕")))
        : h("div.empty", {}, "Додавайте сюди все, про що хочеться поговорити, коли буде час")),
    archiveDates.length ? h("div.card", {}, h("h2", {}, "📚 Наші відповіді"),
      archiveDates.map((d) => h("div", { style: { marginBottom: "14px" } },
        h("div.small.muted", { style: { fontWeight: 800 } }, human(d)),
        h("b", {}, archive[d][0].data.q),
        archive[d].map((a) => h("div.answer", {}, h("b", {}, PEOPLE[a.author]), a.data.text))))) : "");
}

function randomQuestion() {
  const body = h("div.q", { style: { fontSize: "20px", fontWeight: 800, margin: "6px 0 18px" } });
  const roll = () => (body.textContent = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]);
  roll();
  sheet("Питання для нас", body,
    h("p.small.muted", {}, "Ставте по черзі одне одному. Відповідати чесно 🤍"),
    h("button.btn.primary.block", { onclick: roll }, "🎲 Інше питання"));
}
