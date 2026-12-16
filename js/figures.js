/**
 * Hand-authored picture-book figure paths. Few confident shapes, no part rigs.
 */

/** Apply shoulder slump and seed-based asymmetry to measure object. */
export function posture(m, cfg, idle) {
  const next = {
    ...m,
    headTilt: ((cfg.seed % 5) - 2) * 3,
    headX: m.headX + ((cfg.seed % 3) - 1) * 4,
    headY: m.headY + (idle === "doze" ? 8 : idle === "read" ? 6 : 0),
    feet: { L: [...m.feet.L], R: [...m.feet.R] },
    knees: m.knees ? { L: [...m.knees.L], R: [...m.knees.R] } : null,
  };
  const slump = 4 + (cfg.seed % 5);
  if (m.pose === "sit") {
    next.shoulderY = m.shoulderY + (cfg.seed % 2 ? 3 : 0);
    if (cfg.seed % 3 === 0) {
      next.feet.L = [m.cx + 12, m.feet.L[1] - 5];
      next.knees.L = [m.cx - 4, m.knees.L[1] + 10];
    } else if (cfg.seed % 3 === 1) {
      next.feet.R = [m.cx - 10, m.feet.R[1] - 3];
      next.knees.R = [m.cx + 16, m.knees.R[1] + 6];
    }
    if (idle === "swing" && next.knees) {
      next.feet.R = [m.cx + 52 * m.k, m.feet.R[1] - 28];
      next.knees.R = [m.cx + 38 * m.k, m.knees.R[1] - 18];
    }
    if (idle === "read") {
      next.headY += 10;
      next.headX += 6;
    }
  }
  return next;
}

function body(ctx, p) {
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i += 1) ctx.lineTo(p[i][0], p[i][1]);
  ctx.closePath();
}

export function pathSitLegs(m) {
  return (ctx) => {
    const { cx, hipY, footY, k } = m;
    const kl = m.knees.L;
    const kr = m.knees.R;
    const fl = m.feet.L;
    const fr = m.feet.R;
    ctx.beginPath();
    body(ctx, [
      [cx - 42 * k, hipY + 4],
      [kl[0] - 14 * k, kl[1]],
      [fl[0] - 20, footY - 10],
      [fl[0] + 6, footY - 2],
      [fl[0] + 18, footY - 8],
      [kl[0] + 8, kl[1] + 6],
      [cx - 8, hipY + 16],
      [cx + 6, hipY + 18],
      [kr[0] - 6, kr[1] + 4],
      [fr[0] - 14, footY - 6],
      [fr[0] + 16, footY - 4],
      [fr[0] + 20, footY - 12],
      [kr[0] + 12 * k, kr[1] - 2],
      [cx + 40 * k, hipY + 2],
    ]);
  };
}

export function pathStandLegs(m) {
  return (ctx) => {
    const { cx, hipY, footY, hipHalf, k } = m;
    ctx.beginPath();
    ctx.moveTo(cx - hipHalf, hipY);
    ctx.quadraticCurveTo(cx - hipHalf - 6, (hipY + m.knees.L[1]) / 2, m.knees.L[0], m.knees.L[1]);
    ctx.quadraticCurveTo(m.feet.L[0] - 4, footY - 40, m.feet.L[0], footY - 6);
    ctx.quadraticCurveTo(m.feet.L[0] + 16, footY + 2, m.feet.L[0] + 14, footY - 4);
    ctx.lineTo(m.knees.L[0] + 10, m.knees.L[1] + 4);
    ctx.quadraticCurveTo(cx - 4, hipY + 12, cx + hipHalf * 0.8, hipY + 2);
    ctx.quadraticCurveTo(cx + hipHalf + 8, (hipY + m.knees.R[1]) / 2, m.knees.R[0], m.knees.R[1]);
    ctx.quadraticCurveTo(m.feet.R[0] + 6, footY - 36, m.feet.R[0], footY - 6);
    ctx.quadraticCurveTo(m.feet.R[0] - 16, footY + 2, m.feet.R[0] - 14, footY - 4);
    ctx.lineTo(m.knees.R[0] - 8, m.knees.R[1] + 2);
    ctx.quadraticCurveTo(cx + 4, hipY + 8, cx - hipHalf, hipY);
    ctx.closePath();
  };
}

export function pathSitTorso(m, top, idle) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, hipY, hipHalf, k } = m;
    const hem = top === "dress" ? hipY + 72 : hipY + (top === "coat" ? 18 : top === "sweater" ? 8 : 12);
    const lean = idle === "read" ? 14 : 0;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf + 4, shoulderY - 8 + lean * 0.3);
    ctx.quadraticCurveTo(cx - shoulderHalf - 12, shoulderY + 20, cx - hipHalf - 10, hem - 8);
    ctx.quadraticCurveTo(cx - hipHalf + 4, hem + 6, cx + 6, hem + 2);
    ctx.quadraticCurveTo(cx + hipHalf + 8, hem - 4, cx + shoulderHalf + 6, shoulderY + 22 + lean);
    ctx.quadraticCurveTo(cx + shoulderHalf + 10, shoulderY - 6, cx + 14, shoulderY - 12 + lean * 0.2);
    if (idle === "read") {
      ctx.quadraticCurveTo(cx + 4, shoulderY + 8, cx - 6, shoulderY + 28);
      ctx.quadraticCurveTo(cx - 20, shoulderY + 38, cx - 32, shoulderY + 24);
    } else if (idle === "watch") {
      ctx.quadraticCurveTo(cx + 20, shoulderY + 6, cx + 38 * k, shoulderY + 42);
      ctx.lineTo(cx + 18, shoulderY + 48);
      ctx.quadraticCurveTo(cx + 2, shoulderY + 20, cx - 8, shoulderY - 4);
    } else {
      ctx.quadraticCurveTo(cx - 4, shoulderY - 2, cx - shoulderHalf + 4, shoulderY - 8 + lean * 0.3);
    }
    ctx.closePath();
  };
}

export function pathStandTorso(m, top) {
  return (ctx) => {
    const { cx, shoulderY, shoulderHalf, hipY, hipHalf } = m;
    const hem = top === "dress" ? hipY + 90 : hipY + (top === "coat" ? 24 : 14);
    ctx.beginPath();
    ctx.moveTo(cx - shoulderHalf, shoulderY - 6);
    ctx.quadraticCurveTo(cx - shoulderHalf - 8, shoulderY + 40, cx - hipHalf - 6, hem);
    ctx.quadraticCurveTo(cx, hem + 10, cx + hipHalf + 6, hem - 4);
    ctx.quadraticCurveTo(cx + shoulderHalf + 6, shoulderY + 36, cx + shoulderHalf, shoulderY - 4);
    ctx.quadraticCurveTo(cx + 8, shoulderY - 18, cx - shoulderHalf, shoulderY - 6);
    ctx.closePath();
  };
}

export function pathBackArm(m, sleeve) {
  if (sleeve === "under") return () => {};
  return (ctx) => {
    const a = m.backArm;
    ctx.beginPath();
    ctx.moveTo(a.shoulder[0], a.shoulder[1]);
    ctx.quadraticCurveTo(a.elbow[0] - 6, a.elbow[1] - 8, a.elbow[0], a.elbow[1]);
    ctx.quadraticCurveTo(a.hand[0] + 4, a.hand[1] - 6, a.hand[0], a.hand[1]);
    ctx.quadraticCurveTo(a.hand[0] - 14, a.hand[1] + 2, a.elbow[0] - 4, a.elbow[1] + 10);
    ctx.quadraticCurveTo(a.shoulder[0] - 6, a.shoulder[1] + 18, a.shoulder[0], a.shoulder[1]);
    ctx.closePath();
  };
}

export function pathFrontArm(m, idle, sleeve) {
  if (sleeve === "under") return () => {};
  return (ctx) => {
    const a = m.frontArm;
    ctx.beginPath();
    if (idle === "watch") {
      ctx.moveTo(a.shoulder[0], a.shoulder[1]);
      ctx.quadraticCurveTo(a.elbow[0] + 10, a.elbow[1] - 16, a.elbow[0] + 6, a.elbow[1] - 28);
      ctx.quadraticCurveTo(a.hand[0] + 8, a.hand[1] - 24, a.hand[0], a.hand[1] - 18);
      ctx.quadraticCurveTo(a.hand[0] - 10, a.hand[1] - 8, a.elbow[0], a.elbow[1] - 4);
    } else if (idle === "read") {
      ctx.moveTo(a.shoulder[0], a.shoulder[1]);
      ctx.quadraticCurveTo(a.elbow[0] + 4, a.elbow[1] + 6, a.hand[0] + 6, a.hand[1]);
      ctx.quadraticCurveTo(a.hand[0] - 8, a.hand[1] + 12, a.elbow[0] - 6, a.elbow[1] + 8);
    } else {
      ctx.moveTo(a.shoulder[0], a.shoulder[1]);
      ctx.quadraticCurveTo(a.elbow[0] + 8, a.elbow[1], a.hand[0], a.hand[1]);
      ctx.quadraticCurveTo(a.hand[0] - 12, a.hand[1] + 8, a.elbow[0] + 2, a.elbow[1] + 12);
    }
    ctx.quadraticCurveTo(a.shoulder[0] + 8, a.shoulder[1] + 14, a.shoulder[0], a.shoulder[1]);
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
    ctx.ellipse(0, 4, headRx, headRy, -0.08, 0, Math.PI * 2);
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
      ctx.moveTo(-headRx - 6, 8);
      ctx.quadraticCurveTo(-headRx * 0.5, -headRy * 0.55, 4, -6);
      ctx.quadraticCurveTo(headRx * 0.7, -headRy * 0.45, headRx + 8, 4);
      ctx.quadraticCurveTo(headRx * 0.4, headRy * 0.95, 0, headRy * 0.75);
      ctx.quadraticCurveTo(-headRx * 0.95, headRy * 1.05, -headRx - 8, headRy * 0.35);
    } else if (style === "bun") {
      ctx.ellipse(0, -headRy * 0.55, headRx * 0.55, headRx * 0.48, 0, 0, Math.PI * 2);
      ctx.moveTo(-headRx, 0);
      ctx.quadraticCurveTo(0, -headRy * 0.35, headRx, -2);
      ctx.quadraticCurveTo(headRx * 0.3, headRy * 0.4, 0, headRy * 0.35);
      ctx.quadraticCurveTo(-headRx * 0.85, headRy * 0.5, -headRx, 0);
    } else if (style === "side") {
      ctx.moveTo(-headRx * 0.3, -headRy * 0.65);
      ctx.quadraticCurveTo(headRx * 0.6, -headRy * 0.9, headRx + 6, -headRy * 0.15);
      ctx.quadraticCurveTo(headRx + 10, headRy * 0.35, headRx * 0.35, headRy * 0.25);
      ctx.quadraticCurveTo(-headRx * 0.2, -headRy * 0.2, -headRx * 0.3, -headRy * 0.65);
    } else if (style === "waves") {
      ctx.moveTo(-headRx - 4, 0);
      ctx.quadraticCurveTo(-headRx - 14, headRy * 1.5, -headRx * 0.2, headRy * 1.9);
      ctx.quadraticCurveTo(-headRx * 0.55, headRy * 0.9, -headRx * 0.35, -4);
      ctx.moveTo(headRx + 4, -8);
      ctx.quadraticCurveTo(headRx + 12, headRy * 1.2, headRx * 0.15, headRy * 1.85);
      ctx.quadraticCurveTo(headRx * 0.6, headRy, headRx * 0.4, -2);
      ctx.moveTo(-headRx * 0.1, -headRy * 0.85);
      ctx.quadraticCurveTo(headRx * 0.2, -headRy * 0.2, 0, headRy * 0.15);
    } else if (style === "curls") {
      for (const [ox, oy, r] of [
        [0, -headRy * 0.35, headRx * 0.42],
        [-headRx * 0.65, -headRy * 0.5, headRx * 0.28],
        [headRx * 0.62, -headRy * 0.45, headRx * 0.26],
        [0, -headRy * 0.82, headRx * 0.22],
      ]) {
        ctx.moveTo(ox + r, oy);
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
      }
    } else {
      ctx.ellipse(0, -headRy * 0.12, headRx * 1.02, headRy * 0.62, 0, 0, Math.PI * 2);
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
      ctx.ellipse(2, -headRy * 0.55, headRx * 0.95, headRy * 0.42, -0.1, 0, Math.PI * 2);
      ctx.moveTo(-headRx * 0.15, -headRy * 0.25);
      ctx.quadraticCurveTo(headRx * 0.7, -headRy * 0.55, headRx * 1.35, -headRy * 0.05);
      ctx.lineTo(headRx * 0.5, headRy * 0.05);
    } else if (style === "beanie") {
      ctx.ellipse(0, -headRy * 0.72, headRx, headRy * 0.55, 0, 0, Math.PI * 2);
      ctx.rect(-headRx, -headRy * 0.35, headRx * 2, headRy * 0.2);
    } else if (style === "brim") {
      ctx.ellipse(0, -headRy * 0.65, headRx * 0.65, headRy * 0.35, 0, 0, Math.PI * 2);
      ctx.ellipse(4, -headRy * 0.35, headRx * 1.45, headRy * 0.18, -0.05, 0, Math.PI * 2);
    } else if (style === "beret") {
      ctx.ellipse(-2, -headRy * 0.78, headRx * 1.05, headRy * 0.38, -0.15, 0, Math.PI * 2);
    }
    ctx.restore();
  };
}

export function pathScarf(m, kind) {
  if (kind === "none") return () => {};
  return (ctx) => {
    const { cx, shoulderY, neckHalf } = m;
    ctx.beginPath();
    ctx.moveTo(cx - neckHalf - 20, shoulderY - 6);
    ctx.quadraticCurveTo(cx, shoulderY + 14, cx + neckHalf + 22, shoulderY - 8);
    ctx.quadraticCurveTo(cx + 8, shoulderY + 18, cx - 2, shoulderY + 20);
    ctx.quadraticCurveTo(cx - neckHalf - 8, shoulderY + 10, cx - neckHalf - 20, shoulderY - 6);
    ctx.closePath();
    if (kind === "loose") {
      ctx.moveTo(cx - 10, shoulderY + 14);
      ctx.quadraticCurveTo(cx - 22, shoulderY + 52, cx - 4, shoulderY + 76);
      ctx.quadraticCurveTo(cx + 6, shoulderY + 68, cx + 4, shoulderY + 36);
      ctx.closePath();
    }
  };
}

export function pathSkirt(m) {
  return (ctx) => {
    const { cx, hipY, hipHalf } = m;
    const hem = hipY + 78;
    ctx.beginPath();
    ctx.moveTo(cx - hipHalf * 0.85, hipY);
    ctx.quadraticCurveTo(cx - hipHalf * 1.2, hem - 8, cx - hipHalf * 1.05, hem + 4);
    ctx.quadraticCurveTo(cx, hem + 12, cx + hipHalf * 1.15, hem);
    ctx.quadraticCurveTo(cx + hipHalf * 1.25, hem - 16, cx + hipHalf * 0.8, hipY - 4);
    ctx.closePath();
  };
}

export function pathSilhouette(m) {
  return (ctx) => {
    const { headX, headY, headRx, headRy, cx, shoulderY, shoulderHalf, hipY, hipHalf, footY, feet } = m;
    ctx.beginPath();
    ctx.moveTo(headX - headRx * 0.2, headY - headRy * 0.95);
    ctx.quadraticCurveTo(headX + headRx * 0.95, headY - headRy * 0.2, headX + headRx * 0.55, headY + headRy * 0.7);
    ctx.quadraticCurveTo(headX - headRx * 0.15, headY + headRy * 0.95, headX - headRx * 0.92, headY + headRy * 0.15);
    ctx.quadraticCurveTo(headX - headRx, headY - headRy * 0.5, headX - headRx * 0.2, headY - headRy * 0.95);
    ctx.moveTo(cx - shoulderHalf, shoulderY + 8);
    ctx.quadraticCurveTo(cx - hipHalf - 8, (shoulderY + hipY) / 2, cx - hipHalf * 0.15, hipY + 18);
    ctx.quadraticCurveTo(feet.L[0] - 8, (hipY + footY) / 2, feet.L[0] + 2, footY - 6);
    ctx.moveTo(feet.R[0] + 10, footY - 8);
    ctx.quadraticCurveTo(feet.R[0] + 18, (hipY + footY) / 2, cx + hipHalf + 4, hipY + 14);
    ctx.quadraticCurveTo(cx + shoulderHalf + 6, shoulderY + 28, cx + shoulderHalf - 4, shoulderY + 4);
  };
}

export function drawFaceMarks(ctx, cfg, m, ink) {
  const { headX, headY, headRx, headTilt = 0 } = m;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate((headTilt * Math.PI) / 180);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = "round";
  const sleepy = cfg.idle === "doze" || cfg.eyes === "sleepy";
  if (!sleepy) {
    for (const ex of [-14, 12]) {
      const y = cfg.eyes === "wide" ? -2 : 0;
      if (cfg.eyes === "wide") {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ex, y, 5, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ex, y + 1, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, y + 1, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, 2);
    ctx.quadraticCurveTo(-14, 6, -6, 2);
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(12, 6, 20, 2);
    ctx.stroke();
  }
  if (cfg.brows === "arched") {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.quadraticCurveTo(-14, -22, -6, -13);
    ctx.moveTo(6, -13);
    ctx.quadraticCurveTo(14, -22, 22, -12);
    ctx.stroke();
  } else if (cfg.brows !== "soft") {
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-22, -12);
    ctx.lineTo(-6, -12);
    ctx.moveTo(6, -13);
    ctx.lineTo(22, -12);
    ctx.stroke();
  }
  ctx.lineWidth = 1.5;
  if (cfg.mouth === "smile") {
    ctx.beginPath();
    ctx.moveTo(-10, 22);
    ctx.quadraticCurveTo(0, 30, 12, 22);
    ctx.stroke();
  } else if (cfg.mouth === "wry") {
    ctx.beginPath();
    ctx.moveTo(-10, 24);
    ctx.quadraticCurveTo(2, 26, 12, 20);
    ctx.stroke();
  } else if (cfg.mouth === "open") {
    ctx.beginPath();
    ctx.ellipse(2, 24, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-6, 24);
    ctx.quadraticCurveTo(2, 26, 8, 24);
    ctx.stroke();
  }
  if (cfg.cheeks) {
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.ellipse(-20, 12, 8, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(20, 14, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}