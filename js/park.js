import { svgEl, mulberry32, prefersReducedMotion } from "./util.js";
import { palette, shade } from "./palette.js";
import { blob, makePainter, drawLeaf, drawPigeon } from "./draw.js";

function birdV(x, y, s) {
  return `M ${x} ${y} Q ${x + s} ${y - s * 0.55} ${x + s * 2} ${y + s * 0.15} M ${x + s * 2} ${y + s * 0.15} Q ${x + s * 3.1} ${y - s * 0.7} ${x + s * 4.1} ${y + s * 0.05}`;
}

export function renderPark(layout) {
  const c = palette();
  const { w, h, groundY, hipY, bench } = layout;
  const svg = svgEl("svg", {
    class: "park",
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-label": "A park bench at a quiet local stop, late in the afternoon",
  });
  const wash = svgEl("g", { filter: "url(#bleed)" }, svg);
  const ink = svgEl("g", {}, svg);
  const p = makePainter(wash, ink, c.ink);
  const rng = mulberry32(7);

  svgEl("rect", { width: w, height: h, fill: c.blue }, wash);
  p.wash(blob(w * 0.73, h * 0.13, Math.min(78, w * 0.055), Math.min(70, h * 0.08), 4, 8), c.sun, 0.88);
  p.wash(blob(w * 0.18, groundY - 40, w * 0.42, 90, 5, 7), shade(c.blueDeep, 30), 0.35);
  p.wash(blob(w * 0.72, groundY - 20, w * 0.38, 70, 6, 7), shade(c.sage, 20), 0.28);
  p.ink(birdV(w * 0.58, 120, 7), 1.6, 0.45);
  p.ink(birdV(w * 0.64, 148, 5), 1.4, 0.35);
  p.ink(birdV(w * 0.22, 96, 6), 1.5, 0.3);

  const horizon = groundY - 120;
  svgEl("rect", { x: 0, y: horizon, width: w, height: h - horizon, fill: shade(c.sage, 18) }, wash);
  p.wash(blob(w * 0.5, groundY + 10, w * 0.62, 36, 8, 7), shade(c.ochre, 20), 0.45);

  drawTree(p, c, Math.max(70, bench.x1 - 210), groundY, 1);
  if (w > 1000) drawTree(p, c, Math.min(w - 80, bench.x2 + 230), groundY + 8, 0.72);

  const pathY = groundY - 36;
  p.shape(
    `M ${-20} ${pathY} Q ${w * 0.3} ${pathY - 16} ${w * 0.55} ${pathY + 6} T ${w + 20} ${pathY - 8}
     L ${w + 20} ${pathY + 48} Q ${w * 0.4} ${pathY + 30} -20 ${pathY + 44} Z`,
    shade(c.ochre, 8),
    1.4,
  );

  drawBench(p, c, layout);
  drawSign(p, c, layout);
  if (bench.x1 > 90) drawLamp(p, c, bench.x1 - 78, hipY, groundY);

  const puddleX = Math.min(w - 90, bench.x2 + 110);
  p.shape(blob(puddleX, groundY + 18, 54, 16, 19, 8), c.puddle, 1.5);
  p.wash(blob(puddleX - 6, groundY + 14, 22, 7, 20, 6), c.cream, 0.45);
  p.ink(`M ${puddleX - 30} ${groundY + 16} Q ${puddleX} ${groundY + 10} ${puddleX + 28} ${groundY + 18}`, 1.2, 0.35, c.blueDeep);

  p.wash(blob((bench.x1 + bench.x2) / 2, groundY + 8, (bench.x2 - bench.x1) * 0.42, 12, 21, 6), c.ink, 0.08);

  drawPigeon(wash, ink, bench.x1 + 30, groundY - 8, 31, 1.15, false);
  drawPigeon(wash, ink, puddleX + 36, groundY - 4, 44, 0.95, true);
  for (const delay of ["0s", "1.6s", "3.1s"]) {
    const ring = svgEl("ellipse", {
      cx: puddleX,
      cy: groundY + 16,
      rx: 16,
      ry: 5,
      class: "ripple",
      fill: "none",
      stroke: c.dusk,
      "stroke-width": 1,
      opacity: 0.45,
    }, ink);
    ring.style.animationDelay = delay;
  }
  drawWear(p, c, layout);

  const leafColors = [c.ochre, c.terra, c.leaf, c.ochreDeep];
  for (let i = 0; i < 7; i += 1) {
    const x = 40 + rng() * (w - 80);
    const y = groundY + 6 + rng() * 28;
    drawLeaf(wash, ink, x, y, 80 + i, 0.7 + rng() * 0.5, leafColors[i % leafColors.length], rng() * 80 - 40);
  }

  for (let i = 0; i < 5; i += 1) {
    const g = svgEl("g", { class: "drifter" }, svg);
    const x = (0.08 + i * 0.18) * w;
    if (prefersReducedMotion()) {
      g.setAttribute("transform", `translate(${x} ${150 + i * 60}) rotate(${i * 9})`);
      g.classList.add("still");
    } else {
      g.style.setProperty("--x", `${x}px`);
      g.style.animationDuration = `${18 + i * 3}s`;
      g.style.animationDelay = `${-i * 4.2}s`;
    }
    const innerF = svgEl("g", {}, g);
    const innerL = svgEl("g", {}, g);
    drawLeaf(innerF, innerL, 0, 0, 100 + i, 0.85, leafColors[i % leafColors.length], 0);
  }

  const caption = svgEl("text", {
    x: w - 28,
    y: h - 18,
    "text-anchor": "end",
    class: "sign-word signature",
  }, ink);
  caption.textContent = "bench wait";
  return svg;
}

function drawTree(p, c, x, ground, sc) {
  const trunkTop = ground - 210 * sc;
  p.shape(
    `M ${x - 14 * sc} ${trunkTop}
     Q ${x - 22 * sc} ${ground - 40} ${x - 18 * sc} ${ground}
     L ${x + 16 * sc} ${ground + 2}
     Q ${x + 10 * sc} ${ground - 80} ${x + 8 * sc} ${trunkTop + 20}
     Z`,
    c.bark,
    2,
  );
  const crowns = [
    [0, -268, 92, 70, c.sageDeep],
    [-36, -246, 70, 58, c.sage],
    [40, -240, 74, 60, c.leaf],
  ];
  crowns.forEach((crown, i) => {
    p.shape(blob(x + crown[0] * sc, ground + crown[1] * sc, crown[2] * sc, crown[3] * sc, 200 + i + Math.round(x), 7), crown[4], 1.7);
  });
  p.ink(
    `M ${x - 30 * sc} ${trunkTop + 10} Q ${x - 70 * sc} ${trunkTop - 20} ${x - 110 * sc} ${trunkTop + 16}`,
    3 * sc,
    0.55,
    c.barkDeep,
  );
}

function drawBench(p, c, layout) {
  const { bench, hipY, groundY } = layout;
  const x1 = bench.x1;
  const x2 = bench.x2;
  const seatY = hipY - 4;
  const leg = (x, lean) => {
    p.shape(
      `M ${x} ${seatY + 6} L ${x + lean} ${groundY + 6} L ${x + lean + 14} ${groundY + 8} L ${x + 16} ${seatY + 8} Z`,
      c.ink,
      1.8,
    );
  };
  leg(x1 + 28, -10);
  leg(x2 - 48, 8);
  p.ink(
    `M ${x1 + 40} ${groundY - 28} Q ${(x1 + x2) / 2} ${groundY - 16} ${x2 - 36} ${groundY - 30}`,
    3.4,
    0.75,
  );
  for (let i = 0; i < 3; i += 1) {
    const y = seatY + i * 8;
    const color = i === 1 ? c.ochre : c.bark;
    p.shape(
      `M ${x1 + 6} ${y} Q ${(x1 + x2) / 2} ${y - 3} ${x2 - 4} ${y + 1}
       L ${x2 - 6} ${y + 9} Q ${(x1 + x2) / 2} ${y + 6} ${x1 + 8} ${y + 8} Z`,
      color,
      1.5,
    );
    p.ink(
      `M ${x1 + 24} ${y + 4} Q ${(x1 + x2) / 2} ${y + 2} ${x2 - 28} ${y + 5}`,
      1,
      0.25,
      c.barkDeep,
    );
  }
  for (let i = 0; i < 2; i += 1) {
    const y = seatY - 62 + i * 18;
    p.shape(
      `M ${x1 + 16} ${y} Q ${(x1 + x2) / 2} ${y - 4} ${x2 - 16} ${y + 2}
       L ${x2 - 18} ${y + 15} Q ${(x1 + x2) / 2} ${y + 11} ${x1 + 18} ${y + 13} Z`,
      i ? c.ochreDeep : c.bark,
      1.5,
    );
  }
  p.shape(`M ${x1 + 18} ${seatY - 66} L ${x1 + 30} ${seatY - 64} L ${x1 + 26} ${seatY + 10} L ${x1 + 14} ${seatY + 8} Z`, c.ink, 1.6);
  p.shape(`M ${x2 - 32} ${seatY - 68} L ${x2 - 18} ${seatY - 62} L ${x2 - 16} ${seatY + 8} L ${x2 - 30} ${seatY + 10} Z`, c.ink, 1.6);
}

function drawSign(p, c, layout) {
  const { bench, hipY, groundY } = layout;
  const sx = Math.min(layout.w - 70, bench.x2 + 36);
  p.shape(
    `M ${sx} ${hipY - 120} L ${sx + 8} ${hipY - 116} L ${sx + 5} ${groundY + 4} L ${sx - 3} ${groundY + 2} Z`,
    c.barkDeep,
    1.5,
  );
  p.shape(
    `M ${sx - 34} ${hipY - 158} L ${sx + 58} ${hipY - 166} L ${sx + 52} ${hipY - 116} L ${sx - 38} ${hipY - 110} Z`,
    c.paper2,
    1.8,
  );
  const text = svgEl("text", {
    x: sx + 10,
    y: hipY - 128,
    "text-anchor": "middle",
    class: "sign-word",
  }, p.lines);
  text.textContent = "local";
}

function drawWear(p, c, layout) {
  const { bench, hipY, groundY, w } = layout;
  const seatY = hipY + 4;
  p.wash(blob(bench.x1 + 90, seatY, 11, 4, 11, 5), c.paper, 0.95);
  p.wash(blob((bench.x1 + bench.x2) / 2 + 30, seatY + 8, 16, 5, 12, 5), c.paper, 0.8);
  p.ink(`M ${bench.x1 + 130} ${seatY + 2} q 6 -4 14 1 q 4 2 2 0`, 1.15, 0.5);
  p.ink(`M ${bench.x1 - 30} ${groundY + 18} q 24 7 46 -3 q 18 8 34 0`, 1.2, 0.38);
  p.ink(`M ${bench.x2 - 10} ${groundY + 24} q 16 -5 28 3 q 10 4 18 -1`, 1.05, 0.32);
  const cup = bench.x1 - 18;
  p.shape(`M ${cup} ${groundY - 8} l 5 -18 l 9 1 l 3 17 z`, c.paper, 1);
  p.ink(`M ${cup + 1} ${groundY - 22} q 7 2 11 -1`, 1, 0.45);
  p.shape(`M ${bench.x2 + 8} ${groundY - 2} l 18 -5 l 3 12 l -16 5 z`, c.paper, 0.9);
  p.ink(`M ${bench.x2 + 14} ${groundY + 2} l 10 1 M ${bench.x2 + 13} ${groundY + 6} l 7 1`, 0.8, 0.4);
  if (w > 1000) {
    const tx = Math.min(w - 120, bench.x2 + 180);
    p.shape(`M ${tx} ${hipY - 40} l 6 ${groundY - hipY + 36} l 5 -2 l -4 ${hipY - groundY - 30} z`, c.bark, 1.1);
    p.shape(`M ${tx - 36} ${hipY - 168} l 78 -6 l 4 52 l -80 8 z`, c.paper2, 1.1);
    p.ink(`M ${tx - 22} ${hipY - 150} l 48 -2 M ${tx - 20} ${hipY - 136} l 40 1 M ${tx - 18} ${hipY - 122} l 36 -1`, 0.9, 0.4);
    const num = svgEl("text", {
      x: tx + 4,
      y: hipY - 132,
      class: "sign-word",
    }, p.lines);
    num.textContent = "4";
  }
}

function drawLamp(p, c, x, hipY, groundY) {
  p.shape(`M ${x} ${hipY - 150} L ${x + 7} ${hipY - 146} L ${x + 4} ${groundY} L ${x - 3} ${groundY} Z`, c.barkDeep, 1.5);
  p.shape(`M ${x - 16} ${hipY - 168} L ${x + 24} ${hipY - 174} L ${x + 20} ${hipY - 146} L ${x - 14} ${hipY - 142} Z`, c.ink, 1.5);
  p.shape(`M ${x - 8} ${hipY - 164} L ${x + 12} ${hipY - 166} L ${x + 10} ${hipY - 152} L ${x - 6} ${hipY - 150} Z`, c.ochreDeep, 1.2);
}
