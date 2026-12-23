// Менструальний цикл: дні позначаються записами kind=period, прогноз — за середніми.
import * as store from "./store.js";
import { addDays, diffDays, today } from "./util.js";

export function cycleInfo() {
  const days = store.list("period").map((i) => i.date).sort();
  const set = new Set(days);
  const starts = days.filter((d) => !set.has(addDays(d, -1)));
  if (!starts.length) return { set, starts, predicted: new Set(), next: null };

  const gaps = starts.slice(1).map((d, i) => diffDays(starts[i], d)).filter((g) => g > 15 && g < 60);
  const cycle = gaps.length ? Math.round(gaps.slice(-6).reduce((a, b) => a + b, 0) / Math.min(gaps.length, 6)) : 28;
  const lens = starts.map((s) => {
    let n = 0;
    while (set.has(addDays(s, n))) n++;
    return n;
  });
  const len = Math.round(lens.reduce((a, b) => a + b, 0) / lens.length) || 5;

  let next = addDays(starts.at(-1), cycle);
  while (diffDays(today(), next) < 0) next = addDays(next, cycle);
  const predicted = new Set();
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < len; i++) {
      const d = addDays(next, k * cycle + i);
      if (!set.has(d)) predicted.add(d);
    }
  }
  return { set, starts, predicted, next, cycle, len };
}
