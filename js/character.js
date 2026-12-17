import { prefersReducedMotion, el } from "./util.js";
import { palette } from "./palette.js";
import { bake } from "./watercolor.js";
import { figureColors, paintSitting, paintStanding } from "./figures.js";

/** Canvas pixels per layout unit; figures are baked once at this density. */
const DENSITY = 2.5;

/** Head height in layout units. Standers wait further back, so read smaller. */
const SIT_HEAD = 40;
const STAND_HEAD = 35;

export function measure(pose, body = "average") {
  const k = body === "slim" ? 0.88 : body === "soft" ? 1.14 : body === "broad" ? 1.16 : 1;
  return pose === "stand" ? measureStand(k) : measureSit(k);
}

/** Anchor Y: seat line for sit, feet for stand. */
function measureSit(k) {
  const seatY = 172;
  return {
    pose: "sit",
    view: "back",
    w: 200,
    h: 282,
    cx: 100,
    k,
    unit: SIT_HEAD,
    anchorY: seatY,
    seatY,
    hipY: seatY + 8,
    footY: seatY + 36,
  };
}

function measureStand(k) {
  const h = 300;
  const footY = h - 16;
  return {
    pose: "stand",
    view: "back",
    w: 200,
    h,
    cx: 100,
    k,
    unit: STAND_HEAD,
    anchorY: footY,
    footY,
  };
}

function characterKey(cfg, pose, idle) {
  return [
    "linewash-v1",
    cfg.seed, cfg.body, cfg.skin, cfg.hairStyle, cfg.hair, cfg.glasses,
    cfg.top, cfg.topColor, cfg.bottom, cfg.bottomColor,
    cfg.hat, cfg.hatColor, cfg.scarf, cfg.scarfColor, cfg.bag, cfg.bagColor,
    pose, idle,
  ].join("|");
}

function usableIdle(pose, idle) {
  return pose === "stand" && (idle === "swing" || idle === "doze") ? "breathe" : idle;
}

function paintCharacterCanvas(cfg, pose, idle) {
  const m = measure(pose, cfg.body);
  const colors = figureColors(palette(), cfg);
  const w = Math.round(m.w * DENSITY);
  const h = Math.round(m.h * DENSITY);
  return bake(characterKey(cfg, pose, idle), w, h, (ctx) => {
    const frame = { ox: m.cx, oy: m.anchorY, unit: m.unit, sc: DENSITY };
    if (pose === "stand") paintStanding(ctx, cfg, idle, colors, frame);
    else paintSitting(ctx, cfg, idle, colors, frame);
  }, { paper: false, grain: true });
}

export function renderCharacter(cfg, pose = "sit", idle = "breathe") {
  const usedIdle = usableIdle(pose, idle);
  const baked = paintCharacterCanvas(cfg, pose, usedIdle);
  const wrap = el("div", {
    class: `person pose-${pose} idle-${usedIdle} view-back`,
    "aria-hidden": "true",
  });
  const node = document.createElement("canvas");
  node.width = baked.width;
  node.height = baked.height;
  node.className = "person-canvas";
  node.getContext("2d").drawImage(baked, 0, 0);
  if (!prefersReducedMotion()) {
    wrap.classList.add("breathe");
    wrap.style.setProperty("--breath-delay", `${-((cfg.seed % 47) / 10).toFixed(1)}s`);
  }
  wrap.append(node);
  return wrap;
}
