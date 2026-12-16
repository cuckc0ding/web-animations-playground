# Blender figure pipeline

`build_figure.py` generates the viewer's default female figure with
[MPFB2](https://github.com/makehumancommunity/mpfb2) (MakeHuman Plugin for
Blender) and exports her as a rigged GLB. The base mesh and system assets
are CC0, and MPFB output is unrestricted, so the exported model can be
committed and redistributed freely.

## Rebuild

Prerequisites: Blender 4.2 LTS with the MPFB2 extension installed, and the
CC0 system-assets pack extracted somewhere:

```sh
# MPFB2 extension (from a clone of makehumancommunity/mpfb2)
cd mpfb2/src/mpfb && zip -r /tmp/mpfb.zip . -x '__pycache__/*'
blender --command extension install-file -r user_default -e /tmp/mpfb.zip

# CC0 assets: skins, eyes, hair, clothes (~280 MB)
curl -L -o system_assets.zip \
  https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
unzip system_assets.zip -d mh_assets

# Build (headless; --preview renders front/side/back PNGs with Cycles)
blender --background --python build_figure.py -- \
  --assets /path/to/mh_assets \
  --out ../models/female-figure.glb \
  --preview /tmp/figure-preview.png

# Optimise for the web: quantised geometry + WebP textures (~5.6 MB -> ~2.3 MB)
npx @gltf-transform/cli optimize female-figure.glb female-figure.glb \
  --compress quantize --texture-compress webp
```

## What the script does

- Female macro proportions (slim build, ~1.70 m) matching the
  front/side/back silhouette reference
- `young_caucasian_female` skin (slightly warmed), low-poly eyes, eyebrows,
  eyelashes, `bob02` hair tinted dark brown, `female_sportsuit01` clothing
- `game_engine` rig (53 bones), posed with arms at her sides like the
  reference — the pose lives in the bones, so she can be animated later
- Textures downscaled to 1024 px before export

## Why `female-figure.glb.b64`?

The viewer loads `models/female-figure.glb` if present, and otherwise
decodes `models/female-figure.glb.b64`. The base64 copy exists because
some tooling used to maintain this repo can only push text files. If you
upload a plain `.glb` (GitHub web UI or git), it takes precedence and the
`.b64` file can be deleted. Regenerate it after a rebuild with:

```sh
base64 -w 76 female-figure.glb > female-figure.glb.b64
```
