import { loadGame, saveGame } from "./storage.js";
import { mountCreator } from "./creator.js";
import { mountBench } from "./bench.js";
import { setSound, paperTap } from "./audio.js";
import { el } from "./util.js";
import { paperGrain } from "./watercolor.js";
import {
  DEFAULT_ROOM,
  normalizeRoomCode,
  parseRoomFromUrl,
  setRoomInUrl,
} from "./room.js";

function mountGrain() {
  const node = document.querySelector("#grain");
  if (!node) return;
  const tile = paperGrain();
  const paint = () => {
    node.width = window.innerWidth;
    node.height = window.innerHeight;
    const ctx = node.getContext("2d");
    const pattern = ctx.createPattern(tile, "repeat");
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, node.width, node.height);
  };
  paint();
  window.addEventListener("resize", paint);
}

const fromUrl = parseRoomFromUrl();
const loaded = loadGame();
const state = {
  ...loaded,
  room: fromUrl || loaded.room || DEFAULT_ROOM,
  screen: "creator",
};

setRoomInUrl(state.room);

let unmount = null;
let onTick = null;
let saveAcc = 0;

const hooks = {
  sit() {
    state.sitting = true;
    state.sessionMs = 0;
    state.hasCharacter = true;
    state.room = normalizeRoomCode(state.room || DEFAULT_ROOM);
    setRoomInUrl(state.room);
    saveGame(state);
    show("bench");
  },
  stand() {
    state.sitting = false;
    state.sessionMs = 0;
    saveGame(state);
    show("creator");
  },
  remember() {
    state.room = normalizeRoomCode(state.room || DEFAULT_ROOM);
    saveGame(state);
  },
  setTick(fn) {
    onTick = fn;
  },
  async toggleSound() {
    state.sound = !state.sound;
    const ok = await setSound(state.sound);
    if (!ok) state.sound = false;
    saveGame(state);
    return state.sound;
  },
};

function show(screen) {
  if (unmount) unmount();
  unmount = null;
  onTick = null;
  state.screen = screen;
  const app = document.querySelector("#app");
  app.replaceChildren();
  try {
    unmount = screen === "bench" ? mountBench(app, state, hooks) : mountCreator(app, state, hooks);
  } catch (error) {
    console.error(error);
    app.append(el("p", { class: "lede", text: "The page tore before anyone could sit down." }));
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(80, now - last);
  last = now;
  if (!document.hidden && state.sitting && state.screen === "bench") {
    state.sessionMs += dt;
    state.totalMs += dt;
    saveAcc += dt;
    if (saveAcc > 5000) {
      saveGame(state);
      saveAcc = 0;
    }
    if (onTick) onTick(dt, now);
  }
  window.requestAnimationFrame(frame);
}

document.addEventListener("visibilitychange", () => {
  last = performance.now();
  if (document.hidden) saveGame(state);
});
window.addEventListener("pagehide", () => saveGame(state));

if (state.sound) {
  const arm = () => {
    window.removeEventListener("pointerdown", arm);
    if (!state.sound) return;
    setSound(true);
  };
  window.addEventListener("pointerdown", arm);
}

document.addEventListener("pointerdown", (event) => {
  if (event.target.closest("button")) paperTap();
});

mountGrain();
window.requestAnimationFrame(frame);
show(state.sitting ? "bench" : "creator");
