import { prefersReducedMotion, el } from "./util.js";
import { palette } from "./palette.js";
import { bake } from "./watercolor.js";
import { posture, paintPersonBack } from "./figures.js";

export function measure(pose, body = "average") {
  const k = body === "slim" ? 0.88 : body === "soft" ? 1.14 : 1;
  return pose === "stand" ? measureStand(k) : measureSit(k);
}

/** Anchor Y: seat line for sit (backs above bench rail), feet for stand. */
function measureSit(k) {
  const cx = 100;
  const headR = 22 * (0.92 + k * 0.08);
  const shoulderY = 92;
  const seatY = 138;
  return {
    pose: "sit",
    view: "back",
    w: 200,
    h: 248,
    cx,
    k,
    anchorY: seatY,
    headX: cx,
    headY: 42,
    headR,
    shoulderY,
    shoulderHalf: 50 * k,
    seatY,
    torsoBot: seatY + 42,
    hipY: seatY + 8,
    footY: seatY + 36,
  };
}

function measureStand(k) {
  const cx = 100;
  const h = 420;
  const headR = h / 14;
  const headY = 52;
  return {
    pose: "stand",
    view: "back",
    w: 200,
    h,
    cx,
    k,
    anchorY: h - 18,
    headX: cx,
    headY,
    headR,
    shoulderY: headY + headR * 1.85,
    shoulderHalf: 36 * k,
    hipY: 248,
    hipHalf: 28 * k,
    torsoBot: 248,
    footY: h - 18,
  };
}

function shoeColor(colors, seed) {
  const options = [colors.barkDeep, colors.ink, colors.blueDeep, colors.terraDeep];
  return options[seed % options.length];
}

function characterKey(cfg, pose, idle) {
  return [
    "back-v4",
    cfg.seed, cfg.body, cfg.skin, cfg.hairStyle, cfg.hair,
    cfg.top, cfg.topColor, cfg.bottom, cfg.bottomColor,
    cfg.hat, cfg.hatColor, cfg.scarf, cfg.scarfColor, cfg.bag, cfg.bagColor,
    pose, idle,
  ].join("|");
}

function paintCharacterCanvas(cfg, pose, idle) {
  const colors0 = palette();
  const m0 = measure(pose, cfg.body);
  const usedIdle = pose === "stand" && (idle === "swing" || idle === "doze") ? "breathe" : idle;
  const m = posture(m0, cfg, usedIdle);
  const colors = {
    ...colors0,
    skin: colors0.skins[cfg.skin],
    hair: colors0.hairs[cfg.hair],
    top: colors0.cloths[cfg.topColor],
    bottom: colors0.cloths[cfg.bottomColor],
    hat: colors0.cloths[cfg.hatColor],
    scarf: colors0.cloths[cfg.scarfColor],
    bag: colors0.cloths[cfg.bagColor],
    shoe: shoeColor(colors0, cfg.seed + cfg.skin),
  };

  return bake(characterKey(cfg, pose, usedIdle), m0.w, m0.h, (ctx) => {
    paintPersonBack(ctx, cfg, m, colors, pose, usedIdle);
  }, { paper: false, grain: true });
}

export function renderCharacter(cfg, pose = "sit", idle = "breathe") {
  const usedIdle = pose === "stand" && (idle === "swing" || idle === "doze") ? "breathe" : idle;
  const baked = paintCharacterCanvas(cfg, pose, idle);
  const wrap = el("div", {
    class: `person pose-${pose} idle-${usedIdle} view-back`,
    "aria-hidden": "true",
  });
  const node = document.createElement("canvas");
  node.width = baked.width;
  node.height = baked.height;
  node.className = "person-canvas";
  node.getContext("2d").drawImage(baked, 0, 0);
  if (!prefersReducedMotion()) wrap.classList.add("breathe");
  wrap.append(node);
  return wrap;
}