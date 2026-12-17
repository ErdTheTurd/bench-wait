/**
 * People, drawn the way an urban sketcher would: a pose built from
 * head-unit landmarks, a loose nib contour, and one to three glazes per
 * area. Seen from behind the bench, as the scene is.
 */

import { mulberry32 } from "./util.js";
import { mix, shade } from "./palette.js";
import { spline, glaze, ink, limb, paperBase, hatch, centroid } from "./brush.js";
import { SHORT_HAIR, LONG_HAIR } from "./people.js";

const INK = 1.2;

const BUILD = {
  slim: { w: 0.86, hip: 0.9, belly: 0, neck: 0, shoulder: 0 },
  average: { w: 1, hip: 1, belly: 0.03, neck: 0, shoulder: 0 },
  soft: { w: 1.12, hip: 1.2, belly: 0.14, neck: 0.01, shoulder: 0.02 },
  // Broader back and a thicker nape — reads more masculine from behind.
  broad: { w: 1.18, hip: 0.96, belly: 0.05, neck: 0.08, shoulder: 0.14 },
};

function rot(p, a, o = [0, 0]) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = p[0] - o[0];
  const y = p[1] - o[1];
  const q = [o[0] + x * c - y * s, o[1] + x * s + y * c];
  if (p[2]) q.push(p[2]);
  return q;
}

function add(p, d) {
  const q = [p[0] + d[0], p[1] + d[1]];
  if (p[2]) q.push(p[2]);
  return q;
}

function mirror(pts) {
  return pts.map((p) => (p[2] ? [-p[0], p[1], p[2]] : [-p[0], p[1]]));
}

/** Turns head-unit drawings into marks on the canvas. */
class Painter {
  constructor(ctx, { ox, oy, unit, sc, seed, colors }) {
    this.ctx = ctx;
    this.ox = ox;
    this.oy = oy;
    this.unit = unit;
    this.sc = sc;
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.c = colors;
  }

  next() {
    this.seed = (this.seed + 7919) >>> 0;
    return this.seed;
  }

  px(p) {
    return [(this.ox + p[0] * this.unit) * this.sc, (this.oy + p[1] * this.unit) * this.sc, p[2]];
  }

  curve(points, closed = true) {
    return spline(points.map((p) => this.px(p)), closed, 1.4 * this.sc);
  }

  /**
   * One painted part: paper knock-out, local glaze, optional cool shadow
   * glaze clipped inside, then a broken contour.
   */
  part(points, o = {}) {
    const pts = this.curve(points, true);
    const r = this.rng;
    const f = (o.form ?? 0.14) * this.unit * this.sc;
    if (o.base !== false) paperBase(this.ctx, pts, this.c.paper);
    if (o.color) {
      glaze(this.ctx, pts, o.color, this.next(), {
        alpha: o.alpha ?? 0.9,
        amp: o.amp ?? 1.2,
        grow: o.grow ?? 1.1 + r() * 0.9,
        dx: o.dx ?? (r() - 0.3) * 2.2,
        dy: o.dy ?? (r() - 0.35) * 1.8,
        edge: o.edge ?? 0.5,
        mottle: o.mottle ?? 0.26,
        grain: o.grain ?? 0.45,
        lift: o.lift === false ? null : [f * 0.75, f * 0.6, o.lift ?? 0.5],
        charge: o.charge === false ? null : o.charge || (r() < 0.55 ? this.c.charges[Math.floor(r() * this.c.charges.length)] : null),
        bloom: o.bloom ?? r() < 0.25,
        scale: this.sc,
      });
    }
    if (o.color && (o.deep ?? (o.form ?? 0.14) >= 0.2)) {
      // pigment that slid down while the wash was wet
      glaze(this.ctx, pts, o.color, this.next(), {
        alpha: 0.45,
        amp: 1.6,
        grow: 0,
        clip: pts,
        cut: [f * 0.3, -f * 2.2],
        edge: 0.4,
        mottle: 0.3,
        grain: 0.4,
        scale: this.sc,
      });
    }
    if (o.color && o.formShadow !== false) {
      glaze(this.ctx, pts, o.formShadow || this.c.cool, this.next(), {
        alpha: o.formAlpha ?? 0.42,
        amp: 1.3,
        grow: 0,
        clip: pts,
        cut: [-f, -f * 0.7],
        edge: 0.65,
        mottle: 0.2,
        grain: 0.3,
        scale: this.sc,
      });
    }
    if (o.shadow) {
      for (const sh of [].concat(o.shadowPts ? [o.shadowPts] : [], o.shadowList || [])) {
        glaze(this.ctx, this.curve(sh, true), o.shadow, this.next(), {
          alpha: o.shadowAlpha ?? 0.5,
          amp: 1.2,
          grow: 0,
          clip: pts,
          edge: 0.7,
          mottle: 0.18,
          grain: 0.3,
          scale: this.sc,
        });
      }
    }
    if (o.ink !== false) {
      if (Array.isArray(o.ink)) {
        for (const line of o.ink) this.line(line, { width: o.inkW, breaks: o.breaks });
      } else {
        ink(this.ctx, pts, this.next(), {
          closed: true,
          width: (o.inkW ?? 1.15) * INK,
          breaks: o.breaks ?? 0.4,
          color: this.c.line,
          scale: this.sc,
          minStroke: 16,
          maxStroke: 60,
          jitter: 1.0,
        });
      }
    }
    return pts;
  }

  line(points, o = {}) {
    const pts = this.curve(points, false);
    ink(this.ctx, pts, this.next(), {
      width: (o.width ?? 1) * INK,
      breaks: o.breaks ?? 0.3,
      color: o.color ?? this.c.line,
      alpha: o.alpha ?? 0.85,
      light: o.light ?? false,
      scale: this.sc,
      minStroke: o.min ?? 14,
      maxStroke: o.max ?? 60,
      jitter: o.jitter ?? 0.5,
      taper: o.taper ?? 0.25,
    });
  }

  /** Faint construction lines left under the ink. */
  pencil(points) {
    this.line(points, { width: 0.45, alpha: 0.32, color: this.c.graphite, breaks: 0.5, jitter: 1.2, taper: 0.1, max: 40 });
  }

  wash(points, color, o = {}) {
    const pts = this.curve(points, true);
    glaze(this.ctx, pts, color, this.next(), {
      alpha: o.alpha ?? 0.4,
      amp: o.amp ?? 2,
      grow: 0,
      edge: o.edge ?? 0.3,
      mottle: 0.3,
      grain: o.grain ?? 0.2,
      clip: o.clip ? this.curve(o.clip, true) : null,
      scale: this.sc,
    });
  }

  hatch(clip, box, o = {}) {
    const a = this.px([box[0], box[1]]);
    const b = this.px([box[2], box[3]]);
    hatch(this.ctx, this.curve(clip, true), this.next(), {
      x0: a[0], y0: a[1], x1: b[0], y1: b[1],
      gap: o.gap ?? 4,
      angle: o.angle ?? -1.0,
      width: o.width ?? 0.7,
      color: this.c.line,
      alpha: o.alpha ?? 0.3,
      scale: this.sc,
    });
  }
}

/* ---------- colour ---------- */

function clothTone(color, colors) {
  const lum = lumOf(color);
  if (lum > 0.82) return mix(mix(colors.paper, colors.rust, 0.22), colors.dusk, 0.2);
  if (lum < 0.22) return mix(color, colors.dusk, 0.28);
  return color;
}

function lumOf(hex) {
  const raw = String(hex).replace("#", "");
  const n = parseInt(raw.slice(0, 6), 16);
  if (Number.isNaN(n)) return 0.5;
  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
}

export function figureColors(base, cfg) {
  const cool = mix(base.dusk, base.ink, 0.3);
  return {
    ...base,
    line: mix(base.ink, base.rust, 0.1),
    graphite: mix(base.ink, base.paper, 0.45),
    charges: [base.rust, base.dusk, base.moss, mix(base.rust, base.paper, 0.4)],
    cool,
    skin: base.skins[cfg.skin],
    skinShadow: mix(base.skins[cfg.skin], base.rust, 0.45),
    hair: base.hairs[cfg.hair],
    top: clothTone(base.cloths[cfg.topColor], base),
    bottom: clothTone(base.cloths[cfg.bottomColor], base),
    hat: clothTone(base.cloths[cfg.hatColor], base),
    scarf: clothTone(base.cloths[cfg.scarfColor], base),
    bag: clothTone(base.cloths[cfg.bagColor], base),
    sleeve: mix(base.paper, base.dusk, 0.2),
    shoe: [base.barkDeep, base.ink, base.blueDeep, base.terraDeep][(cfg.seed + cfg.skin) % 4],
  };
}

/* ---------- poses ---------- */

function sitPose(cfg, idle) {
  const r = mulberry32((cfg.seed * 31 + 7) >>> 0);
  const older = cfg.hair === 4;
  const p = {
    slump: 0.12 + r() * 0.3 + (older ? 0.28 : 0),
    lean: (r() - 0.5) * 0.06,
    turn: (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.35),
    tilt: (r() - 0.5) * 0.12,
    drop: 0,
    hunch: 0,
    arms: ["lap", "lap"],
    prop: null,
    side: cfg.seed % 2 === 0 ? 1 : -1,
  };
  if (idle === "read") {
    if (cfg.seed % 2 === 0) {
      p.arms = ["paper", "paper"];
      p.prop = "paper";
      p.turn = 0.12;
      p.drop = 0.1;
      p.slump *= 0.6;
    } else {
      p.arms = ["phone", "phone"];
      p.prop = "phone";
      p.drop = 0.8;
      p.slump += 0.18;
      p.turn *= 0.5;
    }
  } else if (idle === "doze") {
    p.slump = 0.95;
    p.tilt = (r() < 0.5 ? -1 : 1) * 0.36;
    p.drop = 0.4;
    p.turn *= 0.3;
  } else if (idle === "watch") {
    p.arms = p.side < 0 ? ["plant", "lap"] : ["lap", "plant"];
    p.lean = p.side * 0.08;
    p.turn = -p.side * (0.72 + r() * 0.18);
  } else if (idle === "swing") {
    p.arms = ["plant", "plant"];
    p.hunch = 0.1;
    p.turn *= 0.7;
    p.tilt -= 0.04;
  } else if (cfg.seed % 3 === 0) {
    p.prop = "cup";
  }
  return p;
}

function standPose(cfg, idle) {
  const r = mulberry32((cfg.seed * 17 + 11) >>> 0);
  const p = {
    weight: cfg.seed % 2 === 0 ? 1 : -1,
    turn: (r() < 0.5 ? -1 : 1) * (0.2 + r() * 0.4),
    tilt: (r() - 0.5) * 0.1,
    drop: 0,
    slump: 0.1 + r() * 0.25 + (cfg.hair === 4 ? 0.25 : 0),
    arms: ["pocket", "pocket"],
  };
  if (idle === "read") {
    p.arms = p.weight > 0 ? ["pocket", "phone"] : ["phone", "pocket"];
    p.drop = 0.8;
    p.turn *= 0.4;
  } else if (idle === "watch") {
    const s = r() < 0.5 ? -1 : 1;
    p.turn = s * 0.8;
    p.arms = cfg.seed % 3 === 0 ? (s > 0 ? ["hip", "hang"] : ["hang", "hip"]) : (s > 0 ? ["cup", "pocket"] : ["pocket", "cup"]);
  } else if (cfg.seed % 3 === 1) {
    p.arms = p.weight > 0 ? ["hang", "pocket"] : ["pocket", "hang"];
  }
  return p;
}

/* ---------- head, hair, hats ---------- */

function headOutline(turn) {
  const a = Math.abs(turn);
  const s = Math.sign(turn) || 1;
  const right = [
    [0.25, -0.48], [0.37, -0.32], [0.4, -0.1], [0.37, 0.08], [0.3, 0.21], [0.22, 0.31], [0.17, 0.48],
  ];
  const face = [
    [0.25, -0.48], [0.38, -0.32], [0.42 + 0.03 * a, -0.1],
    [0.43 + 0.08 * a, 0.08], [0.39 + 0.1 * a, 0.27], [0.3 + 0.12 * a, 0.42], [0.16 + 0.1 * a, 0.53],
  ];
  const back = right.map((p) => [p[0] * (1 - 0.06 * a), p[1]]);
  const sideR = s > 0 ? face : back;
  const sideL = (s > 0 ? back : face).map((p) => [-p[0], p[1]]);
  return [[0, -0.53], ...sideR, ...sideL.reverse()];
}

function hairShape(style, rng) {
  const j = () => (rng() - 0.5) * 0.04;
  // Buzz: a thin shell clinging to the skull — ears and nape stay open.
  if (style === "buzz") {
    return [
      [0, -0.54], [0.22, -0.5], [0.36, -0.34], [0.39, -0.12], [0.37, 0.06], [0.3, 0.14, "c"],
      [0.18, 0.18 + j()], [0.04, 0.2], [-0.1, 0.19 + j()], [-0.22, 0.15], [-0.3, 0.08, "c"],
      [-0.37, 0.02], [-0.39, -0.14], [-0.36, -0.34], [-0.22, -0.5],
    ];
  }
  // Fade: length on top, sides cut tight so the skull and ears read.
  if (style === "fade") {
    return [
      [0.02, -0.64], [0.24, -0.58], [0.38, -0.4], [0.4, -0.16], [0.34, 0.02], [0.24, 0.08, "c"],
      [0.12, 0.12], [0.0, 0.14], [-0.12, 0.12], [-0.22, 0.06], [-0.28, -0.02, "c"],
      [-0.34, -0.1], [-0.38, -0.28], [-0.34, -0.48], [-0.18, -0.6],
    ];
  }
  // Side part: clear part line, short all around, no collar hang.
  if (style === "part") {
    return [
      [0.1, -0.6], [0.3, -0.56], [0.42, -0.38], [0.43, -0.12], [0.38, 0.08], [0.28, 0.14, "c"],
      [0.14, 0.18], [0.0, 0.2], [-0.14, 0.17], [-0.26, 0.1], [-0.32, 0.02, "c"],
      [-0.38, -0.08], [-0.4, -0.26], [-0.34, -0.46], [-0.14, -0.56], [0.0, -0.52],
    ];
  }
  // Messy: short, uneven crown — tufts stay above the collar.
  if (style === "messy") {
    return [
      [-0.06, -0.62], [0.12, -0.66 + j()], [0.28, -0.58], [0.4, -0.4], [0.44, -0.14],
      [0.4, 0.06], [0.3, 0.14, "c"], [0.16, 0.18 + j()], [0.02, 0.2], [-0.12, 0.18],
      [-0.26, 0.12], [-0.34, 0.02, "c"], [-0.4, -0.12], [-0.42, -0.32], [-0.34, -0.5],
      [-0.18, -0.6],
    ];
  }
  // Short coils: tight curls, skull-sized — not the long curls halo.
  if (style === "coils") {
    const pts = [];
    const ph = rng() * 6;
    let a = -Math.PI / 2;
    while (a < Math.PI * 1.5 - 0.2) {
      const step = 0.22 + rng() * 0.28;
      const wob = 1 + 0.05 * Math.sin(2.4 * a + ph);
      const ry = Math.sin(a) > 0.15 ? 0.34 : 0.48;
      const rx = 0.46 * wob;
      pts.push([Math.cos(a) * rx, -0.08 + Math.sin(a) * ry * wob]);
      const mid = a + step / 2;
      const puff = 1.04 + rng() * 0.08;
      pts.push([Math.cos(mid) * rx * puff, -0.08 + Math.sin(mid) * ry * wob * puff]);
      a += step;
    }
    return pts;
  }
  // Balding: open crown, a thicker horseshoe at the temples and nape.
  if (style === "ring") {
    return [
      [0.32, -0.28], [0.4, -0.18], [0.46, -0.02], [0.48, 0.14], [0.42, 0.28], [0.28, 0.36],
      [0.12, 0.4], [-0.06, 0.4], [-0.22, 0.36], [-0.36, 0.26], [-0.44, 0.1], [-0.46, -0.06],
      [-0.4, -0.22], [-0.32, -0.3], [-0.24, -0.16], [-0.12, -0.02], [0.04, 0.04], [0.18, -0.02],
      [0.28, -0.14],
    ];
  }
  // Crop: short all over, sits above the collar, ears clear.
  if (style === "crop") {
    return [
      [0, -0.56], [0.26, -0.52], [0.4, -0.34], [0.42, -0.1], [0.38, 0.08], [0.28, 0.14, "c"],
      [0.16, 0.2], [0.04, 0.22], [-0.1, 0.21], [-0.22, 0.16], [-0.3, 0.08, "c"],
      [-0.38, 0.02], [-0.42, -0.14], [-0.4, -0.34], [-0.26, -0.52],
    ];
  }
  if (style === "side") {
    return [
      [0.06, -0.6], [0.32, -0.56], [0.46, -0.38], [0.45, -0.1], [0.38, 0.1], [0.28, 0.16, "c"],
      [0.14, 0.22], [0.0, 0.24], [-0.14, 0.2], [-0.26, 0.12], [-0.32, 0.02, "c"],
      [-0.4, -0.06], [-0.42, -0.24], [-0.36, -0.44], [-0.16, -0.56],
    ];
  }
  if (style === "bob") {
    return [
      [0.02, -0.6], [0.24, -0.56], [0.4, -0.43], [0.49, -0.2], [0.5, 0.06], [0.52, 0.3], [0.58, 0.47],
      [0.5, 0.52, "c"], [0.4, 0.47], [0.3, 0.53 + j()], [0.16, 0.5], [0.04, 0.55 + j()], [-0.1, 0.5],
      [-0.24, 0.54], [-0.38, 0.48], [-0.5, 0.53, "c"], [-0.56, 0.45], [-0.5, 0.28], [-0.49, 0.04],
      [-0.47, -0.22], [-0.38, -0.44], [-0.2, -0.57],
    ];
  }
  if (style === "waves") {
    return [
      [0, -0.58], [0.32, -0.5], [0.47, -0.26], [0.51, 0.08], [0.57, 0.4], [0.65, 0.72], [0.62, 0.98],
      [0.5, 1.1 + j()], [0.3, 1.13 + j()], [0.16, 1.06], [-0.02, 1.1 + j()], [-0.26, 1.15 + j()],
      [-0.42, 1.08], [-0.56, 1.02], [-0.64, 0.82], [-0.64, 0.6], [-0.56, 0.32],
      [-0.5, 0.04], [-0.46, -0.27], [-0.31, -0.51],
    ];
  }
  if (style === "curls") {
    const pts = [];
    const ph = rng() * 6;
    let a = -Math.PI / 2;
    while (a < Math.PI * 1.5 - 0.15) {
      const step = 0.18 + rng() * 0.32;
      const wob = 1 + 0.07 * Math.sin(2 * a + ph) + 0.05 * Math.sin(3 * a + ph * 2);
      const ry = Math.sin(a) > 0.25 ? 0.56 : 0.64;
      const rx = 0.62 * wob;
      pts.push([Math.cos(a) * rx, -0.12 + Math.sin(a) * ry * wob]);
      const mid = a + step / 2;
      const puff = 1.02 + rng() * 0.09;
      pts.push([Math.cos(mid) * rx * puff, -0.12 + Math.sin(mid) * ry * wob * puff]);
      a += step;
    }
    return pts;
  }
  if (style === "bun") {
    return [
      [0, -0.55], [0.27, -0.5], [0.41, -0.32], [0.43, -0.08], [0.4, 0.08], [0.32, 0.12, "c"],
      [0.25, 0.2], [0.13, 0.25], [0, 0.27], [-0.13, 0.25], [-0.25, 0.2], [-0.32, 0.12, "c"],
      [-0.4, 0.08], [-0.43, -0.08], [-0.41, -0.32], [-0.27, -0.5],
    ];
  }
  // bare / bald fringe at the nape
  return [
    [0.41, -0.06], [0.38, 0.14], [0.27, 0.27], [0.1, 0.32], [-0.1, 0.32], [-0.27, 0.27], [-0.38, 0.14],
    [-0.41, -0.06], [-0.33, 0.06], [-0.12, 0.14], [0.12, 0.14], [0.33, 0.06],
  ];
}

function hairStrands(style, rng) {
  const out = [];
  const whorl = [0.06, -0.3];
  if (style === "bald" || style === "buzz" || style === "ring") return out;
  if (style === "curls" || style === "coils") {
    const count = style === "coils" ? 12 : 16;
    const reach = style === "coils" ? 0.32 : 0.44;
    for (let i = 0; i < count; i += 1) {
      const a = rng() * Math.PI * 2;
      const rr = 0.1 + rng() * reach;
      const cx = Math.cos(a) * rr;
      const cy = -0.12 + Math.sin(a) * rr * (style === "coils" ? 0.75 : 0.9);
      const s = (style === "coils" ? 0.03 : 0.04) + rng() * 0.04;
      const o = rng() * Math.PI * 2;
      const arc = [];
      for (let k = 0; k < 4; k += 1) {
        const t = o + k * (0.9 + rng() * 0.3);
        arc.push([cx + Math.cos(t) * s * (1 - k * 0.12), cy + Math.sin(t) * s * (1 - k * 0.12)]);
      }
      out.push(arc);
    }
    return out;
  }
  if (style === "messy") {
    for (let i = 0; i < 8; i += 1) {
      const a = -Math.PI * 0.85 + (i / 7) * Math.PI * 0.75 + (rng() - 0.5) * 0.25;
      const len = 0.16 + rng() * 0.14;
      const sx = Math.cos(a) * 0.1;
      const sy = -0.28 + Math.sin(a) * 0.06;
      out.push([
        [sx, sy],
        [sx + Math.cos(a) * len * 0.45 + (rng() - 0.5) * 0.06, sy + Math.sin(a) * 0.05 + len * 0.35],
        [sx + Math.cos(a) * len * 0.7 + (rng() - 0.5) * 0.08, sy + len * 0.7 + (rng() - 0.5) * 0.04],
      ]);
    }
    return out;
  }
  if (style === "part") {
    out.push([[0.08, -0.52], [0.1, -0.3], [0.09, -0.08]]);
    for (let i = 0; i < 5; i += 1) {
      const x0 = -0.22 + i * 0.12;
      out.push([[x0, -0.4], [x0 + 0.04, -0.22], [x0 + 0.02, -0.05 + rng() * 0.04]]);
    }
    return out;
  }
  const short = SHORT_HAIR.has(style);
  const n = style === "waves" ? 9 : style === "bob" ? 7 : short ? 5 : 6;
  for (let i = 0; i < n; i += 1) {
    const a = -Math.PI * 0.95 + (i / (n - 1)) * Math.PI * 0.9 + (rng() - 0.5) * 0.2;
    const dir = [Math.cos(a), Math.sin(a)];
    let len = 0.32 + rng() * 0.12;
    if (style === "waves") len = 0.7 + rng() * 0.5;
    else if (style === "bob") len = 0.5 + rng() * 0.25;
    else if (style === "fade" || style === "crop") len = 0.18 + rng() * 0.1;
    else if (short) len = 0.2 + rng() * 0.1;
    const start = [whorl[0] + dir[0] * 0.08, whorl[1] + dir[1] * 0.08];
    const pts = [start];
    for (let k = 1; k <= 3; k += 1) {
      const t = k / 3;
      let x = whorl[0] + dir[0] * (0.08 + t * (short ? 0.22 : 0.4));
      let y = whorl[1] + dir[1] * 0.1 + t * len;
      if (style === "waves") x += Math.sin(t * 5 + i) * 0.05;
      x += Math.sign(dir[0] || 1) * t * (short ? 0.06 : 0.12);
      pts.push([x, y]);
    }
    out.push(pts);
  }
  return out;
}

function paintHead(P, cfg, H) {
  const { c } = P;
  const rng = mulberry32((cfg.seed * 13 + 5) >>> 0);
  const t = H.turn;
  const a = Math.abs(t);
  const s = Math.sign(t) || 1;
  const T = (pts) => pts.map((p) => add(rot([p[0] * H.size, p[1] * H.size, p[2]], H.tilt), H.center));
  const style = cfg.hairStyle;
  const short = SHORT_HAIR.has(style);
  const hasEars = short || style === "bun" || cfg.hat === "beanie";

  if (hasEars && cfg.hat !== "beanie") {
    for (const side of [-1, 1]) {
      if (side === s && a > 0.35) continue;
      const out = side === -s ? 0.03 * a : 0;
      const ear = [[0.34, -0.12], [0.44 + out, -0.14], [0.5 + out, -0.01], [0.47 + out, 0.12], [0.36, 0.16]]
        .map((p) => [p[0] * side, p[1]]);
      P.part(T(ear), {
        color: c.skin,
        alpha: 0.75,
        shadow: c.skinShadow,
        shadowPts: T(ear.map((p) => [p[0] * 0.98, p[1] + 0.03])),
        shadowAlpha: 0.35,
        inkW: 0.9,
        breaks: 0.2,
      });
      P.line(T([[0.42 * side, -0.05], [0.44 * side, 0.02], [0.41 * side, 0.08]]), { width: 0.6, alpha: 0.5 });
    }
  }

  const head = headOutline(t);
  P.part(T(head), {
    color: c.skin,
    alpha: 0.72,
    shadow: c.skinShadow,
    shadowPts: T([[0.05, -0.2], [0.5, -0.3], [0.6, 0.6], [-0.1, 0.6], [0.1, 0.2]]),
    shadowAlpha: 0.35,
    inkW: 1.05,
  });

  if (a > 0.55 && !LONG_HAIR.has(style)) {
    P.line(T([[s * (0.36 + 0.05 * a), -0.04], [s * (0.43 + 0.05 * a), -0.06]]), { width: 0.8, alpha: 0.7 });
    P.line(T([[s * (0.4 + 0.06 * a), 0.0], [s * (0.47 + 0.06 * a), 0.03]]), { width: 0.6, alpha: 0.6 });
  }

  const hair = hairShape(style, rng);
  if (style === "bald") {
    P.part(T(hair), { color: c.hair, alpha: 0.4, base: false, inkW: 0.5, breaks: 0.6, edge: 0.3 });
    P.wash(T([[-0.2, -0.4], [0.05, -0.46], [0.08, -0.32], [-0.18, -0.28]]), c.skinShadow, { alpha: 0.18 });
  } else if (style === "ring") {
    // Open crown with a thicker horseshoe of hair — classic balding from behind.
    P.wash(T([[-0.22, -0.42], [0.06, -0.48], [0.1, -0.28], [-0.2, -0.24]]), c.skinShadow, { alpha: 0.22 });
    P.part(T(hair), {
      color: c.hair,
      alpha: 0.86,
      shadow: c.cool,
      shadowPts: T([[-0.5, 0.0], [0.5, 0.0], [0.55, 0.4], [-0.55, 0.4]]),
      shadowAlpha: 0.4,
      inkW: 1.0,
      breaks: 0.5,
    });
    P.line(T([[-0.3, -0.2], [-0.18, -0.05], [0.02, 0.02], [0.2, -0.06], [0.32, -0.18]]), {
      width: 0.7, alpha: 0.55, breaks: 0.35,
    });
  } else if (style === "buzz") {
    const pts = T(hair);
    P.part(pts, {
      color: c.hair,
      alpha: 0.55,
      base: false,
      shadow: c.cool,
      shadowPts: T([[-0.4, -0.1], [0.4, -0.12], [0.35, 0.2], [-0.35, 0.2]]),
      shadowAlpha: 0.28,
      inkW: 0.75,
      breaks: 0.55,
      edge: 0.35,
    });
    // Soft grain suggesting clipped stubble on the crown.
    for (let i = 0; i < 7; i += 1) {
      const x = -0.22 + i * 0.07 + (rng() - 0.5) * 0.02;
      P.line(T([[x, -0.36], [x + 0.01, -0.18]]), { width: 0.35, alpha: 0.28, breaks: 0 });
    }
  } else {
    const pts = T(hair);
    P.part(pts, {
      color: c.hair,
      alpha: short ? 0.82 : 0.88,
      shadow: c.cool,
      shadowPts: T(short
        ? [[-0.55, -0.05], [0.0, 0.02], [0.55, -0.08], [0.5, 0.35], [-0.5, 0.35]]
        : [[-0.7, 0.05], [0.0, 0.12], [0.7, -0.05], [0.8, 1.3], [-0.8, 1.3]]),
      shadowAlpha: 0.45,
      inkW: short ? 1.0 : 1.1,
      breaks: 0.45,
    });
    for (const st of hairStrands(style, rng)) {
      P.line(T(st), { width: short ? 0.55 : 0.65, alpha: 0.55, breaks: 0.4 });
    }
    if (style === "bun") {
      const bun = [];
      for (let i = 0; i < 9; i += 1) {
        const ang = (i / 9) * Math.PI * 2;
        const rr = 0.2 * (0.85 + rng() * 0.3);
        bun.push([0.03 + Math.cos(ang) * rr * 1.15, -0.5 + Math.sin(ang) * rr * 0.9]);
      }
      P.part(T(bun), {
        color: c.hair,
        alpha: 0.9,
        inkW: 1.1,
      });
      P.line(T([[-0.08, -0.52], [0.02, -0.58], [0.13, -0.5]]), { width: 0.6, alpha: 0.6 });
    }
    if (style === "part") {
      P.line(T([[0.08, -0.55], [0.1, -0.28], [0.09, 0.02]]), { width: 0.85, alpha: 0.65, breaks: 0.2 });
    }
  }

  if (cfg.glasses !== "none" && hasEars) {
    const gw = cfg.glasses === "sun" ? 1.3 : 0.8;
    for (const side of [-1, 1]) {
      if (side === s && a > 0.35) continue;
      P.line(T([[side * 0.34, -0.07], [side * 0.43, -0.08], [side * 0.5, -0.06]]), { width: gw, alpha: 0.9, breaks: 0 });
    }
  }

  paintHat(P, cfg, T, rng, T(head));
}

function paintHat(P, cfg, T, rng, headPts) {
  const { c } = P;
  const hat = cfg.hat;
  if (hat === "none") return;
  const shadowLow = T([[-0.9, -0.2], [0.9, -0.25], [0.9, 0.3], [-0.9, 0.3]]);
  if (hat === "cap") {
    const crown = [
      [-0.45, 0.02, "c"], [-0.47, -0.24], [-0.34, -0.5], [0, -0.61], [0.34, -0.5], [0.47, -0.24],
      [0.45, 0.02, "c"], [0.25, 0.0], [0, 0.03], [-0.25, 0.0],
    ];
    P.part(T(crown), {
      color: c.hat,
      shadow: c.cool,
      shadowPts: T([[0.1, -0.7], [0.7, -0.6], [0.7, 0.2], [0.05, 0.2]]),
      shadowAlpha: 0.4,
    });
    // Short hair peeking under the back of the cap.
    P.part(T([[-0.16, 0.02, "c"], [-0.12, -0.12], [0, -0.16], [0.12, -0.12], [0.16, 0.02, "c"]]), {
      color: c.hair,
      alpha: 0.85,
      inkW: 0.8,
    });
    P.line(T([[-0.12, -0.08], [0, -0.1], [0.12, -0.08]]), { width: 0.9 });
    P.line(T([[0, -0.6], [0.02, -0.3], [0, -0.19]]), { width: 0.6, alpha: 0.5 });
    P.line(T([[-0.1, -0.6], [-0.28, -0.35], [-0.32, -0.05]]), { width: 0.55, alpha: 0.4 });
  } else if (hat === "beanie") {
    const body = [
      [-0.47, 0.1, "c"], [-0.49, -0.16], [-0.42, -0.42], [-0.18, -0.6], [0.12, -0.66], [0.4, -0.62],
      [0.56, -0.5], [0.52, -0.36], [0.47, -0.14], [0.47, 0.1, "c"], [0, 0.14],
    ];
    P.part(T(body), { color: c.hat, form: 0.14 });
    P.line(T([[0.1, -0.62], [0.3, -0.5], [0.46, -0.44]]), { width: 0.6, alpha: 0.5 });
    P.part(T([[-0.47, -0.08, "c"], [0, -0.12], [0.47, -0.08, "c"], [0.46, 0.13, "c"], [0, 0.16], [-0.46, 0.13, "c"]]), {
      color: shade(c.hat, -12),
      alpha: 0.7,
      inkW: 0.9,
    });
    for (let i = -4; i <= 4; i += 1) {
      const x = i * 0.1 + (rng() - 0.5) * 0.02;
      P.line(T([[x, -0.07], [x * 1.02, 0.12]]), { width: 0.5, alpha: 0.35, breaks: 0 });
    }
    // A little short hair at the nape under the cuff.
    P.part(T([[-0.18, 0.12, "c"], [-0.1, 0.2], [0, 0.22], [0.1, 0.2], [0.18, 0.12, "c"]]), {
      color: c.hair,
      alpha: 0.7,
      base: false,
      inkW: 0.55,
      breaks: 0.4,
    });
  } else if (hat === "brim") {
    const crown = [[-0.36, -0.18], [-0.35, -0.48], [-0.12, -0.62], [0.14, -0.6], [0.35, -0.48], [0.37, -0.18]];
    P.part(T(crown), {
      color: c.hat,
      shadow: c.cool,
      shadowPts: T([[0.1, -0.7], [0.6, -0.6], [0.6, 0], [0.1, 0]]),
      shadowAlpha: 0.35,
    });
    P.part(T([[-0.36, -0.3], [0, -0.34], [0.37, -0.3], [0.37, -0.2], [0, -0.23], [-0.36, -0.2]]), {
      color: shade(c.hat, -40),
      alpha: 0.7,
      inkW: 0.7,
    });
    P.wash(T([[-0.55, -0.05], [0, -0.02], [0.56, -0.06], [0.5, 0.36], [0.05, 0.46], [-0.46, 0.32]]), shade(c.cool, -25), { alpha: 0.6, edge: 0.5, clip: headPts });
    const brim = [[-0.86, -0.13], [-0.52, -0.25], [0, -0.28], [0.52, -0.25], [0.88, -0.12], [0.55, 0.02], [0, 0.06], [-0.55, 0.01]];
    P.part(T(brim), {
      color: c.hat,
      shadow: c.cool,
      shadowPts: shadowLow.map((p) => p),
      shadowAlpha: 0.25,
    });
  } else if (hat === "beret") {
    const beret = [
      [-0.5, -0.2], [-0.52, -0.42], [-0.3, -0.62], [0.05, -0.7], [0.42, -0.64], [0.7, -0.46], [0.78, -0.3],
      [0.66, -0.2], [0.4, -0.24], [0.1, -0.2], [-0.2, -0.16],
    ];
    P.part(T(beret), { color: c.hat, form: 0.12 });
    P.line(T([[-0.46, -0.24], [-0.1, -0.22], [0.3, -0.26], [0.6, -0.24]]), { width: 0.6, alpha: 0.5 });
    P.line(T([[0.0, -0.62], [0.03, -0.69]]), { width: 1.3, breaks: 0 });
  }
}

/* ---------- clothing pieces ---------- */

function collar(P, cfg, nk, nw) {
  const { c } = P;
  const y = nk[1];
  const x = nk[0];
  if (cfg.top === "coat") {
    P.part([[x - nw - 0.12, y + 0.08], [x - nw - 0.06, y - 0.2], [x, y - 0.24], [x + nw + 0.06, y - 0.2], [x + nw + 0.12, y + 0.08], [x, y + 0.12]], {
      color: shade(c.top, -6),
      shadow: c.cool,
      shadowPts: [[x - 0.6, y], [x + 0.6, y], [x + 0.6, y + 0.3], [x - 0.6, y + 0.3]],
      shadowAlpha: 0.35,
      inkW: 1.1,
    });
  } else if (cfg.top === "jacket" || cfg.top === "shirt" || cfg.top === "vest") {
    const col = cfg.top === "jacket" ? shade(c.top, -8) : cfg.top === "vest" ? c.sleeve : c.top;
    P.part([[x - nw - 0.12, y + 0.12], [x - nw - 0.02, y - 0.1], [x, y - 0.12], [x + nw + 0.02, y - 0.1], [x + nw + 0.12, y + 0.12], [x, y + 0.15]], {
      color: col,
      shadow: c.cool,
      shadowPts: [[x - 0.6, y + 0.02], [x + 0.6, y + 0.02], [x + 0.6, y + 0.3], [x - 0.6, y + 0.3]],
      shadowAlpha: 0.3,
      inkW: 1,
    });
  } else if (cfg.top === "sweater") {
    P.part([[x - nw - 0.05, y + 0.03], [x, y - 0.04], [x + nw + 0.05, y + 0.03], [x + nw + 0.03, y + 0.11], [x, y + 0.06], [x - nw - 0.03, y + 0.11]], {
      color: shade(c.top, -10),
      inkW: 0.9,
    });
    for (let i = -3; i <= 3; i += 1) P.line([[x + i * 0.07, y + 0.0], [x + i * 0.075, y + 0.08]], { width: 0.45, alpha: 0.35, breaks: 0 });
  }
}

function scarf(P, cfg, nk, nw, side) {
  const { c } = P;
  if (cfg.scarf === "none") return;
  const x = nk[0];
  const y = nk[1];
  if (cfg.scarf === "loose") {
    P.part(limb([[x + side * 0.12, y + 0.02], [x + side * 0.2, y + 0.45], [x + side * 0.24, y + 0.95]], [0.28, 0.26, 0.24]), {
      color: c.scarf,
      shadow: c.cool,
      shadowPts: [[x + side * 0.22, y], [x + side * 0.5, y], [x + side * 0.5, y + 1.2], [x + side * 0.25, y + 1.2]],
      shadowAlpha: 0.35,
    });
    for (let i = 0; i < 5; i += 1) {
      const fx = x + side * 0.24 + (i - 2) * 0.045;
      P.line([[fx, y + 1.03], [fx + 0.01, y + 1.1]], { width: 0.6, alpha: 0.6, breaks: 0 });
    }
  }
  const thick = cfg.scarf === "wrap" ? 1 : 0.65;
  const band = [
    [x - nw - 0.2 * thick, y + 0.1], [x - nw - 0.1, y - 0.12 * thick], [x, y - 0.2 * thick], [x + nw + 0.1, y - 0.13 * thick],
    [x + nw + 0.2 * thick, y + 0.1], [x + 0.1, y + 0.2 * thick], [x - 0.12, y + 0.19 * thick],
  ];
  P.part(band, {
    color: c.scarf,
    shadow: c.cool,
    shadowPts: [[x + 0.05, y - 0.3], [x + 0.7, y - 0.3], [x + 0.7, y + 0.4], [x - 0.6, y + 0.4], [x - 0.6, y + 0.1], [x + 0.05, y + 0.05]],
    shadowAlpha: 0.4,
  });
  P.line([[x - nw - 0.08, y + 0.02], [x - 0.05, y + 0.06], [x + nw + 0.06, y - 0.02]], { width: 0.6, alpha: 0.5 });
  if (cfg.scarf === "wrap") P.line([[x - 0.1, y - 0.12], [x + 0.08, y - 0.04], [x + 0.2, y + 0.1]], { width: 0.55, alpha: 0.45 });
}

function hand(P, w, dir, skin, o = {}) {
  const [x, y] = w;
  const d = dir;
  const pts = o.flat
    ? [[x - 0.02 * d, y - 0.12], [x + 0.12 * d, y - 0.1], [x + 0.24 * d, y - 0.02], [x + 0.26 * d, y + 0.03, "c"], [x + 0.06 * d, y + 0.04], [x - 0.07 * d, y + 0.02]]
    : [[x - 0.09, y - 0.06], [x + 0.08, y - 0.07], [x + 0.11, y + 0.06], [x + 0.08 * d, y + 0.2], [x - 0.02, y + 0.22], [x - 0.1, y + 0.1]];
  P.part(pts, { color: skin, alpha: 0.72, shadow: P.c.skinShadow, shadowPts: pts.map((p) => [p[0] + 0.04 * d, p[1] + 0.05]), shadowAlpha: 0.3, inkW: 0.9, breaks: 0.25 });
  if (o.flat) {
    P.line([[x + 0.1 * d, y - 0.04], [x + 0.2 * d, y + 0.0]], { width: 0.5, alpha: 0.5 });
  } else {
    P.line([[x - 0.02, y + 0.06], [x + 0.03 * d, y + 0.16]], { width: 0.5, alpha: 0.5 });
  }
}

/** A loose oval the head was first blocked in with, not quite where the head ended up. */
function headArc(center, r) {
  const pts = [];
  const start = -0.4 + r() * 0.6;
  const ox = (r() - 0.5) * 0.08;
  const oy = (r() - 0.5) * 0.08;
  for (let i = 0; i <= 8; i += 1) {
    const a = start + (i / 8) * Math.PI * 1.3;
    pts.push([center[0] + ox + Math.cos(a) * 0.44, center[1] + oy + Math.sin(a) * 0.55]);
  }
  return pts;
}

/* ---------- seated ---------- */

/** One side of a seated back, top to bottom. The arm is part of the mass unless it reaches away. */
function sitSide(s, g, mode) {
  const { nw, sh, neckY, wh, hh, hem, elbowY, B } = g;
  const shY = g.shY + (s < 0 ? g.tiltL : g.tiltR);
  const top = [
    [s * nw, neckY],
    [s * (nw + 0.1), neckY + 0.13],
    [s * (sh - 0.3), shY - 0.07],
    [s * (sh - 0.06), shY],
  ];
  const bottom = [
    [s * (hh + 0.02), -0.62],
    [s * (hh + 0.14), -0.22],
    [s * (hh + 0.13), 0, "c"],
  ];
  if (mode === "lap" || mode === "phone") {
    const eo = mode === "phone" ? 0.16 : 0.03 * B.w;
    const ey = mode === "phone" ? -1.25 : elbowY;
    return [
      ...top,
      [s * (sh + 0.08), shY + 0.14],
      [s * (sh + 0.13), shY + 0.42],
      [s * (sh + 0.12 + eo * 0.6), (shY + ey) / 2 + 0.15],
      [s * (sh + 0.15 + eo), ey - 0.1],
      [s * (sh + 0.08 + eo), ey + 0.07, "c"],
      ...bottom.map((p, i) => (i === 0 ? [p[0], Math.max(ey + 0.35, p[1])] : p)),
    ];
  }
  return [
    ...top,
    [s * (sh - 0.0), shY + 0.12],
    [s * (sh - 0.08), shY + 0.62],
    [s * wh, -1.05],
    [s * (hh + 0.08), -0.36],
    [s * (hh + 0.06), hem, "c"],
  ];
}

export function paintSitting(ctx, cfg, idle, colors, frame) {
  const P = new Painter(ctx, { ...frame, seed: (cfg.seed * 977 + 13) >>> 0, colors });
  const c = colors;
  const pose = sitPose(cfg, idle);
  const B = BUILD[cfg.body] || BUILD.average;
  const r = mulberry32((cfg.seed * 7 + 1) >>> 0);
  const bulk = cfg.top === "coat" ? 0.06 : cfg.top === "sweater" || cfg.top === "vest" ? 0.04 : 0;
  const longTop = cfg.top === "coat" || cfg.top === "dress";
  const separateSleeves = cfg.top === "dress" || cfg.top === "vest";

  const tiltS = (r() - 0.5) * 0.12 + (pose.tilt > 0 ? 0.06 : pose.tilt < 0 ? -0.06 : 0) + pose.lean * 0.8;
  const g = {
    B,
    nw: 0.17 + 0.02 * B.w + (B.neck || 0),
    sh: 0.8 * B.w + bulk + (B.shoulder || 0),
    neckY: -2.76 + 0.32 * pose.slump,
    shY: -2.3 + 0.16 * pose.slump - pose.hunch,
    tiltL: -tiltS / 2 + (pose.arms[0] === "plant" ? -0.08 : 0),
    tiltR: tiltS / 2 + (pose.arms[1] === "plant" ? -0.08 : 0),
    wh: 0.6 * B.w + B.belly + bulk,
    hh: 0.7 * B.hip + bulk,
    hem: longTop ? 0 : -0.14,
    elbowY: -0.95 + 0.1 * pose.slump,
  };
  const { nw, sh, neckY, shY, hh, hem } = g;
  // gesture: the whole body leans and the spine bows a little to one side
  const bow = (r() - 0.5) * 0.16 + pose.lean * 0.6;
  const L = (p) => {
    const t = Math.max(0, -p[1] / 3.6);
    const q = rot([p[0] + bow * Math.sin(t * Math.PI * 0.9), p[1], p[2]], pose.lean);
    return q;
  };
  const Ls = (pts) => pts.map(L);
  const shS = (s) => shY + (s < 0 ? g.tiltL : g.tiltR);

  // weight on the slats
  P.wash([[-hh - 0.2, -0.02], [hh + 0.5, -0.05], [hh + 0.7, 0.2], [0.1, 0.32], [-hh - 0.1, 0.18]], c.cool, { alpha: 0.34, edge: 0.15 });

  if (pose.prop === "paper") {
    const sheet = [[-1.82, -3.5], [-0.7, -3.4], [0, -3.46], [0.7, -3.38], [1.84, -3.48], [1.88, -1.7], [0.9, -1.62], [0, -1.66], [-1.8, -1.72]];
    P.part(Ls(sheet), { color: mix(c.paper, c.ink, 0.08), alpha: 0.65, form: 0.3, formAlpha: 0.22, deep: false, charge: false, inkW: 0.95 });
    P.line(Ls([[0.0, -3.46], [0.03, -2.6], [0.0, -1.66]]), { width: 0.8, alpha: 0.6 });
    for (const cx of [-1.62, -1.12, 0.22, 0.72, 1.22]) {
      for (let y = -3.15; y < -1.9; y += 0.1 + r() * 0.05) {
        if (r() < 0.2) continue;
        P.line(Ls([[cx, y], [cx + 0.36 + r() * 0.06, y + 0.01]]), { width: 0.4, alpha: 0.28, breaks: 0 });
      }
    }
    P.wash(Ls([[0.25, -3.3], [1.15, -3.32], [1.14, -2.72], [0.27, -2.7]]), c.ink, { alpha: 0.22 });
    P.line(Ls([[-1.62, -3.3], [-0.6, -3.28]]), { width: 2.2, alpha: 0.55, breaks: 0.25 });
  }

  // neck, behind the collar
  const nk = L([0, neckY]);
  const headC = add(L([pose.turn * 0.05, neckY - 0.62 + 0.32 * pose.drop]), [pose.tilt * 0.35, 0]);
  P.part([
    [nk[0] - nw, nk[1] + 0.1], [nk[0] - nw * 0.9, nk[1] - 0.18], [headC[0] - nw * 0.88, headC[1] + 0.3],
    [headC[0] + nw * 0.88, headC[1] + 0.3], [nk[0] + nw * 0.9, nk[1] - 0.18], [nk[0] + nw, nk[1] + 0.1],
  ], {
    color: c.skin,
    alpha: 0.68,
    formShadow: c.skinShadow,
    form: 0.08,
    shadow: c.skinShadow,
    shadowPts: [[headC[0] - 0.4, headC[1] + 0.18], [headC[0] + 0.5, headC[1] + 0.18], [nk[0] + 0.5, nk[1] - 0.12], [nk[0] - 0.4, nk[1] - 0.2]],
    shadowAlpha: 0.4,
    inkW: 0.85,
    breaks: 0.55,
  });

  if (!longTop) {
    P.part([[-hh - 0.03, -0.34], [0, -0.36], [hh + 0.03, -0.34], [hh + 0.05, 0, "c"], [-hh - 0.05, 0, "c"]], {
      color: c.bottom,
      form: 0.2,
      inkW: 1.2,
    });
  }

  // the back and, when they rest, the arms in one gesture
  const modes = pose.arms.map((m) => (separateSleeves && (m === "lap" || m === "phone") ? `${m}-sep` : m));
  const sideMode = (m) => (m === "lap" || m === "phone" ? m : "free");
  const left = sitSide(-1, g, sideMode(modes[0]));
  const right = sitSide(1, g, sideMode(modes[1]));
  const torso = Ls([
    ...left,
    [-hh * 0.4, hem + 0.02],
    [hh * 0.35, hem + 0.01],
    ...right.reverse(),
    [nw * 0.4, neckY + 0.05],
    [-nw * 0.4, neckY + 0.05],
  ]);
  P.part(torso, {
    color: c.top,
    alpha: 0.84,
    form: 0.34,
    shadow: c.cool,
    shadowList: [
      Ls([[-sh, neckY + 0.02], [sh, neckY + 0.02], [sh, neckY + 0.16], [0.1, neckY + 0.3], [-sh, neckY + 0.14]]),
      Ls([[-hh - 0.3, -0.26], [0, -0.3], [hh + 0.3, -0.24], [hh + 0.3, 0.2], [-hh - 0.3, 0.2]]),
    ],
    shadowAlpha: 0.36,
    inkW: 1.3,
  });

  const fold = (pts, w = 0.7, a = 0.55) => P.line(Ls(pts), { width: w, alpha: a });
  for (const s of [-1, 1]) {
    const m = modes[s < 0 ? 0 : 1];
    if (m === "lap" || m === "phone") {
      const ey = m === "phone" ? -1.25 : g.elbowY;
      fold([[s * (sh - 0.08), shS(s) + 0.5], [s * (sh - 0.05), (shS(s) + ey) / 2 + 0.2], [s * (sh - 0.0), ey + 0.05]], 0.9, 0.7);
      P.wash(Ls([[s * (sh - 0.24), shS(s) + 0.55], [s * (sh - 0.04), shS(s) + 0.5], [s * (sh + 0.0), ey + 0.05], [s * (sh - 0.18), ey + 0.25]]), c.cool, { alpha: 0.35, clip: torso });
      fold([[s * (sh + 0.02), ey - 0.25], [s * (sh + 0.1), ey - 0.12]], 0.6, 0.5);
    }
    fold([[s * (sh - 0.2), shS(s) + 0.45], [s * 0.35, shS(s) + 0.85], [s * 0.12, -1.35]], 0.6, 0.45);
  }
  fold([[-hh + 0.15, -0.2], [-0.2, -0.12], [0.2, -0.14]], 0.6, 0.45);
  fold([[hh - 0.1, -0.24], [hh - 0.4, -0.12]], 0.55, 0.4);
  if (cfg.top === "coat") {
    fold([[0.02, -1.25], [0.0, -0.6], [0.02, -0.05]], 0.9, 0.7);
    fold([[-0.38, -1.05], [0.0, -1.1], [0.38, -1.06]], 0.6, 0.45);
  } else if (cfg.top === "jacket") {
    fold([[-sh + 0.15, shY + 0.42], [-0.2, shY + 0.48], [0.25, shY + 0.47], [sh - 0.15, shY + 0.4]], 0.8, 0.6);
    fold([[-g.wh, hem - 0.04], [0, hem - 0.06], [g.wh, hem - 0.04]], 0.7, 0.5);
  } else if (cfg.top === "shirt") {
    fold([[-0.02, shY + 0.3], [0.02, -0.9]], 0.5, 0.35);
    fold([[-sh + 0.2, shY + 0.35], [0, shY + 0.4], [sh - 0.2, shY + 0.34]], 0.6, 0.45);
  } else if (cfg.top === "sweater") {
    fold([[-hh, hem - 0.14], [0, hem - 0.12], [hh, hem - 0.15]], 0.6, 0.5);
    for (let i = -6; i <= 6; i += 1) fold([[i * hh / 6.5, hem - 0.13], [i * hh / 6.5, hem - 0.01]], 0.4, 0.3);
  } else if (cfg.top === "vest") {
    for (let k = 0; k < 5; k += 1) {
      const y = shY + 0.4 + k * 0.4;
      fold([[-g.wh - 0.05, y + 0.02], [0, y - 0.03], [g.wh + 0.05, y + 0.02]], 0.6, 0.45);
    }
  } else if (cfg.top === "dress") {
    fold([[-0.2, -1.0], [-0.3, -0.05]], 0.6, 0.45);
    fold([[0.25, -1.05], [0.34, -0.06]], 0.6, 0.45);
  }
  P.line([[-hh - 0.12, 0.0], [0, 0.03], [hh + 0.14, 0.0]], { width: 1.7, alpha: 0.75 });

  // arms that reach away from the body, or bare/contrasting sleeves
  const sleeveColor = cfg.top === "dress" ? c.skin : cfg.top === "vest" ? c.sleeve : c.top;
  for (const s of [-1, 1]) {
    const m = modes[s < 0 ? 0 : 1];
    const j = [s * (sh - 0.14), shS(s) + 0.1];
    let center = null;
    let widths = null;
    if (m === "paper") {
      center = [j, [s * (sh + 0.3), shS(s) + 0.55], [s * (sh + 0.5), -1.45], [s * (sh + 0.72), -1.95], [s * 1.62, -2.35]];
      widths = [0.48 * B.w, 0.38 * B.w, 0.31, 0.27, 0.24];
    } else if (m === "plant") {
      center = [j, [s * (sh + 0.16), shS(s) + 0.62], [s * (sh + 0.34), -1.25], [s * (sh + 0.38), -0.5], [s * (sh + 0.44), -0.12]];
      widths = [0.48 * B.w, 0.4 * B.w, 0.32 * B.w, 0.28 * B.w, 0.24 * B.w];
    } else if (m === "lap-sep" || m === "phone-sep") {
      const ey = m === "phone-sep" ? -1.25 : g.elbowY;
      const eo = m === "phone-sep" ? 0.16 : 0.03;
      center = [j, [s * (sh + 0.08), shS(s) + 0.6], [s * (sh + 0.1 + eo), ey]];
      widths = [0.48 * B.w, 0.38 * B.w, 0.32 * B.w];
    }
    if (!center) continue;
    P.part(limb(Ls(center), widths), {
      color: sleeveColor,
      alpha: sleeveColor === c.skin ? 0.7 : 0.84,
      formShadow: sleeveColor === c.skin ? c.skinShadow : c.cool,
      form: 0.12,
      formAlpha: s > 0 ? 0.5 : 0.38,
      inkW: 1.2,
    });
    if (cfg.top === "dress") fold([[s * (sh - 0.12), shS(s) + 0.05], [s * (sh + 0.05), shS(s) + 0.3]], 0.6, 0.5);
    if (m === "plant") hand(P, L([s * (sh + 0.46), -0.05]), s, c.skin, { flat: true });
    if (m === "paper") {
      const hp = L([s * 1.64, -2.36]);
      P.part([[hp[0] - 0.09, hp[1] - 0.14], [hp[0] + 0.07, hp[1] - 0.16], [hp[0] + 0.12, hp[1] + 0.05], [hp[0] + 0.02, hp[1] + 0.13], [hp[0] - 0.1, hp[1] + 0.04]], {
        color: c.skin, alpha: 0.72, formShadow: c.skinShadow, form: 0.05, inkW: 0.9,
      });
      P.line([[hp[0] - 0.04, hp[1] - 0.06], [hp[0] + 0.06, hp[1] - 0.04]], { width: 0.5, alpha: 0.5 });
    }
  }

  const bagSide = pose.side;
  if (cfg.bag === "backpack") {
    const bp = Ls([[-0.5, -2.2], [0, -2.28], [0.52, -2.18], [0.58, -1.5], [0.56, -0.9], [0.0, -0.82], [-0.53, -0.9], [-0.57, -1.55]]);
    P.part(bp, { color: c.bag, form: 0.2, inkW: 1.25 });
    P.part(Ls([[-0.38, -1.45], [0.42, -1.43], [0.44, -0.98], [0, -0.93], [-0.4, -0.99]]), { color: shade(c.bag, -10), alpha: 0.5, form: 0.1, inkW: 0.9 });
    P.line(Ls([[-0.25, -1.2], [0.3, -1.19]]), { width: 0.6, alpha: 0.5 });
    P.line(Ls([[-0.15, -2.26], [-0.08, -2.44], [0.12, -2.44], [0.18, -2.26]]), { width: 1.1 });
    for (const s of [-1, 1]) P.line(Ls([[s * 0.32, -2.2], [s * 0.42, shY + 0.04], [s * 0.34, neckY + 0.06]]), { width: 2.4, alpha: 0.7, breaks: 0.1 });
  } else if (cfg.bag === "satchel") {
    P.part(limb(Ls([[-bagSide * (sh - 0.25), shY - 0.02], [0, -1.3], [bagSide * (hh - 0.05), -0.4]]), [0.1, 0.1, 0.1]), {
      color: shade(c.bag, -15), alpha: 0.8, form: 0.03, inkW: 0.8, breaks: 0.15,
    });
  }

  collar(P, cfg, nk, nw);
  if (cfg.top === "dress") P.line([[nk[0] - nw - 0.05, nk[1] + 0.1], [nk[0], nk[1] + 0.32], [nk[0] + nw + 0.05, nk[1] + 0.1]], { width: 0.8, alpha: 0.6 });
  scarf(P, cfg, nk, nw, bagSide);
  paintHead(P, cfg, { center: headC, turn: pose.turn, tilt: pose.tilt, size: 1 });

  if (pose.prop === "phone") {
    const s = pose.turn >= 0 ? 1 : -1;
    const ph = [headC[0] + s * 0.44, headC[1] + 0.5];
    P.part([[ph[0] - 0.08, ph[1] - 0.14], [ph[0] + 0.1, ph[1] - 0.13], [ph[0] + 0.11, ph[1] + 0.12], [ph[0] - 0.07, ph[1] + 0.13]], {
      color: c.ink, alpha: 0.7, form: 0.04, inkW: 0.7,
    });
    hand(P, [ph[0] + s * 0.06, ph[1] + 0.12], s, c.skin);
  }

  if (cfg.bag === "tote" || cfg.bag === "satchel") {
    const bx = bagSide * (hh + 0.66);
    if (cfg.bag === "tote") {
      P.part([[bx - 0.36, -0.95], [bx + 0.32, -0.97], [bx + 0.46, -0.02, "c"], [bx, 0.02], [bx - 0.48, 0.0, "c"]], { color: c.bag, form: 0.16, inkW: 1.15 });
      P.line([[bx - 0.22, -0.95], [bx - 0.14, -1.32], [bx + 0.08, -1.33], [bx + 0.16, -0.96]], { width: 1.1 });
      P.line([[bx - 0.2, -0.6], [bx - 0.05, -0.36]], { width: 0.5, alpha: 0.45 });
    } else {
      P.part([[bx - 0.4, -0.62], [bx + 0.38, -0.63], [bx + 0.42, 0.0, "c"], [bx - 0.44, 0.0, "c"]], { color: c.bag, form: 0.14, inkW: 1.15 });
      P.part([[bx - 0.42, -0.63], [bx + 0.4, -0.64], [bx + 0.38, -0.3], [bx, -0.24], [bx - 0.4, -0.28]], { color: shade(c.bag, -14), alpha: 0.55, form: 0.06, inkW: 0.9 });
    }
  }
  if (pose.prop === "cup") {
    const cx = -bagSide * (hh + 0.4);
    P.part([[cx - 0.13, -0.48], [cx + 0.13, -0.48], [cx + 0.1, 0, "c"], [cx - 0.1, 0, "c"]], {
      color: mix(c.paper, c.rust, 0.25), alpha: 0.7, form: 0.06, inkW: 0.9,
    });
    P.part([[cx - 0.15, -0.54], [cx + 0.15, -0.55], [cx + 0.15, -0.47], [cx - 0.15, -0.46]], { color: c.paper2, alpha: 0.6, form: 0.03, inkW: 0.9 });
    P.part([[cx - 0.11, -0.34], [cx + 0.11, -0.34], [cx + 0.11, -0.2], [cx - 0.11, -0.2]], { color: c.rust, alpha: 0.5, inkW: 0.5, base: false, formShadow: false, lift: false });
  }
  P.pencil(Ls([[0.04, neckY - 0.15], [0.03, -1.7], [-0.02, -0.5], [0.01, 0.12]]));
  P.pencil(Ls([[-sh - 0.3, shS(-1) + 0.03], [0, shY - 0.02], [sh + 0.34, shS(1) + 0.04]]));
  P.pencil(headArc(headC, r));

}

/* ---------- standing ---------- */

export function paintStanding(ctx, cfg, idle, colors, frame) {
  const P = new Painter(ctx, { ...frame, seed: (cfg.seed * 983 + 29) >>> 0, colors });
  const c = colors;
  const pose = standPose(cfg, idle);
  const B = BUILD[cfg.body] || BUILD.average;
  const r = mulberry32((cfg.seed * 11 + 3) >>> 0);
  const wgt = pose.weight;
  const bulk = cfg.top === "coat" ? 0.06 : cfg.top === "sweater" || cfg.top === "vest" ? 0.04 : 0;
  const shift = wgt * 0.14;

  const sh = 0.9 * B.w + bulk + (B.shoulder || 0);
  const nw = 0.19 + 0.02 * B.w + (B.neck || 0);
  const neckY = -5.78 + 0.2 * pose.slump;
  const shYs = (s) => -5.55 + 0.08 * pose.slump + (s === wgt ? 0.07 : -0.02);
  const waistY = -4.3;
  const hipY = (s) => -3.72 + (s === wgt ? -0.08 : 0.06);
  const wh = 0.62 * B.w + B.belly + bulk;
  const hh = 0.78 * B.hip;
  const crotch = -3.42;
  const X = (x, y) => x + shift * Math.max(0, Math.min(1, (y + 1.5) / -3.0));

  P.wash([[-1.1, -0.06], [1.4, -0.1], [1.6, 0.12], [-0.9, 0.16]], c.cool, { alpha: 0.3, edge: 0.15 });

  // legs
  const skirtLike = cfg.top === "dress" || cfg.bottom === "skirt";
  const bareFrom = cfg.top === "dress" || cfg.bottom === "skirt" ? -2.2 : cfg.bottom === "shorts" ? -2.6 : 1;
  for (const s of [-wgt, wgt]) {
    const standing = s === wgt;
    const hip = [X(s * hh * 0.48, -3.5), hipY(s) + 0.2];
    const knee = standing ? [s * 0.26 + shift * 0.6, -1.95] : [s * 0.46 + shift * 0.3, -1.86];
    const ankle = standing ? [s * 0.2, -0.28] : [s * 0.56, -0.4];
    const trousers = !skirtLike && cfg.bottom === "trousers";
    const legW = trousers ? [0.56 * B.hip, 0.46, 0.38, 0.33] : [0.52 * B.hip, 0.36, 0.34, 0.18];
    const mid = [(knee[0] + ankle[0]) / 2 + s * 0.04, (knee[1] + ankle[1]) / 2];
    const pts = limb([hip, knee, mid, ankle], legW);
    const shoe = standing
      ? [[ankle[0] - 0.17, ankle[1] + 0.04], [ankle[0] + 0.17, ankle[1] + 0.03], [ankle[0] + 0.2, 0.0, "c"], [ankle[0] + s * 0.32, 0.02], [ankle[0] - 0.19, 0.01, "c"]]
      : [[ankle[0] - 0.15, ankle[1] + 0.04], [ankle[0] + 0.16, ankle[1] + 0.02], [ankle[0] + 0.15, ankle[1] + 0.28, "c"], [ankle[0] - 0.14, ankle[1] + 0.3, "c"]];
    if (bareFrom < 1 || cfg.bottom === "shorts") {
      P.part(pts, {
        color: c.skin,
        alpha: 0.7,
        shadow: c.skinShadow,
        shadowPts: [[s * 0 + 0.05 + knee[0], -3.6], [knee[0] + 1, -3.6], [knee[0] + 1, 0.2], [knee[0] + 0.05, 0.2]],
        shadowAlpha: 0.4,
        inkW: 1.05,
      });
      P.line([[knee[0] - 0.1, knee[1] + 0.05], [knee[0] + 0.05, knee[1] + 0.12]], { width: 0.5, alpha: 0.45 });
      if (cfg.bottom === "shorts" && !skirtLike) {
        P.part(limb([hip, [hip[0] + (knee[0] - hip[0]) * 0.5, hip[1] + (knee[1] - hip[1]) * 0.55]], [0.64 * B.hip, 0.54]), {
          color: c.bottom,
          shadow: c.cool,
          shadowPts: [[0.1, -4], [1.5, -4], [1.5, -2], [0.1, -2]],
          shadowAlpha: 0.4,
          inkW: 1.15,
        });
      }
    } else {
      P.part(pts, {
        color: c.bottom,
        alpha: 0.96,
        lift: 0.3,
        shadow: c.cool,
        shadowPts: [[knee[0] + 0.02, -3.8], [knee[0] + 1, -3.8], [knee[0] + 1, 0.2], [knee[0] + 0.02, 0.2]],
        shadowAlpha: 0.45,
        inkW: 1.15,
      });
      P.line([[knee[0] - 0.12, knee[1] - 0.05], [knee[0] + 0.02, knee[1] + 0.06], [knee[0] + 0.14, knee[1]]], { width: 0.6, alpha: 0.5 });
      P.line([[ankle[0] - 0.14, ankle[1] - 0.25], [ankle[0], ankle[1] - 0.2], [ankle[0] + 0.12, ankle[1] - 0.26]], { width: 0.55, alpha: 0.45 });
    }
    P.part(shoe, { color: c.shoe, alpha: 0.85, lights: [[ankle[0] - 0.06, ankle[1] + 0.1, 0.04, 0.5]], inkW: 1.2 });
  }

  // garment body
  const hemY = cfg.top === "coat" ? -1.95 : cfg.top === "dress" ? -2.1 : cfg.top === "jacket" ? -3.3 : -3.5;
  if (cfg.bottom === "skirt" && cfg.top !== "dress" && cfg.top !== "coat") {
    const sk = [[X(-wh, waistY + 0.2), waistY + 0.2], [X(wh, waistY + 0.2), waistY + 0.2], [X(hh + 0.22, -2.3), -2.2, "c"], [0.1, -2.12], [X(-hh - 0.24, -2.3), -2.22, "c"]];
    P.part(sk, {
      color: c.bottom,
      form: 0.26,
      inkW: 1.2,
    });
    P.line([[X(-0.25, -3.4), -3.7], [-0.32, -2.25]], { width: 0.6, alpha: 0.45 });
    P.line([[X(0.3, -3.4), -3.6], [0.38, -2.2]], { width: 0.6, alpha: 0.45 });
  }
  const side = (s) => {
    const sy = shYs(s);
    const pts = [
      [X(s * nw, neckY), neckY],
      [X(s * (nw + (sh - nw) * 0.5), sy), neckY + (sy - neckY) * 0.62 - 0.05],
      [X(s * sh, sy), sy + 0.03],
      [X(s * (sh + 0.05), sy), sy + 0.22],
      [X(s * (sh - 0.04), sy + 0.6), sy + 0.6],
      [X(s * wh, waistY), waistY],
      [X(s * (hh + 0.04), hipY(s)), hipY(s)],
    ];
    if (hemY > -3.3) {
      pts.push([X(s * (hh + 0.03), hemY), hemY, "c"]);
      pts.push([X(s * hh * 0.55, hemY), hemY + 0.02]);
    } else {
      const flare = cfg.top === "dress" ? 0.24 : 0.14;
      pts.push([X(s * (hh + flare), -2.8), -2.8]);
      pts.push([s * (hh + flare + 0.06) + shift * 0.3, hemY, "c"]);
      pts.push([s * (hh + flare) * 0.55 + shift * 0.3, hemY + 0.03]);
    }
    return pts;
  };
  const body = [...side(-1), [0, hemY + 0.03], ...side(1).reverse(), [X(nw * 0.4, neckY), neckY + 0.04], [X(-nw * 0.4, neckY), neckY + 0.04]];
  P.part(body, {
    color: c.top,
    form: 0.32,
    shadow: c.cool,
    shadowList: [
      [[-2, neckY + 0.04], [2, neckY + 0.04], [2, neckY + 0.2], [0, neckY + 0.28], [-2, neckY + 0.18]],
    ],
    shadowAlpha: 0.36,
    inkW: 1.25,
  });
  P.hatch(body, [X(sh * 0.3, -5), -5.3, X(sh, -4), -3.6], { gap: 5, alpha: 0.2 });
  const fold = (pts, w = 0.7, a = 0.5) => P.line(pts, { width: w, alpha: a });
  fold([[X(-wh + 0.06, waistY), waistY - 0.05], [X(-0.2, waistY), waistY + 0.05]]);
  fold([[X(wh - 0.05, waistY), waistY], [X(wh * 0.4, waistY), waistY + 0.12]]);
  if (cfg.top === "coat") {
    fold([[X(0, -4.4), -4.4], [X(0.02, -3), -3.0], [shift * 0.25 + 0.03, -1.98]], 0.9, 0.65);
    fold([[X(-0.4, -4.4), -4.35], [X(0, -4.42), -4.42], [X(0.4, -4.4), -4.36]], 0.7, 0.5);
    fold([[X(-hh, -2.6), -2.6], [X(-hh + 0.3, -2.3), -2.2]], 0.55, 0.4);
  } else if (cfg.top === "jacket") {
    fold([[X(-sh + 0.1, -5.1), -5.12], [X(0, -5.1), -5.08], [X(sh - 0.1, -5.1), -5.14]], 0.8, 0.55);
  } else if (cfg.top === "sweater") {
    for (let i = -6; i <= 6; i += 1) fold([[X(i * hh / 6.5, -3.6), -3.62], [X(i * hh / 6.5, -3.5), -3.5]], 0.4, 0.3);
  } else if (cfg.top === "vest") {
    for (let k = 0; k < 4; k += 1) {
      const y = -5.15 + k * 0.4;
      fold([[X(-wh - 0.05, y), y + 0.02], [X(0, y), y - 0.02], [X(wh + 0.05, y), y + 0.02]], 0.6, 0.45);
    }
  } else if (cfg.top === "dress") {
    fold([[X(-0.2, -3.6), -3.6], [-0.3 + shift * 0.3, -2.2]], 0.6, 0.45);
    fold([[X(0.25, -3.6), -3.6], [0.35 + shift * 0.3, -2.2]], 0.6, 0.45);
  }

  // arms
  const sleeveColor = cfg.top === "dress" ? c.skin : cfg.top === "vest" ? c.sleeve : c.top;
  for (const s of [-1, 1]) {
    const mode = pose.arms[s < 0 ? 0 : 1];
    const sy = shYs(s);
    const j = [X(s * (sh - 0.05), sy), sy + 0.1];
    let center;
    let widths;
    let handAt = null;
    if (mode === "phone") {
      center = [j, [X(s * (sh + 0.14), -5), -4.95], [X(s * (sh + 0.2), -4.55), -4.5]];
      widths = [0.38 * B.w, 0.34 * B.w, 0.3 * B.w];
    } else if (mode === "hip") {
      center = [j, [X(s * (sh + 0.35), -4.9), -4.85], [X(s * (sh + 0.55), -4.5), -4.45], [X(s * (wh + 0.12), -4.05), -4.05]];
      widths = [0.36 * B.w, 0.32, 0.28, 0.24];
    } else if (mode === "hang" || mode === "cup") {
      const out = mode === "cup" ? 0.32 : 0.12;
      center = [j, [X(s * (sh + 0.1), -4.9), -4.85], [X(s * (sh + 0.12), -4.2), -4.15], [X(s * (sh + out), -3.3), -3.25]];
      widths = [0.36 * B.w, 0.31 * B.w, 0.28 * B.w, 0.22];
      handAt = [X(s * (sh + out + 0.02), -3.1), -3.08];
    } else {
      center = [j, [X(s * (sh + 0.1), -4.9), -4.85], [X(s * (sh + 0.12), -4.2), -4.15], [X(s * (wh + 0.12), -3.75), -3.7]];
      widths = [0.37 * B.w, 0.33 * B.w, 0.3 * B.w, 0.26];
    }
    const rolled = cfg.top === "shirt" && (mode === "hang" || mode === "cup");
    P.part(limb(center, widths), {
      color: rolled ? c.skin : sleeveColor,
      alpha: rolled ? 0.72 : 0.86,
      shadow: c.cool,
      shadowPts: [[j[0] + 0.06, -6], [j[0] + s * 1.5 + 0.06, -6], [j[0] + s * 1.5 + 0.06, -2.5], [j[0] + 0.06, -2.5]],
      shadowAlpha: s > 0 ? 0.48 : 0.3,
      inkW: 1.2,
    });
    if (rolled) {
      P.part(limb([[X(s * (sh + 0.08), -4.95), -5.0], [X(s * (sh + 0.12), -4.45), -4.5]], [0.36, 0.33]), { color: c.top, inkW: 1 });
    }
    P.line([[X(s * (sh + 0.06), -4.25), -4.25], [X(s * (sh + 0.16), -4.12), -4.12]], { width: 0.55, alpha: 0.45 });
    if (mode === "pocket") P.line([[X(s * (wh + 0.02), -3.85), -3.85], [X(s * (wh + 0.12), -3.62), -3.62]], { width: 0.8, alpha: 0.6 });
    if (handAt) hand(P, handAt, s, c.skin);
    if (mode === "cup" && handAt) {
      const cx = handAt[0] + s * 0.04;
      P.part([[cx - 0.13, -3.28], [cx + 0.13, -3.28], [cx + 0.1, -2.84, "c"], [cx - 0.1, -2.84, "c"]], {
        color: mix(c.paper, c.rust, 0.25), alpha: 0.7, inkW: 0.9,
      });
      P.part([[cx - 0.15, -3.34], [cx + 0.15, -3.35], [cx + 0.15, -3.27], [cx - 0.15, -3.26]], { color: c.paper2, alpha: 0.6, inkW: 0.9 });
      hand(P, [handAt[0] - s * 0.02, handAt[1] - 0.02], s, c.skin);
    }
  }

  // bags
  const bagSide = -wgt;
  if (cfg.bag === "backpack") {
    const bx = shift * 0.5;
    const bp = [[bx - 0.5, -5.5], [bx, -5.58], [bx + 0.52, -5.48], [bx + 0.58, -4.8], [bx + 0.55, -4.18], [bx, -4.1], [bx - 0.53, -4.2], [bx - 0.57, -4.85]];
    P.part(bp, {
      color: c.bag,
      shadow: c.cool,
      shadowPts: [[bx + 0.15, -5.8], [bx + 0.8, -5.8], [bx + 0.8, -3.9], [bx + 0.15, -3.9]],
      shadowAlpha: 0.4,
      inkW: 1.25,
    });
    P.part([[bx - 0.38, -4.75], [bx + 0.42, -4.73], [bx + 0.44, -4.25], [bx, -4.2], [bx - 0.4, -4.27]], { color: shade(c.bag, -10), alpha: 0.5, inkW: 0.9 });
    for (const s of [-1, 1]) P.line([[bx + s * 0.32, -5.52], [X(s * 0.42, shYs(s)), shYs(s) + 0.02], [X(s * 0.34, neckY), neckY + 0.04]], { width: 2.4, alpha: 0.7, breaks: 0.1 });
  } else if (cfg.bag === "tote" || cfg.bag === "satchel") {
    const strapTop = [X(bagSide * (sh - 0.25), shYs(bagSide)), shYs(bagSide) - 0.02];
    const bx = cfg.bag === "tote" ? X(bagSide * (sh + 0.32), -3.6) : X(-bagSide * (hh + 0.1), -3.6);
    const by = -3.6;
    P.line([strapTop, [cfg.bag === "tote" ? bx - bagSide * 0.05 : 0, cfg.bag === "tote" ? -4.4 : -4.6], [bx, by - 0.35]], { width: 1.8, alpha: 0.8, breaks: 0.1 });
    const w = cfg.bag === "tote" ? 0.42 : 0.38;
    const bag = cfg.bag === "tote"
      ? [[bx - w * 0.8, by - 0.45], [bx + w * 0.8, by - 0.46], [bx + w, by + 0.42, "c"], [bx, by + 0.46], [bx - w, by + 0.4, "c"]]
      : [[bx - w, by - 0.38], [bx + w, by - 0.4], [bx + w + 0.02, by + 0.18, "c"], [bx - w - 0.02, by + 0.2, "c"]];
    P.part(bag, {
      color: c.bag,
      shadow: c.cool,
      shadowPts: [[bx + 0.05, by - 1], [bx + 1, by - 1], [bx + 1, by + 1], [bx + 0.05, by + 1]],
      shadowAlpha: 0.42,
      inkW: 1.15,
    });
    if (cfg.bag === "satchel") P.line([[bx - w, by - 0.12], [bx, by - 0.06], [bx + w, by - 0.14]], { width: 0.8, alpha: 0.6 });
  }

  const nk = [X(0, neckY), neckY];
  const headC = [X(pose.turn * 0.05, -6.4) + pose.tilt * 0.3, neckY - 0.66 + 0.3 * pose.drop];
  P.part([
    [nk[0] - nw, nk[1] + 0.08], [nk[0] - nw * 0.92, nk[1] - 0.2], [headC[0] - nw * 0.9, headC[1] + 0.32],
    [headC[0] + nw * 0.9, headC[1] + 0.32], [nk[0] + nw * 0.92, nk[1] - 0.2], [nk[0] + nw, nk[1] + 0.08],
  ], {
    color: c.skin,
    alpha: 0.7,
    shadow: c.skinShadow,
    shadowPts: [[headC[0] - 0.4, headC[1] + 0.2], [headC[0] + 0.5, headC[1] + 0.2], [nk[0] + 0.5, nk[1] - 0.05], [nk[0] - 0.4, nk[1] - 0.12]],
    shadowAlpha: 0.45,
    inkW: 0.9,
    breaks: 0.5,
  });
  collar(P, cfg, nk, nw);
  scarf(P, cfg, nk, nw, bagSide);
  paintHead(P, cfg, { center: headC, turn: pose.turn, tilt: pose.tilt, size: 1 });
  void r;
  void centroid;
}
