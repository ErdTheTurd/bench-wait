/**
 * Canvas watercolor: stacked translucent glazes on deformed polygons,
 * edge pooling, granulation, and paper grain. Baked layers are cached.
 */

import { mulberry32 } from "./util.js";

const cache = new Map();
let paperTile = null;

function hexRgb(color) {
  const hex = color == null ? "" : String(color);
  const rgbMatch = hex.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const raw = hex.replace("#", "").slice(0, 6);
  if (raw.length < 6) return [42, 36, 28];
  const n = parseInt(raw, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makePaperTile(size = 256) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const rng = mulberry32(8191);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 248 + Math.floor(rng() * 10);
    const grain = 0.88 + rng() * 0.14;
    img.data[i] = Math.min(255, v * grain);
    img.data[i + 1] = Math.min(255, (v - 2) * grain);
    img.data[i + 2] = Math.min(255, (v - 6) * grain);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function paperGrain() {
  if (!paperTile) paperTile = makePaperTile();
  return paperTile;
}

export function multiplyPaper(ctx, w, h, strength = 0.38) {
  const tile = paperGrain();
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = strength;
  const pattern = ctx.createPattern(tile, "repeat");
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Closed polygon midpoint displacement. */
export function deformRing(pts, roughness, rng, depth = 4) {
  if (depth <= 0 || pts.length < 3) return pts.map((p) => [p[0], p[1]]);
  const next = [];
  const n = pts.length;
  for (let i = 0; i < n; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    next.push([a[0], a[1]]);
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const disp = (rng() - 0.5) * roughness;
    next.push([mx + nx * disp, my + ny * disp]);
  }
  return deformRing(next, roughness * 0.52, rng, depth - 1);
}

/** Sample closed polygon into canvas path. */
export function ringPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** Build a soft blob ring from center and radii. */
export function blobRing(cx, cy, rx, ry, n, rng, jitter = 0.14) {
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const jr = 1 - jitter + rng() * jitter * 2;
    const jx = 1 - jitter * 0.5 + rng() * jitter;
    pts.push([cx + Math.cos(a) * rx * jr * jx, cy + Math.sin(a) * ry * jr]);
  }
  return pts;
}

/**
 * Trace an existing Path2D or callback into point ring (approximate).
 * callback(ctx) should stroke/fill path; we sample via bounding mesh for washes.
 */
export function tracePathBounds(draw, w, h, segments = 48) {
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const ctx = off.getContext("2d");
  draw(ctx);
  const data = ctx.getImageData(0, 0, w, h).data;
  const pts = [];
  const step = Math.max(3, Math.floor(Math.min(w, h) / segments));
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4 + 3;
      if (data[i] > 40) pts.push([x, y]);
    }
  }
  if (pts.length < 8) return blobRing(w / 2, h / 2, w * 0.35, h * 0.35, 14, mulberry32(3), 0.1);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  pts.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  return pts;
}

/**
 * Paint watercolor fill inside drawPath(ctx) region.
 * drawPath sets a path on ctx without filling.
 */
export function paintWash(ctx, drawPath, color, seed, opts = {}) {
  const {
    layers = 14,
    alpha = 0.09,
    roughness = 5.5,
    edgeDarken = 0.55,
    bloom = true,
    clip = true,
  } = opts;
  const rng = mulberry32(seed >>> 0);
  const [r, g, b] = hexRgb(color);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  const bounds = { x0: w, y0: h, x1: 0, y1: 0 };
  const probe = document.createElement("canvas");
  probe.width = w;
  probe.height = h;
  const pctx = probe.getContext("2d");
  drawPath(pctx);
  pctx.fill();
  const mask = pctx.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (mask[(y * w + x) * 4 + 3] > 30) {
        bounds.x0 = Math.min(bounds.x0, x);
        bounds.y0 = Math.min(bounds.y0, y);
        bounds.x1 = Math.max(bounds.x1, x);
        bounds.y1 = Math.max(bounds.y1, y);
      }
    }
  }
  if (bounds.x1 <= bounds.x0) return;

  const cx = (bounds.x0 + bounds.x1) / 2;
  const cy = (bounds.y0 + bounds.y1) / 2;
  const rx = (bounds.x1 - bounds.x0) / 2 + 4;
  const ry = (bounds.y1 - bounds.y0) / 2 + 4;
  const base = blobRing(cx, cy, rx, ry, 16, mulberry32(seed + 1), 0.16);

  ctx.save();
  if (clip) {
    drawPath(ctx);
    ctx.clip("evenodd");
  }
  for (let i = 0; i < layers; i += 1) {
    const ring = deformRing(base, roughness * (0.75 + rng() * 0.5), mulberry32(seed + 100 + i), 3);
    const a = alpha * (0.65 + rng() * 0.7);
    ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
    ringPath(ctx, ring);
    ctx.fill();
    if (bloom && i % 4 === 2) {
      const bx = cx + (rng() - 0.5) * rx * 0.35;
      const by = cy + (rng() - 0.5) * ry * 0.35;
      const bloomRing = deformRing(
        blobRing(bx, by, rx * 0.45, ry * 0.38, 10, mulberry32(seed + 200 + i), 0.22),
        roughness * 0.8,
        mulberry32(seed + 300 + i),
        2,
      );
      ctx.fillStyle = `rgba(${r},${g},${b},${(a * 0.55).toFixed(3)})`;
      ringPath(ctx, bloomRing);
      ctx.fill();
    }
  }

  if (edgeDarken > 0) {
    ctx.save();
    drawPath(ctx);
    ctx.clip("evenodd");
    ctx.strokeStyle = `rgba(${Math.max(0, r - 35)},${Math.max(0, g - 35)},${Math.max(0, b - 35)},${(edgeDarken * 0.12).toFixed(3)})`;
    ctx.lineWidth = 2.8 + roughness * 0.15;
    ctx.filter = "blur(1.2px)";
    drawPath(ctx);
    ctx.stroke();
    ctx.filter = "none";
    ctx.restore();
  }

  ctx.restore();

  ctx.save();
  drawPath(ctx);
  ctx.clip("evenodd");
  const gran = mulberry32(seed + 999);
  for (let i = 0; i < 120; i += 1) {
    const gx = bounds.x0 + gran() * (bounds.x1 - bounds.x0);
    const gy = bounds.y0 + gran() * (bounds.y1 - bounds.y0);
    const gi = (Math.floor(gy) * w + Math.floor(gx)) * 4 + 3;
    if (mask[gi] < 40) continue;
    const s = 0.6 + gran() * 1.4;
    ctx.fillStyle = `rgba(${r - 20},${g - 20},${b - 15},${(0.04 + gran() * 0.06).toFixed(3)})`;
    ctx.fillRect(gx, gy, s, s);
  }
  ctx.restore();
}

/** Leave paper highlights by masking sparse erasures. */
export function liftHighlights(ctx, drawPath, seed, amount = 0.35) {
  const rng = mulberry32(seed + 4444);
  ctx.save();
  drawPath(ctx);
  ctx.clip("evenodd");
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 18; i += 1) {
    const x = rng() * ctx.canvas.width;
    const y = rng() * ctx.canvas.height;
    const rad = 3 + rng() * 14;
    ctx.globalAlpha = amount * (0.08 + rng() * 0.12);
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 0.7, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Broken ink contour along a path callback. */
export function brokenContour(ctx, drawPath, seed, color = "#2f2a24", width = 2) {
  const rng = mulberry32(seed + 77);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  drawPath(octx);
  const data = octx.getImageData(0, 0, w, h).data;
  const pts = [];
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const i = (y * w + x) * 4 + 3;
      if (data[i] < 20) continue;
      const iL = (y * w + x - 1) * 4 + 3;
      const iR = (y * w + x + 1) * 4 + 3;
      const iU = ((y - 1) * w + x) * 4 + 3;
      const iD = ((y + 1) * w + x) * 4 + 3;
      if (data[iL] < 20 || data[iR] < 20 || data[iU] < 20 || data[iD] < 20) {
        pts.push([x, y]);
      }
    }
  }
  if (pts.length < 4) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 0.75;
    drawPath(ctx);
    ctx.stroke();
    ctx.restore();
    return;
  }
  pts.sort((a, b) => Math.atan2(a[1] - h / 2, a[0] - w / 2) - Math.atan2(b[1] - h / 2, b[0] - w / 2));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  let drawing = rng() > 0.3;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    if (rng() < 0.08) {
      if (drawing) {
        ctx.stroke();
        ctx.beginPath();
      }
      drawing = rng() > 0.25;
      continue;
    }
    const [px, py] = pts[i];
    const jx = px + (rng() - 0.5) * 1.2;
    const jy = py + (rng() - 0.5) * 1.2;
    if (!drawing) {
      ctx.moveTo(jx, jy);
      drawing = true;
    } else {
      ctx.lineTo(jx, jy);
    }
  }
  if (drawing) ctx.stroke();
  ctx.restore();
}

export function bake(key, w, h, paintFn, { paper = true, grain = true } = {}) {
  const fullKey = `${key}|${w}x${h}|p${paper ? 1 : 0}`;
  if (cache.has(fullKey)) return cache.get(fullKey);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (paper) {
    ctx.fillStyle = "#f4ecd9";
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }
  paintFn(ctx, w, h);
  if (grain && paper) {
    multiplyPaper(ctx, w, h, 0.32);
  } else if (grain) {
    const layer = document.createElement("canvas");
    layer.width = w;
    layer.height = h;
    const lctx = layer.getContext("2d");
    multiplyPaper(lctx, w, h, 0.2);
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }
  cache.set(fullKey, canvas);
  return canvas;
}

export function canvasImage(canvas, className = "") {
  const img = new Image();
  img.src = canvas.toDataURL("image/png");
  img.className = className;
  img.alt = "";
  img.draggable = false;
  return img;
}

/** Wet sky wash top to bottom with blooms. */
export function skyWash(ctx, w, h, topColor, bottomColor, seed) {
  const rng = mulberry32(seed);
  const [r1, g1, b1] = hexRgb(topColor);
  const [r2, g2, b2] = hexRgb(bottomColor);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.55, bottomColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i += 1) {
    const bx = rng() * w;
    const by = rng() * h * 0.65;
    const brx = 80 + rng() * 160;
    const bry = 50 + rng() * 100;
    const t = rng();
    const r = Math.round(r1 * (1 - t) + r2 * t);
    const g = Math.round(g1 * (1 - t) + g2 * t);
    const b = Math.round(b1 * (1 - t) + b2 * t);
    paintWash(
      ctx,
      (c) => {
        c.beginPath();
        c.ellipse(bx, by, brx, bry, rng() * Math.PI, 0, Math.PI * 2);
      },
      `rgb(${r},${g},${b})`,
      seed + i * 17,
      { layers: 10, alpha: 0.07, roughness: 8, edgeDarken: 0.2, bloom: true },
    );
  }
  liftHighlights(ctx, (c) => c.rect(0, 0, w, h * 0.4), seed + 5, 0.12);
}

export function clearPaintCache() {
  cache.clear();
}