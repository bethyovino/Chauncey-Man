// Ms. Pac-Man — original maze-chase implementation (canvas + vanilla JS)

const TILE = 16;
const COLS = 28;
const ROWS = 31;

// # = wall, X = off-maze void (solid, not drawn), . = dot, o = power pellet,
// ' ' = open path, _ = ghost-house interior (open, no dot)
const MAZE_TEXT = [
  "############################",
  "#............##............#",
  "#.####.#####.##.#####.####.#",
  "#o####.#####.##.#####.####o#",
  "#.####.#####.##.#####.####.#",
  "#..........................#",
  "#.####.##.########.##.####.#",
  "#.####.##.########.##.####.#",
  "#......##....##....##......#",
  "######.##### ## #####.######",
  "XXXXX#.##### ## #####.#XXXXX",
  "XXXXX#.##          ##.#XXXXX",
  "XXXXX#.## ###__### ##.#XXXXX",
  "######.## #______# ##.######",
  "      .   #______#   .      ",
  "######.## #______# ##.######",
  "XXXXX#.## ######## ##.#XXXXX",
  "XXXXX#.##          ##.#XXXXX",
  "XXXXX#.## ######## ##.#XXXXX",
  "######.## ######## ##.######",
  "#............##............#",
  "#.####.#####.##.#####.####.#",
  "#.####.#####.##.#####.####.#",
  "#o..##................##..o#",
  "###.##.##.########.##.##.###",
  "###.##.##.########.##.##.###",
  "#......##....##....##......#",
  "#.##########.##.##########.#",
  "#.##########.##.##########.#",
  "#..........................#",
  "############################",
];

let grid = [];
let dotsRemaining = 0;

function buildGrid() {
  grid = MAZE_TEXT.map((row) => row.split(""));
  dotsRemaining = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (ch === "." || ch === "o") dotsRemaining++;
    }
  }
}

function isWall(col, row) {
  // Only columns wrap (the side tunnel); the top and bottom edges are solid.
  if (row < 0 || row >= ROWS) return true;
  if (col < 0 || col >= COLS) return true;
  const ch = grid[row][col];
  return ch === "#" || ch === "X";
}

function wrapCol(col) {
  if (col < 0) return COLS - 1;
  if (col >= COLS) return 0;
  return col;
}

const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

function makeActor(col, row, color) {
  return {
    col,
    row,
    x: col * TILE,
    y: row * TILE,
    dir: "left",
    nextDir: "left",
    speed: 1.6,
    color,
  };
}

let pac, ghosts, score, lives, running, won, lost;
let frightenedTimer = 0;
const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const messageEl = document.getElementById("message");
const startBtn = document.getElementById("start-btn");

function resetActors() {
  pac = makeActor(13, 23, "#f6c15e");
  pac.speed = 1.8;
  ghosts = [
    { ...makeActor(13, 11, "#ff5aa8"), scatter: { col: 26, row: 1 }, lead: 0 },
    { ...makeActor(12, 14, "#5ad1ff"), scatter: { col: 1, row: 1 }, lead: 4 },
    { ...makeActor(14, 14, "#ffb04a"), scatter: { col: 26, row: 29 }, lead: -4 },
    { ...makeActor(13, 14, "#8cff5a"), scatter: { col: 1, row: 29 }, lead: 8 },
  ];
  frightenedTimer = 0;
}

function init() {
  buildGrid();
  score = 0;
  lives = 3;
  running = false;
  won = false;
  lost = false;
  resetActors();
  updateHud();
}

function updateHud() {
  scoreEl.textContent = "SCORE: " + score;
  livesEl.textContent = "LIVES: " + "●".repeat(Math.max(lives, 0));
}

function centerOf(actor) {
  return { cx: actor.x + TILE / 2, cy: actor.y + TILE / 2 };
}

function canMove(col, row, dir) {
  const d = DIRS[dir];
  if (!d) return false;
  return !isWall(wrapCol(col + d.dx), row + d.dy);
}

function onAnchor(actor) {
  return (
    Math.abs(actor.x - actor.col * TILE) < 1e-6 && Math.abs(actor.y - actor.row * TILE) < 1e-6
  );
}

// Grid-snapped movement: an actor only ever travels between adjacent tile
// anchors and re-decides its direction exactly on an anchor, so no amount of
// float drift can let it skip a wall check.
function moveAlong(actor, speed, decide) {
  let budget = speed;
  let guard = 0;
  while (budget > 1e-9 && guard++ < 8) {
    if (onAnchor(actor)) {
      decide(actor);
      if (!canMove(actor.col, actor.row, actor.dir)) {
        actor.dir = "none";
        return;
      }
    }
    const d = DIRS[actor.dir];
    if (!d) return;
    const traveled = Math.abs(actor.x - actor.col * TILE) + Math.abs(actor.y - actor.row * TILE);
    const remaining = TILE - traveled;
    if (budget >= remaining) {
      actor.col = wrapCol(actor.col + d.dx);
      actor.row = actor.row + d.dy;
      actor.x = actor.col * TILE;
      actor.y = actor.row * TILE;
      budget -= remaining;
    } else {
      actor.x += d.dx * budget;
      actor.y += d.dy * budget;
      budget = 0;
    }
  }
}

function movePac(speed) {
  moveAlong(pac, speed, (a) => {
    if (canMove(a.col, a.row, a.nextDir)) a.dir = a.nextDir;
  });
}

function eatDots() {
  const col = pac.col;
  const row = pac.row;
  const ch = grid[row] && grid[row][col];
  if (ch === "." || ch === "o") {
    grid[row][col] = " ";
    dotsRemaining--;
    score += ch === "o" ? 50 : 10;
    if (ch === "o") {
      frightenedTimer = 360; // ~6 seconds at 60fps
    }
    updateHud();
    if (dotsRemaining <= 0) {
      won = true;
      running = false;
      showMessage("YOU WIN!", "Final score: " + score);
    }
  }
}

function ghostTarget(g) {
  if (frightenedTimer > 0) {
    // flee toward the opposite corner from Pac-Man
    return {
      col: g.scatter.col + (13 - pac.col > 0 ? -6 : 6),
      row: g.scatter.row,
    };
  }
  // Each ghost aims a different distance ahead of Chauncey so they spread out.
  const d = DIRS[pac.dir] || { dx: 0, dy: 0 };
  return { col: pac.col + d.dx * g.lead, row: pac.row + d.dy * g.lead };
}

function chooseGhostDir(g) {
  const target = ghostTarget(g);
  const options = ["up", "down", "left", "right"].filter((dir) => {
    if (dir === opposite(g.dir)) return false;
    return canMove(g.col, g.row, dir);
  });
  if (options.length === 0) {
    return canMove(g.col, g.row, opposite(g.dir)) ? opposite(g.dir) : "none";
  }
  let best = options[0];
  let bestDist = Infinity;
  for (const dir of options) {
    const d = DIRS[dir];
    const nc = g.col + d.dx;
    const nr = g.row + d.dy;
    const dist = (nc - target.col) ** 2 + (nr - target.row) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

function opposite(dir) {
  return { up: "down", down: "up", left: "right", right: "left", none: "none" }[dir];
}

function updateGhosts() {
  const speed = frightenedTimer > 0 ? 0.95 : 1.35;
  for (const g of ghosts) {
    moveAlong(g, speed, (a) => {
      const choice = chooseGhostDir(a);
      if (canMove(a.col, a.row, choice)) a.dir = choice;
    });
    // A ghost that dead-ends still has to turn around.
    if (g.dir === "none") {
      g.dir = ["up", "down", "left", "right"].find((d) => canMove(g.col, g.row, d)) || "none";
    }
  }
}

function checkGhostCollisions() {
  for (const g of ghosts) {
    const dx = g.x - pac.x;
    const dy = g.y - pac.y;
    if (Math.abs(dx) < TILE * 0.6 && Math.abs(dy) < TILE * 0.6) {
      if (frightenedTimer > 0) {
        score += 200;
        updateHud();
        g.col = 13;
        g.row = 14;
        g.x = g.col * TILE;
        g.y = g.row * TILE;
      } else {
        loseLife();
        return;
      }
    }
  }
}

function loseLife() {
  lives--;
  updateHud();
  if (lives <= 0) {
    lost = true;
    running = false;
    showMessage("GAME OVER", "Final score: " + score);
  } else {
    resetActors();
  }
}

function showMessage(title, subtitle) {
  messageEl.classList.remove("hidden");
  messageEl.querySelector("h1").textContent = title;
  messageEl.querySelector("p").textContent = subtitle;
  startBtn.textContent = "Play Again";
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // maze
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const ch = grid[row][col];
      const x = col * TILE;
      const y = row * TILE;
      if (ch === "#") {
        drawWallTile(col, row, x, y);
      } else if (ch === ".") {
        ctx.fillStyle = "#ffd7a8";
        ctx.beginPath();
        ctx.arc(x + TILE / 2, y + TILE / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ch === "o") {
        ctx.fillStyle = "#ffd7a8";
        ctx.beginPath();
        ctx.arc(x + TILE / 2, y + TILE / 2, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // pac-man
  drawPac();

  // ghosts
  for (const g of ghosts) {
    drawGhost(g);
  }
}

function wallAt(col, row) {
  if (row < 0 || row >= ROWS) return false;
  if (col < 0 || col >= COLS) return false;
  return grid[row][col] === "#";
}

// Classic maze look: outline only the wall edges that face a corridor.
function drawWallTile(col, row, x, y) {
  ctx.strokeStyle = "#2f5cff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (!wallAt(col, row - 1)) {
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x + TILE, y + 1);
  }
  if (!wallAt(col, row + 1)) {
    ctx.moveTo(x, y + TILE - 1);
    ctx.lineTo(x + TILE, y + TILE - 1);
  }
  if (!wallAt(col - 1, row)) {
    ctx.moveTo(x + 1, y);
    ctx.lineTo(x + 1, y + TILE);
  }
  if (!wallAt(col + 1, row)) {
    ctx.moveTo(x + TILE - 1, y);
    ctx.lineTo(x + TILE - 1, y + TILE);
  }
  ctx.stroke();
}

let puffPhase = 0;
function drawPac() {
  // Chauncey the puffer fish — player character
  puffPhase += 0.12;
  const puff = 1 + Math.sin(puffPhase) * 0.06;
  const cx = pac.x + TILE / 2;
  const cy = pac.y + TILE / 2;
  const facing = { right: 1, left: -1, up: 1, down: 1, none: 1 }[pac.dir] ?? 1;
  const r = (TILE / 2 - 1) * puff;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing, 1);

  // fins first so they read as wings behind the body
  ctx.fillStyle = "#d18d2a";
  const fin = (fx, fy, fr, rot) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, fr, fr * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  fin(-r * 0.72, -r * 1.02, r * 0.62, -1.05);
  fin(r * 0.72, -r * 1.02, r * 0.62, 1.05);
  fin(-r * 1.05, r * 0.02, r * 0.5, -0.25);

  // spiky body
  ctx.fillStyle = pac.color;
  ctx.beginPath();
  const spikes = 12;
  for (let i = 0; i < spikes; i++) {
    const a1 = (i / spikes) * Math.PI * 2;
    const a2 = ((i + 0.5) / spikes) * Math.PI * 2;
    const a3 = ((i + 1) / spikes) * Math.PI * 2;
    ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    ctx.lineTo(Math.cos(a2) * (r + 2.2), Math.sin(a2) * (r + 2.2));
    ctx.lineTo(Math.cos(a3) * r, Math.sin(a3) * r);
  }
  ctx.closePath();
  ctx.fill();

  // belly
  ctx.fillStyle = "#fbdfae";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.42, r * 0.62, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.globalAlpha = 0.8;
  [[-2, r * 0.2, 0.8], [3, r * 0.5, 1], [-1, r * 0.6, 0.6], [1.5, r * 0.05, 0.7]].forEach(
    ([dx, dy, rr]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  );
  ctx.globalAlpha = 1;

  // eyes
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.15, r * 0.24, 0, Math.PI * 2);
  ctx.arc(r * 0.28, -r * 0.15, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7a4a1e";
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.15, r * 0.11, 0, Math.PI * 2);
  ctx.arc(r * 0.28, -r * 0.15, r * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // mouth
  ctx.strokeStyle = "#7a4a1e";
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, r * 0.15, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

function drawGhost(g) {
  const x = g.x;
  const y = g.y;
  const flee = frightenedTimer > 0;
  ctx.fillStyle = flee ? "#3b3bd6" : g.color;
  ctx.beginPath();
  ctx.arc(x + TILE / 2, y + TILE / 2 - 2, TILE / 2 - 1, Math.PI, 0);
  ctx.lineTo(x + TILE - 1, y + TILE - 2);
  for (let i = 0; i < 3; i++) {
    const bx = x + TILE - 1 - (i + 0.5) * ((TILE - 2) / 3);
    ctx.lineTo(bx, y + TILE - 2 - (i % 2 === 0 ? 4 : 0));
  }
  ctx.lineTo(x + 1, y + TILE - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x + TILE / 2 - 3, y + TILE / 2 - 2, 2.4, 0, Math.PI * 2);
  ctx.arc(x + TILE / 2 + 3, y + TILE / 2 - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1a3a";
  ctx.beginPath();
  ctx.arc(x + TILE / 2 - 3, y + TILE / 2 - 2, 1.1, 0, Math.PI * 2);
  ctx.arc(x + TILE / 2 + 3, y + TILE / 2 - 2, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

// Only the newest loop is allowed to run, so starting a new game can never
// leave an older loop running alongside it (which made the game speed up).
let loopId = 0;

function tick(myLoop) {
  if (!running || myLoop !== loopId) return;
  try {
    movePac(pac.speed);
    eatDots();
    updateGhosts();
    checkGhostCollisions();
    if (frightenedTimer > 0) frightenedTimer--;
    draw();
  } catch (err) {
    // Never die silently: a thrown frame would otherwise break the rAF chain
    // and freeze the game with no explanation.
    running = false;
    console.error("Chauncey-Man stopped on an error:", err);
    showMessage("SOMETHING BROKE", "See the browser console");
    return;
  }
  requestAnimationFrame(() => tick(myLoop));
}

function startLoop() {
  loopId++;
  const myLoop = loopId;
  requestAnimationFrame(() => tick(myLoop));
}

function setDirFromKey(e) {
  const map = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    w: "up",
    s: "down",
    a: "left",
    d: "right",
    W: "up",
    S: "down",
    A: "left",
    D: "right",
  };
  const dir = map[e.key];
  if (dir) {
    pac.nextDir = dir;
    e.preventDefault();
  }
}

window.addEventListener("keydown", setDirFromKey);

startBtn.addEventListener("click", () => {
  // Drop focus, or a later Space/Enter re-clicks the button and restarts the game.
  startBtn.blur();
  init();
  messageEl.classList.add("hidden");
  running = true;
  draw();
  startLoop();
});

init();
draw();
