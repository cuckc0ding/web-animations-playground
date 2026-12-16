# Build Your Doll

A 2D mannequin doll builder. The body is split into six sections — head,
upper body with arms, bust, belly, hips, and legs — and each section has
left/right arrows to rotate between four shapes and sizes. A **Front / Side**
switch below the model flips between front view and side profile; the same
variants drive depth and projection in profile (bust, belly, buttocks).

Live: <https://cuckc0ding.github.io/web-animations-playground/build-your-doll/>

## How it works

- Static page, no build step: `index.html`, `style.css`, `main.js`.
- The doll is a parametric SVG: every variant is a set of width/shape
  parameters, and section outlines are smooth curves generated from them,
  so neighbouring sections always meet at fixed boundary widths.
- Wireframe-style contour lines are clipped inside each section; the
  **Wireframe** toggle makes the fill translucent and densifies the mesh.
- The current combination lives in the URL query
  (`?head=0&upper=1&bust=1&belly=0&hips=1&legs=1&tone=0&view=side`), so a link
  shares the exact doll. **Randomize**, **Reset**, skin-tone swatches and
  **Download SVG** are in the panel.
