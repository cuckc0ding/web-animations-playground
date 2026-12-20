# Tower Defense Grid

A 2D tower defense on a hexagon grid subdivided into triangles.

## How it plays

- Enemies spawn at the red portal on the left and head for the camp, marked
  with a gold star ★ in the centre. Walls divert them: several candidate
  routes around the walls are computed and drawn as dashed guidelines, each
  labelled with the percentage of enemies expected to take it (unique
  routes by which side of each wall component they pass; shortest route
  takes the largest share, equal detours split 50/50). Each enemy picks a route by
  those percentages. Hovering a wall piece updates the guidelines to the
  expected routes with that piece placed, before you commit. A placement
  that would seal every route is rejected.
- The board is pointy-top hexagons, each split into 6 triangles. Triangles
  also exist in the faint ring beyond the board, so wall pieces can extend
  beyond the hexagon grid.
- **Wall pieces** are any combination of connected triangles: stamp a
  Single / Pair / Triad / Quad / Hexagon piece (Rotate button or `R`), or
  drag with the Single piece to paint a free-form connected shape.
  6 gold per triangle per level (triple for a triangle with a tower on
  it). Placing a piece on top of existing walls
  stacks those triangles a level higher, up to level 5; the fill colour
  (tan → orange → rust → purple → gold) and a numeral denote the level.
- **Towers** (70 gold) can only be placed on a wall triangle — no wall
  below, no tower. Range grows with wall level (150 + 38 per extra level),
  but so does a deadzone around the tower (30 per extra level) inside which
  it cannot hit anything. Stacking more wall under an existing tower raises
  it too. They shoot the enemy furthest along the path within their
  range ring.
- **Cover**: towers cannot shoot through other towers. A wall segment in
  the firing line fully covers the target — a tower not directly on the
  border of its wall cannot shoot over the wall in front of it — unless
  the tower, counting as two wall levels tall on top of its wall, is at
  least 2 levels higher than the blocking segment,
  in which case it deals 25% damage, +12.5% for every additional level
  of height advantage. An enemy close to the blocking wall is exposed
  again: within one triangle of a level-1 wall (two triangles of a
  level-2 wall, and so on) shooting resumes at full damage.
- **Erase** refunds half. Keys `1`/`2`/`3` switch Wall/Tower/Erase.
- Waves scale in count, health and speed; kills pay gold, clearing a wave
  pays a bonus, and each enemy reaching the camp costs a life.

Static page, no build step: `index.html`, `style.css`, `main.js` (canvas).
