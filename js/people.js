/** Character options, saved-data checks, and the small cast of other waiters. */

export const OPTIONS = {
  body: [
    ["slim", "narrow"],
    ["average", "settled"],
    ["soft", "round"],
  ],
  hairStyle: [
    ["crop", "crop"],
    ["bob", "bob"],
    ["bun", "bun"],
    ["waves", "waves"],
    ["curls", "curls"],
    ["side", "side sweep"],
    ["bald", "bare"],
  ],
  eyes: [
    ["round", "round"],
    ["almond", "almond"],
    ["sleepy", "sleepy"],
    ["wide", "wide"],
  ],
  brows: [
    ["soft", "soft"],
    ["straight", "level"],
    ["arched", "arched"],
  ],
  nose: [
    ["button", "button"],
    ["soft", "soft"],
    ["long", "long"],
  ],
  mouth: [
    ["smile", "smile"],
    ["small", "small"],
    ["open", "open"],
    ["wry", "wry"],
  ],
  top: [
    ["coat", "coat"],
    ["sweater", "sweater"],
    ["shirt", "shirt"],
    ["jacket", "jacket"],
    ["vest", "vest"],
    ["dress", "dress"],
  ],
  bottom: [
    ["trousers", "trousers"],
    ["skirt", "skirt"],
    ["shorts", "shorts"],
  ],
  hat: [
    ["none", "none"],
    ["cap", "cap"],
    ["beanie", "beanie"],
    ["brim", "brim"],
    ["beret", "beret"],
  ],
  glasses: [
    ["none", "none"],
    ["round", "round"],
    ["square", "square"],
    ["sun", "dark"],
  ],
  scarf: [
    ["none", "none"],
    ["wrap", "wrapped"],
    ["loose", "loose"],
  ],
  bag: [
    ["none", "none"],
    ["tote", "tote"],
    ["satchel", "satchel"],
    ["backpack", "pack"],
  ],
};

export const ACTIVITY = {
  breathe: "just sitting with it",
  read: "reading on a phone",
  swing: "swinging one foot",
  doze: "slumped, nearly asleep",
  watch: "elbow on the backrest",
};

const ENUM_KEYS = Object.keys(OPTIONS);

export function defaultCharacter() {
  return {
    seed: 80211,
    name: "",
    body: "average",
    skin: 2,
    hairStyle: "waves",
    hair: 1,
    eyes: "almond",
    brows: "soft",
    nose: "soft",
    mouth: "smile",
    freckles: true,
    cheeks: true,
    top: "coat",
    topColor: 0,
    bottom: "trousers",
    bottomColor: 3,
    hat: "none",
    hatColor: 1,
    glasses: "round",
    scarf: "wrap",
    scarfColor: 2,
    bag: "tote",
    bagColor: 1,
  };
}

function clampIndex(value, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const i = Math.floor(Math.abs(n));
  return i % max;
}

export function sanitize(input) {
  const base = defaultCharacter();
  const src = input && typeof input === "object" ? input : {};
  const next = { ...base, ...src };
  for (const key of ENUM_KEYS) {
    const allowed = OPTIONS[key].map(([value]) => value);
    if (!allowed.includes(next[key])) next[key] = base[key];
  }
  next.skin = clampIndex(next.skin, 5, base.skin);
  next.hair = clampIndex(next.hair, 5, base.hair);
  next.topColor = clampIndex(next.topColor, 5, base.topColor);
  next.bottomColor = clampIndex(next.bottomColor, 5, base.bottomColor);
  next.hatColor = clampIndex(next.hatColor, 5, base.hatColor);
  next.scarfColor = clampIndex(next.scarfColor, 5, base.scarfColor);
  next.bagColor = clampIndex(next.bagColor, 5, base.bagColor);
  next.freckles = Boolean(next.freckles);
  next.cheeks = Boolean(next.cheeks);
  next.seed = Number.isFinite(Number(next.seed)) ? Number(next.seed) >>> 0 : base.seed;
  next.name = String(next.name || "").replace(/\s+/g, " ").trim().slice(0, 18);
  return next;
}

export function randomCharacter(rng = Math.random) {
  const choice = (pairs) => pairs[Math.floor(rng() * pairs.length)][0];
  const next = defaultCharacter();
  next.seed = Math.floor(rng() * 1e9) >>> 0;
  next.name = "";
  for (const key of ENUM_KEYS) next[key] = choice(OPTIONS[key]);
  next.skin = Math.floor(rng() * 5);
  next.hair = Math.floor(rng() * 5);
  next.topColor = Math.floor(rng() * 5);
  next.bottomColor = Math.floor(rng() * 5);
  next.hatColor = Math.floor(rng() * 5);
  next.scarfColor = Math.floor(rng() * 5);
  next.bagColor = Math.floor(rng() * 5);
  next.freckles = rng() > 0.55;
  next.cheeks = rng() > 0.25;
  return sanitize(next);
}

export function shuffleCharacter(current, rng = Math.random) {
  const next = randomCharacter(rng);
  next.name = current?.name || "";
  return next;
}

function cast(partial) {
  return sanitize({ ...defaultCharacter(), ...partial });
}

/** A small original cast. Pose and idle are chosen by the bench, not here. */
export const REGULARS = [
  cast({
    seed: 101, name: "Mara", body: "average", skin: 1, hairStyle: "bob", hair: 1,
    eyes: "almond", brows: "soft", nose: "button", mouth: "small", cheeks: true,
    top: "sweater", topColor: 1, bottom: "skirt", bottomColor: 2, hat: "beret",
    hatColor: 3, scarf: "wrap", scarfColor: 2, bag: "tote", bagColor: 0, glasses: "none",
  }),
  cast({
    seed: 202, name: "Idris", body: "slim", skin: 4, hairStyle: "crop", hair: 0,
    eyes: "sleepy", brows: "straight", nose: "long", mouth: "wry", cheeks: false,
    top: "coat", topColor: 3, bottom: "trousers", bottomColor: 0, hat: "none",
    glasses: "round", scarf: "none", bag: "satchel", bagColor: 1,
  }),
  cast({
    seed: 303, name: "Nia", body: "soft", skin: 3, hairStyle: "curls", hair: 6,
    eyes: "wide", brows: "arched", nose: "button", mouth: "smile", cheeks: true, freckles: true,
    top: "jacket", topColor: 2, bottom: "trousers", bottomColor: 0, hat: "cap", hatColor: 3,
    glasses: "none", scarf: "none", bag: "backpack", bagColor: 1,
  }),
  cast({
    seed: 404, name: "Jun", body: "slim", skin: 2, hairStyle: "side", hair: 2,
    eyes: "almond", brows: "soft", nose: "soft", mouth: "small", cheeks: false,
    top: "vest", topColor: 5, bottom: "shorts", bottomColor: 0, hat: "beanie", hatColor: 4,
    glasses: "none", scarf: "none", bag: "none",
  }),
  cast({
    seed: 505, name: "Petra", body: "average", skin: 1, hairStyle: "waves", hair: 3,
    eyes: "sleepy", brows: "arched", nose: "button", mouth: "smile", cheeks: true,
    top: "dress", topColor: 3, bottom: "skirt", bottomColor: 3, hat: "brim", hatColor: 5,
    glasses: "sun", scarf: "none", bag: "tote", bagColor: 7,
  }),
  cast({
    seed: 606, name: "Len", body: "average", skin: 5, hairStyle: "bald", hair: 0,
    eyes: "round", brows: "straight", nose: "long", mouth: "small", cheeks: false,
    top: "sweater", topColor: 7, bottom: "trousers", bottomColor: 4, hat: "none",
    glasses: "square", scarf: "loose", scarfColor: 6, bag: "none",
  }),
  cast({
    seed: 707, name: "Hana", body: "slim", skin: 0, hairStyle: "bun", hair: 4,
    eyes: "wide", brows: "soft", nose: "button", mouth: "smile", cheeks: true, freckles: true,
    top: "shirt", topColor: 0, bottom: "skirt", bottomColor: 6, hat: "none",
    glasses: "round", scarf: "none", bag: "satchel", bagColor: 2,
  }),
  cast({
    seed: 808, name: "Yusuf", body: "soft", skin: 4, hairStyle: "crop", hair: 1,
    eyes: "almond", brows: "arched", nose: "soft", mouth: "wry", cheeks: false,
    top: "jacket", topColor: 4, bottom: "trousers", bottomColor: 7, hat: "beanie", hatColor: 0,
    glasses: "none", scarf: "wrap", scarfColor: 1, bag: "backpack", bagColor: 3,
  }),
];

const EXTRA_NAMES = [
  "Ellis", "Rosa", "Willa", "Hugo", "Amina", "Bess", "Farah", "Otto", "Leif",
  "Pim", "Esther", "Jonah", "Ines", "Mateo", "Anouk", "Priya", "Omar", "Ruth",
  "Kenji", "Noor", "Sable", "Theo", "Cleo", "Ned", "Freya",
];

export function idleFor(pose, rng) {
  const list = pose === "sit"
    ? ["breathe", "read", "swing", "doze", "watch"]
    : ["breathe", "read", "watch"];
  return list[Math.floor(rng() * list.length)];
}

export function makeWaiter(rng, { pose, usedNames, prefer }) {
  const taken = new Set(usedNames.map((n) => n.toLowerCase()));
  let character = null;
  if (prefer) {
    character = sanitize(prefer);
  } else {
    const available = REGULARS.filter((p) => !taken.has(p.name.toLowerCase()));
    if (available.length) {
      character = sanitize(available[Math.floor(rng() * available.length)]);
    } else {
      character = randomCharacter(rng);
      const names = EXTRA_NAMES.filter((n) => !taken.has(n.toLowerCase()));
      character.name = names.length ? names[Math.floor(rng() * names.length)] : "A stranger";
    }
  }
  const waitedMs = (2 + Math.floor(rng() * 11)) * 60000;
  const remain = 28000 + rng() * 42000;
  return {
    id: `w-${character.seed}-${Math.floor(rng() * 9999)}`,
    character,
    pose,
    idle: idleFor(pose, rng),
    waitedMs,
    stayMs: waitedMs + remain,
    leaving: false,
  };
}
