# Models

`female-figure.glb.b64` is the viewer's default model — a rigged female
figure built in Blender with MPFB2 (see `../blender/`), base64-encoded
because some repo tooling can only push text files. The viewer decodes it
in the browser. If a plain `female-figure.glb` is uploaded here (GitHub
web UI or git), the viewer prefers it and the `.b64` copy can be removed.

Drop other `.glb` files here to present them from the 360° viewer, then
link to them with a relative URL, e.g.:

`../?model=models/my-model.glb`

Keep models reasonably small — GitHub Pages serves them as-is, and every
visitor downloads the whole file before it renders.
