/** Four pigments and the paper. Every other tone is mixed from these. */

let cache = null;

function read(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function channels(hex) {
  const raw = (hex || "").replace("#", "").slice(0, 6);
  const n = parseInt(raw, 16);
  if (!raw || Number.isNaN(n)) return [42, 36, 28];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgb(r, g, b) {
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function mix(a, b, t) {
  const pa = channels(a);
  const pb = channels(b);
  return rgb(
    pa[0] + (pb[0] - pa[0]) * t,
    pa[1] + (pb[1] - pa[1]) * t,
    pa[2] + (pb[2] - pa[2]) * t,
  );
}

export function shade(hex, amount) {
  const [r, g, b] = channels(hex);
  const ch = (c) => Math.max(0, Math.min(255, c + amount));
  return rgb(ch(r), ch(g), ch(b));
}

export function palette() {
  if (cache) return cache;
  const paper = read("--paper") || "#f1e6d0";
  const ink = read("--ink") || "#2a241c";
  const dusk = read("--dusk") || "#6d8494";
  const moss = read("--moss") || "#7a8a68";
  const rust = read("--rust") || "#a56a48";
  const skins = [
    mix(paper, rust, 0.16),
    mix(paper, rust, 0.34),
    mix(paper, rust, 0.55),
    mix(rust, ink, 0.38),
    mix(rust, ink, 0.68),
  ];
  const hairs = [
    ink,
    mix(ink, rust, 0.42),
    mix(rust, paper, 0.28),
    mix(ink, moss, 0.45),
    mix(paper, ink, 0.22),
  ];
  const cloths = [dusk, moss, rust, ink, paper];
  cache = {
    paper,
    paper2: mix(paper, ink, 0.08),
    cream: paper,
    ink,
    dusk,
    moss,
    rust,
    ochre: mix(rust, paper, 0.42),
    ochreDeep: rust,
    blue: dusk,
    blueDeep: mix(dusk, ink, 0.5),
    sage: moss,
    sageDeep: mix(moss, ink, 0.42),
    terra: rust,
    terraDeep: mix(rust, ink, 0.45),
    blush: rust,
    bark: mix(rust, ink, 0.55),
    barkDeep: mix(ink, rust, 0.28),
    leaf: moss,
    sun: mix(rust, paper, 0.5),
    puddle: mix(dusk, ink, 0.22),
    skins,
    hairs,
    cloths,
  };
  return cache;
}
