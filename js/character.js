import { prefersReducedMotion, el } from "./util.js";
import { palette, shade } from "./palette.js";
import { bake, paintWash, brokenContour, multiplyPaper } from "./watercolor.js";
import {
  posture,
  pathSitLegs,
  pathStandLegs,
  pathSitTorso,
  pathStandTorso,
  pathBackArm,
  pathFrontArm,
  pathHead,
  pathHair,
  pathHat,
  pathScarf,
  pathSkirt,
  pathSilhouette,
  drawFaceMarks,
} from "./figures.js";

export function measure(pose, body = "average") {
  const k = body === "slim" ? 0.86 : body === "soft" ? 1.16 : 1;
  return pose === "stand" ? measureStand(k) : measureSit(k);
}

function measureSit(k) {
  const cx = 130;
  return {
    pose: "sit",
    w: 260,
    h: 332,
    cx,
    k,
    headX: cx,
    headY: 78,
    headRx: 35 * (0.9 + k * 0.12),
    headRy: 39,
    neckHalf: 12 * (0.9 + k * 0.12),
    shoulderY: 148,
    shoulderHalf: 50 * k,
    hipY: 196,
    hipHalf: 48 * k,
    footY: 312,
    arm: 15 * (0.9 + k * 0.12),
    feet: { L: [cx - 40 * k, 306], R: [cx + 36 * k, 308] },
    knees: { L: [cx - 50 * k, 228], R: [cx + 44 * k, 234] },
    backArm: {
      shoulder: [cx - 46 * k, 156],
      elbow: [cx - 58 * k, 196],
      hand: [cx - 28, 214],
    },
    frontArm: {
      shoulder: [cx + 44 * k, 154],
      elbow: [cx + 62 * k, 194],
      hand: [cx + 18, 216],
    },
  };
}

function measureStand(k) {
  const cx = 130;
  return {
    pose: "stand",
    w: 260,
    h: 470,
    cx,
    k,
    headX: cx,
    headY: 74,
    headRx: 35 * (0.9 + k * 0.12),
    headRy: 39,
    neckHalf: 11 * (0.9 + k * 0.12),
    shoulderY: 142,
    shoulderHalf: 46 * k,
    hipY: 252,
    hipHalf: 30 * k,
    kneeY: 352,
    footY: 458,
    arm: 14.5 * (0.9 + k * 0.1),
    feet: { L: [cx - 34 * k, 454], R: [cx + 36 * k, 456] },
    knees: { L: [cx - 26 * k, 354], R: [cx + 28 * k, 358] },
    backArm: {
      shoulder: [cx - 44 * k, 152],
      elbow: [cx - 52 * k, 214],
      hand: [cx - 46 * k, 286],
    },
    frontArm: {
      shoulder: [cx + 44 * k, 152],
      elbow: [cx + 54 * k, 216],
      hand: [cx + 44 * k, 288],
    },
  };
}

function garmentOf(top) {
  switch (top) {
    case "coat": return { hem: 22, sleeve: "long" };
    case "sweater": return { hem: 10, sleeve: "long" };
    case "shirt": return { hem: 0, sleeve: "long" };
    case "jacket": return { hem: 8, sleeve: "long" };
    case "vest": return { hem: -2, sleeve: "under" };
    case "dress": return { hem: 0, sleeve: "short" };
    default: return { hem: 12, sleeve: "long" };
  }
}

function shoeColor(colors, seed) {
  const options = [colors.barkDeep, colors.ink, colors.blueDeep, colors.terraDeep];
  return options[seed % options.length];
}

function characterKey(cfg, pose, idle) {
  return [
    cfg.seed, cfg.body, cfg.skin, cfg.hairStyle, cfg.hair,
    cfg.eyes, cfg.brows, cfg.nose, cfg.mouth, cfg.freckles, cfg.cheeks,
    cfg.top, cfg.topColor, cfg.bottom, cfg.bottomColor,
    cfg.hat, cfg.hatColor, cfg.glasses, cfg.scarf, cfg.scarfColor, cfg.bag, cfg.bagColor,
    pose, idle,
  ].join("|");
}

function paintCharacterCanvas(cfg, pose, idle) {
  const colors0 = palette();
  const m0 = measure(pose, cfg.body);
  const usedIdle = pose === "stand" && (idle === "swing" || idle === "doze") ? "breathe" : idle;
  const m = posture(m0, cfg, usedIdle);
  const skin = colors0.skins[cfg.skin];
  const hair = colors0.hairs[cfg.hair];
  const top = colors0.cloths[cfg.topColor];
  const bottom = colors0.cloths[cfg.bottomColor];
  const colors = {
    ...colors0,
    skin,
    hair,
    top,
    bottom,
    hat: colors0.cloths[cfg.hatColor],
    scarf: colors0.cloths[cfg.scarfColor],
    bag: colors0.cloths[cfg.bagColor],
    shoe: shoeColor(colors0, cfg.seed + cfg.skin),
  };
  const g = garmentOf(cfg.top);
  const dress = cfg.top === "dress";
  const shorts = cfg.bottom === "shorts" && !dress;
  const skirt = cfg.bottom === "skirt" && !dress;
  const legColor = dress || shorts ? skin : skirt ? shade(bottom, -20) : bottom;
  const w = m0.w;
  const h = m0.h;

  return bake(characterKey(cfg, pose, usedIdle), w, h, (ctx) => {
    const legs = pose === "sit" ? pathSitLegs(m) : pathStandLegs(m);
    paintWash(ctx, legs, legColor, cfg.seed + 1, { layers: 12, alpha: 0.095, roughness: 5 });
    for (const foot of [m.feet.L, m.feet.R]) {
      paintWash(
        ctx,
        (c) => {
          c.beginPath();
          c.ellipse(foot[0], foot[1] - 6, 17, 9.5, 0, 0, Math.PI * 2);
        },
        colors.shoe,
        cfg.seed + foot[0],
        { layers: 8, alpha: 0.11 },
      );
    }
    if (skirt) paintWash(ctx, pathSkirt(m), bottom, cfg.seed + 15, { layers: 11, alpha: 0.09 });
    const torso = pose === "sit"
      ? pathSitTorso(m, cfg.top, usedIdle)
      : pathStandTorso(m, cfg.top);
    paintWash(ctx, torso, top, cfg.seed + 2, { layers: 14, alpha: 0.095, roughness: 5.5, bloom: true });
    paintWash(ctx, pathBackArm(m, g.sleeve), g.sleeve === "under" ? shade(top, -10) : top, cfg.seed + 31, { layers: 9, alpha: 0.09 });
    paintWash(ctx, pathFrontArm(m, usedIdle, g.sleeve), top, cfg.seed + 44, { layers: 9, alpha: 0.09 });
    if (cfg.scarf !== "none") {
      paintWash(ctx, pathScarf(m, cfg.scarf), colors.scarf, cfg.seed + 50, { layers: 10, alpha: 0.1 });
    }
    paintWash(ctx, pathHead(m), skin, cfg.seed + 3, { layers: 13, alpha: 0.09, bloom: true });
    paintWash(ctx, pathHair(cfg.hairStyle, m), hair, cfg.seed + 4, { layers: 11, alpha: 0.1 });
    if (cfg.hat !== "none") {
      paintWash(ctx, pathHat(cfg.hat, m), colors.hat, cfg.seed + 51, { layers: 10, alpha: 0.1 });
    }
    if (cfg.bag === "tote") {
      paintWash(
        ctx,
        (c) => {
          const x = m.cx - m.shoulderHalf - 34;
          const y = m.hipY - 8;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x - 5, y + 28, x + 3, y + 52);
          c.quadraticCurveTo(x + 20, y + 60, x + 40, y + 50);
          c.quadraticCurveTo(x + 46, y + 24, x + 38, y + 2);
          c.quadraticCurveTo(x + 18, y - 6, x, y);
          c.closePath();
        },
        colors.bag,
        cfg.seed + 52,
        { layers: 9, alpha: 0.1 },
      );
    }
    const faceCfg = { ...cfg, idle: usedIdle };
    drawFaceMarks(ctx, faceCfg, m, colors.ink);
    if (usedIdle === "read") {
      const hx = m.frontArm.hand[0];
      const hy = m.frontArm.hand[1];
      paintWash(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(hx, hy);
          c.lineTo(hx + 30, hy + 3);
          c.lineTo(hx + 26, hy + 22);
          c.lineTo(hx - 2, hy + 18);
          c.closePath();
        },
        colors.paper,
        cfg.seed + 60,
        { layers: 7, alpha: 0.12 },
      );
    }
    brokenContour(ctx, pathSilhouette(m), cfg.seed + 90, colors.ink, 1.85);
  }, { paper: false, grain: true });
}

export function renderCharacter(cfg, pose = "sit", idle = "breathe") {
  const usedIdle = pose === "stand" && (idle === "swing" || idle === "doze") ? "breathe" : idle;
  const baked = paintCharacterCanvas(cfg, pose, idle);
  const wrap = el("div", {
    class: `person pose-${pose} idle-${usedIdle}`,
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