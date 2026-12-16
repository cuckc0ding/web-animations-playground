# 360° Model Viewer

A static [Three.js](https://threejs.org/) page for presenting 3D models with
full 360-degree orbit controls. No build step: `index.html`, `style.css` and
`main.js`, with Three.js loaded from a CDN via an import map.

Live (once GitHub Pages is enabled for this repo, deploying from `main` / root):
<https://cuckc0ding.github.io/web-animations-playground/360-degree/>

## Presenting a model

Three ways, in order of convenience:

1. **Drag and drop** a `.glb` / `.gltf` file onto the page, or use
   **Open model…**. The file never leaves the browser.
2. **URL parameter** — link straight to a hosted model:
   `…/360-degree/?model=<url-to-model.glb>`
   The model host must allow cross-origin requests (CORS). Models committed to
   this repo work, e.g. put one in `models/` and link
   `?model=models/my-model.glb`.
3. **Built-in models** — with no model given, the page presents the
   **female figure**: a rigged character built in Blender with MPFB2
   (MakeHuman, CC0 assets) to the proportions of a front/side/back
   silhouette reference, exported as GLB (`models/female-figure.glb.b64`,
   see `blender/` for the rebuild pipeline). The **Figure** / **Demo shape**
   buttons switch between her and the original procedural torus-knot scene.
   `female-figure.js` keeps an earlier procedural Three.js version of the
   figure as a fallback if the GLB fails to load.

`.glb` (binary glTF) is recommended: a single self-contained file.
`.gltf` files that reference external `.bin`/texture files only work when
loaded by URL from a location where those siblings are reachable.
Embedded glTF animations play automatically.

## Controls

- Drag to orbit, scroll / pinch to zoom, right-drag to pan
- Auto-rotate toggle (pauses while dragging), reset view (`R`)
- Wireframe toggle, light/dark background, PNG snapshot, fullscreen

## Local preview

ES modules and the import map need HTTP, not `file://`:

```sh
cd 360-degree
python3 -m http.server 8000
# open http://localhost:8000/
```
