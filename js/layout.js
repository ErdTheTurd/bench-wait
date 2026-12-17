import { measure } from "./character.js";

const WIDE = {
  id: "wide",
  w: 1400,
  h: 800,
  groundY: 655,
  actorW: 196,
  playerX: 700,
  maxNpc: 3,
  bench: { x1: 360, x2: 1060 },
  slots: [
    { id: "stand-l", pose: "stand", x: 188, z: 2 },
    { id: "sit-l", pose: "sit", x: 468, z: 3 },
    { id: "sit-r", pose: "sit", x: 932, z: 4 },
    { id: "stand-r", pose: "stand", x: 1216, z: 2 },
    // Overflow when a shared stop gets crowded (player + 5 others = 6).
    { id: "stand-far-l", pose: "stand", x: 72, z: 1 },
    { id: "stand-far-r", pose: "stand", x: 1330, z: 1 },
  ],
};

const COZY = {
  id: "cozy",
  w: 780,
  h: 860,
  groundY: 700,
  actorW: 208,
  playerX: 360,
  maxNpc: 2,
  bench: { x1: 120, x2: 560 },
  slots: [
    { id: "sit-l", pose: "sit", x: 175, z: 3 },
    { id: "stand-r", pose: "stand", x: 590, z: 2 },
    { id: "stand-l", pose: "stand", x: 48, z: 1 },
    { id: "stand-far-r", pose: "stand", x: 720, z: 1 },
  ],
};

export function layoutFor(width) {
  const base = width < 760 ? COZY : WIDE;
  const sit = measure("sit", "average");
  const stand = measure("stand", "average");
  const scale = base.actorW / sit.w;
  const hipY = base.groundY - (sit.footY - sit.hipY) * scale;
  const seatAlignY = hipY + 18;
  return { ...base, sit, stand, scale, hipY, seatAlignY };
}

export function actorBox(layout, x, pose) {
  const m = pose === "stand" ? layout.stand : layout.sit;
  const scale = layout.actorW / m.w;
  const anchor = m.anchorY ?? m.footY;
  const pad = (m.h - anchor) * scale;
  const alignY = pose === "sit" ? layout.seatAlignY : layout.groundY;
  const svgBottom = alignY + pad;
  return {
    left: `${(x / layout.w) * 100}%`,
    bottom: `${((layout.h - svgBottom) / layout.h) * 100}%`,
    width: `${(layout.actorW / layout.w) * 100}%`,
  };
}
