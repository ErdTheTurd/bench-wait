/**
 * Picture-book poses: one silhouette, solid fills, soft glazes on top.
 */

import { palette as readPalette, mix } from "./palette.js";

function skinLuma(hex) {
  const raw = hex.replace("#", "").slice(0, 6);
  const n = parseInt(raw, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function faceInkFor(skin) {
  const p = readPalette();
  return skinLuma(skin) < 108 ? mix(p.paper, p.ink, 0.28) : p.ink;
}

export function posture(m, cfg, idle) {
  const seatY = m.seatY;
  const next = {
    ...m,
    headTilt: ((cfg.seed % 5) - 2) * 2,
    headX: m.headX + ((cfg.seed % 3) - 1) * 2,
    headY: m.headY + (idle === "doze" ? 5 : idle === "read" ? 7 : 0),
    neckTop: m.headY + m.headRy * 0.62,
    neckBot: m.shoulderY - 10,
    feet: { L: [...m.feet.L], R: [...m.feet.R] },
    knees: { L: [...m.knees.L], R: [...m.knees.R] },
    backArm: {
      shoulder: [m.cx - m.shoulderHalf + 4, m.shoulderY + 4],
      hand: [m.cx - m.shoulderHalf - 12, seatY + 28],
    },
    frontArm: {
      shoulder: [m.cx + m.shoulderHalf - 8, m.shoulderY + 2],
      hand: [m.cx + m.shoulderHalf * 0.4, seatY + 36],
    },
  };
  if (idle === "read") {
    next.headX += 7;
    next.headY += 5;
    next.frontArm.hand = [m.cx + 20, seatY + 44];
  }
  if (idle === "watch") {
    next.frontArm.hand = [m.cx + m.shoulderHalf + 2, m.shoulderY + 48];
  }
  if (idle === "swing") {
    next.feet.R = [m.cx + 44 * m.k, m.footY - 22];
    next.knees.R = [m.cx + 30 * m.k, m.knees.R[1] - 14];
  }
  if (cfg.seed % 3 === 0) {
    next.feet.L = [m.cx - 6, m.footY - 1];
    next.knees.L = [m.cx - 38 * m.k, m.knees.L[1] + 4];
  }
  return next;
}

/** Seated silhouette: head, torso, lap on seat, shins to feet. */
export function pathSitOutline(m) {
  return (ctx) => {
    const {
      headX, headY, headRx, headRy, headTilt = 0,
      cx, shoulderY, shoulderHalf, seatY, footY,
    } = m;
    const kl = m.knees.L;
    const kr = m.knees.R;
    const fl = m.feet.L;
    const fr = m.feet.R;
    const lapW = shoulderHalf + 14;
    const t = (headTilt * Math.PI) / 180;
    const R = (lx, ly) => [
      headX + lx * Math.cos(t) - ly * Math.sin(t),
      headY + lx * Math.sin(t) + ly * Math.cos(t),
    ];

    const top = R(0, -headRy - 10);
    const rEar = R(headRx * 0.88, -headRy * 0.02);
    const rJaw = R(headRx * 0.55, headRy * 0.72);
    const chin = R(-headRx * 0.05, headRy * 0.88);
    const lJaw = R(-headRx * 0.88, headRy * 0.35);

    ctx.beginPath();
    ctx.moveTo(top[0], top[1]);
    ctx.quadraticCurveTo(rEar[0] + 6, rEar[1] - 8, rJaw[0], rJaw[1]);
    ctx.lineTo(cx + shoulderHalf + 4, shoulderY + 8);
    ctx.quadraticCurveTo(cx + lapW + 2, seatY - 8, cx + lapW * 0.85, seatY + 6);
    ctx.quadraticCurveTo(kr[0] + 22, seatY + 18, kr[0] + 12, kr[1]);
    ctx.quadraticCurveTo(kr[0] + 14, kr[1] + 8, kr[0] + 6, kr[1] + 4);
    ctx.lineTo(fr[0] + 10, footY - 4);
    ctx.quadraticCurveTo(fr[0] - 4, footY + 5, fr[0] - 18, footY - 1);
    ctx.lineTo(fl[0] + 16, footY - 1);
    ctx.quadraticCurveTo(fl[0] - 6, footY + 4, fl[0] - 18, footY - 6);
    ctx.lineTo(kl[0] - 12, kl[1] + 2);
    ctx.quadraticCurveTo(kl[0] - 18, seatY + 18, cx - lapW * 0.82, seatY + 8);
    ctx.quadraticCurveTo(cx - lapW * 0.55, seatY - 4, cx - shoulderHalf - 2, shoulderY + 10);
    ctx.quadraticCurveTo(chin[0] - 4, (chin[1] + shoulderY) / 2 + 4, chin[0], chin[1]);
    ctx.quadraticCurveTo(lJaw[0], lJaw[1] - 6, top[0] - 4, top[1] + 4);
    ctx.closePath();
  };
}

export function pathStandOutline(m) {
  return (ctx) => {
    const { headX, headY, headRx, headRy, headTilt = 0, cx, shoulderY, shoulderHalf, hipY, hipHalf, footY } = m;
    const t = (headTilt * Math.PI) / 180;
    const R = (lx, ly) => [
      headX + lx * Math.cos(t) - ly * Math.sin(t),
      headY + lx * Math.sin(t) + ly * Math.cos(t),
    ];
    const top = R(0, -headRy);
    ctx.beginPath();
    ctx.moveTo(top[0], top[1]);
    ctx.quadraticCurveTo(R(headRx, -headRy * 0.1)[0], R(headRx, -headRy * 0.1)[1], cx + shoulderHalf + 2, shoulderY - 2);
    ctx.quadraticCurveTo(cx + hipHalf + 8, (shoulderY + hipY) / 2, m.knees.R[0] + 10, m.knees.R[1]);
    ctx.quadraticCurveTo(m.feet.R[0] + 8, footY - 28, m.feet.R[0], footY - 4);
    ctx.quadraticCurveTo(m.feet.R[0] - 12, footY + 2, m.feet.R[0] - 10, footY - 4);
    ctx.lineTo(m.feet.L[0] + 10, footY - 4);
    ctx.quadraticCurveTo(m.feet.L[0] - 8, footY + 2, m.feet.L[0], footY - 6);
    ctx.quadraticCurveTo(m.knees.L[0] - 8, (hipY + footY) / 2, cx - hipHalf - 4, hipY + 4);
    ctx.lineTo(cx - shoulderHalf - 2, shoulderY);
    ctx.quadraticCurveTo(R(-headRx, headRy * 0.2)[0], R(-headRx, headRy * 0.2)[1], top[0], top[1]);
    ctx.closePath();
  };
}

export function pathNeck(m) {
  return (ctx) => {
    const { cx, neckTop, neckBot, neckHalf } = m;
    ctx.beginPath();
    ctx.moveTo(cx - neckHalf, neckTop);
    ctx.lineTo(cx - neckHalf - 1, neckBot);
    ctx.lineTo(cx + neckHalf + 1, neckBot);
    ctx.lineTo(cx + neckHalf, neckTop);
    ctx.closePath();
  };
}

export function pathSitLap(m) {
  return (ctx) => {
    const { cx, seatY, shoulderHalf } = m;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf * 0.55, seatY - 6);
    ctx.quadraticCurveTo(cx - shoulderHalf - 6, seatY + 16, cx - 14, seatY + 22);
    ctx.quadraticCurveTo(cx + 16, seatY + 26, cx + shoulderHalf + 8, seatY + 16);
    ctx.quadraticCurveTo(cx + shoulderHalf * 0.65, seatY - 4, cx - shoulderHalf * 0.45, seatY - 8);
    ctx.closePath();
  };
}

export function pathSitThighs(m) {
  return (ctx) => {
    const kl = m.knees.L;
    const kr = m.knees.R;
    const { cx, seatY, shoulderHalf } = m;
    const lapW = shoulderHalf + 18;
    ctx.beginPath();
    ctx.moveTo(cx - lapW * 0.55, seatY + 4);
    ctx.quadraticCurveTo(kl[0] - 10, kl[1] - 12, kl[0] - 4, kl[1] + 2);
    ctx.lineTo(kl[0] + 14, kl[1] + 6);
    ctx.quadraticCurveTo(cx - 6, seatY + 26, cx + 10, seatY + 24);
    ctx.quadraticCurveTo(kr[0] - 6, kr[1] + 4, kr[0] + 4, kr[1] + 2);
    ctx.lineTo(kr[0] + lapW * 0.35, seatY + 8);
    ctx.quadraticCurveTo(cx + lapW * 0.5, seatY - 2, cx - lapW * 0.45, seatY);
    ctx.closePath();
  };
}

export function pathSitShins(m) {
  const { footY } = m;
  const kl = m.knees.L;
  const kr = m.knees.R;
  const fl = m.feet.L;
  const fr = m.feet.R;
  return (ctx) => {
    ctx.beginPath();
    ctx.moveTo(kl[0] - 10, kl[1]);
    ctx.lineTo(fl[0] - 14, footY - 6);
    ctx.lineTo(fl[0] + 8, footY);
    ctx.lineTo(kl[0] + 6, kl[1] + 8);
    ctx.closePath();
    ctx.moveTo(kr[0] + 8, kr[1]);
    ctx.lineTo(fr[0] + 12, footY - 4);
    ctx.lineTo(fr[0] - 6, footY);
    ctx.lineTo(kr[0] - 4, kr[1] + 6);
    ctx.closePath();
  };
}

export function pathStandLegs(m) {
  const kl = m.knees.L;
  const kr = m.knees.R;
  const { footY, hipY, hipHalf } = m;
  return (ctx) => {
    ctx.beginPath();
    ctx.moveTo(m.cx - hipHalf, hipY + 4);
    ctx.quadraticCurveTo(kl[0] - 14, (hipY + kl[1]) / 2, kl[0] - 10, kl[1]);
    ctx.lineTo(kl[0] + 6, kl[1] + 6);
    ctx.quadraticCurveTo(m.cx - 6, hipY + 18, m.cx - 2, hipY + 6);
    ctx.closePath();
    ctx.moveTo(m.cx + hipHalf, hipY + 2);
    ctx.quadraticCurveTo(kr[0] + 12, (hipY + kr[1]) / 2, kr[0] + 10, kr[1]);
    ctx.lineTo(kr[0] - 4, kr[1] + 4);
    ctx.quadraticCurveTo(m.cx + 8, hipY + 16, m.cx + 2, hipY + 4);
    ctx.closePath();
    ctx.moveTo(kl[0] - 10, kl[1]);
    ctx.lineTo(kl[0] - 16, footY - 8);
    ctx.lineTo(kl[0] + 4, footY - 2);
    ctx.lineTo(kl[0] + 6, kl[1] + 8);
    ctx.closePath();
    ctx.moveTo(kr[0] + 10, kr[1]);
    ctx.lineTo(kr[0] + 14, footY - 6);
    ctx.lineTo(kr[0] - 6, footY);
    ctx.lineTo(kr[0] - 4, kr[1] + 6);
    ctx.closePath();
  };
}

export function pathSitTorso(m, top, idle) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, seatY } = m;
    const hem = top === "dress" ? seatY + 48 : seatY - 6;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf + 2, shoulderY - 8);
    ctx.quadraticCurveTo(cx - shoulderHalf - 4, shoulderY + 18, cx - shoulderHalf * 0.5, hem);
    ctx.quadraticCurveTo(cx, seatY + (idle === "read" ? 14 : 8), cx + shoulderHalf * 0.55, hem);
    ctx.quadraticCurveTo(cx + shoulderHalf + 6, shoulderY + 16, cx + shoulderHalf, shoulderY - 6);
    ctx.closePath();
  };
}

export function pathStandTorso(m, top) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, hipY, hipHalf } = m;
    const hem = top === "dress" ? hipY + 82 : hipY + 8;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf, shoulderY - 4);
    ctx.quadraticCurveTo(cx - hipHalf - 4, (shoulderY + hem) / 2, cx - hipHalf, hem);
    ctx.quadraticCurveTo(cx, hem + 6, cx + hipHalf, hem - 2);
    ctx.quadraticCurveTo(cx + shoulderHalf + 2, shoulderY + 30, cx + shoulderHalf, shoulderY - 2);
    ctx.closePath();
  };
}

export function pathBackArm(m) {
  return (ctx) => {
    const a = m.backArm;
    ctx.beginPath();
    ctx.moveTo(a.shoulder[0], a.shoulder[1]);
    ctx.quadraticCurveTo(a.shoulder[0] - 10, a.hand[1] - 6, a.hand[0], a.hand[1]);
    ctx.quadraticCurveTo(a.shoulder[0] - 2, a.shoulder[1] + 14, a.shoulder[0], a.shoulder[1]);
    ctx.closePath();
  };
}

export function pathFrontArm(m, idle) {
  return (ctx) => {
    const a = m.frontArm;
    ctx.beginPath();
    ctx.moveTo(a.shoulder[0], a.shoulder[1]);
    ctx.quadraticCurveTo((a.shoulder[0] + a.hand[0]) / 2 + 4, a.hand[1] - 10, a.hand[0], a.hand[1]);
    ctx.quadraticCurveTo(a.shoulder[0] + 8, a.shoulder[1] + 12, a.shoulder[0], a.shoulder[1]);
    ctx.closePath();
  };
}

export function pathHead(m) {
  return (ctx) => {
    const { headX, headY, headRx, headRy, headTilt = 0 } = m;
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((headTilt * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, 3, headRx, headRy, -0.05, 0, Math.PI * 2);
    ctx.restore();
  };
}

export function pathHair(style, m) {
  const { headRx, headRy, headX, headY, headTilt = 0 } = m;
  return (ctx) => {
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((headTilt * Math.PI) / 180);
    ctx.beginPath();
    if (style === "bald") {
      ctx.restore();
      return;
    }
    if (style === "bob" || style === "crop") {
      ctx.ellipse(0, -headRy * 0.12, headRx * 1.05, headRy * 0.68, 0, Math.PI, Math.PI * 2);
    } else if (style === "bun") {
      ctx.ellipse(0, -headRy * 0.55, headRx * 0.48, headRx * 0.4, 0, 0, Math.PI * 2);
      ctx.ellipse(0, -headRy * 0.05, headRx * 1.02, headRy * 0.5, 0, Math.PI, Math.PI * 2);
    } else if (style === "side") {
      ctx.moveTo(-headRx * 0.2, -headRy * 0.5);
      ctx.quadraticCurveTo(headRx * 0.5, -headRy * 0.82, headRx + 2, -headRy * 0.1);
      ctx.quadraticCurveTo(headRx * 0.5, headRy * 0.28, 0, headRy * 0.12);
      ctx.quadraticCurveTo(-headRx * 0.4, -headRy * 0.1, -headRx * 0.2, -headRy * 0.5);
    } else {
      ctx.ellipse(0, -headRy * 0.15, headRx * 1.04, headRy * 0.62, 0, Math.PI, Math.PI * 2.05);
    }
    ctx.restore();
  };
}

export function pathHat(style, m) {
  if (style === "none") return () => {};
  const { headRx, headRy, headX, headY, headTilt = 0 } = m;
  return (ctx) => {
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((headTilt * Math.PI) / 180);
    ctx.beginPath();
    if (style === "cap") {
      ctx.ellipse(0, -headRy * 0.42, headRx * 0.9, headRy * 0.34, -0.06, 0, Math.PI * 2);
      ctx.moveTo(-headRx * 0.05, -headRy * 0.18);
      ctx.quadraticCurveTo(headRx * 0.55, -headRy * 0.42, headRx * 1.15, -headRy * 0.02);
      ctx.lineTo(headRx * 0.35, headRy * 0.02);
    } else if (style === "beanie") {
      ctx.ellipse(0, -headRy * 0.52, headRx * 0.92, headRy * 0.44, 0, 0, Math.PI * 2);
      ctx.rect(-headRx * 0.88, -headRy * 0.24, headRx * 1.76, headRy * 0.14);
    } else if (style === "brim") {
      ctx.ellipse(0, -headRy * 0.5, headRx * 0.55, headRy * 0.3, 0, 0, Math.PI * 2);
      ctx.ellipse(2, -headRy * 0.26, headRx * 1.28, headRy * 0.14, -0.03, 0, Math.PI * 2);
    } else if (style === "beret") {
      ctx.ellipse(0, -headRy * 0.58, headRx * 0.98, headRy * 0.32, -0.1, 0, Math.PI * 2);
    }
    ctx.restore();
  };
}

export function pathScarf(m, kind) {
  if (kind === "none") return () => {};
  return (ctx) => {
    const { cx, shoulderY, neckHalf } = m;
    ctx.beginPath();
    ctx.moveTo(cx - neckHalf - 16, shoulderY - 2);
    ctx.quadraticCurveTo(cx, shoulderY + 10, cx + neckHalf + 18, shoulderY - 4);
    ctx.quadraticCurveTo(cx + 4, shoulderY + 14, cx - 4, shoulderY + 16);
    ctx.closePath();
  };
}

export function pathSkirt(m) {
  return (ctx) => {
    const { cx, seatY, shoulderHalf } = m;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf * 0.65, seatY + 2);
    ctx.quadraticCurveTo(cx - shoulderHalf, seatY + 50, cx - 6, seatY + 56);
    ctx.quadraticCurveTo(cx + 10, seatY + 52, cx + shoulderHalf + 4, seatY + 46);
    ctx.quadraticCurveTo(cx + shoulderHalf * 0.6, seatY + 4, cx + shoulderHalf * 0.45, seatY + 2);
    ctx.closePath();
  };
}

export function drawFaceMarks(ctx, cfg, m, skin) {
  const mark = faceInkFor(skin);
  const { headX, headY, headRx, headRy, headTilt = 0 } = m;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate((headTilt * Math.PI) / 180);
  if (skinLuma(skin) < 108) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 3, headRx * 0.55, headRy * 0.52, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = mix(skin, readPalette().paper, 0.35);
    ctx.globalAlpha = 0.4;
    ctx.fillRect(-headRx, -headRy, headRx * 2, headRy * 2);
    ctx.restore();
  }
  ctx.strokeStyle = mark;
  ctx.fillStyle = mark;
  ctx.lineCap = "round";
  if (cfg.idle !== "doze" && cfg.eyes !== "sleepy") {
    ctx.beginPath();
    ctx.arc(-12, 2, 1.6, 0, Math.PI * 2);
    ctx.arc(10, 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.quadraticCurveTo(-10, 6, -4, 4);
    ctx.moveTo(4, 4);
    ctx.quadraticCurveTo(12, 6, 18, 4);
    ctx.stroke();
  }
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-8, 18);
  ctx.quadraticCurveTo(0, 23, 9, 18);
  ctx.stroke();
  ctx.restore();
}