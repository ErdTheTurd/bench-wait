import { palette } from "./palette.js";
import { bake, paintWash, multiplyPaper } from "./watercolor.js";

export function pickupArt(type) {
  return bake(`pickup-${type}`, 160, 90, (ctx) => {
    const c = palette();
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, 160, 90);
    if (type === "bus") {
      paintWash(ctx, (cx) => {
        cx.beginPath();
        cx.moveTo(18, 28);
        cx.quadraticCurveTo(20, 16, 40, 14);
        cx.lineTo(120, 16);
        cx.quadraticCurveTo(138, 18, 140, 32);
        cx.lineTo(142, 58);
        cx.lineTo(16, 60);
        cx.closePath();
      }, c.blue, 1, { layers: 11, alpha: 0.1 });
      ctx.fillStyle = c.cream;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(36, 24, 22, 19);
      ctx.fillRect(66, 23, 26, 19);
      ctx.fillRect(100, 24, 28, 18);
      ctx.globalAlpha = 1;
      wheel(ctx, 42, 62, c, 3);
      wheel(ctx, 116, 62, c, 4);
    } else if (type === "bicycle") {
      wheel(ctx, 36, 58, c, 5);
      wheel(ctx, 112, 58, c, 6);
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(36, 58);
      ctx.lineTo(78, 58);
      ctx.lineTo(96, 30);
      ctx.lineTo(120, 30);
      ctx.moveTo(78, 58);
      ctx.lineTo(70, 32);
      ctx.lineTo(96, 30);
      ctx.moveTo(70, 32);
      ctx.lineTo(48, 32);
      ctx.stroke();
    } else {
      paintWash(ctx, (cx) => {
        cx.beginPath();
        cx.moveTo(28, 48);
        cx.quadraticCurveTo(40, 30, 70, 34);
        cx.quadraticCurveTo(104, 28, 118, 46);
        cx.quadraticCurveTo(124, 60, 100, 64);
        cx.quadraticCurveTo(60, 70, 30, 58);
        cx.closePath();
      }, c.ochreDeep, 7, { layers: 10, alpha: 0.1 });
      paintWash(ctx, (cx) => {
        cx.beginPath();
        cx.moveTo(108, 46);
        cx.quadraticCurveTo(130, 36, 138, 48);
        cx.quadraticCurveTo(128, 58, 112, 54);
        cx.closePath();
      }, c.ochre, 8, { layers: 8, alpha: 0.1 });
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(132, 46, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    multiplyPaper(ctx, 160, 90, 0.25);
  });
}

function wheel(ctx, cx, cy, colors, seed) {
  paintWash(ctx, (c) => {
    c.beginPath();
    c.arc(cx, cy, 12, 0, Math.PI * 2);
  }, colors.paper, seed, { layers: 6, alpha: 0.12 });
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colors.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}