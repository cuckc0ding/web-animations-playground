// Tower Defense Grid — 2D tower defense on a hexagon grid subdivided into
// triangles. Wall pieces are any combination of connected triangles (stamp a
// shape or drag-paint), may extend beyond the hexagon grid, and a tower can
// only be placed on a wall triangle. Enemies pathfind (A*) over the triangle
// graph from the spawn portal to the star camp; the dashed guide line shows
// their current route. Walls may not seal the route completely.

'use strict';

// --- Board geometry -----------------------------------------------------------

const W = 1160;
const H = 900;
const CX = W / 2;
const CY = H / 2;
const R = 44; // hexagon radius (centre to corner), pointy-top hexagons
const BOARD_RADIUS = 4; // hexagons in the grid
const EXT_RADIUS = 6; // triangles exist this far out, so walls can extend beyond

const SQRT3 = Math.sqrt(3);

function hexCenter(q, r) {
  return { x: CX + SQRT3 * R * (q + r / 2), y: CY + 1.5 * R * r };
}

function hexCorner(center, i) {
  const angle = (Math.PI / 180) * (60 * i - 30);
  return { x: center.x + R * Math.cos(angle), y: center.y + R * Math.sin(angle) };
}

const keyOf = (p) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`;

// Every hexagon is split into 6 triangles (centre + one edge). Triangles from
// neighbouring hexagons share an edge, forming one connected triangle graph
// that extends past the board edge.
const triangles = [];
const hexes = [];
for (let q = -EXT_RADIUS; q <= EXT_RADIUS; q += 1) {
  for (let r = -EXT_RADIUS; r <= EXT_RADIUS; r += 1) {
    const s = -q - r;
    if (Math.abs(s) > EXT_RADIUS) continue;
    const center = hexCenter(q, r);
    const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
    const hex = { q, r, center, dist, corners: [], triangles: [] };
    for (let i = 0; i < 6; i += 1) hex.corners.push(hexCorner(center, i));
    for (let i = 0; i < 6; i += 1) {
      const a = center;
      const b = hex.corners[i];
      const c = hex.corners[(i + 1) % 6];
      const tri = {
        id: triangles.length,
        hex,
        sector: i,
        points: [a, b, c],
        centroid: { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 },
        neighbors: [],
        wall: false,
        tower: null,
      };
      hex.triangles.push(tri);
      triangles.push(tri);
    }
    hexes.push(hex);
  }
}

// Adjacency: triangles sharing an edge (two vertices).
const edgeOwners = new Map();
for (const tri of triangles) {
  for (let i = 0; i < 3; i += 1) {
    const a = keyOf(tri.points[i]);
    const b = keyOf(tri.points[(i + 1) % 3]);
    const edge = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!edgeOwners.has(edge)) edgeOwners.set(edge, []);
    edgeOwners.get(edge).push(tri);
  }
}
for (const owners of edgeOwners.values()) {
  if (owners.length === 2) {
    owners[0].neighbors.push(owners[1]);
    owners[1].neighbors.push(owners[0]);
  }
}

const camp = { x: CX, y: CY };
const spawn = { x: 46, y: CY };
const campHex = hexes.find((h) => h.q === 0 && h.r === 0);
const campTriangles = new Set(campHex.triangles.map((t) => t.id));

function nearestTriangle(point) {
  let best = null;
  let bestDist = Infinity;
  for (const tri of triangles) {
    const d = (tri.centroid.x - point.x) ** 2 + (tri.centroid.y - point.y) ** 2;
    if (d < bestDist) { bestDist = d; best = tri; }
  }
  return best;
}
const spawnTriangle = nearestTriangle(spawn);
const protectedTriangles = new Set([
  ...campTriangles,
  spawnTriangle.id,
  ...spawnTriangle.neighbors.map((t) => t.id),
]);

// --- Pathfinding (A* over triangle centroids) ---------------------------------

function findPath(startTri, blockedExtra = null) {
  const blocked = (tri) => tri.wall || (blockedExtra && blockedExtra.has(tri.id));
  if (blocked(startTri)) return null;
  const open = new Map([[startTri.id, 0]]);
  const cameFrom = new Map();
  const gScore = new Map([[startTri.id, 0]]);
  const heuristic = (tri) => Math.hypot(tri.centroid.x - camp.x, tri.centroid.y - camp.y);
  while (open.size > 0) {
    let current = null;
    let bestF = Infinity;
    for (const [id, f] of open) {
      if (f < bestF) { bestF = f; current = triangles[id]; }
    }
    if (campTriangles.has(current.id)) {
      const path = [current];
      let node = current;
      while (cameFrom.has(node.id)) {
        node = cameFrom.get(node.id);
        path.unshift(node);
      }
      return path;
    }
    open.delete(current.id);
    for (const next of current.neighbors) {
      if (blocked(next) && !campTriangles.has(next.id)) continue;
      const g = gScore.get(current.id)
        + Math.hypot(next.centroid.x - current.centroid.x,
                     next.centroid.y - current.centroid.y);
      if (g < (gScore.get(next.id) ?? Infinity)) {
        gScore.set(next.id, g);
        cameFrom.set(next.id, current);
        open.set(next.id, g + heuristic(next));
      }
    }
  }
  return null;
}

let guidePath = findPath(spawnTriangle);
function refreshGuide() {
  guidePath = findPath(spawnTriangle);
}

// --- Game state -----------------------------------------------------------------

const WALL_COST = 6;
const TOWER_COST = 70;
const TOWER_RANGE = 150;
const TOWER_DAMAGE = 14;
const TOWER_INTERVAL = 0.55;

const state = {
  gold: 240,
  lives: 20,
  wave: 0,
  tool: 'wall',
  piece: 'single',
  rotation: 0, // multiples of 60 degrees
  enemies: [],
  projectiles: [],
  spawning: 0,
  spawnTimer: 0,
  waveActive: false,
  paused: false,
  speed: 1,
  over: false,
  hover: null, // triangle under cursor
  hoverPoint: null,
  painting: false,
  message: '',
};

function setMessage(text) {
  state.message = text;
  document.getElementById('message').textContent = text;
}

function syncHud() {
  document.getElementById('gold').textContent = state.gold;
  document.getElementById('lives').textContent = state.lives;
  document.getElementById('wave').textContent = state.wave;
  document.getElementById('enemies').textContent = state.enemies.length + state.spawning;
  document.getElementById('start-wave').disabled = state.waveActive || state.over;
}

// --- Wall pieces: connected-triangle shapes -------------------------------------
// The hexagon piece is the 6 triangles around the seed's nearest vertex.

// Shapes are built from the seed triangle's edge-neighbours (sorted by
// angle); rotation picks which neighbour the shape grows toward. Dragging
// with the single piece paints any other connected combination.
function sortedNeighbors(tri) {
  return [...tri.neighbors].sort((a, b) =>
    Math.atan2(a.centroid.y - tri.centroid.y, a.centroid.x - tri.centroid.x)
    - Math.atan2(b.centroid.y - tri.centroid.y, b.centroid.x - tri.centroid.x));
}

function pieceTriangles(seed, point) {
  if (!seed) return [];
  if (state.piece === 'hexagon') {
    let vertex = seed.points[0];
    let best = Infinity;
    for (const p of seed.points) {
      const d = point ? (p.x - point.x) ** 2 + (p.y - point.y) ** 2 : 0;
      if (d < best) { best = d; vertex = p; }
    }
    const vk = keyOf(vertex);
    return triangles.filter((tri) => tri.points.some((p) => keyOf(p) === vk));
  }
  const neighbors = sortedNeighbors(seed);
  const a = state.rotation % neighbors.length;
  const pick = (i) => neighbors[(a + i) % neighbors.length];
  switch (state.piece) {
    case 'pair': return [seed, pick(0)];
    case 'triad': return [seed, pick(0), pick(1)];
    case 'quad': return [seed, ...neighbors];
    default: return [seed];
  }
}

function wallPlacement(seed, point) {
  const cells = pieceTriangles(seed, point);
  const fresh = cells.filter((tri) => !tri.wall);
  const cost = fresh.length * WALL_COST;
  let ok = fresh.length > 0 && cost <= state.gold;
  let reason = '';
  if (cells.some((tri) => protectedTriangles.has(tri.id))) {
    ok = false; reason = 'Cannot build on the camp or the spawn portal.';
  } else if (fresh.length === 0) {
    ok = false; reason = 'Already walled there.';
  } else if (cost > state.gold) {
    ok = false; reason = `Not enough gold (piece costs ${cost}).`;
  } else if (!findPath(spawnTriangle, new Set(fresh.map((t) => t.id)))) {
    ok = false; reason = 'That would seal the path to the camp.';
  }
  return { cells, fresh, cost, ok, reason };
}

function placeWall(seed, point) {
  const { fresh, cost, ok, reason } = wallPlacement(seed, point);
  if (!ok) { if (reason) setMessage(reason); return false; }
  for (const tri of fresh) tri.wall = true;
  state.gold -= cost;
  refreshGuide();
  rerouteEnemies();
  setMessage('');
  syncHud();
  return true;
}

function placeTower(tri) {
  if (!tri) return;
  if (!tri.wall) { setMessage('A tower needs a wall piece below it.'); return; }
  if (tri.tower) { setMessage('That wall triangle already has a tower.'); return; }
  if (state.gold < TOWER_COST) { setMessage(`Not enough gold (tower costs ${TOWER_COST}).`); return; }
  state.gold -= TOWER_COST;
  tri.tower = { tri, cooldown: 0, angle: -Math.PI / 2 };
  setMessage('');
  syncHud();
}

function erase(tri) {
  if (!tri) return;
  if (tri.tower) {
    tri.tower = null;
    state.gold += Math.floor(TOWER_COST / 2);
  } else if (tri.wall) {
    tri.wall = false;
    state.gold += Math.floor(WALL_COST / 2);
    refreshGuide();
    rerouteEnemies();
  }
  syncHud();
}

// --- Enemies and combat -----------------------------------------------------------

function rerouteEnemies() {
  for (const enemy of state.enemies) {
    const node = nearestTriangle(enemy);
    const start = node.wall
      ? node.neighbors.find((t) => !t.wall) || spawnTriangle
      : node;
    const path = findPath(start);
    if (path) {
      enemy.path = [{ x: enemy.x, y: enemy.y },
                    ...path.map((t) => t.centroid), camp];
      enemy.pathIndex = 1;
    }
  }
}

function startWave() {
  if (state.waveActive || state.over) return;
  state.wave += 1;
  state.spawning = 7 + state.wave * 2;
  state.spawnTimer = 0;
  state.waveActive = true;
  setMessage(`Wave ${state.wave} incoming.`);
  syncHud();
}

function spawnEnemy() {
  const hp = Math.round(34 * (1.32 ** (state.wave - 1)) + state.wave * 6);
  const path = guidePath
    ? [spawn, ...guidePath.map((t) => t.centroid), camp]
    : [spawn, camp];
  state.enemies.push({
    x: spawn.x,
    y: spawn.y,
    hp,
    maxHp: hp,
    speed: 46 + Math.min(30, state.wave * 2.2),
    reward: 7 + Math.floor(state.wave * 0.8),
    path,
    pathIndex: 1,
    progress: 0,
  });
}

function update(dt) {
  if (state.paused || state.over) return;

  if (state.spawning > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.spawning -= 1;
      state.spawnTimer = Math.max(0.45, 1.05 - state.wave * 0.04);
      syncHud();
    }
  }

  for (const enemy of state.enemies) {
    let move = enemy.speed * dt;
    while (move > 0 && enemy.pathIndex < enemy.path.length) {
      const target = enemy.path[enemy.pathIndex];
      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= move) {
        enemy.x = target.x;
        enemy.y = target.y;
        enemy.progress += dist;
        move -= dist;
        enemy.pathIndex += 1;
      } else {
        enemy.x += (dx / dist) * move;
        enemy.y += (dy / dist) * move;
        enemy.progress += move;
        move = 0;
      }
    }
    if (enemy.pathIndex >= enemy.path.length) enemy.reachedCamp = true;
  }

  for (const tri of triangles) {
    const tower = tri.tower;
    if (!tower) continue;
    tower.cooldown -= dt;
    let target = null;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dist = Math.hypot(enemy.x - tri.centroid.x, enemy.y - tri.centroid.y);
      if (dist <= TOWER_RANGE && (!target || enemy.progress > target.progress)) {
        target = enemy;
      }
    }
    if (target) {
      tower.angle = Math.atan2(target.y - tri.centroid.y, target.x - tri.centroid.x);
      if (tower.cooldown <= 0) {
        tower.cooldown = TOWER_INTERVAL;
        state.projectiles.push({
          x: tri.centroid.x, y: tri.centroid.y, target, damage: TOWER_DAMAGE,
        });
      }
    }
  }

  for (const shot of state.projectiles) {
    const target = shot.target;
    if (target.hp <= 0) { shot.dead = true; continue; }
    const dx = target.x - shot.x;
    const dy = target.y - shot.y;
    const dist = Math.hypot(dx, dy);
    const move = 340 * dt;
    if (dist <= move + 4) {
      target.hp -= shot.damage;
      shot.dead = true;
      if (target.hp <= 0 && !target.rewarded) {
        target.rewarded = true;
        state.gold += target.reward;
      }
    } else {
      shot.x += (dx / dist) * move;
      shot.y += (dy / dist) * move;
    }
  }
  state.projectiles = state.projectiles.filter((s) => !s.dead);

  const before = state.enemies.length;
  state.enemies = state.enemies.filter((enemy) => {
    if (enemy.reachedCamp) {
      state.lives -= 1;
      return false;
    }
    return enemy.hp > 0;
  });
  if (state.enemies.length !== before) syncHud();

  if (state.lives <= 0) {
    state.lives = 0;
    state.over = true;
    setMessage(`The camp has fallen on wave ${state.wave}. Reset to play again.`);
    syncHud();
    return;
  }

  if (state.waveActive && state.spawning === 0 && state.enemies.length === 0) {
    state.waveActive = false;
    const bonus = 24 + state.wave * 4;
    state.gold += bonus;
    setMessage(`Wave ${state.wave} cleared. Bonus ${bonus} gold.`);
    syncHud();
  }
}

// --- Drawing ------------------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function tracePath(points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

function drawStar(x, y, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + radius * Math.cos(angle);
    const py = y + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function draw(time) {
  ctx.clearRect(0, 0, W, H);

  // Hexagons: board filled, the ring beyond faint (walls may extend there).
  for (const hex of hexes) {
    tracePath(hex.corners);
    if (hex.dist <= BOARD_RADIUS) {
      ctx.fillStyle = (hex.q - hex.r) % 2 === 0 ? '#182636' : '#15212f';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.015)';
      ctx.fill();
    }
  }
  // Triangle subdivision.
  ctx.strokeStyle = 'rgba(148,180,220,0.16)';
  ctx.lineWidth = 1;
  for (const tri of triangles) {
    if (tri.hex.dist > EXT_RADIUS) continue;
    tracePath(tri.points);
    ctx.stroke();
  }
  // Hexagon outlines on top.
  for (const hex of hexes) {
    tracePath(hex.corners);
    ctx.strokeStyle = hex.dist <= BOARD_RADIUS
      ? 'rgba(148,180,220,0.5)' : 'rgba(148,180,220,0.14)';
    ctx.lineWidth = hex.dist <= BOARD_RADIUS ? 1.6 : 1;
    ctx.stroke();
  }

  // Guide line: spawn -> current enemy route -> camp.
  if (guidePath) {
    ctx.beginPath();
    ctx.moveTo(spawn.x, spawn.y);
    for (const tri of guidePath) ctx.lineTo(tri.centroid.x, tri.centroid.y);
    ctx.lineTo(camp.x, camp.y);
    ctx.strokeStyle = 'rgba(255,215,94,0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -(time / 28) % 17;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Wall triangles, with a heavier outline where the piece meets open ground.
  for (const tri of triangles) {
    if (!tri.wall) continue;
    tracePath(tri.points);
    ctx.fillStyle = tri.hex.dist <= BOARD_RADIUS ? '#8a6f4d' : '#77603f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,26,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.strokeStyle = '#e8cf9f';
  ctx.lineWidth = 2.2;
  for (const tri of triangles) {
    if (!tri.wall) continue;
    for (let i = 0; i < 3; i += 1) {
      const a = tri.points[i];
      const b = tri.points[(i + 1) % 3];
      const neighbour = tri.neighbors.find((n) => {
        const keys = n.points.map(keyOf);
        return keys.includes(keyOf(a)) && keys.includes(keyOf(b));
      });
      if (!neighbour || !neighbour.wall) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  // Hover preview.
  if (state.hover && !state.over) {
    if (state.tool === 'wall') {
      const { cells, ok } = wallPlacement(state.hover, state.hoverPoint);
      for (const tri of cells) {
        tracePath(tri.points);
        ctx.fillStyle = ok ? 'rgba(110,231,200,0.45)' : 'rgba(255,90,90,0.45)';
        ctx.fill();
      }
    } else if (state.tool === 'tower') {
      tracePath(state.hover.points);
      ctx.fillStyle = state.hover.wall && !state.hover.tower
        ? 'rgba(110,231,200,0.45)' : 'rgba(255,90,90,0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(state.hover.centroid.x, state.hover.centroid.y, TOWER_RANGE, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(110,231,200,0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      tracePath(state.hover.points);
      ctx.fillStyle = 'rgba(255,90,90,0.4)';
      ctx.fill();
    }
  }

  // Towers standing on their wall triangles.
  for (const tri of triangles) {
    if (!tri.tower) continue;
    const { x, y } = tri.centroid;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#2e4a66';
    ctx.fill();
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 19 * Math.cos(tri.tower.angle), y + 19 * Math.sin(tri.tower.angle));
    ctx.strokeStyle = '#e8f6ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd75e';
    ctx.fill();
  }

  // Spawn portal.
  ctx.save();
  ctx.translate(spawn.x, spawn.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ff5a5a';
  ctx.strokeStyle = '#ffd2d2';
  ctx.lineWidth = 2;
  ctx.fillRect(-13, -13, 26, 26);
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.restore();
  ctx.fillStyle = '#ffb3b3';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPAWN', spawn.x, spawn.y + 38);

  // Camp: gold star.
  drawStar(camp.x, camp.y, 30, 13);
  ctx.fillStyle = '#ffd75e';
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a3';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('CAMP', camp.x, camp.y + 52);

  // Enemies.
  for (const enemy of state.enemies) {
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#d64545';
    ctx.fill();
    ctx.strokeStyle = '#ffd2d2';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(enemy.x - 4, enemy.y - 3, 2.2, 0, Math.PI * 2);
    ctx.arc(enemy.x + 4, enemy.y - 3, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    const frac = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(enemy.x - 13, enemy.y - 21, 26, 5);
    ctx.fillStyle = frac > 0.35 ? '#6ee7c8' : '#ff5a5a';
    ctx.fillRect(enemy.x - 13, enemy.y - 21, 26 * frac, 5);
  }

  // Projectiles.
  ctx.fillStyle = '#ffe9a3';
  for (const shot of state.projectiles) {
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Input ----------------------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

function triangleAt(point) {
  for (const tri of triangles) {
    const [a, b, c] = tri.points;
    const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    const alpha = ((b.y - c.y) * (point.x - c.x) + (c.x - b.x) * (point.y - c.y)) / d;
    const beta = ((c.y - a.y) * (point.x - c.x) + (a.x - c.x) * (point.y - c.y)) / d;
    const gamma = 1 - alpha - beta;
    if (alpha >= 0 && beta >= 0 && gamma >= 0) return tri;
  }
  return null;
}

function applyTool(point) {
  const tri = triangleAt(point);
  if (!tri || state.over) return;
  if (state.tool === 'wall') placeWall(tri, point);
  else if (state.tool === 'tower') placeTower(tri);
  else erase(tri);
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  state.hoverPoint = point;
  state.hover = triangleAt(point);
  if (state.painting && state.tool !== 'tower') applyTool(point);
});

canvas.addEventListener('pointerdown', (event) => {
  const point = canvasPoint(event);
  state.painting = true;
  canvas.setPointerCapture(event.pointerId);
  applyTool(point);
});

canvas.addEventListener('pointerup', () => { state.painting = false; });
canvas.addEventListener('pointerleave', () => {
  state.hover = null;
  state.hoverPoint = null;
  state.painting = false;
});

function selectButtons(selector, attr, value) {
  document.querySelectorAll(selector).forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset[attr] === value));
  });
}

document.querySelectorAll('[data-tool]').forEach((button) => {
  button.addEventListener('click', () => {
    state.tool = button.dataset.tool;
    selectButtons('[data-tool]', 'tool', state.tool);
  });
});

document.querySelectorAll('[data-piece]').forEach((button) => {
  button.addEventListener('click', () => {
    state.piece = button.dataset.piece;
    state.tool = 'wall';
    selectButtons('[data-piece]', 'piece', state.piece);
    selectButtons('[data-tool]', 'tool', state.tool);
  });
});

function rotate() {
  state.rotation = (state.rotation + 1) % 6;
}
document.getElementById('rotate').addEventListener('click', rotate);
window.addEventListener('keydown', (event) => {
  if (event.key === 'r' || event.key === 'R') rotate();
  if (event.key === '1') document.querySelector('[data-tool="wall"]').click();
  if (event.key === '2') document.querySelector('[data-tool="tower"]').click();
  if (event.key === '3') document.querySelector('[data-tool="erase"]').click();
});

document.getElementById('start-wave').addEventListener('click', startWave);
document.getElementById('pause').addEventListener('click', (event) => {
  state.paused = !state.paused;
  event.currentTarget.setAttribute('aria-pressed', String(state.paused));
  event.currentTarget.textContent = state.paused ? 'Resume' : 'Pause';
});
document.getElementById('speed').addEventListener('click', (event) => {
  state.speed = state.speed === 1 ? 2 : 1;
  event.currentTarget.setAttribute('aria-pressed', String(state.speed === 2));
});
document.getElementById('reset').addEventListener('click', () => {
  for (const tri of triangles) { tri.wall = false; tri.tower = null; }
  Object.assign(state, {
    gold: 240, lives: 20, wave: 0, enemies: [], projectiles: [],
    spawning: 0, waveActive: false, over: false, paused: false,
  });
  refreshGuide();
  setMessage('Build walls, put towers on them, then start wave 1.');
  syncHud();
});

// --- Main loop ---------------------------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000) * state.speed;
  lastTime = now;
  update(dt);
  draw(now);
  requestAnimationFrame(frame);
}

refreshGuide();
setMessage('Build walls, put towers on them, then start wave 1.');
syncHud();
requestAnimationFrame(frame);
