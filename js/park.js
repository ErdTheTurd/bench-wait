import { el, mulberry32, prefersReducedMotion } from "./util.js";
import { palette, shade, mix } from "./palette.js";
import { bake, paintWash, multiplyPaper } from "./watercolor.js";
import {
  paintSky,
  paintGroundBand,
  paintTree,
  paintRoadBeyond,
  paintBenchForeground,
  paintPigeon,
  paintLeaf,
  leafSprite,
  canvasToElement,
} from "./draw.js";

function birdStroke(ctx, x, y, s, ink) {
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s, y - s * 0.55, x + s * 2, y + s * 0.15);
  ctx.moveTo(x + s * 2, y + s * 0.15);
  ctx.quadraticCurveTo(x + s * 3.1, y - s * 0.7, x + s * 4.1, y + s * 0.05);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function paintParkScene(ctx, layout) {
  const c = palette();
  const { w, h, groundY, hipY, bench } = layout;
  const rng = mulberry32(7);
  paintSky(ctx, w, h, groundY, c, 12);
  birdStroke(ctx, w * 0.42, hipY - 190, 5, c.ink);
  birdStroke(ctx, w * 0.55, hipY - 210, 4, c.ink);
  paintGroundBand(ctx, w, groundY, h, c, 14);
  paintRoadBeyond(ctx, c, layout);
  paintTree(ctx, c, Math.max(40, bench.x1 - 240), groundY, 0.88, 200);
  if (w > 1000) paintTree(ctx, c, Math.min(w - 50, bench.x2 + 200), groundY + 6, 0.65, 311);
  const puddleX = bench.x2 + 60;
  paintWash(
    ctx,
    (cx) => {
      cx.beginPath();
      cx.ellipse(puddleX, groundY + 18, 54, 16, 0, 0, Math.PI * 2);
    },
    c.puddle,
    19,
    { layers: 8, alpha: 0.08, bloom: false },
  );
  paintPigeon(ctx, bench.x1 + 30, groundY - 8, 31, 1.15, false);
  paintPigeon(ctx, puddleX + 36, groundY - 4, 44, 0.95, true);

  const leafColors = [c.ochre, c.terra, c.leaf, c.ochreDeep];
  for (let i = 0; i < 7; i += 1) {
    const x = 40 + rng() * (w - 80);
    const y = groundY + 6 + rng() * 28;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((rng() * 80 - 40) * Math.PI) / 180);
    paintLeaf(ctx, leafColors[i % leafColors.length], 80 + i, 0.7 + rng() * 0.5);
    ctx.restore();
  }

  ctx.save();
  ctx.font = '700 22px "Caveat", cursive';
  ctx.fillStyle = c.ink;
  ctx.globalAlpha = 0.75;
  ctx.textAlign = "right";
  ctx.fillText("bench wait", w - 28, h - 18);
  ctx.restore();
}

function drawSign(ctx, c, layout) {
  const { bench, hipY, groundY } = layout;
  const sx = Math.min(layout.w - 70, bench.x2 + 36);
  paintWash(
    ctx,
    (cx) => {
      cx.beginPath();
      cx.moveTo(sx, hipY - 120);
      cx.lineTo(sx + 8, hipY - 116);
      cx.lineTo(sx + 5, groundY + 4);
      cx.lineTo(sx - 3, groundY + 2);
      cx.closePath();
    },
    c.barkDeep,
    41,
    { layers: 8, alpha: 0.1 },
  );
  paintWash(
    ctx,
    (cx) => {
      cx.beginPath();
      cx.moveTo(sx - 34, hipY - 158);
      cx.lineTo(sx + 58, hipY - 166);
      cx.lineTo(sx + 52, hipY - 116);
      cx.lineTo(sx - 38, hipY - 110);
      cx.closePath();
    },
    c.paper2,
    42,
    { layers: 9, alpha: 0.11 },
  );
  ctx.font = '700 32px "Caveat", cursive';
  ctx.fillStyle = c.ink;
  ctx.textAlign = "center";
  ctx.fillText("local", sx + 10, hipY - 128);
}

function drawLamp(ctx, c, x, hipY, groundY) {
  paintWash(ctx, (cx) => {
    cx.beginPath();
    cx.moveTo(x, hipY - 150);
    cx.lineTo(x + 7, hipY - 146);
    cx.lineTo(x + 4, groundY);
    cx.lineTo(x - 3, groundY);
    cx.closePath();
  }, c.barkDeep, 61, { layers: 8, alpha: 0.1 });
  paintWash(ctx, (cx) => {
    cx.beginPath();
    cx.moveTo(x - 16, hipY - 168);
    cx.lineTo(x + 24, hipY - 174);
    cx.lineTo(x + 20, hipY - 146);
    cx.lineTo(x - 14, hipY - 142);
    cx.closePath();
  }, c.ink, 62, { layers: 8, alpha: 0.1 });
}

function drawWear(ctx, c, layout) {
  const { bench, hipY, groundY, w } = layout;
  const seatY = hipY + 4;
  paintWash(ctx, (cx) => {
    cx.beginPath();
    cx.ellipse(bench.x1 + 90, seatY, 11, 4, 0, 0, Math.PI * 2);
  }, c.paper, 71, { layers: 6, alpha: 0.14 });
  const cup = bench.x1 - 18;
  paintWash(ctx, (cx) => {
    cx.beginPath();
    cx.moveTo(cup, groundY - 8);
    cx.lineTo(cup + 5, groundY - 26);
    cx.lineTo(cup + 14, groundY - 25);
    cx.lineTo(cup + 17, groundY - 8);
    cx.closePath();
  }, c.paper, 72, { layers: 7, alpha: 0.12 });
  if (w > 1000) {
    const tx = Math.min(w - 120, bench.x2 + 180);
    paintWash(ctx, (cx) => {
      cx.beginPath();
      cx.moveTo(tx - 36, hipY - 168);
      cx.lineTo(tx + 42, hipY - 174);
      cx.lineTo(tx + 46, hipY - 122);
      cx.lineTo(tx - 32, hipY - 118);
      cx.closePath();
    }, c.paper2, 73, { layers: 8, alpha: 0.11 });
    ctx.font = '700 28px "Caveat", cursive';
    ctx.fillStyle = c.ink;
    ctx.fillText("4", tx + 4, hipY - 132);
  }
}

function cloneCanvas(src) {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  c.getContext("2d").drawImage(src, 0, 0);
  return c;
}

export function renderPark(layout) {
  const c = palette();
  const baked = bake(`park-v5-behind-${layout.id}`, layout.w, layout.h, (ctx, w, h) => {
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, w, h);
    paintParkScene(ctx, layout);
    multiplyPaper(ctx, w, h, 0.28);
  });
  const wrap = el("div", {
    class: "park",
    role: "img",
    "aria-label": "People waiting on a bench, seen from behind, facing a quiet local stop",
  });
  wrap.append(canvasToElement(cloneCanvas(baked), "park-canvas"));
  const leafColors = [c.ochre, c.terra, c.leaf, c.ochreDeep];
  for (let i = 0; i < 5; i += 1) {
    const holder = document.createElement("div");
    holder.className = prefersReducedMotion() ? "drifter still" : "drifter";
    const x = (0.08 + i * 0.18) * layout.w;
    if (prefersReducedMotion()) {
      holder.style.transform = `translate(${x}px, ${150 + i * 60}px) rotate(${i * 9}deg)`;
    } else {
      holder.style.setProperty("--x", `${x}px`);
      holder.style.animationDuration = `${18 + i * 3}s`;
      holder.style.animationDelay = `${-i * 4.2}s`;
    }
    const leaf = leafSprite(100 + i, leafColors[i % leafColors.length], 48);
    const img = new Image();
    img.src = leaf.toDataURL("image/png");
    img.className = "drift-leaf";
    img.alt = "";
    holder.append(img);
    wrap.append(holder);
  }
  return wrap;
}

export function renderBenchForeground(layout) {
  const c = palette();
  const baked = bake(`bench-fore-v2-${layout.id}`, layout.w, layout.h, (ctx) => {
    ctx.clearRect(0, 0, layout.w, layout.h);
    paintBenchForeground(ctx, c, layout);
  }, { paper: false, grain: false });
  const wrap = el("div", { class: "bench-fore", "aria-hidden": "true" });
  wrap.append(canvasToElement(cloneCanvas(baked), "bench-fore-canvas"));
  return wrap;
}

export function renderSketch(w, h) {
  const c = palette();
  const baked = bake(`sketch-v4-behind-${w}x${h}`, w, h, (ctx) => {
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, w, h);
    const groundY = h * 0.72;
    const hipY = h * 0.55;
    paintSky(ctx, w, h, groundY, c, 3);
    paintGroundBand(ctx, w, groundY, h, c, 4);
    const mini = { w, h, groundY, hipY, bench: { x1: w * 0.15, x2: w * 0.85 } };
    paintRoadBeyond(ctx, c, mini);
    paintBenchForeground(ctx, c, mini);
    multiplyPaper(ctx, w, h, 0.3);
  }, { paper: false, grain: false });
  return canvasToElement(cloneCanvas(baked), "preview-wash");
}