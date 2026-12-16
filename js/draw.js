import { svgEl, mulberry32 } from "./util.js";
import { palette, shade } from "./palette.js";

export function closedCurve(pts) {
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

export function blob(cx, cy, rx, ry, seed, n = 8) {
  const rng = mulberry32(seed >>> 0);
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const jr = 0.9 + rng() * 0.16;
    const jx = 0.94 + rng() * 0.1;
    pts.push([cx + Math.cos(a) * rx * jr * jx, cy + Math.sin(a) * ry * jr]);
  }
  return closedCurve(pts);
}

/** One bent limb, so the elbow does not break into two sausages. */
export function bentLimb(shoulder, elbow, wrist, r0, r1, r2) {
  const pts = [shoulder, elbow, wrist];
  const radii = [r0, r1, r2];
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    left.push([pts[i][0] + px * radii[i], pts[i][1] + py * radii[i]]);
    right.push([pts[i][0] - px * radii[i], pts[i][1] - py * radii[i]]);
  }
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  return `M ${f(left[0])}
    Q ${f(left[1])} ${f(left[2])}
    Q ${f(wrist)} ${f(right[2])}
    Q ${f(right[1])} ${f(right[0])}
    Q ${f(shoulder)} ${f(left[0])} Z`;
}

/** A soft, slightly lopsided limb. Quadratic only, so the edge stays handmade. */
export function capsule(a, b, r1, r2, seed = 1) {
  const rng = mulberry32((seed || 1) >>> 0);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const bulge = (rng() - 0.45) * Math.min(r1, r2) * 0.45;
  const a1 = [a[0] + px * r1, a[1] + py * r1];
  const a2 = [a[0] - px * r1, a[1] - py * r1];
  const b1 = [b[0] + px * r2, b[1] + py * r2];
  const b2 = [b[0] - px * r2, b[1] - py * r2];
  const m1 = [(a1[0] + b1[0]) / 2 + px * bulge, (a1[1] + b1[1]) / 2 + py * bulge];
  const m2 = [(a2[0] + b2[0]) / 2 - px * bulge * 0.55, (a2[1] + b2[1]) / 2 - py * bulge * 0.55];
  const cB = [(b1[0] + b2[0]) / 2 + (dx / len) * r2 * 0.62, (b1[1] + b2[1]) / 2 + (dy / len) * r2 * 0.62];
  const cA = [(a1[0] + a2[0]) / 2 - (dx / len) * r1 * 0.55, (a1[1] + a2[1]) / 2 - (dy / len) * r1 * 0.55];
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  return `M ${f(a1)} Q ${f(m1)} ${f(b1)} Q ${f(cB)} ${f(b2)} Q ${f(m2)} ${f(a2)} Q ${f(cA)} ${f(a1)} Z`;
}

export function wireOval(cx, cy, rx, ry, seed) {
  const rng = mulberry32(seed >>> 0);
  const j = (n) => (n + (rng() - 0.5) * 1.4).toFixed(1);
  return `M ${j(cx - rx)} ${j(cy)}
    C ${j(cx - rx)} ${j(cy - ry)}, ${j(cx - rx * 0.15)} ${j(cy - ry)}, ${j(cx + rx * 0.12)} ${j(cy - ry * 0.92)}
    C ${j(cx + rx)} ${j(cy - ry * 0.45)}, ${j(cx + rx * 0.95)} ${j(cy + ry * 0.35)}, ${j(cx + rx * 0.15)} ${j(cy + ry)}
    C ${j(cx - rx * 0.45)} ${j(cy + ry * 1.02)}, ${j(cx - rx)} ${j(cy + ry * 0.25)}, ${j(cx - rx)} ${j(cy)} Z`;
}

export function makePainter(fills, lines, ink) {
  return {
    fills,
    lines,
    ink,
    shape(d, fill, sw = 1.25, stroke = ink) {
      svgEl("path", {
        d,
        fill: shade(fill, -26),
        opacity: 0.33,
        transform: "translate(1.8 2.4)",
        stroke: "none",
      }, fills);
      svgEl("path", {
        d,
        fill,
        opacity: 0.9,
        stroke: "none",
      }, fills);
      if (sw > 0) {
        svgEl("path", {
          d,
          fill: "none",
          stroke,
          "stroke-width": sw,
          "stroke-linejoin": "round",
          "stroke-linecap": "round",
          opacity: 0.62,
        }, lines);
      }
    },
    wash(d, fill, opacity = 0.22) {
      svgEl("path", { d, fill, opacity, stroke: "none" }, fills);
    },
    paint(d, fill) {
      svgEl("path", {
        d,
        fill: shade(fill, -34),
        opacity: 0.42,
        transform: "translate(2.4 3.1)",
        stroke: "none",
      }, fills);
      svgEl("path", {
        d,
        fill,
        opacity: 0.86,
        stroke: "none",
      }, fills);
      svgEl("path", {
        d,
        fill: shade(fill, 36),
        opacity: 0.22,
        transform: "translate(-2.2 -2.6)",
        stroke: "none",
      }, fills);
    },
    ink(d, sw = 2, opacity = 0.88, color = ink) {
      svgEl("path", {
        d,
        fill: "none",
        stroke: color,
        "stroke-width": sw,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        opacity,
      }, lines);
    },
    dot(cx, cy, r, fill) {
      svgEl("circle", { cx, cy, r, fill, stroke: "none" }, lines);
    },
    top(d, fill, opacity = 1, sw = 1.7) {
      svgEl("path", {
        d,
        fill,
        opacity,
        stroke: ink,
        "stroke-width": sw,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
      }, lines);
    },
  };
}

/** Body parts stay paint. Ink is added once, around the silhouette. */
export function figurePainter(fills, lines, ink) {
  const p = makePainter(fills, lines, ink);
  p.shape = (d, fill) => p.paint(d, fill);
  return p;
}

export function addMotion(g, attrs) {
  svgEl("animateTransform", attrs, g);
}

export function drawLeaf(fills, lines, x, y, seed, sc, color, rot = 0) {
  const ink = palette().ink;
  const gF = svgEl("g", { transform: `translate(${x} ${y}) rotate(${rot}) scale(${sc})` }, fills);
  const gL = svgEl("g", { transform: `translate(${x} ${y}) rotate(${rot}) scale(${sc})` }, lines);
  const p = makePainter(gF, gL, ink);
  const tilt = ((seed % 7) - 3) * 0.6;
  p.shape(
    `M ${tilt} -16 C 11 -12, 15 -1, 7 12 C 3 17, 1 18, 0 18 C -2 17, -7 12, -10 8 C -16 -2, -11 -14, ${tilt} -16 Z`,
    color,
    1.5,
  );
  p.ink(`M 0 -11 Q ${1 + tilt} 2 0 14`, 1.1, 0.4, shade(color, -40));
}

export function drawPigeon(fills, lines, x, y, seed, sc = 1, flip = false) {
  const colors = palette();
  const ink = colors.ink;
  const sx = flip ? -sc : sc;
  const gF = svgEl("g", { transform: `translate(${x} ${y}) scale(${sx} ${sc})` }, fills);
  const gL = svgEl("g", { transform: `translate(${x} ${y}) scale(${sx} ${sc})` }, lines);
  const body = makePainter(gF, gL, ink);
  body.shape(blob(-2, 8, 22, 13, seed, 7), shade(colors.blue, 18), 1.8);
  body.shape(blob(-4, 10, 11, 6.5, seed + 3, 6), shade(colors.blueDeep, 28), 1.4);
  body.shape(`M -16 6 L -30 1 L -27 11 L -15 13 Z`, shade(colors.blue, -8), 1.4);
  const headF = svgEl("g", { class: "pigeon-head" }, gF);
  const headL = svgEl("g", { class: "pigeon-head" }, gL);
  const head = makePainter(headF, headL, ink);
  head.shape(blob(16, -2, 10, 9, seed + 5, 6), shade(colors.blue, 28), 1.7);
  head.dot(20.5, -4, 1.35, ink);
  head.shape(`M 24 -3 L 33 0 L 24 3.2 Z`, colors.ochre, 1.2);
  body.ink("M -2 20 L -5 30", 1.7, 0.85);
  body.ink("M 6 20 L 8 30", 1.7, 0.85);
  body.ink("M -10 30 L -1 29", 1.5, 0.8);
  body.ink("M 3 30 L 12 29", 1.5, 0.8);
  const delay = `${-((seed % 5) * 0.37)}s`;
  headF.style.animationDelay = delay;
  headL.style.animationDelay = delay;
}
