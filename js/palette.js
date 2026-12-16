/** Colors come from the CSS variables in styles.css. This module only reads them. */

let cache = null;

function read(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function palette() {
  if (cache) return cache;
  const skins = [];
  const hairs = [];
  const cloths = [];
  for (let i = 0; i < 6; i += 1) skins.push(read(`--skin-${i}`));
  for (let i = 0; i < 7; i += 1) hairs.push(read(`--hair-${i}`));
  for (let i = 0; i < 8; i += 1) cloths.push(read(`--cloth-${i}`));
  cache = {
    paper: read("--paper"),
    paper2: read("--paper-2"),
    cream: read("--cream"),
    ink: read("--ink"),
    ochre: read("--ochre"),
    ochreDeep: read("--ochre-deep"),
    blue: read("--blue"),
    blueDeep: read("--blue-deep"),
    sage: read("--sage"),
    sageDeep: read("--sage-deep"),
    terra: read("--terra"),
    terraDeep: read("--terra-deep"),
    blush: read("--blush"),
    bark: read("--bark"),
    barkDeep: read("--bark-deep"),
    leaf: read("--leaf"),
    sun: read("--sun"),
    puddle: read("--puddle"),
    skins,
    hairs,
    cloths,
  };
  return cache;
}

export function shade(hex, amount) {
  const raw = (hex || "").replace("#", "").slice(0, 6);
  if (raw.length < 6 || Number.isNaN(parseInt(raw, 16))) return hex || "#000000";
  const n = parseInt(raw, 16);
  const channel = (c) => Math.max(0, Math.min(255, c + amount));
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
