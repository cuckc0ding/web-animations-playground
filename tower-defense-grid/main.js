// Tower Defense Grid — 2D tower defense on a hexagon grid subdivided into
// triangles. Wall pieces are any combination of connected triangles (stamp a
// shape or drag-paint), may extend beyond the hexagon grid, and a tower can
// only be placed on a wall triangle. Walls divert enemies: several candidate
// routes around them are computed, each dashed guideline labelled with the
// percentage of enemies expected to take it (equal detours split 50/50), and
// hovering a wall piece previews the expected guidelines before placement.
// Wall pieces stack: placing on an existing wall raises
// its level (colour-coded), and a tower on a higher wall shoots further but
// cannot hit enemies in the deadzone beneath it.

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
        edgeNeighbors: [null, null, null], // neighbour across each edge
        wallLevel: 0,
        tower: null,
      };
      // Bounds for cheap exact rejects (cover rays, pointer hit tests).
      tri.minX = Math.min(a.x, b.x, c.x);
      tri.maxX = Math.max(a.x, b.x, c.x);
      tri.minY = Math.min(a.y, b.y, c.y);
      tri.maxY = Math.max(a.y, b.y, c.y);
      tri.radius = Math.max(
        Math.hypot(a.x - tri.centroid.x, a.y - tri.centroid.y),
        Math.hypot(b.x - tri.centroid.x, b.y - tri.centroid.y),
        Math.hypot(c.x - tri.centroid.x, c.y - tri.centroid.y));
      hex.triangles.push(tri);
      triangles.push(tri);
    }
    hexes.push(hex);
  }
}

// Adjacency: triangles sharing an edge (two vertices). Also record which
// neighbour sits across each of the 3 edges (for wall outlines) and which
// triangles meet at each vertex (for the hexagon piece), once, so drawing
// and hover never search for them per frame / per pointer move.
const edgeOwners = new Map();
const vertexTriangles = new Map();
for (const tri of triangles) {
  for (let i = 0; i < 3; i += 1) {
    const a = keyOf(tri.points[i]);
    const b = keyOf(tri.points[(i + 1) % 3]);
    const edge = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!edgeOwners.has(edge)) edgeOwners.set(edge, []);
    edgeOwners.get(edge).push([tri, i]);
    if (!vertexTriangles.has(a)) vertexTriangles.set(a, []);
    vertexTriangles.get(a).push(tri);
  }
}
for (const owners of edgeOwners.values()) {
  if (owners.length === 2) {
    const [[triA, edgeA], [triB, edgeB]] = owners;
    triA.neighbors.push(triB);
    triB.neighbors.push(triA);
    triA.edgeNeighbors[edgeA] = triB;
    triB.edgeNeighbors[edgeB] = triA;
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

// Static per-triangle search data, computed once: A* heuristic (distance
// to camp) and step cost to each neighbour (parallel to tri.neighbors).
for (const tri of triangles) {
  tri.heuristic = Math.hypot(tri.centroid.x - camp.x, tri.centroid.y - camp.y);
  tri.neighborCosts = tri.neighbors.map((next) =>
    Math.hypot(next.centroid.x - tri.centroid.x,
               next.centroid.y - tri.centroid.y)
    + Math.abs(next.centroid.y - camp.y) * 0.14);
}


// --- Routing: unique routes with likelihood percentages -----------------------
// Enemies are diverted by walls. We find the shortest route for each
// unique way around the walls over the triangle graph — the ones that are
// genuinely unique — distinct by which side of each connected wall
// component they pass — so routes differing by a single triangle don't
// count as separate. The shortest route takes the largest percentage
// share and the remainder splits among the next-shortest by relative cost,
// so equal detours split 50/50 and 100% only happens when no other unique
// route exists. Each enemy picks a route by those percentages. Hovering a
// wall piece recomputes the expected guidelines with that piece included,
// before it is placed.

function stepCost(a, b) {
  // Distance plus a slight preference for hugging the direct spawn->camp
  // line, so the unobstructed guideline is the straight route.
  return Math.hypot(b.centroid.x - a.centroid.x, b.centroid.y - a.centroid.y)
    + Math.abs(b.centroid.y - camp.y) * 0.14;
}

function pathCost(path) {
  let cost = 0;
  for (let i = 1; i < path.length; i += 1) cost += stepCost(path[i - 1], path[i]);
  return cost;
}

// A* from startTri to any camp triangle. bannedNodes/bannedEdges support
// Yen's spur searches; blockedExtra is a hovered wall piece not yet placed.
// Scratch buffers reused across searches (stamp technique instead of
// allocating Maps/Sets per call). Search order and heap tie-breaking are
// unchanged, so returned paths are identical to the allocating version.
const searchG = new Float64Array(triangles.length);
const searchFrom = new Int32Array(triangles.length);
const searchStamp = new Int32Array(triangles.length);
const settledStamp = new Int32Array(triangles.length);
let searchGen = 0;

function findPath(startTri, blockedExtra = null, bannedNodes = null, bannedEdges = null) {
  const blocked = (tri) => tri.wallLevel > 0
    || (blockedExtra && blockedExtra.has(tri.id))
    || (bannedNodes && bannedNodes.has(tri.id));
  if (blocked(startTri)) return null;
  searchGen += 1;
  const gen = searchGen;
  searchStamp[startTri.id] = gen;
  searchG[startTri.id] = 0;
  searchFrom[startTri.id] = -1;
  const heapF = [startTri.heuristic];
  const heapTri = [startTri];
  const heapPush = (f, tri) => {
    heapF.push(f);
    heapTri.push(tri);
    let i = heapF.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heapF[parent] <= heapF[i]) break;
      [heapF[parent], heapF[i]] = [heapF[i], heapF[parent]];
      [heapTri[parent], heapTri[i]] = [heapTri[i], heapTri[parent]];
      i = parent;
    }
  };
  const heapPop = () => {
    const top = heapTri[0];
    const lastF = heapF.pop();
    const lastTri = heapTri.pop();
    if (heapF.length > 0) {
      heapF[0] = lastF;
      heapTri[0] = lastTri;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let smallest = i;
        if (left < heapF.length && heapF[left] < heapF[smallest]) smallest = left;
        if (right < heapF.length && heapF[right] < heapF[smallest]) smallest = right;
        if (smallest === i) break;
        [heapF[smallest], heapF[i]] = [heapF[i], heapF[smallest]];
        [heapTri[smallest], heapTri[i]] = [heapTri[i], heapTri[smallest]];
        i = smallest;
      }
    }
    return top;
  };
  while (heapF.length > 0) {
    const current = heapPop();
    if (settledStamp[current.id] === gen) continue;
    settledStamp[current.id] = gen;
    if (campTriangles.has(current.id)) {
      const path = [current];
      let node = current;
      while (searchFrom[node.id] !== -1) {
        node = triangles[searchFrom[node.id]];
        path.unshift(node);
      }
      return { path, cost: pathCost(path) };
    }
    for (let i = 0; i < current.neighbors.length; i += 1) {
      const next = current.neighbors[i];
      if (blocked(next) && !campTriangles.has(next.id)) continue;
      if (bannedEdges && bannedEdges.has(`${current.id}>${next.id}`)) continue;
      const g = searchG[current.id] + current.neighborCosts[i];
      const known = searchStamp[next.id] === gen ? searchG[next.id] : Infinity;
      if (g < known) {
        searchStamp[next.id] = gen;
        searchG[next.id] = g;
        searchFrom[next.id] = current.id;
        heapPush(g + next.heuristic, next);
      }
    }
  }
  return null;
}

// Topological uniqueness: a route is unique by which side of each connected
// wall component it passes (above/below), not by minor triangle variations.
function wallComponents(blockedExtra) {
  const blocked = triangles.filter((tri) => tri.wallLevel > 0
    || (blockedExtra && blockedExtra.has(tri.id)));
  const blockedIds = new Set(blocked.map((t) => t.id));
  const seen = new Set();
  const components = [];
  for (const tri of blocked) {
    if (seen.has(tri.id)) continue;
    const component = [];
    const stack = [tri];
    seen.add(tri.id);
    while (stack.length > 0) {
      const current = stack.pop();
      component.push(current);
      for (const next of current.neighbors) {
        if (blockedIds.has(next.id) && !seen.has(next.id)) {
          seen.add(next.id);
          stack.push(next);
        }
      }
    }
    components.push({
      x: component.reduce((sum, t) => sum + t.centroid.x, 0) / component.length,
      y: component.reduce((sum, t) => sum + t.centroid.y, 0) / component.length,
    });
  }
  return components.sort((a, b) => a.x - b.x);
}

function corridorSignature(path, components) {
  if (components.length === 0) return 'open';
  const points = path.map((t) => t.centroid);
  return components.map((component) => {
    let y = camp.y;
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      if ((a.x <= component.x && b.x >= component.x)
          || (a.x >= component.x && b.x <= component.x)) {
        const t = b.x === a.x ? 0 : (component.x - a.x) / (b.x - a.x);
        y = a.y + (b.y - a.y) * t;
        break;
      }
    }
    return y < component.y ? 'A' : 'B'; // above / below the wall component
  }).join('');
}

// Find the shortest route for each unique signature: the unconstrained
// route, plus routes forced to the other side of each wall component (and
// combinations when there are few components) via temporary side barriers.
// Routes from a start triangle depend only on board state; cache them
// per board version (rerouting many enemies after a placement, and the
// guide refresh, reuse the same computation).
let routesCache = { version: -1, byStart: new Map() };
function candidateRoutes(startTri, blockedExtra = null) {
  if (!blockedExtra) {
    if (routesCache.version !== boardVersion) {
      routesCache = { version: boardVersion, byStart: new Map() };
    }
    const cached = routesCache.byStart.get(startTri.id);
    if (cached) return cached;
    const routes = computeCandidateRoutes(startTri, null);
    routesCache.byStart.set(startTri.id, routes);
    return routes;
  }
  return computeCandidateRoutes(startTri, blockedExtra);
}

function computeCandidateRoutes(startTri, blockedExtra = null) {
  const first = findPath(startTri, blockedExtra);
  if (!first) return [];
  const components = wallComponents(blockedExtra);
  const routes = [first];
  if (components.length > 0) {
    const baseSignature = corridorSignature(first.path, components);
    // Try forcing routes to the other side of one component, pairs of
    // components, and all components. Only the flipped components get side
    // barriers; the rest of the route may choose sides freely, and any
    // resulting signature that is new counts as a unique route.
    const flipSets = [];
    for (let i = 0; i < components.length; i += 1) flipSets.push([i]);
    for (let i = 0; i < components.length; i += 1) {
      for (let j = i + 1; j < components.length; j += 1) flipSets.push([i, j]);
    }
    flipSets.push(components.map((_, i) => i));
    // Side barriers per component, built once and reused by every flip
    // set instead of rescanning all triangles per flip.
    const sideBarriers = components.map((component) => {
      const above = []; // barrier ids forcing a route below the component
      const below = [];
      for (const tri of triangles) {
        if (Math.abs(tri.centroid.x - component.x) > 58) continue;
        if (campTriangles.has(tri.id) || tri.id === spawnTriangle.id) continue;
        if (tri.centroid.y > component.y + 8) above.push(tri.id);
        if (tri.centroid.y < component.y - 8) below.push(tri.id);
      }
      return { A: above, B: below };
    });
    const seenSignatures = new Set([baseSignature]);
    for (const flipSet of flipSets) {
      const barriers = new Set(blockedExtra || []);
      for (const i of flipSet) {
        const assigned = baseSignature[i] === 'A' ? 'B' : 'A';
        for (const id of sideBarriers[i][assigned]) barriers.add(id);
      }
      const route = findPath(startTri, barriers);
      if (!route) continue;
      const signature = corridorSignature(route.path, components);
      if (seenSignatures.has(signature)) continue;
      if (route.cost > first.cost * 1.45 + 40) continue;
      seenSignatures.add(signature);
      routes.push(route);
    }
  }
  routes.sort((a, b) => a.cost - b.cost);
  const unique = routes.slice(0, 4);
  // Shortest route takes the largest share; the remainder splits among the
  // next-shortest by relative cost. 100% only when no other route exists.
  const best = unique[0].cost;
  let total = 0;
  for (const route of unique) {
    route.weight = (best / route.cost) ** 6;
    total += route.weight;
  }
  for (const route of unique) route.percent = (route.weight / total) * 100;
  const kept = unique.filter((route) => route.percent >= 3);
  const keptTotal = kept.reduce((sum, route) => sum + route.percent, 0);
  for (const route of kept) route.percent = (route.percent / keptTotal) * 100;
  return kept;
}

const ROUTE_COLORS = ['#ffd75e', '#6ee7c8', '#ff9ecb', '#9fd8ff'];

let guideRoutes = [];
function refreshGuide() {
  guideRoutes = candidateRoutes(spawnTriangle);
}

function pickRoute(routes) {
  let roll = Math.random() * 100;
  for (const route of routes) {
    roll -= route.percent;
    if (roll <= 0) return route;
  }
  return routes[routes.length - 1];
}

// --- Game state -----------------------------------------------------------------

const WALL_COST = 6; // per triangle, per level (x3 under an existing tower)
const MAX_WALL_LEVEL = 5;
const WALL_COLORS = ['#8a6f4d', '#c47b3a', '#c94f38', '#8e4fa3', '#e3b93e'];
const TOWER_COST = 70;
const TOWER_RANGE = 150; // at wall level 1
const RANGE_PER_LEVEL = 38;

function towerRange(tri) {
  return TOWER_RANGE + RANGE_PER_LEVEL * (tri.wallLevel - 1);
}
function towerDeadzone(tri) {
  // Deadzone extends over whole crosshair bands: one ring (of the
  // full-height + 1 rings) per wall level above 1. Level 1: none.
  const rings = tri.wallLevel + 2 + 1;
  return (towerRange(tri) / rings) * (tri.wallLevel - 1);
}
// --- Cover -------------------------------------------------------------------
// One cover model, in computeCoverMap below: per direction, the highest
// blocking segment along the ray (wall level, or wall level + 2 for a
// tower) decides the rings — higher than the gun (gun at its wall level)
// completely blocks from that segment outward, equal gives full cover,
// lower gives partial cover (25% + 12.5% per level), a clear line (e.g.
// through the gap between two towers) is full damage, and the furthest
// ring is always exposed unless completely blocked. Deadzone rings
// (one per level above 1) cannot be shot into at all.
// Segment vs triangle intersection (for line-of-sight checks).
function segmentIntersectsTriangle(a, b, points) {
  // Sample along the segment: robust for lines grazing corners/edges,
  // where strict orientation tests miss the intersection.
  const orient = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const inside = (p) => {
    const d1 = orient(points[0], points[1], p);
    const d2 = orient(points[1], points[2], p);
    const d3 = orient(points[2], points[0], p);
    return !(((d1 < -0.001) || (d2 < -0.001) || (d3 < -0.001))
             && ((d1 > 0.001) || (d2 > 0.001) || (d3 > 0.001)));
  };
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(2, Math.ceil(length / 3));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (inside({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return true;
  }
  return false;
}

// Precomputed firing map per tower: cover factor by angular slice and
// radial bin, calculated when the board changes — before any shot is made.
// Targeting, projectiles and the hover slices all read this same map, so
// what the hover shows is exactly where the tower can shoot.
const COVER_SLICES = 360;
// Radial bins are the crosshair rings: full height + 1 rings, coloured
// analytically per direction so hover bands are clean rings.
function coverRings(towerTri) { return towerTri.wallLevel + 2 + 1; }
let boardVersion = 0;
const coverCache = new Map();
// Triangles currently carrying a tower, so per-frame combat and cover
// invalidation iterate towers, not all 762 triangles.
const towerTriangles = new Set();

function computeCoverMap(towerTri) {
  // Analytic per direction (no sampling, so no patchiness): cast the ray
  // to range, find the highest blocking segment along it and where a
  // completely-blocking segment starts, then colour the rings from that.
  const range = towerRange(towerTri);
  const radialBins = coverRings(towerTri);
  const ringWidth = range / radialBins;
  const factors = new Float32Array(COVER_SLICES * radialBins);
  const hardBlocks = new Uint8Array(COVER_SLICES * radialBins);
  const from = towerTri.centroid;
  // Blocking triangles that can intersect a ray of this range, collected
  // once and reused for all 360 directions (instead of testing every
  // triangle per direction). A triangle whose centroid is further than
  // range + its own radius cannot touch the ray segment.
  const blockers = [];
  for (const tri of triangles) {
    if (tri === towerTri) continue;
    const level = tri.tower ? tri.wallLevel + 2 : tri.wallLevel;
    if (level === 0) continue;
    const dx = tri.centroid.x - from.x;
    const dy = tri.centroid.y - from.y;
    if (dx * dx + dy * dy > (range + tri.radius) ** 2) continue;
    blockers.push({ tri, level });
  }
  for (let i = 0; i < COVER_SLICES; i += 1) {
    const angle = (i / COVER_SLICES) * Math.PI * 2;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const end = { x: from.x + dir.x * range, y: from.y + dir.y * range };
    // Blocking segments along this ray, nearest first. A ring is only
    // covered by segments at or before it: the open gap before a wall or
    // tower is full damage, cover starts at the segment itself.
    const segments = [];
    for (const { tri, level } of blockers) {
      // Exact reject: ray bounding box vs triangle bounding box.
      if (Math.max(from.x, end.x) < tri.minX
          || Math.min(from.x, end.x) > tri.maxX
          || Math.max(from.y, end.y) < tri.minY
          || Math.min(from.y, end.y) > tri.maxY) continue;
      if (!segmentIntersectsTriangle(from, end, tri.points)) continue;
      const dist = (tri.centroid.x - from.x) * dir.x
        + (tri.centroid.y - from.y) * dir.y;
      if (dist <= 0) continue;
      segments.push({ level, dist });
    }
    segments.sort((a, b) => a.dist - b.dist);
    for (let j = 0; j < radialBins; j += 1) {
      const ringOuter = (j + 1) * ringWidth;
      let blockingLevel = 0;
      for (const seg of segments) {
        if (seg.dist > ringOuter) break;
        blockingLevel = Math.max(blockingLevel, seg.level);
      }
      let factor;
      let hard = 0;
      if (blockingLevel > towerTri.wallLevel) {
        factor = 0; hard = 1; // segment higher than the gun, at/before ring
      } else if (j < towerTri.wallLevel - 1) {
        factor = 0; // deadzone bands (drawn dark red)
      } else if (j === radialBins - 1 || blockingLevel === 0) {
        factor = 1; // furthest ring exposed / clear line (e.g. the gap)
      } else if (blockingLevel >= towerTri.wallLevel) {
        factor = 0; // full cover: blocking segment at gun level
      } else {
        // Partial cover: gun above the blocking segment.
        factor = Math.min(1,
          0.25 + 0.125 * (towerTri.wallLevel - blockingLevel - 1));
      }
      factors[i * radialBins + j] = factor;
      hardBlocks[i * radialBins + j] = hard;
    }
  }
  return { version: boardVersion, radialBins, ringWidth, factors, hardBlocks };
}

function coverMap(towerTri) {
  // Lazily (re)computed on first use after invalidation; boardChanged
  // drops exactly the maps a change can affect, so a cached map is
  // never stale for targeting, projectiles, or hover.
  let map = coverCache.get(towerTri.id);
  if (!map) {
    map = computeCoverMap(towerTri);
    coverCache.set(towerTri.id, map);
  }
  return map;
}

function cachedCoverFactor(towerTri, point) {
  const dx = point.x - towerTri.centroid.x;
  const dy = point.y - towerTri.centroid.y;
  const dist = Math.hypot(dx, dy);
  let angle = Math.atan2(dy, dx);
  if (angle < 0) angle += Math.PI * 2;
  const slice = Math.round((angle / (Math.PI * 2)) * COVER_SLICES) % COVER_SLICES;
  const map = coverMap(towerTri);
  const bin = Math.min(map.radialBins - 1, Math.floor(dist / map.ringWidth));
  return map.factors[slice * map.radialBins + bin];
}

// Board changed. Only firing maps the change can affect are dropped:
// a cached map (tower, or hovered wall triangle) is invalidated when a
// changed triangle is the map's own triangle or lies within its range
// (a blocking segment beyond range cannot colour any ring). Maps are
// recomputed lazily on next use, so placing a wall far from every
// tower costs no cover work at all. boardChanged() with no argument
// (reset) drops everything.
function boardChanged(changed = null) {
  boardVersion += 1;
  if (!changed) {
    coverCache.clear();
    return;
  }
  for (const id of [...coverCache.keys()]) {
    const tri = triangles[id];
    const range = towerRange(tri);
    const affected = changed.some((other) => other === tri
      || Math.hypot(other.centroid.x - tri.centroid.x,
                    other.centroid.y - tri.centroid.y)
         <= range + other.radius);
    if (affected) coverCache.delete(id);
  }
}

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
  paintedThisDrag: new Set(),
  previewRoutes: null, // expected guidelines while hovering a wall piece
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
    return vertexTriangles.get(keyOf(vertex)) || [];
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

// wallPlacement runs a pathfind to check the route stays open, and the
// hover preview asks for it every frame; cache the last result. It only
// depends on the piece cells, the board state, and current gold.
let placementCache = { key: null, result: null };
function wallPlacement(seed, point) {
  const cells = pieceTriangles(seed, point);
  const key = `${boardVersion}|${state.gold}|`
    + cells.map((t) => t.id).sort((a, b) => a - b).join(',');
  if (placementCache.key === key) return placementCache.result;
  const result = computeWallPlacement(cells);
  placementCache = { key, result };
  return result;
}

function computeWallPlacement(cells) {
  const raisable = cells.filter((tri) => tri.wallLevel < MAX_WALL_LEVEL);
  // Raising a triangle that already has a tower on it costs triple.
  const cost = raisable.reduce(
    (sum, tri) => sum + WALL_COST * (tri.tower ? 3 : 1), 0);
  let ok = raisable.length > 0 && cost <= state.gold;
  let reason = '';
  if (cells.some((tri) => protectedTriangles.has(tri.id))) {
    ok = false; reason = 'Cannot build on the camp or the spawn portal.';
  } else if (raisable.length === 0) {
    ok = false; reason = `Already at max wall level ${MAX_WALL_LEVEL}.`;
  } else if (cost > state.gold) {
    ok = false; reason = `Not enough gold (piece costs ${cost}).`;
  } else if (!findPath(spawnTriangle,
      new Set(cells.filter((t) => t.wallLevel === 0).map((t) => t.id)))) {
    ok = false; reason = 'That would seal the route to the camp.';
  }
  return { cells, raisable, cost, ok, reason };
}

function placeWall(seed, point) {
  const { raisable, cost, ok, reason } = wallPlacement(seed, point);
  if (!ok) { if (reason) setMessage(reason); return false; }
  for (const tri of raisable) tri.wallLevel += 1;
  state.gold -= cost;
  boardChanged(raisable);
  refreshGuide();
  rerouteEnemies();
  setMessage('');
  syncHud();
  return true;
}

function placeTower(tri) {
  if (!tri) return;
  if (tri.wallLevel === 0) { setMessage('A tower needs a wall piece below it.'); return; }
  if (tri.tower) { setMessage('That wall triangle already has a tower.'); return; }
  if (state.gold < TOWER_COST) { setMessage(`Not enough gold (tower costs ${TOWER_COST}).`); return; }
  state.gold -= TOWER_COST;
  tri.tower = { tri, cooldown: 0, angle: -Math.PI / 2, target: null };
  towerTriangles.add(tri);
  boardChanged([tri]);
  setMessage('');
  syncHud();
}

function erase(tri) {
  if (!tri) return;
  if (tri.tower) {
    tri.tower = null;
    towerTriangles.delete(tri);
    state.gold += Math.floor(TOWER_COST / 2);
  } else if (tri.wallLevel > 0) {
    tri.wallLevel -= 1;
    state.gold += Math.floor(WALL_COST / 2);
    if (tri.wallLevel === 0) { refreshGuide(); rerouteEnemies(); }
  }
  boardChanged([tri]);
  syncHud();
}

// --- Enemies and combat -----------------------------------------------------------

function rerouteEnemies() {
  for (const enemy of state.enemies) {
    const node = nearestTriangle(enemy);
    const start = node.wallLevel > 0
      ? node.neighbors.find((t) => t.wallLevel === 0) || spawnTriangle
      : node;
    const routes = candidateRoutes(start);
    if (routes.length > 0) {
      const route = pickRoute(routes);
      enemy.path = [{ x: enemy.x, y: enemy.y },
                    ...route.path.map((t) => t.centroid), camp];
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
  const route = guideRoutes.length > 0 ? pickRoute(guideRoutes) : null;
  const path = route
    ? [spawn, ...route.path.map((t) => t.centroid), camp]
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

  for (const tri of towerTriangles) {
    const tower = tri.tower;
    tower.cooldown -= dt;
    if (tower.cooldown > 0) {
      // Between shots only track the current target for the barrel
      // angle; the full rescan below runs when a shot is due, so the
      // chosen target (highest progress in range with cover factor
      // > 0) is exactly the one the old every-frame scan picked.
      const current = tower.target;
      if (current && current.hp > 0) {
        const dist = Math.hypot(current.x - tri.centroid.x,
                                current.y - tri.centroid.y);
        if (dist <= towerRange(tri) && dist >= towerDeadzone(tri)
            && cachedCoverFactor(tri, current) > 0) {
          tower.angle = Math.atan2(current.y - tri.centroid.y,
                                   current.x - tri.centroid.x);
        } else {
          tower.target = null;
        }
      } else {
        tower.target = null;
      }
      continue;
    }
    let target = null;
    let targetFactor = 0;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dist = Math.hypot(enemy.x - tri.centroid.x, enemy.y - tri.centroid.y);
      if (dist > towerRange(tri) || dist < towerDeadzone(tri)) continue;
      const factor = cachedCoverFactor(tri, enemy);
      if (factor <= 0) continue; // fully covered / blocked by another tower
      if (!target || enemy.progress > target.progress) {
        target = enemy;
        targetFactor = factor;
      }
    }
    tower.target = target;
    if (target) {
      tower.angle = Math.atan2(target.y - tri.centroid.y, target.x - tri.centroid.x);
      tower.cooldown = TOWER_INTERVAL;
      state.projectiles.push({
        x: tri.centroid.x, y: tri.centroid.y, target, sourceTri: tri,
        damage: TOWER_DAMAGE * targetFactor,
      });
    }
  }

  for (const shot of state.projectiles) {
    const target = shot.target;
    if (target.hp <= 0) { shot.dead = true; continue; }
    // A shot cannot follow its target through a wall or another tower:
    // if the target is now fully covered from the firing tower, the shot
    // is blocked.
    if (shot.sourceTri && cachedCoverFactor(shot.sourceTri, target) <= 0) {
      shot.dead = true;
      continue;
    }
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

function tracePath(points, c = ctx) {
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) c.lineTo(points[i].x, points[i].y);
  c.closePath();
}

// Static board layer (hex fills, triangle subdivision, hex outlines),
// rendered once and blitted each frame instead of ~900 path strokes.
const boardLayer = document.createElement('canvas');
boardLayer.width = W;
boardLayer.height = H;
{
  const c = boardLayer.getContext('2d');
  for (const hex of hexes) {
    tracePath(hex.corners, c);
    if (hex.dist <= BOARD_RADIUS) {
      c.fillStyle = (hex.q - hex.r) % 2 === 0 ? '#182636' : '#15212f';
      c.fill();
    } else {
      c.fillStyle = 'rgba(255,255,255,0.015)';
      c.fill();
    }
  }
  c.strokeStyle = 'rgba(148,180,220,0.16)';
  c.lineWidth = 1;
  for (const tri of triangles) {
    tracePath(tri.points, c);
    c.stroke();
  }
  for (const hex of hexes) {
    tracePath(hex.corners, c);
    c.strokeStyle = hex.dist <= BOARD_RADIUS
      ? 'rgba(148,180,220,0.5)' : 'rgba(148,180,220,0.14)';
    c.lineWidth = hex.dist <= BOARD_RADIUS ? 1.6 : 1;
    c.stroke();
  }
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
  ctx.drawImage(boardLayer, 0, 0);

  // Guidelines: candidate routes with likelihood percentages. While a wall
  // piece is hovered, the expected routes with that piece placed are shown.
  const routesToDraw = state.previewRoutes || guideRoutes;
  // Label anchor points depend only on the route set; compute them when
  // the set changes, not every frame (the dash animation still moves).
  if (draw.labelRoutes !== routesToDraw) {
    draw.labelRoutes = routesToDraw;
    draw.labelPoints = routesToDraw.map((route, index) => {
      let mid = route.path[Math.floor(route.path.length * 0.62)].centroid;
      let bestSeparation = -1;
      const from = Math.floor(route.path.length * 0.25);
      const to = Math.ceil(route.path.length * 0.85);
      for (let i = from; i < to; i += 1) {
        const point = route.path[i].centroid;
        let separation = Infinity;
        routesToDraw.forEach((other, otherIndex) => {
          if (otherIndex === index) return;
          for (const tri of other.path) {
            separation = Math.min(separation,
              Math.hypot(tri.centroid.x - point.x, tri.centroid.y - point.y));
          }
        });
        if (separation > bestSeparation) { bestSeparation = separation; mid = point; }
      }
      return mid;
    });
  }
  routesToDraw.forEach((route, index) => {
    ctx.beginPath();
    ctx.moveTo(spawn.x, spawn.y);
    for (const tri of route.path) ctx.lineTo(tri.centroid.x, tri.centroid.y);
    ctx.lineTo(camp.x, camp.y);
    ctx.strokeStyle = ROUTE_COLORS[index % ROUTE_COLORS.length];
    ctx.globalAlpha = 0.35 + 0.6 * (route.percent / 100);
    ctx.lineWidth = 1.6 + 2.6 * (route.percent / 100);
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -(time / 28) % 17;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (routesToDraw.length > 1 || state.previewRoutes) {
      // Label sits where this route is farthest from the other routes
      // (anchor cached above), so labels for close splits don't overlap.
      const mid = draw.labelPoints[index];
      const labelY = mid.y + (mid.y >= camp.y ? 30 : -14);
      const label = `${Math.round(route.percent)}%`;
      ctx.font = '700 14px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(10,14,20,0.82)';
      ctx.beginPath();
      ctx.roundRect(mid.x - w / 2, labelY - 14, w, 20, 10);
      ctx.fill();
      ctx.strokeStyle = ROUTE_COLORS[index % ROUTE_COLORS.length];
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = ROUTE_COLORS[index % ROUTE_COLORS.length];
      ctx.textAlign = 'center';
      ctx.fillText(label, mid.x, labelY);
    }
  });

  // Wall triangles, with a heavier outline where the piece meets open ground.
  for (const tri of triangles) {
    if (tri.wallLevel === 0) continue;
    tracePath(tri.points);
    ctx.fillStyle = WALL_COLORS[tri.wallLevel - 1];
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,28,16,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (tri.wallLevel > 1 && !tri.tower) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(tri.wallLevel), tri.centroid.x, tri.centroid.y + 4);
    }
  }
  ctx.strokeStyle = '#e8cf9f';
  ctx.lineWidth = 2.2;
  for (const tri of triangles) {
    if (tri.wallLevel === 0) continue;
    for (let i = 0; i < 3; i += 1) {
      const a = tri.points[i];
      const b = tri.points[(i + 1) % 3];
      const neighbour = tri.edgeNeighbors[i];
      if (!neighbour || neighbour.wallLevel === 0) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  // Hovering a tower (or a wall triangle with the tower tool): show range,
  // height deadzone, and the dead zones walls/other towers create by cover
  // as segment slices of the range circle: red = completely blocked by a
  // wall higher than the gun or another tower, orange = full cover,
  // yellow = partial cover.
  const hoverTowerTri = state.hover && !state.over
    && (state.hover.tower || (state.tool === 'tower' && state.hover.wallLevel > 0))
    ? state.hover : null;
  if (hoverTowerTri) {
    const range = towerRange(hoverTowerTri);
    const dead = towerDeadzone(hoverTowerTri);
    // Segment slices of the range circle, coloured per radial band: a
    // blocking tower/wall shows as a band at its own distance, not as a
    // whole pizza slice. Red = completely blocked, orange = full cover,
    // yellow = partial cover, clear = full damage.
    const slices = COVER_SLICES;
    const map = coverMap(hoverTowerTri);
    const inner = Math.max(dead, 14);
    const classColors = {
      hard: 'rgba(255,82,82,0.45)',
      full: 'rgba(255,150,40,0.45)',
      partial: 'rgba(255,213,79,0.42)',
    };
    for (let i = 0; i < slices; i += 1) {
      const angle = (i / slices) * Math.PI * 2;
      const a0 = angle - Math.PI / slices;
      const a1 = angle + Math.PI / slices;
      let runClass = null;
      let runStart = 0;
      const flush = (endRadius) => {
        if (!runClass) return;
        ctx.beginPath();
        ctx.arc(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y,
                endRadius, a0, a1);
        ctx.arc(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y,
                runStart, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = classColors[runClass];
        ctx.fill();
        runClass = null;
      };
      for (let j = 0; j < map.radialBins; j += 1) {
        const r0 = Math.max(inner, j * map.ringWidth);
        const r1 = Math.min(range, (j + 1) * map.ringWidth);
        if (r1 <= inner) continue;
        const factor = map.factors[i * map.radialBins + j];
        const cls = map.hardBlocks[i * map.radialBins + j] ? 'hard'
          : factor <= 0 ? 'full' : factor < 1 ? 'partial' : null;
        if (cls !== runClass) {
          flush(r0);
          runClass = cls;
          runStart = r0;
        }
        if (j === map.radialBins - 1) flush(r1);
      }
    }
    // Crosshair layout: cross lines through the tower and concentric
    // circles, one per level of the tower's full height + 1 (full height
    // = wall level + 2 for the tower itself), equally spaced to range.
    const rings = coverRings(hoverTowerTri);
    ctx.strokeStyle = 'rgba(110,231,200,0.22)';
    ctx.lineWidth = 1;
    for (let k = 1; k <= rings; k += 1) {
      ctx.beginPath();
      ctx.arc(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y,
              (range * k) / rings, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(hoverTowerTri.centroid.x - range, hoverTowerTri.centroid.y);
    ctx.lineTo(hoverTowerTri.centroid.x + range, hoverTowerTri.centroid.y);
    ctx.moveTo(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y - range);
    ctx.lineTo(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y + range);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y, range, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(110,231,200,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (dead > 0) {
      ctx.beginPath();
      ctx.arc(hoverTowerTri.centroid.x, hoverTowerTri.centroid.y, dead, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,90,90,0.13)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,90,0.55)';
      ctx.stroke();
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
      ctx.fillStyle = state.hover.wallLevel > 0 && !state.hover.tower
        ? 'rgba(110,231,200,0.45)' : 'rgba(255,90,90,0.45)';
      ctx.fill();
    } else {
      tracePath(state.hover.points);
      ctx.fillStyle = 'rgba(255,90,90,0.4)';
      ctx.fill();
    }
  }

  // Towers standing on their wall triangles.
  for (const tri of towerTriangles) {
    const { x, y } = tri.centroid;
    ctx.beginPath();
    ctx.arc(x, y, 11 + tri.wallLevel * 1.6, 0, Math.PI * 2);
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
    if (point.x < tri.minX || point.x > tri.maxX
        || point.y < tri.minY || point.y > tri.maxY) continue;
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
  if (state.tool === 'wall') {
    // One level per drag per triangle; click again to stack higher.
    const cells = pieceTriangles(tri, point);
    if (cells.every((cell) => state.paintedThisDrag.has(cell.id))) return;
    if (placeWall(tri, point)) {
      for (const cell of cells) state.paintedThisDrag.add(cell.id);
    }
  }
  else if (state.tool === 'tower') placeTower(tri);
  else erase(tri);
}

// Hover preview: candidateRoutes is the expensive part, and pointermove
// fires far more often than the hovered piece changes. Cache by the set
// of newly blocked cells + board version; identical inputs, identical
// routes.
let previewCache = { key: null, routes: null };
function updatePreview() {
  if (state.tool !== 'wall' || !state.hover) {
    state.previewRoutes = null;
    return;
  }
  const cells = pieceTriangles(state.hover, state.hoverPoint);
  const newlyBlocked = cells.filter((t) => t.wallLevel === 0);
  if (newlyBlocked.length === 0) {
    state.previewRoutes = null;
    return;
  }
  const key = `${boardVersion}|`
    + newlyBlocked.map((t) => t.id).sort((a, b) => a - b).join(',');
  if (previewCache.key !== key) {
    previewCache = {
      key,
      routes: candidateRoutes(spawnTriangle,
                              new Set(newlyBlocked.map((t) => t.id))),
    };
  }
  state.previewRoutes = previewCache.routes;
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  state.hoverPoint = point;
  state.hover = triangleAt(point);
  updatePreview();
  if (state.painting && state.tool !== 'tower') applyTool(point);
});

canvas.addEventListener('pointerdown', (event) => {
  const point = canvasPoint(event);
  state.painting = true;
  state.paintedThisDrag.clear();
  canvas.setPointerCapture(event.pointerId);
  applyTool(point);
});

canvas.addEventListener('pointerup', () => { state.painting = false; });
canvas.addEventListener('pointerleave', () => {
  state.hover = null;
  state.hoverPoint = null;
  state.previewRoutes = null;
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
    updatePreview();
  });
});

document.querySelectorAll('[data-piece]').forEach((button) => {
  button.addEventListener('click', () => {
    state.piece = button.dataset.piece;
    state.tool = 'wall';
    selectButtons('[data-piece]', 'piece', state.piece);
    selectButtons('[data-tool]', 'tool', state.tool);
    updatePreview();
  });
});

function rotate() {
  state.rotation = (state.rotation + 1) % 6;
  updatePreview();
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
  for (const tri of triangles) { tri.wallLevel = 0; tri.tower = null; }
  towerTriangles.clear();
  boardChanged();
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
