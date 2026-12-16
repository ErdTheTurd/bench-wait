/**
 * Hand marks for line-and-wash figures: a pressure-varying, broken ink
 * line and transparent glazes that pool at their wet edges.
 */

import { mulberry32 } from "./util.js";

let scratch = null;

function scratchFor(w, h) {
  if (!scratch) scratch = document.createElement("canvas");
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w;
    scratch.height = h;
  }
  const ctx = scratch.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

let maskCanvas = null;

function maskFor(w, h) {
  if (!maskCanvas) maskCanvas = document.createElement("canvas");
  if (maskCanvas.width !== w || maskCanvas.height !== h) {
    maskCanvas.width = w;
    maskCanvas.height = h;
  }
  const ctx = maskCanvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

function rgbOf(color) {
  const m = String(color).match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const raw = String(color).replace("#", "").slice(0, 6);
  const n = parseInt(raw, 16);
  if (raw.length < 6 || Number.isNaN(n)) return [42, 36, 28];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(color, a, d = 0) {
  const [r, g, b] = rgbOf(color);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + d)));
  return `rgba(${c(r)},${c(g)},${c(b)},${a})`;
}

/** Smooth value noise in [-1, 1] along a distance. */
export function noise1(rng, period = 40) {
  const vals = Array.from({ length: 64 }, () => rng() * 2 - 1);
  return (s) => {
    const x = s / period;
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    const a = vals[((i % 64) + 64) % 64];
    const b = vals[(((i + 1) % 64) + 64) % 64];
    return a + (b - a) * u;
  };
}

/**
 * Catmull-Rom through authored points. A point with a third value "c"
 * is a corner: the curve stops there and turns sharply.
 */
export function spline(points, closed = false, step = 2) {
  const pts = [];
  for (const p of points) {
    pts.push([p[0], p[1]]);
    if (p[2] === "c") pts.push([p[0], p[1]]);
  }
  const n = pts.length;
  if (n < 2) return pts;
  const get = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i += 1) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    if (len < 0.01) continue;
    const m = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < m; j += 1) {
      const t = j / m;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

function lengths(pts, closed) {
  const acc = [0];
  for (let i = 1; i < pts.length; i += 1) {
    acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  if (closed && pts.length > 1) {
    const a = pts[pts.length - 1];
    acc.push(acc[acc.length - 1] + Math.hypot(pts[0][0] - a[0], pts[0][1] - a[1]));
  }
  return acc;
}

function normals(pts, closed) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    const b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  });
}

export function centroid(pts) {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
  }
  return [x / pts.length, y / pts.length];
}

/** Push a closed outline in or out with wandering noise: a hand cut edge. */
export function roughen(pts, rng, { amp = 2, grow = 0, period = 30, dx = 0, dy = 0 } = {}) {
  const ns = normals(pts, true);
  const c = centroid(pts);
  const acc = lengths(pts, true);
  const nA = noise1(rng, period);
  const nB = noise1(rng, period * 0.27);
  return pts.map((p, i) => {
    let [nx, ny] = ns[i];
    if ((p[0] - c[0]) * nx + (p[1] - c[1]) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const d = grow + nA(acc[i]) * amp + nB(acc[i]) * amp * 0.3;
    return [p[0] + nx * d + dx, p[1] + ny * d + dy];
  });
}

export function tracePath(ctx, pts, closed = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
}

/** Opaque paper under a part so whatever it covers does not show through. */
export function paperBase(ctx, pts, paper, inset = 0) {
  ctx.save();
  ctx.fillStyle = paper;
  tracePath(ctx, pts);
  ctx.fill();
  if (inset < 0) {
    ctx.lineWidth = -inset * 2;
    ctx.strokeStyle = paper;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * One transparent glaze. Pigment settles toward the wet edge, granulates
 * in the tooth, and is lifted back to paper where light hits.
 *   clip:   keep the glaze inside this outline (a shadow inside a sleeve)
 *   lights: [[x, y, r], ...] spots lifted back toward bare paper
 */
export function glaze(ctx, pts, color, seed, opts = {}) {
  const {
    alpha = 0.8,
    amp = 2,
    grow = 0,
    dx = 0,
    dy = 0,
    edge = 0.55,
    edgeWidth = 2.4,
    mottle = 0.22,
    grain = 0.5,
    clip = null,
    lights = [],
    cut = null,
    lift = null,
    charge = null,
    bloom = false,
    scale = 1,
  } = opts;
  const rng = mulberry32(seed >>> 0);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const wet = roughen(pts, rng, { amp: amp * scale, grow: grow * scale, dx: dx * scale, dy: dy * scale, period: 26 * scale });
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  for (const p of wet) {
    x0 = Math.min(x0, p[0]);
    y0 = Math.min(y0, p[1]);
    x1 = Math.max(x1, p[0]);
    y1 = Math.max(y1, p[1]);
  }
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 0 || bh <= 0) return;
  const margin = Math.ceil(10 * scale);
  const ox = Math.max(0, Math.floor(x0) - margin);
  const oy = Math.max(0, Math.floor(y0) - margin);
  const sw = Math.min(w, Math.ceil(x1) + margin) - ox;
  const sh = Math.min(h, Math.ceil(y1) + margin) - oy;
  if (sw <= 0 || sh <= 0) return;
  const s = scratchFor(sw, sh);
  s.save();
  s.translate(-ox, -oy);
  if (clip) {
    tracePath(s, clip);
    s.clip();
  }
  s.fillStyle = rgba(color, 1);
  tracePath(s, wet);
  s.fill();
  if (cut) {
    // what is left after the shape slides toward the light is its shadow side
    s.globalCompositeOperation = "destination-out";
    s.fillStyle = "#000";
    tracePath(s, roughen(pts, rng, { amp: amp * 1.6 * scale, dx: cut[0], dy: cut[1], period: 18 * scale }));
    s.fill();
    s.globalCompositeOperation = "source-over";
  }
  if (lift) {
    const m = maskFor(sw, sh);
    m.setTransform(1, 0, 0, 1, -ox, -oy);
    m.fillStyle = "#000";
    tracePath(m, wet);
    m.fill();
    m.globalCompositeOperation = "destination-out";
    tracePath(m, roughen(pts, rng, { amp: amp * 1.4 * scale, dx: lift[0], dy: lift[1], period: 16 * scale }));
    m.fill();
    s.globalCompositeOperation = "destination-out";
    s.globalAlpha = lift[2] ?? 0.7;
    s.drawImage(m.canvas, ox, oy);
    s.globalAlpha = 1;
    s.globalCompositeOperation = "source-over";
  }

  s.globalCompositeOperation = "destination-out";
  const small = Math.max(4, Math.min(bw, bh));
  const blobs = Math.max(3, Math.min(14, Math.round((bw * bh) / (small * small) * 2.5)));
  for (let i = 0; i < blobs; i += 1) {
    const bx = x0 + rng() * bw;
    const by = y0 + rng() * bh;
    const r = (0.25 + rng() * 0.45) * small;
    const g = s.createRadialGradient(bx, by, 0, bx, by, r);
    g.addColorStop(0, `rgba(0,0,0,${(mottle * (0.4 + rng() * 0.8)).toFixed(3)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    s.fillStyle = g;
    s.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  for (const [lx, ly, lr, la = 0.85] of lights) {
    const ring = [];
    const n = 14;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const rr = lr * (0.7 + rng() * 0.5);
      ring.push([lx + Math.cos(a) * rr * 1.3, ly + Math.sin(a) * rr * 0.8]);
    }
    s.fillStyle = `rgba(0,0,0,${la})`;
    tracePath(s, spline(ring, true, 3));
    s.fill();
  }

  s.globalCompositeOperation = "source-atop";
  if (charge) {
    // a second pigment dropped into the wet wash
    const drops = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < drops; i += 1) {
      const bx = x0 + (0.3 + rng() * 0.6) * bw;
      const by = y0 + (0.4 + rng() * 0.6) * bh;
      const r = (0.4 + rng() * 0.5) * small;
      const g = s.createRadialGradient(bx, by, 0, bx, by, r);
      g.addColorStop(0, rgba(charge, 0.55));
      g.addColorStop(0.7, rgba(charge, 0.2));
      g.addColorStop(1, rgba(charge, 0));
      s.fillStyle = g;
      s.fillRect(bx - r, by - r, r * 2, r * 2);
    }
  }
  if (bloom && small > 30 * scale) {
    // a backrun: water crept back into drying paint and pushed pigment to a ragged rim
    const bx = x0 + (0.2 + rng() * 0.6) * bw;
    const by = y0 + (0.2 + rng() * 0.6) * bh;
    const r = (0.18 + rng() * 0.15) * small;
    const ring = [];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const rr = r * (0.75 + rng() * 0.5);
      ring.push([bx + Math.cos(a) * rr, by + Math.sin(a) * rr]);
    }
    const path = spline(ring, true, 2);
    s.globalCompositeOperation = "destination-out";
    s.fillStyle = "rgba(0,0,0,0.35)";
    tracePath(s, path);
    s.fill();
    s.globalCompositeOperation = "source-atop";
    s.strokeStyle = rgba(color, 0.5, -40);
    s.lineWidth = 1.1 * scale;
    tracePath(s, path);
    s.stroke();
  }
  if (edge > 0) {
    s.strokeStyle = rgba(color, edge, -55);
    s.lineWidth = edgeWidth * 0.8 * scale;
    s.lineJoin = "round";
    s.filter = `blur(${(0.25 * scale).toFixed(2)}px)`;
    tracePath(s, wet);
    s.stroke();
    s.filter = "none";
    s.strokeStyle = rgba(color, edge * 0.35, -20);
    s.lineWidth = edgeWidth * 3.2 * scale;
    s.filter = `blur(${(2.2 * scale).toFixed(2)}px)`;
    s.stroke();
    s.filter = "none";
  }
  if (grain > 0) {
    const count = Math.floor((bw * bh) / (55 * scale * scale)) + 20;
    for (let i = 0; i < count; i += 1) {
      const gx = x0 + rng() * bw;
      const gy = y0 + rng() * bh;
      const gs = (0.5 + rng() * 1.1) * scale;
      s.fillStyle = rgba(color, grain * (0.15 + rng() * 0.35), -45);
      s.fillRect(gx, gy, gs, gs);
    }
  }

  s.restore();
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = alpha;
  ctx.drawImage(s.canvas, ox, oy);
  ctx.restore();
}

/**
 * Ink drawn with a nib: pressure swells and tapers, strokes restart a hair
 * off the last one, and edges facing the light thin out or drop away.
 */
export function ink(ctx, pts, seed, opts = {}) {
  const {
    width = 2,
    color = "#2a241c",
    alpha = 0.9,
    closed = false,
    breaks = 0.35,
    jitter = 0.8,
    light = true,
    scale = 1,
    minStroke = 30,
    maxStroke = 110,
    taper = 0.2,
    double = 0.22,
  } = opts;
  if (pts.length < 2) return;
  const rng = mulberry32(seed >>> 0);
  const path = closed ? [...pts, pts[0]] : pts;
  const acc = lengths(path, false);
  const total = acc[acc.length - 1];
  const ns = normals(path, false);
  const c = centroid(pts);
  const wander = noise1(rng, 15 * scale);
  const press = noise1(rng, 34 * scale);
  ctx.save();
  ctx.fillStyle = rgba(color, alpha);
  let s = rng() * 4 * scale;
  let idx = 0;
  while (s < total - 2 * scale) {
    const len = (minStroke + rng() * (maxStroke - minStroke)) * scale;
    const end = Math.min(total, s + len);
    const drift = (rng() - 0.5) * 1.2 * scale;
    const left = [];
    const right = [];
    while (idx < acc.length - 1 && acc[idx + 1] < s) idx += 1;
    let i = idx;
    let lostRun = 0;
    for (; i < acc.length && acc[i] <= end; i += 1) {
      const p = path[i];
      let [nx, ny] = ns[i];
      if (closed && (p[0] - c[0]) * nx + (p[1] - c[1]) * ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      const u = (acc[i] - s) / Math.max(1, end - s);
      const tIn = Math.min(1, u / taper);
      const tOut = Math.min(1, (1 - u) / (taper * 1.3));
      let k = Math.max(0.12, Math.pow(Math.min(tIn, tOut), 0.6));
      k *= 0.45 + 0.95 * (press(acc[i]) + 1) * 0.5;
      if (light) {
        const shadow = nx * 0.6 + ny * 0.8;
        k *= 0.55 + Math.max(0, shadow) * 0.9 + Math.max(0, -shadow) * 0.05;
        if (shadow < -0.75) lostRun += 1;
      }
      const off = wander(acc[i]) * jitter * scale + drift;
      const half = (width * scale * k) / 2;
      const cx = p[0] + nx * off;
      const cy = p[1] + ny * off;
      left.push([cx + nx * half, cy + ny * half]);
      right.push([cx - nx * half, cy - ny * half]);
    }
    if (left.length > 1 && !(light && lostRun > left.length * 0.6 && rng() < 0.55)) {
      ctx.beginPath();
      ctx.moveTo(left[0][0], left[0][1]);
      for (const q of left) ctx.lineTo(q[0], q[1]);
      for (let j = right.length - 1; j >= 0; j -= 1) ctx.lineTo(right[j][0], right[j][1]);
      ctx.closePath();
      ctx.fill();
      if (rng() < double && left.length > 6) {
        // a second, searching pass that does not quite land on the first
        const off = (0.8 + rng() * 1.2) * scale * (rng() < 0.5 ? -1 : 1);
        const from = Math.floor(left.length * rng() * 0.4);
        const to = Math.min(left.length, from + Math.floor(left.length * (0.4 + rng() * 0.5)));
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        for (let j = from; j < to; j += 1) {
          const mx = (left[j][0] + right[j][0]) / 2;
          const my = (left[j][1] + right[j][1]) / 2;
          const nx = left[j][0] - mx;
          const ny = left[j][1] - my;
          const nl = Math.hypot(nx, ny) || 1;
          const u = (j - from) / Math.max(1, to - from - 1);
          const hw = 0.35 * scale * Math.sin(Math.PI * u) + 0.1 * scale;
          const x = mx + (nx / nl) * (off + hw);
          const y = my + (ny / nl) * (off + hw);
          if (j === from) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let j = to - 1; j >= from; j -= 1) {
          const mx = (left[j][0] + right[j][0]) / 2;
          const my = (left[j][1] + right[j][1]) / 2;
          const nx = left[j][0] - mx;
          const ny = left[j][1] - my;
          const nl = Math.hypot(nx, ny) || 1;
          const u = (j - from) / Math.max(1, to - from - 1);
          const hw = 0.35 * scale * Math.sin(Math.PI * u) + 0.1 * scale;
          ctx.lineTo(mx + (nx / nl) * (off - hw), my + (ny / nl) * (off - hw));
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    const gap = rng() < breaks ? (3 + rng() * 9) * scale : -(1 + rng() * 4) * scale;
    s = end + gap;
  }
  ctx.restore();
}

/** Loose parallel shading strokes inside an outline. */
export function hatch(ctx, clipPts, seed, { x0, y0, x1, y1, angle = -0.9, gap = 6, width = 0.8, color = "#2a241c", alpha = 0.35, scale = 1 }) {
  const rng = mulberry32(seed >>> 0);
  ctx.save();
  tracePath(ctx, clipPts);
  ctx.clip();
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const span = Math.hypot(x1 - x0, y1 - y0);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  for (let t = -span / 2; t < span / 2; t += gap * scale * (0.8 + rng() * 0.5)) {
    const px = cx - dy * t;
    const py = cy + dx * t;
    const l = span * (0.25 + rng() * 0.25);
    const a = [px - dx * l, py - dy * l];
    const b = [px + dx * l, py + dy * l];
    if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1) continue;
    ink(ctx, [a, [(a[0] + b[0]) / 2 + (rng() - 0.5) * scale, (a[1] + b[1]) / 2], b], seed + Math.floor(t * 7), {
      width, color, alpha: alpha * (0.6 + rng() * 0.6), breaks: 0, light: false, scale, jitter: 0.4, taper: 0.35,
    });
  }
  ctx.restore();
}

/**
 * Closed outline of a tapering limb along a center line, with rounded ends.
 * widths: one per center point.
 */
export function limb(center, widths, step = 2) {
  const pts = spline(center, false, step);
  const acc = lengths(pts, false);
  const total = acc[acc.length - 1] || 1;
  const ns = normals(pts, false);
  const wAt = (u) => {
    const f = u * (widths.length - 1);
    const i = Math.min(widths.length - 2, Math.floor(f));
    const t = f - i;
    const s = t * t * (3 - 2 * t);
    return widths[i] + (widths[i + 1] - widths[i]) * s;
  };
  const left = [];
  const right = [];
  pts.forEach((p, i) => {
    const half = wAt(acc[i] / total) / 2;
    left.push([p[0] + ns[i][0] * half, p[1] + ns[i][1] * half]);
    right.push([p[0] - ns[i][0] * half, p[1] - ns[i][1] * half]);
  });
  const capEnd = [];
  const capStart = [];
  const e = pts[pts.length - 1];
  const sP = pts[0];
  const n0 = ns[0];
  const n1 = ns[ns.length - 1];
  const h0 = widths[0] / 2;
  const h1 = widths[widths.length - 1] / 2;
  const t1 = [n1[1], -n1[0]];
  const t0 = [n0[1], -n0[0]];
  for (let i = 1; i < 6; i += 1) {
    const a = (i / 6) * Math.PI;
    capEnd.push([
      e[0] + n1[0] * Math.cos(a) * h1 + t1[0] * Math.sin(a) * h1 * 0.85,
      e[1] + n1[1] * Math.cos(a) * h1 + t1[1] * Math.sin(a) * h1 * 0.85,
    ]);
    capStart.push([
      sP[0] - n0[0] * Math.cos(a) * h0 - t0[0] * Math.sin(a) * h0 * 0.85,
      sP[1] - n0[1] * Math.cos(a) * h0 - t0[1] * Math.sin(a) * h0 * 0.85,
    ]);
  }
  return [...left, ...capEnd, ...right.reverse(), ...capStart];
}

export function shiftColor(color, d) {
  return rgba(color, 1, d);
}
