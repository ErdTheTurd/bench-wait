import { prefersReducedMotion, el } from "./util.js";
import { palette, shade, mix } from "./palette.js";
import { bake, paintWash, paintOpaqueBase, paintSolid, outlineInk } from "./watercolor.js";
import {
  posture,
  pathSitOutline,
  pathStandOutline,
  pathSitLap,
  pathSitThighs,
  pathSitShins,
  pathSitTorso,
  pathStandLegs,
  pathStandTorso,
  pathBackArm,
  pathFrontArm,
  pathHead,
  pathNeck,
  pathHair,
  pathHat,
  pathScarf,
  pathSkirt,
  drawFaceMarks,
} from "./figures.js";

export function measure(pose, body = "average") {
  const k = body === "slim" ? 0.86 : body === "soft" ? 1.16 : 1;
  return pose === "stand" ? measureStand(k) : measureSit(k);
}

function measureSit(k) {
  const cx = 130;
  const seatY = 172;
  return {
    pose: "sit",
    w: 260,
    h: 332,
    cx,
    k,
    headX: cx,
    headY: 80,
    headRx: 33 * (0.9 + k * 0.1),
    headRy: 37,
    neckHalf: 10 * (0.9 + k * 0.1),
    shoulderY: 126,
    shoulderHalf: 46 * k,
    seatY,
    hipY: seatY + 8,
    hipHalf: 44 * k,
    footY: 304,
    feet: { L: [cx - 34 * k, 298], R: [cx + 30 * k, 300] },
    knees: { L: [cx - 46 * k, 224], R: [cx + 40 * k, 226] },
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
    footY: 458,
    feet: { L: [cx - 34 * k, 454], R: [cx + 36 * k, 456] },
    knees: { L: [cx - 26 * k, 354], R: [cx + 28 * k, 358] },
  };
}

function garmentOf(top) {
  switch (top) {
    case "vest": return { sleeve: "under" };
    case "dress": return { sleeve: "short" };
    default: return { sleeve: "long" };
  }
}

function shoeColor(colors, seed) {
  const options = [colors.barkDeep, colors.ink, colors.blueDeep, colors.terraDeep];
  return options[seed % options.length];
}

function characterKey(cfg, pose, idle) {
  return [
    "v7",
    cfg.seed, cfg.body, cfg.skin, cfg.hairStyle, cfg.hair,
    cfg.top, cfg.topColor, cfg.bottom, cfg.bottomColor,
    cfg.hat, cfg.hatColor, cfg.scarf, cfg.scarfColor, cfg.bag, cfg.bagColor,
    cfg.eyes, cfg.mouth, pose, idle,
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
  const skirt = cfg.bottom === "skirt" && !dress;
  const shorts = cfg.bottom === "shorts" && !dress;
  const legColor = dress || shorts ? skin : skirt ? shade(bottom, -15) : bottom;
  const outline = pose === "sit" ? pathSitOutline(m) : pathStandOutline(m);
  const w = m0.w;
  const h = m0.h;
  const glaze = { layers: 7, alpha: 0.085, roughness: 3.5, bloom: false };
  const pants = shade(legColor, -14);
  const topDeep = shade(top, -10);

  return bake(characterKey(cfg, pose, usedIdle), w, h, (ctx) => {
    paintOpaqueBase(ctx, outline, colors.paper, 1);
    ctx.save();
    outline(ctx);
    ctx.clip("evenodd");
    paintSolid(ctx, outline, mix(top, legColor, 0.42), 1);

    if (pose === "sit") {
      paintSolid(ctx, pathSitShins(m), pants, 1);
      paintSolid(ctx, pathSitThighs(m), pants, 1);
      paintSolid(ctx, pathSitLap(m), shade(pants, 6), 1);
    } else {
      paintSolid(ctx, pathStandLegs(m), legColor, 1);
    }
    for (const foot of [m.feet.L, m.feet.R]) {
      paintSolid(
        ctx,
        (c) => {
          c.beginPath();
          c.ellipse(foot[0], foot[1] - 4, 15, 7.5, 0, 0, Math.PI * 2);
        },
        colors.shoe,
      );
    }
    if (skirt) paintSolid(ctx, pathSkirt(m), bottom);
    const torso = pose === "sit" ? pathSitTorso(m, cfg.top, usedIdle) : pathStandTorso(m, cfg.top);
    paintSolid(ctx, torso, top, 1);
    if (g.sleeve !== "under") {
      paintSolid(ctx, pathBackArm(m), topDeep, 1);
      paintSolid(ctx, pathFrontArm(m, usedIdle), top, 1);
    }
    if (cfg.scarf !== "none") paintSolid(ctx, pathScarf(m, cfg.scarf), colors.scarf);
    paintSolid(ctx, pathNeck(m), skin, 1);
    paintSolid(ctx, pathHead(m), skin, 1);
    paintSolid(ctx, pathHair(cfg.hairStyle, m), hair, 1);
    if (cfg.hat !== "none") paintSolid(ctx, pathHat(cfg.hat, m), colors.hat, 1);

    paintWash(ctx, pathHead(m), skin, cfg.seed + 3, glaze);
    paintWash(ctx, torso, top, cfg.seed + 2, glaze);
    if (pose === "sit") {
      paintWash(ctx, pathSitThighs(m), pants, cfg.seed + 6, glaze);
      paintWash(
        ctx,
        (c) => {
          const { cx, seatY, shoulderHalf } = m;
          c.beginPath();
          c.moveTo(cx - shoulderHalf * 0.5, seatY + 2);
          c.quadraticCurveTo(cx, seatY + 8, cx + shoulderHalf * 0.55, seatY + 2);
          c.lineTo(cx + shoulderHalf * 0.45, seatY + 12);
          c.quadraticCurveTo(cx, seatY + 16, cx - shoulderHalf * 0.4, seatY + 12);
          c.closePath();
        },
        shade(colors.ink, 40),
        cfg.seed + 8,
        { layers: 4, alpha: 0.06, roughness: 2, bloom: false },
      );
    } else {
      paintWash(ctx, pathStandLegs(m), shade(legColor, -8), cfg.seed + 6, glaze);
    }

    ctx.restore();

    drawFaceMarks(ctx, { ...cfg, idle: usedIdle }, m, skin);
    outlineInk(ctx, outline, cfg.seed + 90, colors.ink, 1.55);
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