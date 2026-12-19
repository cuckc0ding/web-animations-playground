# Tower Defense Grid

A 2D tower defense on a hexagon grid subdivided into triangles.

## How it plays

- Enemies spawn at the red portal on the left and follow the dashed guide
  line to the camp, marked with a gold star ★ in the centre. The guide line
  is their live A* route over the triangle graph, so it bends as you build.
- The board is pointy-top hexagons, each split into 6 triangles. Triangles
  also exist in the faint ring beyond the board, so wall pieces can extend
  beyond the hexagon grid.
- **Wall pieces** are any combination of connected triangles: stamp a
  Single / Pair / Triad / Quad / Hexagon piece (Rotate button or `R`), or
  drag with the Single piece to paint a free-form connected shape.
  6 gold per triangle. A placement that would seal the route to the camp
  completely is rejected.
- **Towers** (70 gold) can only be placed on a wall triangle — no wall
  below, no tower. They shoot the enemy furthest along the path within
  range.
- **Erase** refunds half. Keys `1`/`2`/`3` switch Wall/Tower/Erase.
- Waves scale in count, health and speed; kills pay gold, clearing a wave
  pays a bonus, and each enemy reaching the camp costs a life.

Static page, no build step: `index.html`, `style.css`, `main.js` (canvas).
