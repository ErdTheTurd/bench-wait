import { el, formatTotal } from "./util.js";
import { palette } from "./palette.js";
import { measure, renderCharacter } from "./character.js";
import { renderSketch } from "./park.js";
import { OPTIONS, shuffleCharacter, sanitize, defaultCharacter } from "./people.js";

export function mountCreator(host, state, hooks) {
  const colors = palette();
  const buttons = [];
  let character = sanitize(state.character || defaultCharacter());

  const preview = el("div", { class: "preview" });
  const sky = el("div", { class: "preview-sky", "aria-hidden": "true" });
  const ground = el("div", { class: "preview-ground", "aria-hidden": "true" });
  const bench = el("div", { class: "preview-bench", "aria-hidden": "true" });
  const wrap = el("div", { class: "person-wrap" });
  preview.append(renderSketch(420, 500), sky, ground, bench, wrap);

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
    const svg = wrap.querySelector("svg");
    if (!svg) return;
    const height = svg.getBoundingClientRect().height;
    if (!height) return;
    const m = measure("sit", character.body);
    const hipFromBottom = height * (1 - m.hipY / m.h);
    bench.style.bottom = `${Math.max(8, hipFromBottom - 8)}px`;
  }

  function commit() {
    character = sanitize(character);
    state.character = character;
    hooks.remember();
    draw();
    for (const button of buttons) {
      const key = button.dataset.key;
      const pressed = key === "freckles" || key === "cheeks"
        ? Boolean(character[key])
        : String(character[key]) === button.dataset.value;
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
    }
    hatColors.hidden = character.hat === "none";
    scarfColors.hidden = character.scarf === "none";
    bagColors.hidden = character.bag === "none";
    dressNote.hidden = character.top !== "dress";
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

  const shape = addChoices("body", "Shape");
  const skin = addSwatches("skin", "Skin", colors.skins.length, "skins");
  const hair = addChoices("hairStyle", "Hair");
  const hairColors = addSwatches("hair", "Hair color", colors.hairs.length, "hairs");
  const face = el("fieldset");
  face.append(el("legend", { text: "Face" }));
  for (const [key, legend] of [["eyes", "Eyes"], ["brows", "Brows"], ["nose", "Nose"], ["mouth", "Mouth"]]) {
    const block = addChoices(key, legend);
    block.classList.add("sub");
    face.append(block);
  }
  const toggles = el("div", { class: "choices" });
  for (const [key, label] of [["freckles", "freckles"], ["cheeks", "rosy cheeks"]]) {
    const button = el("button", {
      type: "button",
      text: label,
      "aria-pressed": character[key] ? "true" : "false",
    });
    button.dataset.key = key;
    button.dataset.value = "true";
    button.addEventListener("click", () => {
      character[key] = !character[key];
      button.dataset.value = character[key] ? "true" : "false";
      commit();
    });
    buttons.push(button);
    toggles.append(button);
  }
  face.append(toggles);

  const top = addChoices("top", "Top");
  const topColors = addSwatches("topColor", "Top color", colors.cloths.length, "cloths");
  const bottom = addChoices("bottom", "Bottom");
  const dressNote = el("p", { class: "quiet", text: "The dress covers the legs." });
  dressNote.hidden = character.top !== "dress";
  const bottomColors = addSwatches("bottomColor", "Bottom color", colors.cloths.length, "cloths");
  const hat = addChoices("hat", "Hat");
  const hatColors = addSwatches("hatColor", "Hat color", colors.cloths.length, "cloths");
  const glasses = addChoices("glasses", "Glasses");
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
    hooks.sit();
  });

  const actions = el("div", { class: "creator-actions" }, shuffle, sit);
  form.append(
    shape, skin, hair, hairColors, face, top, topColors, bottom, dressNote, bottomColors,
    hat, hatColors, glasses, scarf, scarfColors, bag, bagColors, nameSet, actions,
  );

  const mast = el("header", { class: "mast" },
    el("p", { class: "eyebrow", text: "field notes" }),
    el("h1", { text: "Bench Wait" }),
    el("p", { class: "lede", text: "Who is sitting." }),
  );
  if (state.totalMs > 0) {
    mast.append(el("p", { class: "quiet", text: `Waited ${formatTotal(state.totalMs)} here, altogether.` }));
  }

  const layout = el("div", { class: "sketchbook" },
    el("div", { class: "preview-col" }, preview, el("p", { class: "quiet caption", text: "Kept in this sketchbook." })),
    form,
  );
  host.append(mast, layout);
  draw();
  const observer = new ResizeObserver(() => align());
  observer.observe(preview);
  return () => observer.disconnect();
}
