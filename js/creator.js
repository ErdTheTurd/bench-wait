import { el, formatTotal } from "./util.js";
import { palette } from "./palette.js";
import { measure, renderCharacter } from "./character.js";
import { renderSketch } from "./park.js";
import { OPTIONS, shuffleCharacter, sanitize, defaultCharacter } from "./people.js";
import {
  DEFAULT_ROOM,
  makeRoomCode,
  normalizeRoomCode,
  roomShareUrl,
  setRoomInUrl,
} from "./room.js";

export function mountCreator(host, state, hooks) {
  const colors = palette();
  const buttons = [];
  let character = sanitize(state.character || defaultCharacter());
  let room = normalizeRoomCode(state.room || DEFAULT_ROOM);

  const preview = el("div", { class: "preview" });
  const bench = el("div", { class: "preview-bench", "aria-hidden": "true" });
  const wrap = el("div", { class: "person-wrap" });
  preview.append(renderSketch(420, 500), bench, wrap);

  const form = el("form", { class: "notes" });
  const nameInput = el("input", {
    class: "name",
    type: "text",
    maxlength: "18",
    autocomplete: "nickname",
    placeholder: "a name, if you like",
    "aria-label": "Name",
    value: character.name,
  });

  function draw() {
    wrap.replaceChildren(renderCharacter(character, "sit", "breathe"));
    requestAnimationFrame(align);
  }

  function align() {
    const node = wrap.querySelector("canvas.person-canvas");
    if (!node) return;
    const height = node.getBoundingClientRect().height;
    if (!height) return;
    const m = measure("sit", character.body);
    const anchor = m.anchorY ?? m.seatY;
    const hipFromBottom = height * (1 - anchor / m.h);
    bench.style.bottom = `${Math.max(4, hipFromBottom - 28)}px`;
  }

  function commit() {
    character = sanitize(character);
    state.character = character;
    hooks.remember();
    draw();
    for (const button of buttons) {
      const key = button.dataset.key;
      const pressed = String(character[key]) === button.dataset.value;
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
    }
    hatColors.hidden = character.hat === "none";
    scarfColors.hidden = character.scarf === "none";
    bagColors.hidden = character.bag === "none";
    dressNote.hidden = character.top !== "dress";
    bottomChoices.hidden = character.top === "dress";
    bottomColors.hidden = character.top === "dress";
  }

  function addChoices(key, legend) {
    const set = el("fieldset");
    set.append(el("legend", { text: legend }));
    const row = el("div", { class: "choices" });
    for (const [value, label] of OPTIONS[key]) {
      const button = el("button", {
        type: "button",
        text: label,
        "aria-pressed": character[key] === value ? "true" : "false",
      });
      button.dataset.key = key;
      button.dataset.value = value;
      button.addEventListener("click", () => {
        character[key] = value;
        commit();
      });
      buttons.push(button);
      row.append(button);
    }
    set.append(row);
    return set;
  }

  function addSwatches(key, legend, count, listName) {
    const set = el("fieldset");
    set.append(el("legend", { text: legend }));
    const row = el("div", { class: "swatches" });
    for (let i = 0; i < count; i += 1) {
      const button = el("button", {
        type: "button",
        class: "swatch",
        "aria-label": `${legend} ${i + 1}`,
        "aria-pressed": character[key] === i ? "true" : "false",
      });
      button.style.background = colors[listName][i];
      button.dataset.key = key;
      button.dataset.value = String(i);
      button.addEventListener("click", () => {
        character[key] = i;
        commit();
      });
      buttons.push(button);
      row.append(button);
    }
    set.append(row);
    return set;
  }

  const shape = addChoices("body", "Build");
  const skin = addSwatches("skin", "Skin", colors.skins.length, "skins");
  const hair = addChoices("hairStyle", "Hair");
  const hairColors = addSwatches("hair", "Hair color", colors.hairs.length, "hairs");
  const top = addChoices("top", "Coat or top");
  const topColors = addSwatches("topColor", "Top color", colors.cloths.length, "cloths");
  const bottomChoices = addChoices("bottom", "Bottom");
  const dressNote = el("p", { class: "quiet", text: "A dress covers the legs from behind too." });
  dressNote.hidden = character.top !== "dress";
  const bottomColors = addSwatches("bottomColor", "Bottom color", colors.cloths.length, "cloths");
  const hat = addChoices("hat", "Hat");
  const hatColors = addSwatches("hatColor", "Hat color", colors.cloths.length, "cloths");
  const scarf = addChoices("scarf", "Scarf");
  const scarfColors = addSwatches("scarfColor", "Scarf color", colors.cloths.length, "cloths");
  const bag = addChoices("bag", "Bag");
  const bagColors = addSwatches("bagColor", "Bag color", colors.cloths.length, "cloths");
  hatColors.hidden = character.hat === "none";
  scarfColors.hidden = character.scarf === "none";
  bagColors.hidden = character.bag === "none";

  const nameSet = el("fieldset");
  nameSet.append(el("legend", { text: "Name" }), nameInput);
  nameInput.addEventListener("input", () => {
    character.name = nameInput.value;
    state.character = sanitize(character);
    hooks.remember();
  });

  const shuffle = el("button", { type: "button", class: "texty", text: "shuffle" });
  const sit = el("button", { type: "submit", class: "solid sit", text: state.totalMs > 0 ? "sit again" : "sit" });
  shuffle.addEventListener("click", () => {
    character = shuffleCharacter(character);
    nameInput.value = character.name;
    commit();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    character.name = nameInput.value;
    state.character = sanitize(character);
    applyRoom(room);
    hooks.sit();
  });

  const roomCode = el("p", { class: "room-code", text: room });
  const roomNote = el("p", { class: "quiet room-note", text: roomHint(room) });
  const joinInput = el("input", {
    class: "room-input",
    type: "text",
    maxlength: "5",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: "code",
    "aria-label": "Room code",
    value: room === DEFAULT_ROOM ? "" : room,
  });
  const makeBtn = el("button", { type: "button", class: "texty", text: "new stop" });
  const joinBtn = el("button", { type: "button", class: "texty", text: "join" });
  const parkBtn = el("button", { type: "button", class: "texty", text: "public park" });
  const copyBtn = el("button", { type: "button", class: "texty", text: "copy link" });

  function applyRoom(next) {
    room = normalizeRoomCode(next);
    state.room = room;
    setRoomInUrl(room);
    roomCode.textContent = room;
    roomNote.textContent = roomHint(room);
    if (joinInput.value.toUpperCase().replace(/[^A-Z]/g, "") !== room) {
      joinInput.value = room === DEFAULT_ROOM ? "" : room;
    }
    hooks.remember();
  }

  makeBtn.addEventListener("click", () => {
    applyRoom(makeRoomCode(4));
    joinInput.value = room;
  });
  joinBtn.addEventListener("click", () => {
    applyRoom(joinInput.value || DEFAULT_ROOM);
  });
  parkBtn.addEventListener("click", () => {
    applyRoom(DEFAULT_ROOM);
    joinInput.value = "";
  });
  joinInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyRoom(joinInput.value || DEFAULT_ROOM);
    }
  });
  copyBtn.addEventListener("click", async () => {
    const link = roomShareUrl(room);
    try {
      await navigator.clipboard.writeText(link);
      copyBtn.textContent = "copied";
      window.setTimeout(() => {
        copyBtn.textContent = "copy link";
      }, 1400);
    } catch {
      window.prompt("Copy this stop link", link);
    }
  });

  const roomSlip = el("aside", { class: "slip room-slip", "aria-label": "Shared stop" },
    el("span", { class: "pin", "aria-hidden": "true" }),
    el("p", { class: "eyebrow", text: "this stop" }),
    roomCode,
    roomNote,
    el("div", { class: "room-row" }, joinInput, joinBtn),
    el("div", { class: "room-row" }, makeBtn, parkBtn, copyBtn),
  );

  const actions = el("div", { class: "creator-actions" }, shuffle, sit);
  form.append(
    shape, skin, hair, hairColors, top, topColors, bottomChoices, dressNote, bottomColors,
    hat, hatColors, scarf, scarfColors, bag, bagColors, nameSet, actions,
  );

  const mast = el("header", { class: "mast" },
    el("p", { class: "eyebrow", text: "field notes" }),
    el("h1", { text: "Bench Wait" }),
    el("p", { class: "lede", text: "Seen from behind, facing the stop. Sit alone, or share a bench." }),
  );
  if (state.totalMs > 0) {
    mast.append(el("p", { class: "quiet", text: `Waited ${formatTotal(state.totalMs)} here, altogether.` }));
  }

  const layout = el("div", { class: "sketchbook" },
    el("div", { class: "preview-col" },
      preview,
      el("p", { class: "quiet caption", text: "Your back, on the bench." }),
      roomSlip,
    ),
    form,
  );
  host.append(mast, layout);
  applyRoom(room);
  draw();
  const observer = new ResizeObserver(() => align());
  observer.observe(preview);
  return () => observer.disconnect();
}

function roomHint(room) {
  if (room === DEFAULT_ROOM) return "the open park — anyone may sit";
  return `private stop · share ?room=${room}`;
}