/**
 * Back-view figures: soft watercolor silhouettes seen from behind the bench.
 */

import { palette as readPalette, mix, shade } from "./palette.js";
import { paintWash, paintSolid, liftHighlights } from "./watercolor.js";

const glaze = { layers: 5, alpha: 0.09, roughness: 4, bloom: false };
const glazeSoft = { layers: 4, alpha: 0.06, roughness: 3, bloom: false };

export function posture(m, cfg, idle) {
  const slump = idle === "doze";
  const phone = idle === "read";
  const elbow = idle === "watch" || (idle === "breathe" && cfg.seed % 3 === 1);
  const swing = idle === "swing";
  return {
    ...m,
    headX: m.headX + (phone ? 18 : slump ? 4 : 0),
    headY: m.headY + (slump ? 16 : phone ? 6 : 0),
    headTilt: phone ? 18 : slump ? 28 : elbow && m.pose === "sit" ? -8 : 0,
    shoulderDrop: slump ? 14 : 0,
    shoulderY: m.shoulderY + (slump ? 10 : 0),
    shoulderHalf: m.shoulderHalf * (slump ? 1.08 : 1),
    torsoBot: m.torsoBot + (slump ? 6 : 0),
    elbowOut: elbow,
    phoneUp: phone,
    swingLeg: swing && m.pose === "sit",
    bagSide: cfg.seed % 2 === 0 ? 1 : -1,
  };
}

function roundedHeadPath(ctx, m) {
  const { headX, headY, headR, headTilt = 0 } = m;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate((headTilt * Math.PI) / 180);
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.restore();
}

export function pathSitBackOutline(m) {
  return (ctx) => {
    const {
      cx, headX, headY, headR,
      shoulderY, shoulderHalf, torsoBot, shoulderDrop = 0,
      headTilt = 0, phoneUp, elbowOut,
    } = m;
    const sy = shoulderY + shoulderDrop;
    const sway = phoneUp ? 14 : 0;
    const widen = elbowOut ? 8 : 0;
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((headTilt * Math.PI) / 180);
    ctx.translate(-headX, -headY);
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf - 4 - widen * 0.3, torsoBot + 2);
    ctx.lineTo(cx + shoulderHalf + 6 + widen, torsoBot + 2);
    ctx.quadraticCurveTo(cx + shoulderHalf + 10, sy + 28 + sway * 0.3, cx + shoulderHalf + widen, sy + 8);
    ctx.quadraticCurveTo(headX + headR + 4, sy - 10, headX + headR + 2, headY + headR * 0.35);
    ctx.arc(headX, headY, headR + 4, 0.15, Math.PI - 0.15, true);
    ctx.quadraticCurveTo(headX - headR - 4, sy - 8, cx - shoulderHalf - 6, sy + 10);
    ctx.quadraticCurveTo(cx - shoulderHalf - 8, sy + 30, cx - shoulderHalf - 4, torsoBot + 2);
    ctx.closePath();
    ctx.restore();
  };
}

export function pathStandBackOutline(m) {
  return (ctx) => {
    const {
      cx, headX, headY, headR,
      shoulderY, shoulderHalf, hipY, hipHalf, footY,
    } = m;
    ctx.beginPath();
    ctx.moveTo(cx - 18, footY);
    ctx.lineTo(cx + 18, footY);
    ctx.quadraticCurveTo(cx + 20, (hipY + footY) / 2, cx + hipHalf + 4, hipY + 10);
    ctx.quadraticCurveTo(cx + shoulderHalf + 8, (shoulderY + hipY) / 2, cx + shoulderHalf + 4, shoulderY + 12);
    ctx.quadraticCurveTo(headX + headR + 6, shoulderY - 6, headX + headR + 2, headY + headR * 0.4);
    ctx.arc(headX, headY, headR + 4, 0.12, Math.PI - 0.12, true);
    ctx.quadraticCurveTo(headX - headR - 6, shoulderY - 4, cx - shoulderHalf - 4, shoulderY + 10);
    ctx.quadraticCurveTo(cx - shoulderHalf - 8, (shoulderY + hipY) / 2, cx - hipHalf - 4, hipY + 8);
    ctx.quadraticCurveTo(cx - 20, (hipY + footY) / 2, cx - 18, footY);
    ctx.closePath();
  };
}

function pathNeckBack(m) {
  return (ctx) => {
    const { cx, headY, headR, shoulderY, shoulderDrop = 0 } = m;
    ctx.beginPath();
    ctx.moveTo(cx - 9, headY + headR * 0.45);
    ctx.quadraticCurveTo(cx - 11, shoulderY + shoulderDrop - 6, cx - 14, shoulderY + shoulderDrop);
    ctx.lineTo(cx + 14, shoulderY + shoulderDrop);
    ctx.quadraticCurveTo(cx + 11, shoulderY + shoulderDrop - 6, cx + 9, headY + headR * 0.45);
    ctx.closePath();
  };
}

function pathCoatBack(m) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, torsoBot, shoulderDrop = 0 } = m;
    const sy = shoulderY + shoulderDrop;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf, sy);
    ctx.quadraticCurveTo(cx - shoulderHalf - 2, sy + 32, cx - shoulderHalf * 0.7, torsoBot);
    ctx.quadraticCurveTo(cx, torsoBot + 10, cx + shoulderHalf * 0.72, torsoBot);
    ctx.quadraticCurveTo(cx + shoulderHalf + 2, sy + 30, cx + shoulderHalf, sy - 2);
    ctx.closePath();
  };
}

function pathCoatBackStand(m) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, hipY, hipHalf } = m;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf, shoulderY);
    ctx.quadraticCurveTo(cx - hipHalf - 2, (shoulderY + hipY) / 2 + 20, cx - hipHalf, hipY + 12);
    ctx.quadraticCurveTo(cx, hipY + 18, cx + hipHalf, hipY + 10);
    ctx.quadraticCurveTo(cx + hipHalf + 2, (shoulderY + hipY) / 2 + 18, cx + shoulderHalf, shoulderY);
    ctx.closePath();
  };
}

function pathPantsBackStand(m) {
  return (ctx) => {
    const { cx, hipY, hipHalf, footY } = m;
    ctx.beginPath();
    ctx.moveTo(cx - hipHalf, hipY + 10);
    ctx.quadraticCurveTo(cx - 12, (hipY + footY) / 2, cx - 10, footY - 8);
    ctx.lineTo(cx - 2, footY - 4);
    ctx.lineTo(cx + 2, footY - 6);
    ctx.lineTo(cx + 12, footY - 10);
    ctx.quadraticCurveTo(cx + 14, (hipY + footY) / 2, cx + hipHalf, hipY + 8);
    ctx.quadraticCurveTo(cx, hipY + 16, cx - hipHalf, hipY + 10);
    ctx.closePath();
  };
}

function pathArmElbow(m) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, shoulderDrop = 0 } = m;
    const sy = shoulderY + shoulderDrop;
    ctx.beginPath();
    ctx.moveTo(cx + shoulderHalf - 6, sy + 4);
    ctx.quadraticCurveTo(cx + shoulderHalf + 28, sy + 36, cx + shoulderHalf + 8, sy + 58);
    ctx.quadraticCurveTo(cx + shoulderHalf + 2, sy + 44, cx + shoulderHalf - 2, sy + 12);
    ctx.closePath();
  };
}

function pathArmPhone(m) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, headX, headY, shoulderDrop = 0 } = m;
    const sy = shoulderY + shoulderDrop;
    ctx.beginPath();
    ctx.moveTo(cx + shoulderHalf - 8, sy + 2);
    ctx.quadraticCurveTo(cx + shoulderHalf + 22, sy - 18, headX + 26, headY + 18);
    ctx.quadraticCurveTo(cx + shoulderHalf + 8, sy + 8, cx + shoulderHalf - 4, sy + 14);
    ctx.closePath();
  };
}

function pathPhone(m) {
  return (ctx) => {
    const { headX, headY } = m;
    const x = headX + 14;
    const y = headY + 10;
    const w = 14;
    const h = 22;
    const r = 3;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };
}

function pathScarfBack(m) {
  return (ctx) => {
    const { cx, shoulderY, shoulderDrop = 0 } = m;
    const sy = shoulderY + shoulderDrop;
    ctx.beginPath();
    ctx.moveTo(cx - 20, sy + 6);
    ctx.quadraticCurveTo(cx, sy + 18, cx + 22, sy + 4);
    ctx.quadraticCurveTo(cx + 8, sy + 28, cx - 6, sy + 22);
    ctx.closePath();
  };
}

function pathHatBack(style, m) {
  if (style === "none") return () => {};
  return (ctx) => {
    const { headX, headY, headR, headTilt = 0 } = m;
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((headTilt * Math.PI) / 180);
    ctx.beginPath();
    if (style === "cap") {
      ctx.ellipse(0, -headR * 0.35, headR * 0.95, headR * 0.42, 0, 0, Math.PI * 2);
      ctx.moveTo(-headR * 0.2, -headR * 0.1);
      ctx.quadraticCurveTo(headR * 0.5, -headR * 0.55, headR * 1.05, -headR * 0.05);
    } else if (style === "beanie") {
      ctx.arc(0, -headR * 0.08, headR * 0.92, Math.PI, Math.PI * 2.05);
      ctx.lineTo(-headR * 0.85, headR * 0.08);
    } else if (style === "brim") {
      ctx.ellipse(0, -headR * 0.45, headR * 0.55, headR * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(0, -headR * 0.18, headR * 1.15, headR * 0.12, 0, 0, Math.PI * 2);
    } else if (style === "beret") {
      ctx.ellipse(0, -headR * 0.42, headR * 1.05, headR * 0.32, -0.08, 0, Math.PI * 2);
    }
    ctx.restore();
  };
}

function pathBagOnSeat(m, bagSide) {
  return (ctx) => {
    const { cx, torsoBot, shoulderHalf } = m;
    const bx = cx + bagSide * (shoulderHalf + 22);
    ctx.beginPath();
    ctx.moveTo(bx - 16, torsoBot + 4);
    ctx.quadraticCurveTo(bx - 18, torsoBot + 34, bx - 4, torsoBot + 38);
    ctx.quadraticCurveTo(bx + 16, torsoBot + 36, bx + 14, torsoBot + 6);
    ctx.quadraticCurveTo(bx + 4, torsoBot - 2, bx - 16, torsoBot + 4);
    ctx.closePath();
  };
}

function pathBagStrap(m, bagSide) {
  return (ctx) => {
    const { cx, shoulderY, torsoBot, shoulderDrop = 0 } = m;
    const bx = cx + bagSide * 38;
    ctx.beginPath();
    ctx.moveTo(cx + bagSide * 12, shoulderY + shoulderDrop + 4);
    ctx.quadraticCurveTo(bx, (shoulderY + torsoBot) / 2, bx, torsoBot + 8);
    ctx.lineWidth = 4;
  };
}

/** Loose wet hair strokes on the back of the head — never filled cones. */
export function paintHairBack(ctx, style, m, hair, seed) {
  const { headX, headY, headR, headTilt = 0 } = m;
  const rng = (n) => ((seed * 1103515245 + n * 12345) >>> 0) / 4294967296;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate((headTilt * Math.PI) / 180);
  ctx.strokeStyle = hair;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.72;
  if (style === "bald") {
    ctx.restore();
    return;
  }
  const strokes = style === "bun" ? 5 : style === "crop" ? 4 : 7;
  for (let i = 0; i < strokes; i += 1) {
    const a0 = -Math.PI * 0.85 + (i / strokes) * Math.PI * 0.75;
    const a1 = a0 + 0.35 + rng(i) * 0.25;
    const r0 = headR * (0.75 + rng(i + 3) * 0.15);
    const r1 = headR * (0.9 + rng(i + 7) * 0.35);
    ctx.lineWidth = 2.2 + rng(i + 11) * 2.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
    ctx.quadraticCurveTo(
      Math.cos((a0 + a1) / 2) * (r1 + 8),
      Math.sin((a0 + a1) / 2) * (r1 + 10) - 6,
      Math.cos(a1) * r1,
      Math.sin(a1) * r1,
    );
    ctx.stroke();
  }
  if (style === "bun") {
    ctx.fillStyle = hair;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.55, headR * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function paintPersonBack(ctx, cfg, m, colors, pose, idle) {
  const outline = pose === "sit" ? pathSitBackOutline(m) : pathStandBackOutline(m);
  const coat = pose === "sit" ? pathCoatBack(m) : pathCoatBackStand(m);
  const shadowSide = shade(colors.top, -22);
  const topLit = mix(colors.top, readPalette().paper, 0.22);

  ctx.save();
  outline(ctx);
  ctx.clip("evenodd");
  paintSolid(ctx, outline, colors.top, 0.98);

  if (pose === "stand" && cfg.top !== "dress" && cfg.bottom !== "shorts") {
    paintSolid(ctx, pathPantsBackStand(m), shade(colors.bottom, -8), 1);
  }
  paintSolid(ctx, coat, colors.top, 0.96);
  paintWash(
    ctx,
    (c) => {
      const { cx, shoulderY, shoulderHalf, shoulderDrop = 0 } = m;
      c.beginPath();
      c.ellipse(cx, shoulderY + shoulderDrop + 6, shoulderHalf + 8, 20, 0, 0, Math.PI * 2);
    },
    shade(colors.top, -12),
    cfg.seed + 1,
    glazeSoft,
  );
  paintWash(ctx, coat, shadowSide, cfg.seed + 2, glaze);
  paintWash(
    ctx,
    (c) => {
      const { cx, shoulderY, shoulderHalf, shoulderDrop = 0 } = m;
      c.beginPath();
      c.moveTo(cx - shoulderHalf * 0.5, shoulderY + shoulderDrop);
      c.quadraticCurveTo(cx - shoulderHalf * 0.2, shoulderY + shoulderDrop + 28, cx + 6, shoulderY + shoulderDrop + 36);
      c.lineTo(cx - 4, shoulderY + shoulderDrop + 8);
      c.closePath();
    },
    topLit,
    cfg.seed + 4,
    glazeSoft,
  );
  liftHighlights(
    ctx,
    (c) => {
      const { cx, shoulderY, shoulderHalf, shoulderDrop = 0 } = m;
      c.beginPath();
      c.ellipse(cx - shoulderHalf * 0.25, shoulderY + shoulderDrop + 8, 14, 9, -0.3, 0, Math.PI * 2);
    },
    cfg.seed + 9,
    0.18,
  );

  paintSolid(ctx, pathNeckBack(m), colors.skin, 0.95);
  paintWash(ctx, pathNeckBack(m), colors.skin, cfg.seed + 3, glazeSoft);

  if (m.elbowOut && pose === "sit") {
    paintSolid(ctx, pathArmElbow(m), colors.top, 0.94);
    paintWash(ctx, pathArmElbow(m), shadowSide, cfg.seed + 11, glazeSoft);
    paintSolid(
      ctx,
      (c) => {
        c.beginPath();
        c.arc(m.cx + m.shoulderHalf + 10, m.shoulderY + m.shoulderDrop + 58, 7, 0, Math.PI * 2);
      },
      colors.skin,
      0.9,
    );
  }
  if (m.phoneUp && pose === "sit") {
    paintSolid(ctx, pathArmPhone(m), colors.top, 0.93);
    paintSolid(ctx, pathPhone(m), shade(readPalette().ink, 60), 0.85);
    paintSolid(
      ctx,
      (c) => {
        c.beginPath();
        c.arc(m.headX + 32, m.headY + 28, 6, 0, Math.PI * 2);
      },
      colors.skin,
      0.9,
    );
  }

  if (cfg.scarf !== "none") {
    paintSolid(ctx, pathScarfBack(m), colors.scarf, 0.94);
    paintWash(ctx, pathScarfBack(m), shade(colors.scarf, -14), cfg.seed + 7, glazeSoft);
  }

  if (cfg.hat !== "none") paintSolid(ctx, pathHatBack(cfg.hat, m), colors.hat, 0.92);

  if (cfg.bag !== "none" && pose === "sit") {
    paintSolid(ctx, pathBagOnSeat(m, m.bagSide), colors.bag, 0.92);
    ctx.strokeStyle = shade(colors.bag, -30);
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.5;
    pathBagStrap(m, m.bagSide)(ctx);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  paintHairBack(ctx, cfg.hairStyle, m, colors.hair, cfg.seed);
  ctx.restore();
}