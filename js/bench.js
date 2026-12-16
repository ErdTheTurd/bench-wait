import { el, svgEl, formatClock, formatTotal, formatWait, formatWaitLong } from "./util.js";
import { palette } from "./palette.js";
import { renderCharacter } from "./character.js";
import { ACTIVITY, REGULARS, makeWaiter } from "./people.js";
import { layoutFor, actorBox } from "./layout.js";
import { renderPark } from "./park.js";
import { openGame } from "./games.js";
import { paperTap } from "./audio.js";

const OPENING = [
  { preset: 0, idle: "read", minutes: 12, want: ["sit-l", "sit-r"] },
  { preset: 1, idle: "doze", minutes: 5, want: ["sit-r", "sit-l"] },
  { preset: 2, idle: "watch", minutes: 8, want: ["stand-l", "stand-r"] },
];

export function mountBench(host, state, hooks) {
  let layout = layoutFor(window.innerWidth);
  let waiters = seedWaiters(layout, state.character.name);
  let nextSpawn = performance.now() + 16000;
  let closeGame = null;
  let resizeTimer = 0;
  const nodes = new Map();

  const screen = el("div", { class: "bench-screen" });
  const scroller = el("div", { class: "stage-scroll" });
  const stage = el("div", { class: "stage" });
  const actors = el("div", { class: "actors" });
  scroller.append(stage);
  stage.append(actors);

  const who = el("p", { class: "who", text: state.character.name || "you" });
  const clock = el("p", { class: "clock", text: formatClock(state.sessionMs) });
  const total = el("p", { class: "quiet", text: `altogether ${formatTotal(state.totalMs)}` });
  const crowd = el("p", { class: "quiet", text: "" });
  const slip = el("div", { class: "slip slip-you" }, holes(), who, clock, total, crowd);

  const soundBtn = el("button", {
    type: "button",
    class: "texty",
    text: state.sound ? "hush on" : "hush",
    "aria-pressed": state.sound ? "true" : "false",
  });
  const redraw = el("button", { type: "button", class: "texty", text: "stand up" });
  const tools = el("div", { class: "slip-tools" }, soundBtn, redraw);

  const games = el("div", { class: "pastimes" },
    el("span", { class: "pin", "aria-hidden": "true" }),
    el("span", { class: "pass", text: "while you wait" }),
  );
  const gameButtons = {};
  for (const [id, label] of [["pigeons", "pigeons"], ["leaves", "leaves"], ["notebook", "notebook"]]) {
    const button = el("button", { type: "button", text: label });
    button.addEventListener("click", () => startGame(id, button));
    gameButtons[id] = button;
    games.append(button);
  }

  const overlay = el("div", { class: "overlay", hidden: true });
  screen.append(scroller, slip, tools, games, overlay);
  host.append(screen);

  soundBtn.addEventListener("click", async () => {
    const on = await hooks.toggleSound();
    soundBtn.textContent = on ? "hush on" : "hush";
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  redraw.addEventListener("click", () => {
    if (closeGame) closeGame();
    hooks.stand();
  });

  function fit() {
    const maxW = Math.min(window.innerWidth - 20, 1140);
    const maxH = Math.max(300, window.innerHeight - 170);
    const ar = layout.w / layout.h;
    let width = maxW;
    let height = width / ar;
    if (height > maxH) {
      height = maxH;
      width = height * ar;
    }
    stage.style.width = `${Math.max(280, width)}px`;
    stage.style.height = `${Math.max(240, height)}px`;
  }

  function renderStage() {
    const park = stage.querySelector(".park");
    if (park) park.remove();
    stage.querySelectorAll(".pickup").forEach((node) => node.remove());
    stage.insertBefore(renderPark(layout), actors);
    fit();
    renderActors();
  }

  function renderActors() {
    actors.replaceChildren();
    nodes.clear();
    placePlayer();
    for (const waiter of waiters) placeWaiter(waiter);
    updateCrowd();
  }

  function placePlayer() {
    const box = actorBox(layout, layout.playerX, "sit");
    const actor = el("div", { class: "actor you", "data-id": "you" });
    applyBox(actor, box, 6);
    const pop = el("div", { class: "actor-pop" });
    pop.append(renderCharacter(state.character, "sit", "breathe"), el("span", { class: "breath", "aria-hidden": "true" }));
    const tag = el("button", { type: "button", class: "tag", "aria-expanded": "false" });
    tag.style.setProperty("--tilt", "1.5deg");
    tag.style.setProperty("--lift", "10px");
    const time = el("span", { text: formatClock(state.sessionMs) });
    tag.append(el("span", { text: state.character.name || "you" }), document.createTextNode(" · "), time);
    const card = el("div", { class: "card" },
      el("p", { class: "card-name", text: state.character.name || "you" }),
      el("p", { class: "card-time", text: `this sit ${formatClock(state.sessionMs)}` }),
      el("p", { class: "quiet", text: "sitting" }),
    );
    tag.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleCard(actor, tag);
    });
    pop.append(tag, card);
    actor.append(pop);
    actors.append(actor);
    nodes.set("you", { time, cardTime: card.querySelector(".card-time") });
  }

  function placeWaiter(waiter) {
    const box = actorBox(layout, waiter.x, waiter.pose);
    const actor = el("div", { class: "actor", "data-id": waiter.id });
    applyBox(actor, box, waiter.z);
    const pop = el("div", { class: "actor-pop" });
    if (waiter.arriving) pop.classList.add("arrive");
    if (waiter.leaving) pop.classList.add("leaving");
    pop.append(renderCharacter(waiter.character, waiter.pose, waiter.idle));
    if (waiter.pose === "sit") pop.append(el("span", { class: "breath", "aria-hidden": "true" }));
    const tag = el("button", { type: "button", class: "tag", "aria-expanded": "false" });
    const tilt = ((waiter.character.seed % 7) - 3);
    const lift = waiter.slot === "sit-r" ? 18 : waiter.slot === "stand-r" ? 8 : 0;
    tag.style.setProperty("--tilt", `${tilt}deg`);
    tag.style.setProperty("--lift", `${lift}px`);
    const time = el("span", { text: formatWait(waiter.waitedMs) });
    tag.append(el("span", { text: waiter.character.name }), document.createTextNode(" · "), time);
    const long = el("p", { class: "card-time", text: formatWaitLong(waiter.waitedMs) });
    const card = el("div", { class: "card" },
      el("p", { class: "card-name", text: waiter.character.name }),
      long,
      el("p", { class: "quiet", text: ACTIVITY[waiter.idle] || "waiting" }),
    );
    tag.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleCard(actor, tag);
    });
    pop.append(tag, card);
    actor.append(pop);
    actors.append(actor);
    nodes.set(waiter.id, { time, long });
  }

  function applyBox(actor, box, z) {
    actor.style.left = box.left;
    actor.style.bottom = box.bottom;
    actor.style.width = box.width;
    actor.style.zIndex = String(z);
    actor.dataset.z = String(z);
  }

  function toggleCard(actor, tag) {
    const open = !actor.classList.contains("open");
    for (const other of actors.querySelectorAll(".actor.open")) {
      other.classList.remove("open");
      other.style.zIndex = other.dataset.z || "2";
      const button = other.querySelector(".tag");
      if (button) button.setAttribute("aria-expanded", "false");
    }
    if (open) {
      actor.classList.add("open");
      actor.style.zIndex = "12";
      tag.setAttribute("aria-expanded", "true");
    }
  }

  function updateCrowd() {
    const n = waiters.filter((w) => !w.leaving).length;
    if (n === 0) crowd.textContent = "the bench is yours";
    else if (n === 1) crowd.textContent = "one other is waiting";
    else crowd.textContent = `${n} others are waiting`;
  }

  function tick(dt, now) {
    who.textContent = state.character.name || "you";
    const you = nodes.get("you");
    if (you) {
      you.time.textContent = formatClock(state.sessionMs);
      you.cardTime.textContent = `this sit ${formatClock(state.sessionMs)}`;
    }
    total.textContent = `altogether ${formatTotal(state.totalMs)}`;
    for (const waiter of [...waiters]) {
      if (!waiter.leaving) waiter.waitedMs += dt;
      const node = nodes.get(waiter.id);
      if (node) {
        node.time.textContent = formatWait(waiter.waitedMs);
        node.long.textContent = formatWaitLong(waiter.waitedMs);
      }
      if (!waiter.leaving && waiter.waitedMs >= waiter.stayMs) beginLeave(waiter, now);
      if (waiter.leaving && now >= waiter.leaveAt) removeWaiter(waiter);
    }
    updateCrowd();
    const present = waiters.filter((w) => !w.leaving).length;
    if (present < layout.maxNpc && now >= nextSpawn) {
      if (!spawn()) nextSpawn = now + 5000;
    }
  }

  function beginLeave(waiter, now) {
    waiter.leaving = true;
    waiter.leaveAt = now + 2800;
    const pop = actors.querySelector(`[data-id="${waiter.id}"] .actor-pop`);
    if (pop) pop.classList.add("leaving");
    showPickup(waiter);
  }

  function removeWaiter(waiter) {
    waiters = waiters.filter((w) => w.id !== waiter.id);
    renderActors();
    nextSpawn = Math.min(nextSpawn, performance.now() + 6000);
  }

  function spawn() {
    const used = new Set(waiters.map((w) => w.slot));
    const slot = layout.slots.find((s) => !used.has(s.id));
    if (!slot) return false;
    const usedNames = waiters.map((w) => w.character.name);
    if (state.character.name) usedNames.push(state.character.name);
    const waiter = makeWaiter(Math.random, { pose: slot.pose, usedNames });
    waiter.slot = slot.id;
    waiter.x = slot.x;
    waiter.z = slot.z;
    waiter.pose = slot.pose;
    waiter.arriving = true;
    waiter.waitedMs = 0;
    waiter.stayMs = 30000 + Math.random() * 45000;
    if (waiter.pose === "stand" && (waiter.idle === "doze" || waiter.idle === "swing")) waiter.idle = "breathe";
    waiters.push(waiter);
    renderActors();
    nextSpawn = performance.now() + 11000 + Math.random() * 9000;
    return true;
  }

  function showPickup(waiter) {
    const fromLeft = waiter.x < layout.playerX;
    const type = ["bus", "bicycle", "dog"][Math.floor(Math.random() * 3)];
    const captions = { bus: "the bus", bicycle: "a bicycle", dog: "their dog" };
    const node = el("div", { class: `pickup ${fromLeft ? "from-left" : "from-right"}` });
    node.style.bottom = `${((layout.h - layout.groundY) / layout.h) * 100}%`;
    node.append(pickupSvg(type), el("span", { class: "pickup-label", text: captions[type] }));
    stage.append(node);
    window.setTimeout(() => node.remove(), 4300);
  }

  function startGame(id, button) {
    if (closeGame) closeGame();
    closeGame = openGame(id, overlay, () => {
      closeGame = null;
      button.focus();
    });
  }

  function onKey(event) {
    if (event.key === "Escape" && closeGame) closeGame();
  }

  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const next = layoutFor(window.innerWidth);
      if (next.id !== layout.id) {
        layout = next;
        waiters = reseat(waiters, layout);
      } else {
        layout = next;
      }
      renderStage();
    }, 120);
  }

  function onPointer(event) {
    if (!event.target.closest("button, .tag, .card, .slip, .pastimes")) {
      const rect = stage.getBoundingClientRect();
      const leaf = el("div", { class: "tap-leaf", "aria-hidden": "true" });
      leaf.style.left = `${event.clientX - rect.left - 8}px`;
      leaf.style.top = `${event.clientY - rect.top - 8}px`;
      stage.append(leaf);
      window.setTimeout(() => leaf.remove(), 2400);
      paperTap();
    }
    if (event.target.closest(".actor")) return;
    for (const actor of actors.querySelectorAll(".actor.open")) {
      actor.classList.remove("open");
      actor.style.zIndex = actor.dataset.z || "2";
      const button = actor.querySelector(".tag");
      if (button) button.setAttribute("aria-expanded", "false");
    }
  }

  renderStage();
  const rainTimer = window.setInterval(() => {
    const drop = el("div", { class: "drop", "aria-hidden": "true" });
    drop.style.left = `${6 + Math.random() * 88}%`;
    drop.style.top = "8%";
    stage.append(drop);
    window.setTimeout(() => drop.remove(), 3400);
  }, 2400);
  hooks.setTick(tick);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);
  document.addEventListener("pointerdown", onPointer);

  return () => {
    if (closeGame) closeGame();
    hooks.setTick(null);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("pointerdown", onPointer);
    window.clearTimeout(resizeTimer);
    window.clearInterval(rainTimer);
  };
}

function holes() {
  const svg = svgEl("svg", { class: "holes", viewBox: "0 0 12 90", "aria-hidden": "true" });
  for (let y = 6; y < 88; y += 12) {
    svgEl("circle", {
      cx: 6 + (y % 5) * 0.15,
      cy: y,
      r: 1.5,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 0.7,
    }, svg);
  }
  return svg;
}

function seedWaiters(layout, playerName) {
  const slots = layout.slots.map((slot) => ({ ...slot }));
  const taken = playerName ? [playerName.toLowerCase()] : [];
  const waiters = [];
  for (const item of OPENING) {
    if (waiters.length >= layout.maxNpc) break;
    const preset = REGULARS[item.preset];
    if (taken.includes(preset.name.toLowerCase())) continue;
    let index = -1;
    for (const id of item.want) {
      index = slots.findIndex((slot) => slot.id === id);
      if (index >= 0) break;
    }
    if (index < 0) index = 0;
    if (!slots.length) break;
    const slot = slots.splice(index, 1)[0];
    const waiter = makeWaiter(Math.random, {
      pose: slot.pose,
      usedNames: taken,
      prefer: preset,
    });
    waiter.idle = slot.pose === "stand" && (item.idle === "doze" || item.idle === "swing") ? "watch" : item.idle;
    waiter.slot = slot.id;
    waiter.x = slot.x;
    waiter.z = slot.z;
    waiter.pose = slot.pose;
    waiter.waitedMs = item.minutes * 60000;
    waiter.stayMs = waiter.waitedMs + 40000 + Math.random() * 25000;
    taken.push(waiter.character.name.toLowerCase());
    waiters.push(waiter);
  }
  return waiters;
}

function reseat(waiters, layout) {
  const free = layout.slots.map((slot) => ({ ...slot }));
  const kept = [];
  for (const waiter of waiters) {
    const index = free.findIndex((slot) => slot.id === waiter.slot);
    const slot = index >= 0 ? free.splice(index, 1)[0] : free.shift();
    if (!slot || kept.length >= layout.maxNpc) continue;
    waiter.slot = slot.id;
    waiter.pose = slot.pose;
    waiter.x = slot.x;
    waiter.z = slot.z;
    if (waiter.pose === "stand" && (waiter.idle === "doze" || waiter.idle === "swing")) waiter.idle = "breathe";
    kept.push(waiter);
  }
  return kept;
}

function pickupSvg(type) {
  const c = palette();
  const svg = svgEl("svg", { viewBox: "0 0 160 90", class: "pickup-art", "aria-hidden": "true" });
  if (type === "bus") {
    svgEl("path", {
      d: "M 18 28 Q 20 16 40 14 L 120 16 Q 138 18 140 32 L 142 58 L 16 60 Z",
      fill: c.blue, stroke: c.ink, "stroke-width": 2, "stroke-linejoin": "round",
    }, svg);
    svgEl("path", {
      d: "M 36 24 L 58 23 L 58 42 L 34 43 Z M 66 23 L 92 24 L 92 42 L 66 42 Z M 100 24 L 126 26 L 128 42 L 100 42 Z",
      fill: c.cream, stroke: c.ink, "stroke-width": 1.4,
    }, svg);
    wheel(svg, 42, 62, c);
    wheel(svg, 116, 62, c);
  } else if (type === "bicycle") {
    wheel(svg, 36, 58, c);
    wheel(svg, 112, 58, c);
    svgEl("path", {
      d: "M 36 58 L 78 58 L 96 30 L 120 30 M 78 58 L 70 32 L 96 30 M 70 32 L 48 32",
      fill: "none", stroke: c.ink, "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round",
    }, svg);
  } else {
    svgEl("path", {
      d: "M 28 48 Q 40 30 70 34 Q 104 28 118 46 Q 124 60 100 64 Q 60 70 30 58 Z",
      fill: c.ochreDeep, stroke: c.ink, "stroke-width": 2,
    }, svg);
    svgEl("path", {
      d: "M 108 46 Q 130 36 138 48 Q 128 58 112 54 Z",
      fill: c.ochre, stroke: c.ink, "stroke-width": 2,
    }, svg);
    svgEl("circle", { cx: 132, cy: 46, r: 1.4, fill: c.ink }, svg);
    svgEl("path", { d: "M 40 60 L 36 76 M 58 64 L 54 78 M 86 64 L 90 78 M 104 60 L 110 76", fill: "none", stroke: c.ink, "stroke-width": 2, "stroke-linecap": "round" }, svg);
    svgEl("path", { d: "M 30 50 Q 14 40 20 28", fill: "none", stroke: c.ink, "stroke-width": 2, "stroke-linecap": "round" }, svg);
  }
  return svg;
}

function wheel(svg, cx, cy, colors) {
  svgEl("circle", { cx, cy, r: 12, fill: cFill(colors.paper), stroke: colors.ink, "stroke-width": 2.2 }, svg);
  svgEl("circle", { cx, cy, r: 3, fill: colors.ink }, svg);
}

function cFill(value) {
  return value;
}
