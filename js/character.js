import { svgEl, mulberry32, prefersReducedMotion } from "./util.js";
import { palette, shade } from "./palette.js";
import { blob, capsule, bentLimb, wireOval, figurePainter, addMotion } from "./draw.js";

/**
 * Seated and standing people built from layered washes and ink.
 * hipY and footY stay put when the body changes width, so everyone
 * sits on the same bench line.
 */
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
    neckTop: 112,
    neckBot: 140,
    shoulderY: 148,
    shoulderHalf: 50 * k,
    hipY: 196,
    hipHalf: 48 * k,
    thigh: 18 * k,
    kneeY: 236,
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
    neckTop: 108,
    neckBot: 136,
    shoulderY: 142,
    shoulderHalf: 46 * k,
    hipY: 252,
    hipHalf: 30 * k,
    thigh: 16 * k,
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

function motion(g, values, dur, seed, beginShift = 0) {
  if (prefersReducedMotion()) return;
  const rng = mulberry32((seed || 1) >>> 0);
  addMotion(g, {
    attributeName: "transform",
    type: "rotate",
    values,
    dur,
    begin: `${(rng() * 1.6 + beginShift).toFixed(2)}s`,
    repeatCount: "indefinite",
    calcMode: "spline",
    keyTimes: "0;0.5;1",
    keySplines: "0.45 0 0.55 1;0.45 0 0.55 1",
  });
}

function sway(g, seed) {
  if (prefersReducedMotion()) return;
  const rng = mulberry32((seed + 9) >>> 0);
  addMotion(g, {
    attributeName: "transform",
    type: "translate",
    values: "0 0; 0 -2.4; 0 0",
    dur: `${(4.6 + rng() * 1.3).toFixed(2)}s`,
    begin: `${(rng() * 2).toFixed(2)}s`,
    repeatCount: "indefinite",
    calcMode: "spline",
    keyTimes: "0;0.5;1",
    keySplines: "0.45 0 0.55 1;0.45 0 0.55 1",
  });
}

function garmentOf(top) {
  switch (top) {
    case "coat": return { hem: 22, sleeve: "long", collar: "notch" };
    case "sweater": return { hem: 10, sleeve: "long", collar: "crew" };
    case "shirt": return { hem: 0, sleeve: "long", collar: "point" };
    case "jacket": return { hem: 8, sleeve: "long", collar: "lapel" };
    case "vest": return { hem: -2, sleeve: "under", collar: "v" };
    case "dress": return { hem: 0, sleeve: "short", collar: "crew" };
    default: return { hem: 12, sleeve: "long", collar: "crew" };
  }
}

function torsoPath(m, hemY, flare) {
  const { cx, shoulderY, shoulderHalf } = m;
  const sL = cx - shoulderHalf;
  const sR = cx + shoulderHalf;
  const bL = cx - shoulderHalf * flare - 6;
  const bR = cx + shoulderHalf * flare + 4;
  const neck = m.neckHalf + 1;
  return `M ${cx - neck} ${shoulderY - 6}
    C ${sL + 18} ${shoulderY - 28}, ${sL - 2} ${shoulderY - 2}, ${sL - 1} ${shoulderY + 18}
    C ${sL - 10} ${(shoulderY + hemY) / 2}, ${bL - 4} ${hemY - 16}, ${bL} ${hemY}
    Q ${cx - 8} ${hemY + 12}, ${cx + 6} ${hemY + 5}
    Q ${cx + 22} ${hemY + 14}, ${bR} ${hemY - 3}
    C ${bR + 8} ${hemY - 22}, ${sR + 10} ${(shoulderY + hemY) / 2 + 6}, ${sR + 3} ${shoulderY + 14}
    C ${sR + 6} ${shoulderY - 6}, ${sR - 16} ${shoulderY - 26}, ${cx + neck + 3} ${shoulderY - 4}
    Q ${cx + 2} ${shoulderY - 18}, ${cx - neck} ${shoulderY - 6} Z`;
}

function skirtPath(m) {
  const { cx, hipY, hipHalf, kneeY } = m;
  const y2 = m.pose === "sit" ? hipY + 78 : kneeY - 6;
  return `M ${cx - hipHalf * 0.85} ${hipY - 4}
    C ${cx - hipHalf - 8} ${hipY + 20}, ${cx - hipHalf * 1.25} ${y2 - 16}, ${cx - hipHalf * 1.15} ${y2}
    Q ${cx - 10} ${y2 + 10}, ${cx + 8} ${y2 + 4}
    Q ${cx + hipHalf} ${y2 + 12}, ${cx + hipHalf * 1.2} ${y2 - 2}
    C ${cx + hipHalf * 1.15} ${y2 - 20}, ${cx + hipHalf + 6} ${hipY + 18}, ${cx + hipHalf * 0.8} ${hipY - 6}
    Q ${cx} ${hipY - 16}, ${cx - hipHalf * 0.85} ${hipY - 4} Z`;
}

function shortsPath(m) {
  const { cx, hipY, hipHalf } = m;
  const y2 = hipY + (m.pose === "sit" ? 36 : 48);
  return `M ${cx - hipHalf * 0.9} ${hipY - 6}
    L ${cx - hipHalf * 0.95} ${y2}
    Q ${cx - hipHalf * 0.3} ${y2 + 8}, ${cx - 4} ${hipY + 10}
    L ${cx + 2} ${y2 + 2}
    Q ${cx + hipHalf * 0.45} ${y2 + 10}, ${cx + hipHalf} ${y2 - 2}
    L ${cx + hipHalf * 0.85} ${hipY - 8}
    Q ${cx} ${hipY - 18}, ${cx - hipHalf * 0.9} ${hipY - 6} Z`;
}

function neckPath(m) {
  const { cx, neckTop, neckBot, neckHalf } = m;
  return `M ${cx - neckHalf} ${neckTop + 2}
    Q ${cx - neckHalf - 3} ${(neckTop + neckBot) / 2}, ${cx - neckHalf - 1} ${neckBot}
    L ${cx + neckHalf + 3} ${neckBot + 2}
    Q ${cx + neckHalf + 4} ${(neckTop + neckBot) / 2}, ${cx + neckHalf + 1} ${neckTop}
    Z`;
}

function hand(p, x, y, r, seed, skin, skinLine, flip) {
  p.paint(blob(x, y, r * 1.15, r * 0.9, seed, 5), skin);
  const tx = x + (flip ? -r * 0.55 : r * 0.5);
  p.paint(blob(tx, y - r * 0.2, r * 0.42, r * 0.32, seed + 4, 5), skin);
  p.ink(`M ${x - r * 0.2} ${y + r * 0.15} q ${r * 0.35} ${-1.5} ${r * 0.55} ${0.6}`, 1.05, 0.4, skinLine);
}

function drawArm(p, joints, radius, colors, sleeve, seed, flip) {
  const { shoulder, elbow, hand: wrist } = joints;
  const fore = [
    elbow[0] + (wrist[0] - elbow[0]) * 0.62,
    elbow[1] + (wrist[1] - elbow[1]) * 0.62,
  ];
  if (sleeve === "long" || sleeve === "under") {
    const cloth = sleeve === "under" ? colors.under : colors.top;
    p.shape(bentLimb(shoulder, elbow, wrist, radius * 1.05, radius, radius * 0.78), cloth, 2.1);
  } else if (sleeve === "short") {
    p.shape(bentLimb(shoulder, elbow, fore, radius * 1.08, radius, radius * 0.9), colors.top, 2.1);
    p.shape(capsule(fore, wrist, radius * 0.78, radius * 0.66, seed + 3), colors.skin, 2, colors.skinLine);
  } else {
    p.shape(bentLimb(shoulder, elbow, wrist, radius, radius * 0.92, radius * 0.7), colors.skin, 2, colors.skinLine);
  }
  const hx = wrist[0] + (elbow[0] - wrist[0]) * 0.16;
  const hy = wrist[1] + (elbow[1] - wrist[1]) * 0.16;
  hand(p, hx, hy, radius * 0.92, seed + 6, colors.skin, colors.skinLine, flip);
}

function collar(p, m, kind, color, under) {
  const { cx, shoulderY, neckHalf: n } = m;
  const y = shoulderY - 2;
  if (kind === "notch") {
    p.shape(`M ${cx - n - 4} ${y} L ${cx - 2} ${y + 20} L ${cx - n + 10} ${y + 8} Z`, color, 1.7);
    p.shape(`M ${cx + n + 6} ${y - 1} L ${cx + 4} ${y + 22} L ${cx + n - 8} ${y + 7} Z`, color, 1.7);
  } else if (kind === "point") {
    p.shape(`M ${cx - n - 1} ${y + 1} L ${cx - 1} ${y + 7} L ${cx - n + 6} ${y + 18} Z`, color, 1.6);
    p.shape(`M ${cx + n + 3} ${y} L ${cx + 3} ${y + 8} L ${cx + n - 4} ${y + 20} Z`, color, 1.6);
  } else if (kind === "lapel" || kind === "v") {
    p.shape(`M ${cx - 10} ${y + 6} L ${cx + 1} ${y + 40} L ${cx + 12} ${y + 5} Z`, under, 1.5);
    p.shape(`M ${cx - n - 8} ${y - 2} L ${cx - 8} ${y + 30} L ${cx - n + 8} ${y + 8} Z`, color, 1.6);
    p.shape(`M ${cx + n + 10} ${y - 1} L ${cx + 8} ${y + 32} L ${cx + n - 6} ${y + 6} Z`, color, 1.6);
  } else {
    p.ink(`M ${cx - n - 4} ${y + 8} Q ${cx - 2} ${y + 18} ${cx + n + 5} ${y + 6}`, 2.1, 0.55, shade(color, -35));
  }
}

function clothingInk(p, m, cfg, hemY, color) {
  const { cx, shoulderY } = m;
  if (cfg.top === "coat" || cfg.top === "shirt" || cfg.top === "vest") {
    let count = 0;
    for (let y = shoulderY + 28; y < hemY - 8 && count < 4; y += 18) {
      p.dot(cx + 2, y, 2.15, shade(color, -48));
      count += 1;
    }
    p.ink(`M ${cx + 1} ${shoulderY + 8} Q ${cx - 2} ${(shoulderY + hemY) / 2} ${cx + 4} ${hemY - 4}`, 1.5, 0.4);
  }
  if (cfg.top === "sweater") {
    const y = hemY - 8;
    p.ink(`M ${cx - m.shoulderHalf * 0.9} ${y} Q ${cx} ${y + 6} ${cx + m.shoulderHalf * 0.95} ${y - 1}`, 3.2, 0.35, shade(color, -30));
  }
  if (cfg.top === "coat" || cfg.top === "jacket") {
    const x = cx - m.shoulderHalf * 0.42;
    const y = shoulderY + 34;
    p.ink(`M ${x} ${y} Q ${x + 10} ${y - 5} ${x + 24} ${y + 1} Q ${x + 22} ${y + 16} ${x + 2} ${y + 15} Q ${x - 2} ${y + 8} ${x} ${y}`, 1.5, 0.5);
  }
  if (cfg.top === "dress") {
    p.ink(`M ${cx - m.shoulderHalf * 0.7} ${m.hipY - 6} Q ${cx + 4} ${m.hipY + 2} ${cx + m.shoulderHalf * 0.78} ${m.hipY - 10}`, 1.6, 0.35, shade(color, -30));
  }
}

function hairBackPath(style, rx, ry) {
  if (style === "bald") return null;
  if (style === "bob") {
    return `M ${-rx * 0.7} ${-ry * 0.15}
      C ${-rx * 1.35} ${-ry * 0.85}, ${-rx * 0.2} ${-ry * 1.22}, ${rx * 0.15} ${-ry * 1.12}
      C ${rx * 1.2} ${-ry * 0.9}, ${rx * 1.38} ${-ry * 0.05}, ${rx * 1.22} ${ry * 0.55}
      C ${rx * 1.08} ${ry * 1.05}, ${rx * 0.35} ${ry * 1.18}, ${rx * 0.02} ${ry * 0.9}
      C ${-rx * 0.35} ${ry * 1.22}, ${-rx * 1.12} ${ry * 0.72}, ${-rx * 1.22} ${ry * 0.12}
      C ${-rx * 1.32} ${-ry * 0.25}, ${-rx * 1.05} ${-ry * 0.4}, ${-rx * 0.7} ${-ry * 0.15} Z`;
  }
  if (style === "waves") {
    return `M ${-rx * 0.85} ${-ry * 0.2}
      C ${-rx * 1.25} ${-ry * 1.05}, ${rx * 0.1} ${-ry * 1.28}, ${rx * 0.2} ${-ry * 1.05}
      C ${rx * 1.25} ${-ry * 0.7}, ${rx * 1.15} ${-ry * 0.1}, ${rx * 0.95} ${ry * 0.15}
      C ${rx * 0.7} ${ry * 0.35}, ${rx * 0.2} ${ry * 0.2}, 0 ${-ry * 0.05}
      C ${-rx * 0.35} ${ry * 0.25}, ${-rx * 1.15} ${ry * 0.1}, ${-rx * 1.05} ${-ry * 0.25}
      C ${-rx * 1.2} ${-ry * 0.7}, ${-rx * 0.4} ${-ry * 0.9}, ${-rx * 0.85} ${-ry * 0.2} Z`;
  }
  if (style === "bun") {
    return blob(rx * 0.08, -ry * 1.02, rx * 0.62, rx * 0.5, 17, 7);
  }
  if (style === "side") {
    return `M ${-rx * 0.9} ${-ry * 0.55}
      C ${-rx * 0.4} ${-ry * 1.2}, ${rx * 0.8} ${-ry * 1.15}, ${rx * 1.05} ${-ry * 0.4}
      C ${rx * 1.35} ${ry * 0.15}, ${rx * 1.15} ${ry * 0.85}, ${rx * 0.55} ${ry * 0.95}
      C ${rx * 0.15} ${ry * 0.4}, ${rx * 0.1} ${-ry * 0.1}, ${-rx * 0.2} ${-ry * 0.25}
      C ${-rx * 0.7} ${-ry * 0.15}, ${-rx * 1.05} ${-ry * 0.35}, ${-rx * 0.9} ${-ry * 0.55} Z`;
  }
  if (style === "curls") return null;
  return blob(0, -ry * 0.18, rx * 1.08, ry * 0.78, 12, 8);
}

function hairFront(p, style, rx, ry, color, line) {
  if (style === "bald") {
    p.ink(`M ${-rx * 0.72} ${-ry * 0.55} Q 0 ${-ry * 0.78} ${rx * 0.68} ${-ry * 0.5}`, 1.4, 0.35, line);
    return;
  }
  if (style === "bob" || style === "crop") {
    p.shape(`M ${-rx * 0.95} ${-8}
      Q ${-rx * 0.45} ${-ry * 0.55} ${-rx * 0.05} ${-10}
      Q ${rx * 0.35} ${-ry * 0.48} ${rx * 0.98} ${-6}
      Q ${rx * 0.7} ${2} ${rx * 0.25} ${-2}
      Q ${-rx * 0.1} ${8} ${-rx * 0.62} ${1}
      Q ${-rx * 1.02} ${-2} ${-rx * 0.95} ${-8} Z`, color, 0);
  } else if (style === "side") {
    p.shape(`M ${-rx * 0.2} ${-ry * 0.7}
      Q ${rx * 0.45} ${-ry * 0.85} ${rx * 0.9} ${-ry * 0.2}
      Q ${rx * 1.05} ${ry * 0.15} ${rx * 0.4} ${ry * 0.05}
      Q ${rx * 0.15} ${-ry * 0.15} ${-rx * 0.15} ${-ry * 0.35}
      Q ${-rx * 0.35} ${-ry * 0.6} ${-rx * 0.2} ${-ry * 0.7} Z`, color, 0);
  } else if (style === "bun") {
    p.shape(blob(0, -ry * 0.22, rx * 0.98, ry * 0.42, 21, 7), color, 0);
  } else if (style === "waves") {
    p.shape(`M ${-rx - 4} ${-6}
      C ${-rx - 10} ${ry * 0.9}, ${-rx * 0.2} ${ry * 1.7}, ${-rx * 0.15} ${ry * 2.05}
      C ${-rx * 0.55} ${ry * 1.2}, ${-rx * 0.7} ${ry * 0.2}, ${-rx * 0.4} ${-4}
      Q ${-rx * 0.9} ${-ry * 0.4} ${-rx - 4} ${-6} Z`, color, 0);
    p.shape(`M ${rx + 2} ${-10}
      C ${rx + 12} ${ry * 0.7}, ${rx * 0.35} ${ry * 1.85}, ${rx * 0.2} ${ry * 2.15}
      C ${rx * 0.7} ${ry * 1.35}, ${rx * 0.55} ${ry * 0.25}, ${rx * 0.35} ${-2}
      Q ${rx * 0.8} ${-ry * 0.45} ${rx + 2} ${-10} Z`, color, 0);
    p.ink(`M ${-rx * 0.1} ${-ry * 0.85} Q ${rx * 0.15} ${-ry * 0.2} ${rx * 0.05} ${ry * 0.2}`, 1.3, 0.35, line);
  }
  if (style === "curls") {
    p.shape(blob(0, -ry * 0.48, rx * 0.9, ry * 0.42, 33, 7), color, 0);
    [[-rx * 0.78, -ry * 0.72], [rx * 0.74, -ry * 0.7], [0, -ry * 0.98], [-rx * 0.98, -ry * 0.22], [rx * 0.96, -ry * 0.16]].forEach((spot, i) => {
      p.shape(blob(spot[0], spot[1], rx * 0.3, rx * 0.27, 34 + i, 6), color, 0);
    });
    p.ink(`M ${-rx * 0.5} ${-ry * 0.7} Q 0 ${-ry * 1.05} ${rx * 0.55} ${-ry * 0.62}`, 1.2, 0.4, line);
  }
  if (style === "bob" || style === "waves" || style === "crop") {
    p.ink(`M ${-rx * 0.6} ${-ry * 0.35} Q ${-rx * 0.1} ${-ry * 0.05} ${rx * 0.15} ${-ry * 0.4}`, 1.3, 0.28, line);
    p.ink(`M ${rx * 0.1} ${-ry * 0.55} Q ${rx * 0.45} ${-ry * 0.15} ${rx * 0.7} ${ry * 0.05}`, 1.2, 0.25, line);
  }
}

function earPath(x, y, flip) {
  const s = flip ? -1 : 1;
  return `M ${x} ${y - 9}
    C ${x + s * 11} ${y - 8}, ${x + s * 13} ${y + 7}, ${x + s * 3} ${y + 13}
    C ${x - s * 2} ${y + 7}, ${x - s} ${y - 1}, ${x} ${y - 9} Z`;
}

function drawFace(p, cfg, m, colors) {
  const { eyes, brows, nose, mouth, freckles, cheeks } = cfg;
  const skinLine = colors.skinLine;
  const ink = colors.ink;
  const pairs = [[-16, -3], [14, -5]];
  if (cheeks) {
    p.wash(blob(-24, 12, 12, 8, cfg.seed + 40, 6), colors.blush, 0.55);
    p.wash(blob(23, 14, 11, 7.5, cfg.seed + 41, 6), colors.blush, 0.5);
  }
  if (cfg.idle !== "doze") {
    pairs.forEach((pt, i) => {
      const [x, y] = pt;
      if (eyes === "sleepy") {
        p.ink(`M ${x - 11} ${y + 1} Q ${x - 1} ${y - 6} ${x + 12} ${y + 2}`, 2.2, 0.9);
        p.dot(x + (i ? -1 : 1), y + 1.2, 1.7, ink);
      } else if (eyes === "almond") {
        p.ink(`M ${x - 11} ${y + 1} Q ${x} ${y - 7} ${x + 12} ${y}`, 2.1, 0.9);
        p.ink(`M ${x - 9} ${y + 2} Q ${x + 1} ${y + 6} ${x + 11} ${y + 1}`, 1.3, 0.55);
        p.dot(x + (i ? -1 : 1.2), y + 0.6, 2.1, ink);
      } else if (eyes === "wide") {
        p.ink(`M ${x - 8} ${y} Q ${x} ${y - 9} ${x + 9} ${y + 1} Q ${x} ${y + 8} ${x - 8} ${y}`, 1.8, 0.85);
        p.dot(x + (i ? 0.4 : -0.6), y + 0.8, 2.6, ink);
      } else {
        p.ink(`M ${x - 7} ${y} Q ${x - 1} ${y - 7} ${x + 7} ${y + 0.5} Q ${x} ${y + 6.5} ${x - 7} ${y}`, 1.7, 0.85);
        p.dot(x + (i ? 1 : -1), y + 0.5, 2.2, ink);
      }
    });
  } else {
    pairs.forEach(([x, y]) => {
      p.ink(`M ${x - 11} ${y + 1} Q ${x} ${y + 5} ${x + 12} ${y}`, 2.4, 0.95);
      p.ink(`M ${x - 7} ${y + 1} L ${x - 9} ${y - 3}`, 1.4, 0.55);
      p.ink(`M ${x + 6} ${y} L ${x + 8} ${y - 3}`, 1.4, 0.55);
    });
  }
  pairs.forEach(([x, y]) => {
    const by = y - 13;
    if (brows === "straight") p.ink(`M ${x - 11} ${by + 2} Q ${x} ${by} ${x + 12} ${by + 2}`, 2.4, 0.9, colors.brow);
    else if (brows === "arched") p.ink(`M ${x - 12} ${by + 4} Q ${x - 1} ${by - 6} ${x + 13} ${by + 1}`, 2.4, 0.9, colors.brow);
    else p.ink(`M ${x - 11} ${by + 3} Q ${x - 2} ${by - 2} ${x + 11} ${by + 1}`, 2.5, 0.9, colors.brow);
  });
  if (nose === "button") {
    p.ink("M 1 7 Q 6 13 1 16", 1.8, 0.75, skinLine);
    p.dot(-2.5, 16, 1.15, skinLine);
    p.dot(4.5, 15.4, 1.15, skinLine);
  } else if (nose === "long") {
    p.ink("M 2 3 Q 7 14 3 22", 1.9, 0.8, skinLine);
    p.ink("M 3 22 Q 9 24 6 19", 1.5, 0.65, skinLine);
  } else {
    p.ink("M 1 6 Q 7 13 2 18", 1.8, 0.72, skinLine);
    p.ink("M 2 18 Q 8 20 5 16", 1.4, 0.5, skinLine);
  }
  if (mouth === "smile") p.ink("M -13 23 Q -1 32 14 21", 2.3, 0.95);
  else if (mouth === "open") p.shape(blob(1, 25, 7, 5.2, cfg.seed + 8, 6), shade(colors.skin, -38), 1.6, skinLine);
  else if (mouth === "wry") p.ink("M -12 24 Q 0 26 13 19", 2.2, 0.95);
  else p.ink("M -8 24 Q 1 27 10 23", 2.1, 0.95);
  if (freckles) {
    const spots = [[-8, 12], [-3, 14], [2, 13], [7, 15], [-12, 16], [11, 12], [0, 17]];
    for (const [fx, fy] of spots) p.dot(fx, fy, 0.9, shade(colors.skin, -28));
  }
}

function drawHat(p, style, color, line, rx, ry) {
  if (style === "none") return;
  if (style === "cap") {
    p.shape(blob(2, -ry * 0.62, rx * 0.92, ry * 0.48, 51, 7), color, 1.8, line);
    p.shape(`M ${-rx * 0.2} ${-ry * 0.28} Q ${rx * 0.55} ${-ry * 0.48} ${rx * 1.35} ${-ry * 0.08}
      Q ${rx * 0.7} ${-ry * 0.02} ${-rx * 0.05} ${-ry * 0.12} Z`, color, 1.7, line);
  } else if (style === "beanie") {
    p.shape(blob(1, -ry * 0.78, rx * 0.95, ry * 0.62, 52, 7), color, 1.8, line);
    p.shape(`M ${-rx * 0.92} ${-ry * 0.42} Q 0 ${-ry * 0.22} ${rx * 0.96} ${-ry * 0.4}
      Q ${rx * 0.7} ${-ry * 0.18} 2 ${-ry * 0.16}
      Q ${-rx * 0.7} ${-ry * 0.2} ${-rx * 0.92} ${-ry * 0.42} Z`, shade(color, -18), 1.5, line);
  } else if (style === "brim") {
    p.shape(blob(0, -ry * 0.7, rx * 0.72, ry * 0.4, 53, 7), color, 1.7, line);
    p.shape(blob(2, -ry * 0.38, rx * 1.55, ry * 0.22, 54, 8), color, 1.7, line);
  } else if (style === "beret") {
    p.shape(blob(-rx * 0.05, -ry * 0.78, rx * 1.05, ry * 0.42, 55, 7), color, 1.8, line);
    p.dot(rx * 0.15, -ry * 1.05, 3.2, shade(color, -30));
  }
}

function drawScarf(p, m, color, kind) {
  const { cx, shoulderY, neckHalf: n } = m;
  p.shape(`M ${cx - n - 18} ${shoulderY - 8}
    Q ${cx - 4} ${shoulderY + 10} ${cx + n + 20} ${shoulderY - 10}
    Q ${cx + n + 6} ${shoulderY + 14} ${cx + 2} ${shoulderY + 18}
    Q ${cx - n - 6} ${shoulderY + 12} ${cx - n - 18} ${shoulderY - 8} Z`, color, 1.8);
  if (kind === "loose") {
    p.shape(`M ${cx - 8} ${shoulderY + 12}
      Q ${cx - 18} ${shoulderY + 48} ${cx - 6} ${shoulderY + 78}
      Q ${cx + 2} ${shoulderY + 70} ${cx + 4} ${shoulderY + 40}
      Q ${cx + 6} ${shoulderY + 20} ${cx - 8} ${shoulderY + 12} Z`, color, 1.7);
    p.shape(`M ${cx + 6} ${shoulderY + 10}
      Q ${cx + 20} ${shoulderY + 36} ${cx + 12} ${shoulderY + 64}
      Q ${cx + 4} ${shoulderY + 58} ${cx + 2} ${shoulderY + 28}
      Z`, color, 1.7);
    p.ink(`M ${cx - 12} ${shoulderY + 74} L ${cx - 14} ${shoulderY + 82}`, 1.3, 0.6);
    p.ink(`M ${cx - 4} ${shoulderY + 76} L ${cx - 5} ${shoulderY + 84}`, 1.3, 0.6);
    p.ink(`M ${cx + 8} ${shoulderY + 60} L ${cx + 7} ${shoulderY + 68}`, 1.3, 0.6);
  }
}

function drawBag(p, m, cfg, color) {
  if (cfg.bag === "none" || cfg.bag === "backpack") return;
  const { cx, hipY, shoulderHalf, shoulderY } = m;
  if (cfg.bag === "tote") {
    const x = cx - shoulderHalf - 34;
    const y = hipY - 8;
    p.shape(`M ${x} ${y}
      Q ${x - 5} ${y + 28} ${x + 3} ${y + 52}
      Q ${x + 20} ${y + 60} ${x + 40} ${y + 50}
      Q ${x + 46} ${y + 24} ${x + 38} ${y + 2}
      Q ${x + 18} ${y - 6} ${x} ${y} Z`, color, 1.8);
    p.ink(`M ${x + 8} ${y + 4} Q ${x + 10} ${y - 16} ${x + 20} ${y + 2}`, 2, 0.85);
    p.ink(`M ${x + 22} ${y + 2} Q ${x + 30} ${y - 18} ${x + 36} ${y + 4}`, 2, 0.85);
  } else {
    const x = cx + shoulderHalf - 4;
    const y = hipY + 6;
    p.ink(`M ${cx + m.neckHalf} ${shoulderY + 4} Q ${x - 6} ${(shoulderY + y) / 2} ${x + 4} ${y - 2}`, 3.2, 0.75, shade(color, -20));
    p.shape(`M ${x - 8} ${y}
      Q ${x - 10} ${y + 22} ${x + 4} ${y + 36}
      Q ${x + 28} ${y + 34} ${x + 30} ${y + 10}
      Q ${x + 16} ${y - 4} ${x - 8} ${y} Z`, color, 1.7);
    p.shape(`M ${x - 4} ${y + 2} Q ${x + 12} ${y + 10} ${x + 26} ${y + 1} L ${x + 22} ${y + 12} Q ${x + 8} ${y + 16} ${x - 2} ${y + 8} Z`, shade(color, -18), 1.4);
  }
}

function drawPack(p, m, color) {
  const { cx, shoulderY, shoulderHalf } = m;
  p.shape(blob(cx - shoulderHalf * 0.15, shoulderY + 28, 26, 30, 61, 7), color, 1.8);
  p.shape(blob(cx + shoulderHalf * 0.55, shoulderY + 26, 20, 24, 62, 6), shade(color, -12), 1.6);
  p.ink(`M ${cx - 8} ${shoulderY + 8} Q ${cx + 6} ${shoulderY - 2} ${cx + 18} ${shoulderY + 12}`, 1.8, 0.6);
}

function drawLetter(p, x, y, paper, ink) {
  p.shape(`M ${x} ${y} L ${x + 30} ${y + 3} L ${x + 26} ${y + 22} L ${x - 2} ${y + 18} Z`, paper, 1.4, ink);
  p.ink(`M ${x + 5} ${y + 7} L ${x + 22} ${y + 9}`, 1.1, 0.45);
  p.ink(`M ${x + 4} ${y + 11} L ${x + 18} ${y + 13}`, 1.1, 0.35);
  p.ink(`M ${x + 4} ${y + 15} L ${x + 14} ${y + 16}`, 1.1, 0.3);
}

function drawLegs(p, m, cfg, colors) {
  const { cx, hipY, footY, hipHalf } = m;
  const dress = cfg.top === "dress";
  const shorts = cfg.bottom === "shorts" && !dress;
  const skirt = cfg.bottom === "skirt" && !dress;
  let shin = colors.bottom;
  if (dress || shorts) shin = colors.skin;
  else if (skirt) shin = colors.tights;
  const skinLine = shin === colors.skin ? colors.skinLine : colors.ink;

  if (m.pose === "sit") {
    const kneeL = m.knees.L;
    const kneeR = m.knees.R;
    p.shape(capsule(kneeL, [m.feet.L[0], footY - 14], m.thigh * 0.72, m.thigh * 0.48, cfg.seed + 3), shin, 2.1, skinLine);
    p.shape(capsule(kneeR, [m.feet.R[0], footY - 12], m.thigh * 0.76, m.thigh * 0.5, cfg.seed + 4), shin, 2.1, skinLine);
    p.shape(blob(kneeL[0] + 2, kneeL[1] - 2, m.thigh * 0.85, m.thigh * 0.62, cfg.seed + 11, 6), shin, 2, skinLine);
    p.shape(blob(kneeR[0] - 1, kneeR[1], m.thigh * 0.9, m.thigh * 0.64, cfg.seed + 12, 6), shin, 2, skinLine);
  } else {
    p.shape(capsule([cx - hipHalf, hipY], m.knees.L, m.thigh * 0.62, m.thigh * 0.52, cfg.seed + 3), shin, 2.1, skinLine);
    p.shape(capsule(m.knees.L, [m.feet.L[0], footY - 12], m.thigh * 0.5, m.thigh * 0.38, cfg.seed + 5), shin, 2, skinLine);
    p.shape(capsule([cx + hipHalf * 0.85, hipY + 2], m.knees.R, m.thigh * 0.64, m.thigh * 0.5, cfg.seed + 4), shin, 2.1, skinLine);
    p.shape(capsule(m.knees.R, [m.feet.R[0], footY - 12], m.thigh * 0.5, m.thigh * 0.38, cfg.seed + 6), shin, 2, skinLine);
  }

  if (!dress && skirt) p.shape(skirtPath(m), colors.bottom, 2);
  else if (!dress && shorts) p.shape(shortsPath(m), colors.bottom, 2);
  else if (!dress) {
    p.shape(blob(cx, hipY + 6, hipHalf * 0.95, 18, cfg.seed + 15, 7), colors.bottom, 2);
  }

  const shoe = colors.shoe;
  for (const [key, foot] of Object.entries(m.feet)) {
    p.shape(blob(foot[0], foot[1] - 6, 17, 9.5, cfg.seed + (key === "L" ? 7 : 8), 6), shoe, 2);
    p.ink(`M ${foot[0] - 15} ${foot[1] - 1} Q ${foot[0]} ${foot[1] + 4} ${foot[0] + 16} ${foot[1] - 2}`, 1.6, 0.55);
  }
}

function drawHead(fills, lines, cfg, m, colors, idle) {
  const tilt = m.tilt || 0;
  const outerF = svgEl("g", { transform: `translate(${m.headX} ${m.headY}) rotate(${tilt})` }, fills);
  const outerL = svgEl("g", { transform: `translate(${m.headX} ${m.headY}) rotate(${tilt})` }, lines);
  const innerF = svgEl("g", {}, outerF);
  const innerL = svgEl("g", {}, outerL);
  if (idle === "doze" || idle === "read") {
    const amp = idle === "doze" ? 7 : 3.4;
    const pivot = (m.neckBot - m.headY).toFixed(1);
    const values = `0 0 ${pivot}; ${amp} 0 ${pivot}; 0 0 ${pivot}`;
    const dur = idle === "doze" ? "6.4s" : "7.6s";
    motion(innerF, values, dur, cfg.seed + 11);
    motion(innerL, values, dur, cfg.seed + 11);
  }
  const p = figurePainter(innerF, innerL, colors.ink);
  const rx = m.headRx;
  const ry = m.headRy;
  const hairLine = shade(colors.hair, -28);
  const showBangs = cfg.hat === "none" || cfg.hat === "beret" || cfg.hat === "brim";
  const showEars = ["bald", "crop", "bun", "side"].includes(cfg.hairStyle) && cfg.hat !== "cap" && cfg.hat !== "beanie";

  if (cfg.hairStyle === "curls") {
    [[0, -ry * 0.35, 0.55], [-rx * 0.45, -ry * 0.55, 0.32], [rx * 0.4, -ry * 0.5, 0.3]].forEach((c, i) => {
      p.shape(blob(c[0], c[1], rx * c[2], rx * c[2] * 0.9, 70 + i, 6), colors.hair, 0);
    });
  } else {
    const back = hairBackPath(cfg.hairStyle, rx, ry);
    if (back) p.shape(back, colors.hair, 0);
  }
  if (showEars) {
    p.shape(earPath(-rx + 2, 4, false), colors.skin, 1.7, colors.skinLine);
    p.shape(earPath(rx - 1, 2, true), colors.skin, 1.7, colors.skinLine);
    p.ink(`M ${-rx + 6} 2 Q ${-rx + 12} 6 ${-rx + 5} 11`, 1.3, 0.45, colors.skinLine);
    p.ink(`M ${rx - 6} 1 Q ${rx - 12} 5 ${rx - 4} 10`, 1.3, 0.45, colors.skinLine);
  }
  p.paint(blob(1, 3, rx, ry, cfg.seed + 2, 9), colors.skin);
  p.wash(blob(-rx * 0.15, -ry * 0.28, rx * 0.32, ry * 0.2, cfg.seed + 9, 5), colors.paper, 0.24);
  p.wash(blob(rx * 0.2, ry * 0.35, rx * 0.28, ry * 0.16, cfg.seed + 10, 5), shade(colors.skin, -32), 0.22);
  if (showBangs) hairFront(p, cfg.hairStyle, rx, ry, colors.hair, hairLine);
  else if (cfg.hairStyle !== "bald" && cfg.hairStyle !== "curls") {
    p.shape(blob(0, -ry * 0.25, rx * 0.98, ry * 0.5, cfg.seed + 19, 7), colors.hair, 0);
  } else if (cfg.hairStyle === "curls") {
    hairFront(p, "curls", rx, ry, colors.hair, hairLine);
  }
  drawHat(p, cfg.hat, colors.hat, shade(colors.hat, -30), rx, ry);

  const faceF = svgEl("g", {}, innerF);
  const faceL = svgEl("g", {}, innerL);
  const face = figurePainter(faceF, faceL, colors.ink);
  const faceCfg = { ...cfg, idle };
  drawFace(face, faceCfg, m, colors);

  if (cfg.glasses !== "none") {
    const y = -4;
    const dx = 16;
    if (cfg.glasses === "sun") {
      face.top(wireOval(-dx, y, 13, 11, cfg.seed + 80), colors.ink, 0.55, 1.6);
      face.top(wireOval(dx + 1, y - 0.5, 12.5, 10.5, cfg.seed + 81), colors.ink, 0.55, 1.6);
    } else if (cfg.glasses === "square") {
      face.ink(wireOval(-dx, y, 13, 9, cfg.seed + 82), 2.1, 0.95);
      face.ink(wireOval(dx + 1, y - 1, 13, 9, cfg.seed + 83), 2.1, 0.95);
    } else {
      face.ink(wireOval(-dx, y, 12, 11, cfg.seed + 84), 2.1, 0.95);
      face.ink(wireOval(dx, y - 0.6, 11.5, 10.4, cfg.seed + 85), 2.1, 0.95);
    }
    face.ink(`M ${-dx + 11} ${y} Q 0 ${y + 3} ${dx - 10} ${y - 1}`, 1.8, 0.9);
    face.ink(`M ${-dx - 12} ${y - 1} L ${-rx - 1} ${y + 6}`, 1.7, 0.75);
    face.ink(`M ${dx + 12} ${y - 2} L ${rx + 2} ${y + 5}`, 1.7, 0.75);
  }
}

function shoeColor(colors, seed) {
  const options = [colors.barkDeep, colors.ink, colors.blueDeep, colors.terraDeep];
  return options[seed % options.length];
}

export function renderCharacter(cfg, pose = "sit", idle = "breathe") {
  const colors0 = palette();
  const m = measure(pose, cfg.body);
  const usedIdle = pose === "stand" && (idle === "swing" || idle === "doze") ? "breathe" : idle;
  const skin = colors0.skins[cfg.skin];
  const hair = colors0.hairs[cfg.hair];
  const top = colors0.cloths[cfg.topColor];
  const bottom = colors0.cloths[cfg.bottomColor];
  const colors = {
    ...colors0,
    skin,
    skinLine: shade(skin, -48),
    hair,
    brow: shade(hair, -20),
    top,
    bottom,
    hat: colors0.cloths[cfg.hatColor],
    scarf: colors0.cloths[cfg.scarfColor],
    bag: colors0.cloths[cfg.bagColor],
    under: colors0.cloths[(cfg.topColor + 3) % colors0.cloths.length],
    tights: shade(bottom, -28),
    blush: colors0.blush,
    shoe: shoeColor(colors0, cfg.seed + cfg.skin),
    paper: colors0.cream,
  };

  const posed = varyPose(m, cfg);
  const svg = svgEl("svg", {
    viewBox: `0 0 ${posed.w} ${posed.h}`,
    class: `person pose-${pose} idle-${usedIdle}`,
    focusable: "false",
    "aria-hidden": "true",
  });
  const swayF = svgEl("g", {}, svg);
  const swayL = svgEl("g", {}, svg);
  sway(swayF, cfg.seed);
  sway(swayL, cfg.seed);
  const fills = svgEl("g", { filter: "url(#pigment)" }, swayF);
  const lines = swayL;
  const p = figurePainter(fills, lines, colors.ink);

  if (cfg.bag === "backpack") drawPack(p, posed, colors.bag);

  const shinF = svgEl("g", {}, fills);
  const shinL = svgEl("g", {}, lines);
  if (usedIdle === "swing" && pose === "sit") {
    const pivotY = (posed.hipY + 24).toFixed(1);
    const values = `0 ${posed.cx} ${pivotY}; 5 ${posed.cx} ${pivotY}; 0 ${posed.cx} ${pivotY}`;
    motion(shinF, values, "2.5s", cfg.seed + 21);
    motion(shinL, values, "2.5s", cfg.seed + 21);
  }
  drawLegs(figurePainter(shinF, shinL, colors.ink), posed, cfg, colors);

  const g = garmentOf(cfg.top);
  const hemY = cfg.top === "dress"
    ? (pose === "sit" ? posed.hipY + 86 : posed.kneeY + 8)
    : posed.hipY + g.hem;
  const flare = cfg.top === "dress" ? 1.22 : cfg.top === "coat" ? 1.08 : 1.02;
  p.paint(torsoPath(posed, hemY, flare), colors.top);
  p.wash(blob(posed.cx - 10, posed.shoulderY + 24, posed.shoulderHalf * 0.28, 14, cfg.seed + 3, 5), colors.paper, 0.22);
  p.wash(blob(posed.cx + 8, hemY - 12, posed.hipHalf * 0.45, 14, cfg.seed + 4, 5), shade(colors.top, -36), 0.32);
  collar(p, posed, g.collar, colors.top, colors.under);
  clothingInk(p, posed, cfg, hemY, colors.top);

  if (cfg.scarf !== "none") drawScarf(p, posed, colors.scarf, cfg.scarf);

  const sleeve = g.sleeve === "under" ? "under" : g.sleeve;
  drawArm(p, posed.backArm, posed.arm, colors, sleeve === "none" ? "none" : sleeve, cfg.seed + 31, true);

  const foreF = svgEl("g", {}, fills);
  const foreL = svgEl("g", {}, lines);
  if (usedIdle === "watch") {
    const [ex, ey] = posed.frontArm.elbow;
    const values = `0 ${ex} ${ey}; -24 ${ex} ${ey}; -10 ${ex} ${ey}; 0 ${ex} ${ey}`;
    if (!prefersReducedMotion()) {
      addMotion(foreF, {
        attributeName: "transform", type: "rotate", values,
        dur: "7.8s", repeatCount: "indefinite",
      });
      addMotion(foreL, {
        attributeName: "transform", type: "rotate", values,
        dur: "7.8s", repeatCount: "indefinite",
      });
    }
  }
  const armPainter = figurePainter(foreF, foreL, colors.ink);
  drawArm(armPainter, posed.frontArm, posed.arm, colors, sleeve, cfg.seed + 44, false);
  if (usedIdle === "watch") {
    const wrist = posed.frontArm.hand;
    armPainter.paint(blob(wrist[0] - 2, wrist[1] - 8, 6, 5, cfg.seed + 90, 6), colors.paper);
    armPainter.dot(wrist[0] - 2, wrist[1] - 8, 1.1, colors.ink);
  }

  p.paint(neckPath(posed), colors.skin);
  drawHead(fills, lines, cfg, posed, colors, usedIdle);
  drawBag(p, posed, cfg, colors.bag);
  if (usedIdle === "read") {
    drawLetter(p, posed.frontArm.hand[0] - 8, posed.frontArm.hand[1] - 6, colors.paper, colors.ink);
  }
  silhouette(p, posed);
  return svg;
}

function varyPose(m, cfg) {
  const next = {
    ...m,
    feet: { L: [...m.feet.L], R: [...m.feet.R] },
    knees: m.knees ? { L: [...m.knees.L], R: [...m.knees.R] } : m.knees,
    backArm: {
      shoulder: [...m.backArm.shoulder],
      elbow: [...m.backArm.elbow],
      hand: [...m.backArm.hand],
    },
    frontArm: {
      shoulder: [...m.frontArm.shoulder],
      elbow: [...m.frontArm.elbow],
      hand: [...m.frontArm.hand],
    },
    tilt: ((cfg.seed % 7) - 3) * 2.6,
  };
  const drop = 5 + (cfg.seed % 6);
  next.backArm.shoulder[1] += drop;
  next.backArm.elbow[1] += drop * 0.45;
  next.frontArm.shoulder[1] -= 3;
  if (m.pose === "sit" && cfg.seed % 3 === 0 && next.knees) {
    next.feet.L = [m.cx + 10, m.feet.L[1] - 6];
    next.knees.L = [m.cx - 2, m.knees.L[1] + 12];
  } else if (m.pose === "sit" && cfg.seed % 3 === 1 && next.knees) {
    next.feet.R = [m.cx - 8, m.feet.R[1] - 4];
    next.knees.R = [m.cx + 14, m.knees.R[1] + 8];
  }
  return next;
}

function silhouette(p, m) {
  const { cx, headX, headY, headRx, headRy, shoulderY, shoulderHalf, hipY, hipHalf } = m;
  p.ink(
    `M ${headX - headRx * 0.15} ${headY - headRy * 0.92} Q ${headX + headRx * 0.9} ${headY - headRy * 0.15} ${headX + headRx * 0.62} ${headY + headRy * 0.62}`,
    1.35, 0.5,
  );
  p.ink(
    `M ${headX - headRx * 0.9} ${headY - headRy * 0.15} Q ${headX - headRx} ${headY + headRy * 0.45} ${headX - headRx * 0.25} ${headY + headRy * 0.9}`,
    1.15, 0.38,
  );
  const back = m.backArm;
  p.ink(
    `M ${back.shoulder[0] + 2} ${back.shoulder[1] - 6} Q ${back.elbow[0] - 4} ${back.elbow[1]} ${back.hand[0] - 2} ${back.hand[1] + 4}`,
    1.25, 0.46,
  );
  p.ink(
    `M ${cx - shoulderHalf + 2} ${shoulderY + 16} Q ${cx - hipHalf - 4} ${(shoulderY + hipY) / 2} ${cx - hipHalf * 0.2} ${hipY + 16}`,
    1.15, 0.34,
  );
  const front = m.frontArm;
  p.ink(
    `M ${front.shoulder[0] - 2} ${front.shoulder[1]} Q ${front.elbow[0] + 6} ${front.elbow[1]} ${front.hand[0] + 3} ${front.hand[1] + 2}`,
    1.2, 0.4,
  );
  const foot = m.feet.R;
  const knee = m.knees ? m.knees.R : [foot[0], hipY + 36];
  p.ink(
    `M ${knee[0] + 8} ${knee[1] - 2} Q ${foot[0] + 6} ${(knee[1] + foot[1]) / 2} ${foot[0] + 4} ${foot[1] - 4}`,
    1.1, 0.36,
  );
}
