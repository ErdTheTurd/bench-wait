/**
 * Painted props and mini sprites on canvas. No SVG art.
 */

import { mulberry32 } from "./util.js";
import { palette, shade, mix } from "./palette.js";
import { bake, paintWash, brokenContour, skyWash, multiplyPaper, liftHighlights } from "./watercolor.js";

export function paintLeaf(ctx, color, seed, scale = 1) {
  const rng = mulberry32(seed);
  const tilt = ((seed % 7) - 3) * 0.6;
  const draw = (c) => {
    c.save();
    c.scale(scale, scale);
    c.beginPath();
    c.moveTo(tilt, -16);
    c.bezierCurveTo(11, -12, 15, -1, 7, 12);
    c.bezierCurveTo(3, 17, 1, 18, 0, 18);
    c.bezierCurveTo(-2, 17, -7, 12, -10, 8);
    c.bezierCurveTo(-16, -2, -11, -14, tilt, -16);
    c.closePath();
    c.restore();
  };
  paintWash(ctx, draw, color, seed, { layers: 12, alpha: 0.1, roughness: 4 });
  ctx.save();
  ctx.scale(scale, scale);
  ctx.strokeStyle = shade(color, -40);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.quadraticCurveTo(1 + tilt, 2, 0, 14);
  ctx.stroke();
  ctx.restore();
}

export function paintPigeon(ctx, x, y, seed, scale = 1, flip = false) {
  const c = palette();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -scale : scale, scale);
  const body = (cx) => {
    cx.beginPath();
    cx.ellipse(-2, 8, 22, 13, -0.1, 0, Math.PI * 2);
  };
  paintWash(ctx, body, shade(c.blue, 18), seed, { layers: 11, alpha: 0.1 });
  paintWash(
    ctx,
    (cx) => {
      cx.beginPath();
      cx.moveTo(-16, 6);
      cx.lineTo(-30, 1);
      cx.lineTo(-27, 11);
      cx.lineTo(-15, 13);
      cx.closePath();
    },
    shade(c.blue, -8),
    seed + 2,
    { layers: 8, alpha: 0.09 },
  );
  const head = (cx) => {
    cx.beginPath();
    cx.ellipse(16, -2, 10, 9, 0.15, 0, Math.PI * 2);
  };
  paintWash(ctx, head, shade(c.blue, 28), seed + 5, { layers: 9, alpha: 0.1 });
  ctx.beginPath();
  ctx.moveTo(24, -3);
  ctx.lineTo(33, 0);
  ctx.lineTo(24, 3.2);
  ctx.closePath();
  paintWash(ctx, (cx) => cx, c.rust, seed + 6, { layers: 6, alpha: 0.12 });
  ctx.fillStyle = c.ink;
  ctx.beginPath();
  ctx.arc(20.5, -4, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = c.ink;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const seg of ["M -2 20 L -5 30", "M 6 20 L 8 30", "M -10 30 L -1 29", "M 3 30 L 12 29"]) {
    ctx.beginPath();
    const parts = seg.match(/[-\d.]+/g).map(Number);
    ctx.moveTo(parts[0], parts[1]);
    ctx.lineTo(parts[2], parts[3]);
    ctx.stroke();
  }
  ctx.restore();
}

export function leafSprite(seed, color, size = 64) {
  return bake(`leaf-${seed}-${color}`, size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    paintLeaf(ctx, color, seed, size / 36);
  }, { paper: false });
}

export function pigeonSprite(seed, flip, size = 84) {
  return bake(`pigeon-${seed}-${flip ? 1 : 0}`, size, size, (ctx) => {
    paintPigeon(ctx, size * 0.45, size * 0.55, seed, size / 78, flip);
  }, { paper: false });
}

export function paintTree(ctx, colors, x, ground, sc, seed) {
  const trunkTop = ground - 210 * sc;
  const trunk = (c) => {
    c.beginPath();
    c.moveTo(x - 14 * sc, trunkTop);
    c.quadraticCurveTo(x - 22 * sc, ground - 40, x - 18 * sc, ground);
    c.lineTo(x + 16 * sc, ground + 2);
    c.quadraticCurveTo(x + 10 * sc, ground - 80, x + 8 * sc, trunkTop + 20);
    c.closePath();
  };
  paintWash(ctx, trunk, colors.bark, seed, { layers: 12, alpha: 0.09, roughness: 5 });
  const crowns = [
    [0, -268, 96, 74, shade(colors.moss, -16)],
    [-40, -250, 72, 60, colors.moss],
    [44, -242, 78, 64, shade(colors.moss, 12)],
    [6, -300, 54, 40, shade(colors.moss, -28)],
  ];
  crowns.forEach((cr, i) => {
    const draw = (c) => {
      c.beginPath();
      c.ellipse(x + cr[0] * sc, ground + cr[1] * sc, cr[2] * sc, cr[3] * sc, 0, 0, Math.PI * 2);
    };
    paintWash(ctx, draw, cr[4], seed + 20 + i, { layers: 11, alpha: 0.075, roughness: 5, bloom: false });
  });
  ctx.strokeStyle = mix(colors.ink, colors.moss, 0.4);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2.5 * sc;
  ctx.beginPath();
  ctx.moveTo(x - 30 * sc, trunkTop + 10);
  ctx.quadraticCurveTo(x - 70 * sc, trunkTop - 20, x - 110 * sc, trunkTop + 16);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function paintBench(ctx, colors, layout) {
  const { bench, hipY, groundY } = layout;
  const x1 = bench.x1;
  const x2 = bench.x2;
  const seatY = hipY - 4;
  const leg = (x, lean, s) => {
    const d = (c) => {
      c.beginPath();
      c.moveTo(x, seatY + 6);
      c.lineTo(x + lean, groundY + 6);
      c.lineTo(x + lean + 14, groundY + 8);
      c.lineTo(x + 16, seatY + 8);
      c.closePath();
    };
    paintWash(ctx, d, colors.ink, s, { layers: 10, alpha: 0.1 });
  };
  leg(x1 + 28, -10, 501);
  leg(x2 - 48, 8, 502);
  for (let i = 0; i < 3; i += 1) {
    const y = seatY + i * 8;
    const col = i === 1 ? colors.ochre : colors.bark;
    const draw = (c) => {
      c.beginPath();
      c.moveTo(x1 + 6, y);
      c.quadraticCurveTo((x1 + x2) / 2, y - 3, x2 - 4, y + 1);
      c.lineTo(x2 - 6, y + 9);
      c.quadraticCurveTo((x1 + x2) / 2, y + 6, x1 + 8, y + 8);
      c.closePath();
    };
    paintWash(ctx, draw, col, 510 + i, { layers: 11, alpha: 0.095, roughness: 4.5 });
    ctx.strokeStyle = colors.barkDeep;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1 + 24, y + 4);
    ctx.quadraticCurveTo((x1 + x2) / 2, y + 2, x2 - 28, y + 5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 2; i += 1) {
    const y = seatY - 62 + i * 18;
    const draw = (c) => {
      c.beginPath();
      c.moveTo(x1 + 16, y);
      c.quadraticCurveTo((x1 + x2) / 2, y - 4, x2 - 16, y + 2);
      c.lineTo(x2 - 18, y + 15);
      c.quadraticCurveTo((x1 + x2) / 2, y + 11, x1 + 18, y + 13);
      c.closePath();
    };
    paintWash(ctx, draw, i ? colors.ochreDeep : colors.bark, 520 + i, { layers: 10, alpha: 0.09 });
  }
  for (const [x, s] of [[x1 + 18, 530], [x2 - 32, 531]]) {
    const draw = (c) => {
      c.beginPath();
      c.moveTo(x, seatY - 66);
      c.lineTo(x + 12, seatY - 64);
      c.lineTo(x + 8, seatY + 10);
      c.lineTo(x - 4, seatY + 8);
      c.closePath();
    };
    paintWash(ctx, draw, colors.ink, s, { layers: 9, alpha: 0.1 });
  }
}

export function paintGroundBand(ctx, w, groundY, h, colors, seed) {
  const band = (c) => {
    c.beginPath();
    c.moveTo(-12, groundY + 6);
    c.quadraticCurveTo(w * 0.28, groundY - 14, w * 0.58, groundY - 4);
    c.quadraticCurveTo(w * 0.88, groundY - 10, w + 16, groundY + 2);
    c.lineTo(w + 16, h + 8);
    c.lineTo(-12, h + 8);
    c.closePath();
  };
  paintWash(ctx, band, colors.moss, seed, { layers: 12, alpha: 0.085, roughness: 5, bloom: false });
  ctx.save();
  ctx.strokeStyle = mix(colors.ink, colors.moss, 0.55);
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, groundY + 4);
  ctx.quadraticCurveTo(w * 0.3, groundY - 12, w * 0.55, groundY - 2);
  ctx.quadraticCurveTo(w * 0.86, groundY - 8, w + 16, groundY);
  ctx.stroke();
  ctx.restore();
  paintWash(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-12, groundY + 10);
      c.quadraticCurveTo(w * 0.45, groundY + 22, w + 16, groundY + 14);
      c.lineTo(w + 16, groundY + 38);
      c.quadraticCurveTo(w * 0.4, groundY + 28, -12, groundY + 32);
      c.closePath();
    },
    shade(colors.rust, 20),
    seed + 2,
    { layers: 7, alpha: 0.06, roughness: 4, bloom: false },
  );
}

export function paintSky(ctx, w, h, groundY, colors, seed) {
  const top = mix(colors.paper, colors.dusk, 0.55);
  skyWash(ctx, w, h, top, colors.dusk, seed);
  const rng = mulberry32(seed + 80);
  paintWash(
    ctx,
    (c) => {
      c.beginPath();
      c.ellipse(w * (0.32 + rng() * 0.12), h * 0.18, 48, 32, 0, 0, Math.PI * 2);
    },
    mix(top, colors.paper, 0.35),
    seed + 3,
    { layers: 6, alpha: 0.04, roughness: 4, bloom: false },
  );
  const sunx = w * 0.74;
  const suny = h * 0.15;
  paintWash(
    ctx,
    (c) => {
      c.beginPath();
      c.ellipse(sunx, suny, 62, 54, 0, 0, Math.PI * 2);
    },
    shade(colors.rust, 48),
    seed + 4,
    { layers: 10, alpha: 0.085, bloom: false },
  );
  liftHighlights(ctx, (c) => {
    c.beginPath();
    c.ellipse(sunx + 8, suny + 10, 26, 18, 0, 0, Math.PI * 2);
  }, seed + 5, 0.35);
}

export function canvasToElement(canvas, className) {
  canvas.className = className;
  canvas.setAttribute("role", "presentation");
  return canvas;
}