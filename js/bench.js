import { el, formatClock, formatTotal, formatWait, formatWaitLong } from "./util.js";
import { pickupArt } from "./pickup.js";
import { renderCharacter } from "./character.js";
import { ACTIVITY, REGULARS, idleFor, makeWaiter, sanitize } from "./people.js";
import { layoutFor, actorBox } from "./layout.js";
import { renderPark, renderBenchForeground } from "./park.js";
import { openGame } from "./games.js";
import { paperTap } from "./audio.js";
import { DEFAULT_ROOM, MAX_PLAYERS, normalizeRoomCode, roomShareUrl } from "./room.js";

const OPENING = [
  { preset: 4, idle: "read", minutes: 12, want: ["sit-l", "sit-r"] }, // Petra — waves
  { preset: 9, idle: "breathe", minutes: 8, want: ["stand-l", "stand-r"] }, // Otto — fade
  { preset: 5, idle: "doze", minutes: 5, want: ["sit-r", "sit-l"] }, // Len — balding ring
];

export function mountBench(host, state, hooks) {
  let layout = layoutFor(window.innerWidth);
  let remotes = [];
  let waiters = [];
  let nextSpawn = performance.now() + 16000;
  let closeGame = null;
  let resizeTimer = 0;
  let linkFlash = 0;
  let mp = null;
  let mpStatus = "connecting";
  const nodes = new Map();
  const sessionJoinedAt = Date.now() - Math.max(0, state.sessionMs || 0);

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
  const stopLine = el("p", { class: "quiet stop-line", text: stopLabel(state.room, mpStatus) });
  const slip = el("div", { class: "slip slip-you" }, holes(), who, clock, total, stopLine, crowd);

  const soundBtn = el("button", {
    type: "button",
    class: "texty",
    text: state.sound ? "hush on" : "hush",
    "aria-pressed": state.sound ? "true" : "false",
  });
  const waveBtn = el("button", { type: "button", class: "texty", text: "wave", hidden: true });
  const shareBtn = el("button", { type: "button", class: "texty", text: "share stop" });
  const redraw = el("button", { type: "button", class: "texty", text: "stand up" });
  const tools = el("div", { class: "slip-tools" }, waveBtn, shareBtn, soundBtn, redraw);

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

  const toast = el("p", { class: "bench-toast", hidden: true });
  const overlay = el("div", { class: "overlay", hidden: true });
  screen.append(scroller, slip, tools, games, toast, overlay);
  host.append(screen);

  soundBtn.addEventListener("click", async () => {
    const on = await hooks.toggleSound();
    soundBtn.textContent = on ? "hush on" : "hush";
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  waveBtn.addEventListener("click", () => {
    if (!mp || mpStatus !== "live") return;
    const until = Date.now() + 2800;
    mp.broadcast("emote", { emote: "wave", emoteUntil: until });
    mp.updatePresence(state.character, { idle: "breathe", emote: "wave", emoteUntil: until });
    flashToast("you waved");
    showLocalEmote();
  });
  shareBtn.addEventListener("click", async () => {
    const link = roomShareUrl(state.room || DEFAULT_ROOM);
    try {
      await navigator.clipboard.writeText(link);
      shareBtn.textContent = "copied";
      window.clearTimeout(linkFlash);
      linkFlash = window.setTimeout(() => {
        shareBtn.textContent = "share stop";
      }, 1400);
    } catch {
      window.prompt("Copy this stop link", link);
    }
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
    stage.querySelectorAll(".bench-fore").forEach((n) => n.remove());
    stage.append(renderBenchForeground(layout));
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
    tag.style.setProperty("--lift", "18px");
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
    nodes.set("you", { time, cardTime: card.querySelector(".card-time"), pop, actor });
  }

  function placeWaiter(waiter) {
    const box = actorBox(layout, waiter.x, waiter.pose);
    const actor = el("div", {
      class: waiter.real ? "actor fellow" : "actor",
      "data-id": waiter.id,
    });
    applyBox(actor, box, waiter.z);
    const pop = el("div", { class: "actor-pop" });
    if (waiter.arriving) {
      pop.classList.add("arrive");
      pop.style.setProperty("--enter", waiter.x < layout.playerX ? "-52px" : "52px");
    }
    if (waiter.leaving) pop.classList.add("leaving");
    if (waiter.emote === "wave" && waiter.emoteUntil > Date.now()) pop.classList.add("waving");
    pop.append(renderCharacter(waiter.character, waiter.pose, waiter.idle));
    if (waiter.pose === "sit") pop.append(el("span", { class: "breath", "aria-hidden": "true" }));
    const tag = el("button", {
      type: "button",
      class: waiter.real ? "tag tag-fellow" : "tag",
      "aria-expanded": "false",
    });
    const tilt = ((waiter.character.seed % 7) - 3);
    const lift = waiter.slot === "sit-r" ? 18 : waiter.slot === "stand-r" || waiter.slot === "stand-far-r" ? 8 : 0;
    tag.style.setProperty("--tilt", `${tilt}deg`);
    tag.style.setProperty("--lift", `${lift}px`);
    const time = el("span", { text: formatWait(waiter.waitedMs) });
    tag.append(el("span", { text: waiter.character.name }), document.createTextNode(" · "), time);
    const long = el("p", { class: "card-time", text: formatWaitLong(waiter.waitedMs) });
    const card = el("div", { class: "card" },
      el("p", { class: "card-name", text: waiter.character.name }),
      long,
      el("p", {
        class: "quiet",
        text: waiter.real
          ? (ACTIVITY[waiter.idle] ? `${ACTIVITY[waiter.idle]} · also here` : "also here")
          : (ACTIVITY[waiter.idle] || "waiting"),
      }),
    );
    tag.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleCard(actor, tag);
    });
    pop.append(tag, card);
    actor.append(pop);
    actors.append(actor);
    nodes.set(waiter.id, { time, long, pop, actor });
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
    const realN = waiters.filter((w) => w.real && !w.leaving).length;
    const aiN = waiters.filter((w) => !w.real && !w.leaving).length;
    if (realN === 0 && aiN === 0) crowd.textContent = "the bench is yours";
    else if (realN > 0 && aiN === 0) {
      crowd.textContent = realN === 1 ? "one person also waiting" : `${realN} people also waiting`;
    } else if (realN > 0) {
      const sketched = aiN === 1 ? "1 sketched in" : `${aiN} sketched in`;
      crowd.textContent = realN === 1
        ? `one person also waiting · ${sketched}`
        : `${realN} people also waiting · ${sketched}`;
    } else if (aiN === 1) crowd.textContent = "one other is waiting";
    else crowd.textContent = `${aiN} others are waiting`;
  }

  function rebuildWaiters({ seedAi = false } = {}) {
    const previousAi = waiters.filter((w) => !w.real && !w.leaving);
    waiters = composeWaiters(layout, state.character.name, remotes, previousAi, { seedAi });
    renderActors();
    nextSpawn = performance.now() + 12000 + Math.random() * 8000;
  }

  function tick(dt, now) {
    who.textContent = state.character.name || "you";
    const you = nodes.get("you");
    if (you) {
      you.time.textContent = formatClock(state.sessionMs);
      you.cardTime.textContent = `this sit ${formatClock(state.sessionMs)}`;
    }
    total.textContent = `altogether ${formatTotal(state.totalMs)}`;
    stopLine.textContent = stopLabel(state.room, mpStatus);

    for (const waiter of waiters) {
      if (waiter.real) {
        waiter.waitedMs = Math.max(0, Date.now() - waiter.joinedAt);
        if (waiter.emoteUntil && Date.now() > waiter.emoteUntil) {
          waiter.emote = null;
          const pop = nodes.get(waiter.id)?.pop;
          if (pop) pop.classList.remove("waving");
        }
      } else if (!waiter.leaving) {
        waiter.waitedMs += dt;
      }
      const node = nodes.get(waiter.id);
      if (node) {
        node.time.textContent = formatWait(waiter.waitedMs);
        node.long.textContent = formatWaitLong(waiter.waitedMs);
      }
      if (!waiter.real && !waiter.leaving && waiter.waitedMs >= waiter.stayMs) beginLeave(waiter, now);
      if (waiter.leaving && now >= waiter.leaveAt) removeWaiter(waiter);
    }
    updateCrowd();

    const usedSlots = new Set(waiters.filter((w) => !w.leaving).map((w) => w.slot));
    const freeSlots = layout.slots.filter((s) => !usedSlots.has(s.id)).length;
    const realCount = 1 + remotes.length;
    const wantAiFill = realCount < MAX_PLAYERS && freeSlots > 0;
    if (wantAiFill && freeSlots > 0 && now >= nextSpawn) {
      const presentAi = waiters.filter((w) => !w.real && !w.leaving).length;
      // Keep the stop from looking empty when few real people are around.
      const targetAi = Math.max(0, Math.min(layout.maxNpc, layout.slots.length - remotes.length));
      if (presentAi < targetAi) {
        if (!spawnAi()) nextSpawn = now + 5000;
      } else {
        nextSpawn = now + 8000;
      }
    }
  }

  function beginLeave(waiter, now) {
    if (waiter.real) return;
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

  function spawnAi() {
    const used = new Set(waiters.filter((w) => !w.leaving).map((w) => w.slot));
    const slot = pickFreeSlot(layout.slots, used);
    if (!slot) return false;
    const usedNames = waiters.map((w) => w.character.name);
    if (state.character.name) usedNames.push(state.character.name);
    for (const remote of remotes) usedNames.push(remote.name);
    const waiter = makeWaiter(Math.random, { pose: slot.pose, usedNames });
    waiter.slot = slot.id;
    waiter.x = slot.x;
    waiter.z = slot.z;
    waiter.pose = slot.pose;
    waiter.arriving = true;
    waiter.waitedMs = 0;
    waiter.stayMs = 30000 + Math.random() * 45000;
    waiter.real = false;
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
    node.append(pickupNode(type), el("span", { class: "pickup-label", text: captions[type] }));
    stage.append(node);
    window.setTimeout(() => node.remove(), 4300);
  }

  function startGame(id, button) {
    if (closeGame) closeGame();
    if (mp && mpStatus === "live") {
      mp.broadcast("game", { game: id });
    }
    closeGame = openGame(id, overlay, () => {
      closeGame = null;
      button.focus();
    });
  }

  function flashToast(text) {
    toast.hidden = false;
    toast.textContent = text;
    window.clearTimeout(flashToast._t);
    flashToast._t = window.setTimeout(() => {
      toast.hidden = true;
    }, 2200);
  }

  function showLocalEmote() {
    const you = nodes.get("you");
    if (!you?.pop) return;
    you.pop.classList.add("waving");
    window.setTimeout(() => you.pop.classList.remove("waving"), 2800);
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
        rebuildWaiters();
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

  function onRemotePlayers(list) {
    remotes = Array.isArray(list) ? list.slice(0, MAX_PLAYERS - 1) : [];
    rebuildWaiters();
  }

  function onRemoteEvent(payload) {
    if (!payload || !payload.type) return;
    if (payload.type === "emote") {
      const waiter = waiters.find((w) => w.real && w.id === payload.from);
      if (waiter) {
        waiter.emote = payload.emote || "wave";
        waiter.emoteUntil = payload.emoteUntil || (Date.now() + 2800);
        const pop = nodes.get(waiter.id)?.pop;
        if (pop) pop.classList.add("waving");
        flashToast(`${waiter.character.name} waved`);
      }
    } else if (payload.type === "game") {
      const name = remotes.find((r) => r.id === payload.from)?.name
        || waiters.find((w) => w.id === payload.from)?.character?.name
        || "someone";
      const labels = { pigeons: "counting pigeons", leaves: "catching leaves", notebook: "scratching the notebook" };
      flashToast(`${name} is ${labels[payload.game] || "passing the time"}`);
    } else if (payload.type === "shift") {
      const waiter = waiters.find((w) => w.real && w.id === payload.from);
      if (waiter && payload.idle) {
        waiter.idle = payload.idle;
        rebuildWaiters();
      }
    }
  }

  function onMpStatus(next) {
    mpStatus = next;
    waveBtn.hidden = next !== "live";
    stopLine.textContent = stopLabel(state.room, mpStatus);
  }

  // Start with AI so the bench never looks empty while connecting.
  remotes = [];
  waiters = composeWaiters(layout, state.character.name, remotes, [], { seedAi: true });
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

  let alive = true;
  (async () => {
    try {
      mp = await import("./multiplayer.js");
      if (!alive) return;
      const result = await mp.joinRoom({
        room: normalizeRoomCode(state.room || DEFAULT_ROOM),
        character: state.character,
        joinedAt: sessionJoinedAt,
        onPlayers: onRemotePlayers,
        onEvent: onRemoteEvent,
        onStatus: onMpStatus,
      });
      if (!alive) {
        await mp.leaveRoom();
        return;
      }
      onMpStatus(result === "live" ? "live" : "offline");
    } catch (error) {
      console.warn("multiplayer failed; single-player bench", error);
      if (alive) onMpStatus("offline");
    }
  })();

  return () => {
    alive = false;
    if (closeGame) closeGame();
    hooks.setTick(null);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("pointerdown", onPointer);
    window.clearTimeout(resizeTimer);
    window.clearTimeout(linkFlash);
    window.clearInterval(rainTimer);
    if (mp) {
      mp.leaveRoom().catch(() => {});
    }
  };
}

function stopLabel(room, status) {
  const code = normalizeRoomCode(room || DEFAULT_ROOM);
  if (status === "connecting") return `finding stop ${code}…`;
  if (status === "live") {
    return code === DEFAULT_ROOM ? `shared park · ${code}` : `shared stop · ${code}`;
  }
  if (status === "offline") return `alone at ${code} (line quiet)`;
  return `stop ${code}`;
}

function pickFreeSlot(slots, used) {
  const sit = slots.find((s) => s.pose === "sit" && !used.has(s.id));
  if (sit) return sit;
  return slots.find((s) => !used.has(s.id)) || null;
}

function remoteToWaiter(remote, slot) {
  const character = sanitize({ ...remote.character, name: remote.name });
  return {
    id: remote.id,
    character,
    pose: slot.pose,
    idle: remote.idle && ACTIVITY[remote.idle] ? remote.idle : idleFor(slot.pose, Math.random),
    waitedMs: Math.max(0, Date.now() - (remote.joinedAt || Date.now())),
    joinedAt: remote.joinedAt || Date.now(),
    stayMs: Infinity,
    leaving: false,
    slot: slot.id,
    x: slot.x,
    z: slot.z,
    real: true,
    emote: remote.emote || null,
    emoteUntil: remote.emoteUntil || 0,
  };
}

function composeWaiters(layout, playerName, remotes, previousAi, { seedAi = false } = {}) {
  const free = layout.slots.map((slot) => ({ ...slot }));
  const taken = playerName ? [playerName.toLowerCase()] : [];
  const out = [];

  for (const remote of remotes.slice(0, MAX_PLAYERS - 1)) {
    if (!free.length) break;
    const preferSit = free.findIndex((s) => s.pose === "sit");
    const index = preferSit >= 0 ? preferSit : 0;
    const slot = free.splice(index, 1)[0];
    const waiter = remoteToWaiter(remote, slot);
    taken.push(waiter.character.name.toLowerCase());
    out.push(waiter);
  }

  // Prefer keeping existing AI in place when remotes shuffle.
  const aiCap = Math.max(0, layout.maxNpc);
  let aiCount = 0;
  for (const ai of previousAi) {
    if (!free.length || aiCount >= aiCap) break;
    const index = free.findIndex((s) => s.id === ai.slot);
    const slot = index >= 0 ? free.splice(index, 1)[0] : free.shift();
    if (!slot) break;
    if (taken.includes(ai.character.name.toLowerCase())) continue;
    ai.slot = slot.id;
    ai.x = slot.x;
    ai.z = slot.z;
    ai.pose = slot.pose;
    if (ai.pose === "stand" && (ai.idle === "doze" || ai.idle === "swing")) ai.idle = "breathe";
    taken.push(ai.character.name.toLowerCase());
    out.push(ai);
    aiCount += 1;
  }

  const needSeed = seedAi || (remotes.length === 0 && !previousAi.length);
  if (needSeed) {
    for (const item of OPENING) {
      if (!free.length) break;
      // Leave room for a couple of real joiners on a shared stop.
      if (remotes.length > 0 && free.length <= 1) break;
      const preset = REGULARS[item.preset];
      if (taken.includes(preset.name.toLowerCase())) continue;
      let index = -1;
      for (const id of item.want) {
        index = free.findIndex((slot) => slot.id === id);
        if (index >= 0) break;
      }
      if (index < 0) index = 0;
      const slot = free.splice(index, 1)[0];
      const waiter = makeWaiter(Math.random, {
        pose: slot.pose,
        usedNames: taken,
        prefer: preset,
      });
      if (slot.pose === "sit" && item.idle === "breathe" && waiter.character.seed % 2 === 0) {
        waiter.idle = "watch";
      } else {
        waiter.idle = slot.pose === "stand" && (item.idle === "doze" || item.idle === "swing")
          ? "breathe"
          : item.idle;
      }
      waiter.slot = slot.id;
      waiter.x = slot.x;
      waiter.z = slot.z;
      waiter.pose = slot.pose;
      waiter.waitedMs = item.minutes * 60000;
      waiter.stayMs = waiter.waitedMs + 40000 + Math.random() * 25000;
      waiter.real = false;
      taken.push(waiter.character.name.toLowerCase());
      out.push(waiter);
      if (out.filter((w) => !w.real).length >= layout.maxNpc) break;
    }
  }

  return out;
}

function holes() {
  const c = document.createElement("canvas");
  c.width = 12;
  c.height = 90;
  c.className = "holes";
  c.setAttribute("aria-hidden", "true");
  const ctx = c.getContext("2d");
  ctx.strokeStyle = "#5a5146";
  ctx.lineWidth = 0.9;
  for (let y = 6; y < 88; y += 12) {
    ctx.beginPath();
    ctx.arc(6 + (y % 5) * 0.15, y, 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  return c;
}

function pickupNode(type) {
  const baked = pickupArt(type);
  const img = new Image();
  img.src = baked.toDataURL("image/png");
  img.className = "pickup-art";
  img.alt = "";
  return img;
}
