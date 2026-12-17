import { el, svgEl, mulberry32 } from "./util.js";
import { palette, mix } from "./palette.js";
import { leafSprite, pigeonSprite } from "./draw.js";
import { bake, multiplyPaper, skyWash } from "./watercolor.js";

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function winner(board) {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { player: board[a], line };
    }
  }
  if (board.every(Boolean)) return { player: "draw", line: null };
  return null;
}

function findWin(board, player) {
  for (let i = 0; i < 9; i += 1) {
    if (board[i]) continue;
    board[i] = player;
    const found = winner(board);
    board[i] = "";
    if (found && found.player === player) return i;
  }
  return -1;
}

function aiChoose(board, rng) {
  const win = findWin(board, "o");
  if (win >= 0) return win;
  const open = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (rng() < 0.3) return open[Math.floor(rng() * open.length)];
  const block = findWin(board, "x");
  if (block >= 0) return block;
  if (!board[4]) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !board[i]);
  if (corners.length) return corners[Math.floor(rng() * corners.length)];
  return open[Math.floor(rng() * open.length)];
}

function sheet(title, lede, onBack) {
  const root = el("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title });
  const back = el("button", { class: "texty back", type: "button", text: "back" });
  back.addEventListener("click", onBack);
  const heading = el("h2", { text: title });
  const copy = el("p", { class: "lede", text: lede });
  const body = el("div", { class: "sheet-body" });
  root.append(back, heading, copy, body);
  return { root, body, back, copy };
}

function pigeonImg(seed, flip) {
  const baked = pigeonSprite(seed, flip, 84);
  const img = new Image();
  img.src = baked.toDataURL("image/png");
  img.className = "mini-pigeon";
  img.alt = "";
  return img;
}

function yardWash() {
  const baked = bake("yard-wash", 400, 250, (ctx) => {
    const c = palette();
    skyWash(ctx, 400, 250, mix(c.paper, c.dusk, 0.45), c.dusk, 91);
    ctx.fillStyle = c.moss;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 180, 400, 70);
    ctx.globalAlpha = 1;
    multiplyPaper(ctx, 400, 250, 0.3);
  });
  const img = new Image();
  img.src = baked.toDataURL("image/png");
  img.className = "yard-wash";
  img.alt = "";
  return img;
}


export function mountPigeons(host, onBack) {
  let stopped = false;
  let round = 1;
  let timer = 0;
  let frame = 0;
  const { root, body, back } = sheet(
    "Pigeons",
    "Watch. Then say how many.",
    () => { stopped = true; window.cancelAnimationFrame(frame); window.clearTimeout(timer); onBack(); },
  );
  host.append(root);
  back.focus();

  const playRound = () => {
    if (stopped) return;
    body.replaceChildren();
    const actual = 4 + Math.floor(Math.random() * 5);
    const yard = el("div", { class: "yard" });
    const wash = yardWash();
    wash.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;";
    yard.append(wash);
    const post = el("div", { class: "yard-post", "aria-hidden": "true" });
    yard.append(post);
    const pigeons = [];
    for (let i = 0; i < actual; i += 1) {
      const wrap = el("div", { class: i === actual - 1 ? "pigeon-wrap behind" : "pigeon-wrap" });
      wrap.append(pigeonImg(200 + round * 20 + i, i % 2 === 0));
      const bird = {
        el: wrap,
        x: 8 + Math.random() * 68,
        y: 18 + Math.random() * 48,
        phase: Math.random() * 6,
        bob: 0.6 + Math.random() * 0.8,
      };
      if (i === actual - 1) {
        bird.x = 62;
        bird.y = 28;
      }
      wrap.style.left = `${bird.x}%`;
      wrap.style.top = `${bird.y}%`;
      yard.append(wrap);
      pigeons.push(bird);
    }
    const cover = el("div", { class: "cover", "aria-hidden": "true" });
    yard.append(cover);
    const bar = el("div", { class: "timebar", "aria-hidden": "true" });
    const early = el("button", { type: "button", class: "texty", text: "enough" });
    const status = el("p", { class: "round-label", text: `round ${round} of 3` });
    body.append(status, yard, bar, early);

    const started = performance.now();
    const limit = 8000;
    let revealed = false;

    const finishWatch = () => {
      if (revealed || stopped) return;
      revealed = true;
      window.cancelAnimationFrame(frame);
      for (const bird of pigeons) bird.el.style.visibility = "hidden";
      cover.classList.add("on");
      early.remove();
      bar.remove();
      ask(actual);
    };
    early.addEventListener("click", finishWatch);

    const tick = (now) => {
      if (stopped || revealed) return;
      const t = now - started;
      bar.style.transform = `scaleX(${Math.max(0, 1 - t / limit)})`;
      for (const bird of pigeons) {
        const x = bird.x + Math.sin(now / 700 + bird.phase) * 3.5;
        const y = bird.y + Math.cos(now / 900 + bird.phase) * bird.bob;
        bird.el.style.left = `${x}%`;
        bird.el.style.top = `${y}%`;
      }
      if (t >= limit) finishWatch();
      else frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
  };

  const ask = (actual) => {
    let guess = 0;
    const row = el("div", { class: "stepper" });
    const num = el("div", { class: "stepper-num", text: "0" });
    const minus = el("button", { type: "button", text: "−", "aria-label": "fewer" });
    const plus = el("button", { type: "button", text: "+", "aria-label": "more" });
    const ok = el("button", { type: "button", class: "solid", text: "this many" });
    minus.addEventListener("click", () => {
      guess = Math.max(0, guess - 1);
      num.textContent = String(guess);
    });
    plus.addEventListener("click", () => {
      guess = Math.min(12, guess + 1);
      num.textContent = String(guess);
    });
    ok.addEventListener("click", () => showResult(actual, guess));
    row.append(minus, num, plus);
    body.append(el("p", { class: "ask", text: "How many?" }), row, ok);
    minus.focus();
  };

  const showResult = (actual, guess) => {
    const diff = Math.abs(guess - actual);
    let line = "The count slipped.";
    if (diff === 0) line = "Exact.";
    else if (diff === 1) line = "Off by one.";
    else if (diff === 2) line = "Close enough.";
    body.replaceChildren();
    body.append(
      el("p", { class: "result", text: line }),
      el("p", { class: "quiet", text: `You said ${guess}. There were ${actual}.` }),
    );
    if (round < 3) {
      const next = el("button", { type: "button", class: "solid", text: "again" });
      next.addEventListener("click", () => {
        round += 1;
        playRound();
      });
      body.append(next);
      next.focus();
    } else {
      body.append(el("p", { class: "quiet", text: "Enough looking. The yard can have them." }));
    }
  };

  playRound();
  return () => { stopped = true; window.cancelAnimationFrame(frame); };
}

function leafImg(seed, color) {
  const baked = leafSprite(seed, color, 64);
  const img = new Image();
  img.src = baked.toDataURL("image/png");
  img.className = "mini-leaf";
  img.alt = "";
  return img;
}

export function mountLeaves(host, onBack) {
  let stopped = false;
  let frame = 0;
  const colors = palette();
  const paletteLeaves = [colors.ochre, colors.terra, colors.leaf, colors.ochreDeep, colors.sage];
  const { root, body, back } = sheet(
    "Leaves",
    "Catch what falls.",
    () => { stopped = true; window.cancelAnimationFrame(frame); onBack(); },
  );
  host.append(root);
  back.focus();

  const start = () => {
    body.replaceChildren();
    let score = 0;
    let spawned = 0;
    const leaves = [];
    const field = el("div", { class: "leaf-field" });
    const branch = document.createElement("canvas");
    branch.width = 600;
    branch.height = 80;
    branch.className = "branch";
    const bctx = branch.getContext("2d");
    bctx.strokeStyle = colors.bark;
    bctx.lineWidth = 8;
    bctx.lineCap = "round";
    bctx.beginPath();
    bctx.moveTo(10, 20);
    bctx.quadraticCurveTo(180, 60, 320, 28);
    bctx.quadraticCurveTo(450, 10, 590, 40);
    bctx.stroke();
    field.append(branch);
    const hud = el("div", { class: "leaf-hud" });
    const count = el("span", { class: "stepper-num", text: "0" });
    const bar = el("div", { class: "timebar" });
    hud.append(el("span", { class: "quiet", text: "caught" }), count);
    body.append(field, hud, bar);

    const limit = 18000;
    const started = performance.now();
    let last = started;
    let acc = 0;
    let ended = false;

    const end = () => {
      if (ended) return;
      ended = true;
      window.cancelAnimationFrame(frame);
      let line = "None caught. They can fall.";
      if (score >= 10) line = `${score} leaves. The tree kept giving.`;
      else if (score >= 5) line = `${score} leaves in hand.`;
      else if (score > 0) line = `${score} leaves. Most stayed up.`;
      const again = el("button", { type: "button", class: "solid", text: "again" });
      again.addEventListener("click", start);
      body.append(el("p", { class: "result", text: line }), again);
      again.focus();
    };

    const spawn = () => {
      const button = el("button", { class: "leaf", type: "button", "aria-label": "falling leaf" });
      const color = paletteLeaves[spawned % paletteLeaves.length];
      button.append(leafImg(300 + spawned, color));
      const leaf = {
        el: button,
        x: 6 + Math.random() * 84,
        y: -30,
        vy: 42 + Math.random() * 36,
        phase: Math.random() * 8,
        caught: false,
      };
      button.style.left = `${leaf.x}%`;
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (leaf.caught || ended) return;
        leaf.caught = true;
        score += 1;
        count.textContent = String(score);
        button.classList.add("caught");
        button.disabled = true;
      });
      field.append(button);
      leaves.push(leaf);
      spawned += 1;
    };

    const tick = (now) => {
      if (stopped) return;
      if (document.hidden) {
        last = now;
        frame = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(40, now - last);
      last = now;
      const elapsed = now - started;
      bar.style.transform = `scaleX(${Math.max(0, 1 - elapsed / limit)})`;
      acc += dt;
      if (!ended && acc > 680 && elapsed < limit - 400) {
        acc = 0;
        spawn();
      }
      for (const leaf of leaves) {
        if (leaf.caught) continue;
        leaf.y += leaf.vy * dt / 1000;
        const x = leaf.x + Math.sin(leaf.y / 36 + leaf.phase) * 4;
        leaf.el.style.top = `${leaf.y}px`;
        leaf.el.style.left = `${x}%`;
        if (leaf.y > field.clientHeight + 20) leaf.el.remove();
      }
      if (elapsed >= limit) end();
      else frame = window.requestAnimationFrame(tick);
    };
    for (let i = 0; i < 4; i += 1) {
      spawn();
      leaves[i].y = 16 + i * 62;
      leaves[i].el.style.top = `${leaves[i].y}px`;
    }
    frame = window.requestAnimationFrame(tick);
  };

  start();
  return () => { stopped = true; window.cancelAnimationFrame(frame); };
}

function scratchX() {
  const svg = svgEl("svg", { viewBox: "0 0 100 100", class: "mark", "aria-hidden": "true" });
  svgEl("path", {
    d: "M 24 26 Q 46 52 74 78",
    fill: "none", stroke: "#2f2a24", "stroke-width": 5, "stroke-linecap": "round",
  }, svg);
  svgEl("path", {
    d: "M 76 24 Q 52 48 22 76",
    fill: "none", stroke: "#2f2a24", "stroke-width": 5, "stroke-linecap": "round",
  }, svg);
  return svg;
}

function scratchO() {
  const svg = svgEl("svg", { viewBox: "0 0 100 100", class: "mark", "aria-hidden": "true" });
  svgEl("path", {
    d: "M 50 20 C 80 18, 86 50, 74 70 C 64 88, 28 90, 22 66 C 14 40, 26 20, 50 20 Z",
    fill: "none", stroke: "#7a4450", "stroke-width": 5, "stroke-linecap": "round",
  }, svg);
  return svg;
}

function scratchGrid() {
  const svg = svgEl("svg", {
    class: "grid-scratch",
    viewBox: "0 0 300 300",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });
  const marks = [
    [100, 6, 102, 294],
    [200, 8, 197, 292],
    [8, 100, 292, 103],
    [6, 200, 294, 198],
  ];
  for (const [x1, y1, x2, y2] of marks) {
    svgEl("path", {
      d: `M ${x1} ${y1} Q ${(x1 + x2) / 2 + 3} ${(y1 + y2) / 2 - 2} ${x2} ${y2}`,
      fill: "none",
      stroke: "#2f2a24",
      "stroke-width": 1.7,
      "stroke-linecap": "round",
      opacity: 0.62,
    }, svg);
  }
  return svg;
}

function ruledPaper() {
  const svg = svgEl("svg", { class: "ruled", viewBox: "0 0 300 340", preserveAspectRatio: "none", "aria-hidden": "true" });
  for (let y = 32; y < 340; y += 28) {
    const wobble = y % 56 === 32 ? 2 : -1;
    svgEl("path", {
      d: `M 6 ${y} Q 90 ${y + wobble} 160 ${y + 1} T 294 ${y - wobble}`,
      fill: "none", stroke: "#b5a37a", "stroke-width": 1.2, opacity: 0.65,
    }, svg);
  }
  svgEl("path", { d: "M 38 6 L 36 332", stroke: "#c48a86", "stroke-width": 1.6, fill: "none", opacity: 0.85 }, svg);
  for (const y of [48, 170, 292]) {
    svgEl("circle", { cx: 16, cy: y, r: 7, fill: "#f4ecd9", stroke: "#5a5146", "stroke-width": 1.2 }, svg);
  }
  svgEl("ellipse", { cx: 236, cy: 262, rx: 34, ry: 24, fill: "none", stroke: "#b36b55", "stroke-width": 7, opacity: 0.28 }, svg);
  return svg;
}

export function mountNotebook(host, onBack) {
  const { root, body, back } = sheet(
    "Notebook",
    "Ink is yours. Pencil was already here.",
    onBack,
  );
  host.append(root);
  const page = el("div", { class: "page" });
  const board = el("div", { class: "board" });
  const note = el("p", { class: "quiet note-status", text: "Your turn." });
  const again = el("button", { type: "button", class: "texty", text: "new game" });
  page.append(ruledPaper(), board);
  board.append(scratchGrid());
  body.append(page, note, again);

  let boardState = Array(9).fill("");
  let locked = false;
  let over = false;
  const rng = mulberry32((Date.now() % 100000) >>> 0);
  const cells = [];

  const overlay = svgEl("svg", {
    class: "winline", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true",
  });
  board.append(overlay);

  function paint() {
    cells.forEach((cell, i) => {
      cell.replaceChildren();
      if (boardState[i] === "x") cell.append(scratchX());
      if (boardState[i] === "o") cell.append(scratchO());
      const label = boardState[i] === "x" ? "your ink" : boardState[i] === "o" ? "their pencil" : "empty square";
      cell.setAttribute("aria-label", label);
      cell.disabled = over || Boolean(boardState[i]);
    });
  }

  function finish(result) {
    over = true;
    locked = true;
    if (result.line) {
      const center = (i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        return [(col + 0.5) * (100 / 3), (row + 0.5) * (100 / 3)];
      };
      const a = center(result.line[0]);
      const c = center(result.line[2]);
      const dx = c[0] - a[0];
      const dy = c[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      svgEl("path", {
        d: `M ${a[0] - (dx / len) * 6} ${a[1] - (dy / len) * 6} Q ${(a[0] + c[0]) / 2 + 1} ${(a[1] + c[1]) / 2 - 1} ${c[0] + (dx / len) * 6} ${c[1] + (dy / len) * 6}`,
        fill: "none",
        stroke: "#2f2a24",
        "stroke-width": 2.2,
        "stroke-linecap": "round",
      }, overlay);
    }
    if (result.player === "x") note.textContent = "Your mark holds.";
    else if (result.player === "o") note.textContent = "Pencil got there.";
    else note.textContent = "A draw.";
    paint();
  }

  function theirTurn() {
    const found = winner(boardState);
    if (found) {
      finish(found);
      return;
    }
    locked = true;
    note.textContent = "Pencil.";
    window.setTimeout(() => {
      if (over) return;
      const move = aiChoose(boardState, rng);
      if (move >= 0) boardState[move] = "o";
      const after = winner(boardState);
      locked = false;
      if (after) finish(after);
      else {
        note.textContent = "Your turn.";
        paint();
      }
    }, 700);
  }

  for (let i = 0; i < 9; i += 1) {
    const cell = el("button", { type: "button", class: "cell", "aria-label": "empty square" });
    cell.addEventListener("click", () => {
      if (locked || over || boardState[i]) return;
      boardState[i] = "x";
      paint();
      const found = winner(boardState);
      if (found) finish(found);
      else theirTurn();
    });
    cells.push(cell);
    board.append(cell);
  }
  again.addEventListener("click", () => {
    boardState = Array(9).fill("");
    locked = false;
    over = false;
    overlay.replaceChildren();
    note.textContent = "Your turn.";
    paint();
  });
  paint();
  back.focus();
  return () => {};
}

export function openGame(id, host, onBack) {
  host.hidden = false;
  host.replaceChildren();
  let closeInner = () => {};
  const close = () => {
    closeInner();
    host.hidden = true;
    host.replaceChildren();
    onBack();
  };
  if (id === "pigeons") closeInner = mountPigeons(host, close);
  else if (id === "leaves") closeInner = mountLeaves(host, close);
  else closeInner = mountNotebook(host, close);
  return close;
}
