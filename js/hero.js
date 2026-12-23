// Герої «Класичного» стилю, що збираються прямо в програмі: голова + верх + низ + взуття з будь-якими кольорами.
// Образ = { top, sleeves, topColor, bottom, bottomColor, shoes, detail }. Гардероб (який образ на яку пору чи подію)
// лежить у налаштуваннях пари: config.wardrobe[хто][слот].
import * as store from "./store.js";

const SKIN = { K: "#2a1d1d", S: "#f6d2b8", M: "#ee9a9a", e: "#ffffff", m: "#c9806f", j: "#c58f76", s: "#e8b598" };
const PERSON = {
  artur: { ...SKIN, H: "#3a2416", h: "#5b3a24", E: "#3f7fd8" },
  tanya: { ...SKIN, T: "#8c5a3a", t: "#b98058", E: "#3fa865" },
};

const HEAD = {
  artur: ["....KKKKKKKK....", "...KHHHHHHHHK...", "..KHHhHHHHhHHK..", "..KHHHHHHHHHHK..", ".KSHHHHHHHHHHSK.", ".KSSSSSSSSSSSSK.",
    ".KSSSSSSSSSSSSK.", ".KSSeESSSSeESSK.", ".KSSEESSSSEESSK.", ".KSMSSSSSSSSMSK.", ".KSSSSSmmSSSSSK.", "..jSSSSSSSSSSj..",
    "...jjSSSSSSjj...", "....KKsSSsKK...."],
  tanya: ["....KKKKKKKK....", "...KTTTTTTTTK...", "..KTTtTTTTTtTK..", ".KTTTTTTTTTTTTK.", ".KTTTTTSSTTTTTK.", ".KTTSSSSSSSSTTK.",
    "KTSSSSSSSSSSSSTK", "KTSSeESSSSeESSTK", "KTSSEESSSSEESSTK", "KTSMSSSSSSSSMSTK", "KTSSSSSMMSSSSSTK", "KTTSSSSSSSSSSTTK",
    "KTTjjSSSSSSjjTTK", "KTTTKKsSSsKKTTTK"],
};

// Тіло під головою (9 рядків). A/a — верх і тінь, R — рукав, Q — кисть, L — низ, d/c — деталі й комір.
const PUFFER = {
  artur: ["..KKAAAAAAAAKK..", ".KAAAaAAAAaAAAK.", ".KAAAAAAAAAAAAK.", "KAAKAAAAAAAAKAAK", "KAAKAAAaAAAAKAAK",
    "KAAKAAAAAAAAKAAK", "KSSKAAAAAAAAKSSK", ".KK.KAAAAAAK.KK.", "....KLLLLLLK...."],
  tanya: ["KTTKAAAAAAAAKTTK", "KTKAAAaAAAaAAKTK", ".KAAAAAAAAAAAAK.", "KAAKAAAAAAAAKAAK", "KAAKAAAaAAAAKAAK",
    "KaAKAAAAAAAAKAaK", "KSSKAAAAAAAAKSSK", ".KK.KaaaaaaK.KK.", "....KLLLLLLK...."],
};
const BODY = {
  artur: ["...KKAAAAAAKK...", "..KAAAAAAAAAAK..", ".KAAAAAAAAAAAAK.", ".KRKAAAAAAAAKRK.", ".KRKAAAAAAAAKRK.",
    ".KRKAAAAAAAAKRK.", ".KQKAAAAAAAAKQK.", "..K.KAAAAAAK.K..", "....KLLLLLLK...."],
  tanya: ["KTTKKAAAAAAKKTTK", "KTTKAAAAAAAAKTTK", ".KTKAAAAAAAAKTK.", "..KRKAAAAAAKRK..", "..KRKAAAAAAKRK..",
    "..KRKAAAAAAKRK..", "..KQKAAAAAAKQK..", "...K.KAAAAK.K...", "....KLLLLLLK...."],
};

// Фасони верху: які рядки тіла підмінити і які рукави за замовчуванням.
export const TOPS = {
  puffer: { t: "Пуховик", sleeves: null },
  sweater: { t: "Кофта", sleeves: "long", patch: { artur: { 0: "...KKaaaaaaKK..." }, tanya: { 0: "KTTKKaaaaaaKKTTK" } } },
  hoodie: { t: "Худі", sleeves: "long", patch: {
    artur: { 0: "...KKaAAAAaKK...", 2: ".KAAAAdAAdAAAAK.", 3: ".KRKAAdAAdAAKRK." },
    tanya: { 0: "KTTKKaAAAAaKKTTK", 3: "..KRKAdAAdAKRK.." } } },
  tee: { t: "Футболка", sleeves: "short" },
  tank: { t: "Майка", sleeves: "none" },
  shirt: { t: "Сорочка", sleeves: "long", patch: {
    artur: { 2: ".KAAAAAdAAAAAAK.", 3: ".KRKAAAdAAAAKRK.", 5: ".KRKAAAdAAAAKRK." },
    tanya: { 2: ".KTKAAAdAAAAKTK.", 3: "..KRKAAdAAAKRK..", 5: "..KRKAAdAAAKRK.." } } },
  jacket: { t: "Куртка", sleeves: "long", patch: {
    artur: { 0: "...KKAccccAKK...", 1: "..KAAAccccAAAK..", 7: "..K.KaaaaaaK.K.." },
    tanya: { 0: "KTTKKAccccAKKTTK", 7: "...K.KaaaaK.K..." } } },
  coat: { t: "Пальто / тренч", sleeves: "long", patch: {
    artur: { 6: ".KQKddddddddKQK.", 8: "....KAAAAAAK...." }, tanya: { 6: "..KQKddddddKQK..", 8: "....KAAAAAAK...." } } },
  dress: { t: "Сукня", sleeves: "long", dress: true, only: "tanya", patch: { tanya: { 8: "....KAAAAAAK...." } } },
  sundress: { t: "Сарафан", sleeves: "none", dress: true, only: "tanya", fixed: true,
    patch: { tanya: { 0: "KTTKKSSSSSSKKTTK", 1: "KTTKSAASSAASKTTK", 8: "....KAAAAAAK...." } } },
  bare: { t: "Без верху", sleeves: "none", only: "artur", fixed: true },
};
export const BOTTOMS = { pants: "Штани", shorts: "Шорти", skirt: "Спідниця" };
export const SLEEVES = { long: "Довгі", short: "Короткі", none: "Без рукавів" };

const LEGS = [
  ["....KPPKKPPK....", "....KPPKKPPK....", "....KPPKKPPK....", "...KNNNKKNNNK...", "...KKKK..KKKK..."],
  ["....KPPKKPPK....", "...KPPK.KPPK....", "..KNNNK.KPPK....", "..KKKK.KNNNK....", ".......KKKK....."],
  ["....KPPKKPPK....", "....KPPK.KPPK...", "....KPPK.KNNNK..", "....KNNNK.KKKK..", ".....KKKK......."],
];
const SKIRT = "...KLLLLLLLLK...";

// Стандартний гардероб — поки ваші кольори; міняється в «Гардеробі».
const W = "#f7f4ef", WA = "#f4f4f4", BL = "#1d1d24";
export const PRESETS = {
  artur: {
    winter: { top: "puffer", topColor: BL, bottom: "pants", bottomColor: "#16161c", shoes: "#cdb78e" },
    spring: { top: "hoodie", topColor: WA, bottom: "pants", bottomColor: BL, shoes: "#cdb78e", detail: "#b4b4bc" },
    summer: { top: "tee", topColor: WA, bottom: "shorts", bottomColor: BL, shoes: "#ffffff" },
    autumn: { top: "jacket", topColor: "#26262e", bottom: "pants", bottomColor: BL, shoes: "#cdb78e", collar: WA },
    beach: { top: "bare", bottom: "shorts", bottomColor: "#24324a", shoes: "#3a3a46" },
    party: { top: "shirt", topColor: WA, bottom: "pants", bottomColor: BL, shoes: "#cdb78e", detail: "#9a9aa6" },
  },
  tanya: {
    winter: { top: "puffer", topColor: W, bottom: "pants", bottomColor: "#16161c", shoes: "#ffffff" },
    spring: { top: "sweater", topColor: W, bottom: "pants", bottomColor: BL, shoes: "#ffffff" },
    summer: { top: "tee", topColor: W, bottom: "shorts", bottomColor: BL, shoes: "#ffffff" },
    autumn: { top: "coat", topColor: "#dcc6a4", bottom: "pants", bottomColor: BL, shoes: "#ffffff", detail: "#a68a62" },
    beach: { top: "sundress", topColor: W, shoes: "#d9b38c" },
    party: { top: "dress", topColor: W, shoes: "#ffffff" },
  },
};

export const outfitOf = (who, slot) => ({ ...PRESETS[who][slot], ...(store.config().wardrobe?.[who]?.[slot] || {}) });

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 - k))));
  return "#" + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("");
}

function rows(who, o) {
  const top = TOPS[o.top] || TOPS.tee;
  if (o.top === "puffer") return PUFFER[who];
  const body = [...BODY[who]];
  for (const [i, r] of Object.entries(top.patch?.[who] || {})) body[i] = r;
  const sleeves = top.fixed || !o.sleeves ? top.sleeves : o.sleeves;
  return body.map((r, i) => r.replace(/R/g, sleeves === "long" || (sleeves === "short" && i === 3) ? "A" : "S").replace(/Q/g, "S"));
}

function legs(o, frame) {
  const top = TOPS[o.top] || {};
  const bottom = top.dress ? "skirt" : o.bottom || "pants";
  return LEGS[frame].map((r, i) => {
    if (bottom === "skirt" && i === 0) return SKIRT;
    if (bottom !== "pants" && (i === 1 || i === 2)) return r.replace(/P/g, "S");
    return r.replace(/P/g, "L");
  });
}

const cache = new Map();

// Смужка 4 кадри 32x32 (стоїть / крок / стоїть / крок) — той самий формат, що й PNG-спрайти.
export function heroSheet(who, o) {
  const key = who + JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const top = TOPS[o.top] || {};
  const bare = o.top === "bare";
  const topColor = bare ? SKIN.S : o.topColor || W;
  const pal = {
    ...PERSON[who],
    A: topColor, a: bare ? SKIN.s : shade(topColor, 0.14),
    L: top.dress ? topColor : o.bottomColor || BL,
    N: o.shoes || "#ffffff", d: o.detail || shade(topColor, 0.35), c: o.collar || "#f4f4f4",
  };
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext("2d");
  const body = [...HEAD[who], ...rows(who, o)];
  [0, 1, 0, 2].forEach((lf, f) => {
    const bob = f % 2;
    const all = [...body, ...legs(o, lf)];
    const y0 = 32 - all.length - 1;
    all.forEach((row, y) => {
      const dy = y < body.length ? -bob : 0;
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (ch === "." || !pal[ch]) continue;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(f * 32 + 8 + x, y0 + y + dy, 1, 1);
      }
    });
  });
  cache.set(key, c);
  return c;
}

// Ім'я спрайта «hero:<хто>:<слот>» → смужка за поточним гардеробом.
export const heroByName = (name) => {
  const [, who, slot] = name.split(":");
  return heroSheet(who, outfitOf(who, slot || "winter"));
};
