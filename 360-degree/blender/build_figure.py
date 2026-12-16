"""Build the female figure model for the 360-degree viewer.

Run headless with Blender 4.2 + the MPFB2 extension installed:

    blender --background --python build_figure.py -- \
        --assets /path/to/makehuman_system_assets \
        --out ../models/female-figure.glb \
        --preview /tmp/figure-preview.png

The character is generated with MPFB2 (MakeHuman Plugin for Blender) from
its CC0 base mesh and CC0 system assets: female macro proportions matching
the front/side/back silhouette reference (slim build, ~1.70 m), bob02 hair (tinted dark brown),
female_sportsuit01 clothing, posed with arms at her sides like the
reference, rigged with the game_engine rig, exported as GLB for Three.js.
"""

import argparse
import importlib
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector


def dynamic_import(absolute_package_str, key):
    """MPFB quirk: extensions live at an unknown place in the module tree."""
    for amod in sys.modules:
        if amod.endswith(absolute_package_str):
            mpfb_mod = importlib.import_module(amod)
            if not hasattr(mpfb_mod, key):
                raise AttributeError(f"Module {amod} does not have attribute {key}")
            return getattr(mpfb_mod, key)
    raise ValueError(f"No module found with name ending in {absolute_package_str}")


HumanService = dynamic_import("mpfb.services.humanservice", "HumanService")
TargetService = dynamic_import("mpfb.services.targetservice", "TargetService")
ExportService = dynamic_import("mpfb.services.exportservice", "ExportService")
ObjectService = dynamic_import("mpfb.services.objectservice", "ObjectService")
HumanObjectProperties = dynamic_import(
    "mpfb.entities.objectproperties", "HumanObjectProperties")


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--assets", required=True,
                        help="Extracted makehuman_system_assets directory")
    parser.add_argument("--out", required=True, help="Output .glb path")
    parser.add_argument("--preview", default=None, help="Optional preview PNG path")
    return parser.parse_args(argv)


def asset_path(assets, *parts):
    path = os.path.join(assets, *parts)
    if not os.path.exists(path):
        raise FileNotFoundError(path)
    return path


def aim_bone(armature, bone_name, desired_direction):
    """Rotate a pose bone so it points along desired_direction (armature space)."""
    pose_bone = armature.pose.bones[bone_name]
    current = (pose_bone.tail - pose_bone.head).normalized()
    rotation = current.rotation_difference(Vector(desired_direction).normalized())
    head = pose_bone.head.copy()
    pose_bone.matrix = (
        Matrix.Translation(head)
        @ rotation.to_matrix().to_4x4()
        @ Matrix.Translation(-head)
        @ pose_bone.matrix
    )
    bpy.context.view_layer.update()


def pose_arms_down(armature):
    """A-pose -> arms hanging at her sides, as in the silhouette reference."""
    # Which way is forward? Compare toe (ball) and ankle positions.
    ball_y = armature.pose.bones["ball_l"].head.y
    ankle_y = armature.pose.bones["foot_l"].head.y
    forward = 1.0 if ball_y > ankle_y else -1.0
    print(f"Forward direction sign: {forward:+.0f}")

    for side, sign in (("l", 1.0), ("r", -1.0)):
        # Slight outward angle so hands clear the thighs/leggings.
        aim_bone(armature, f"upperarm_{side}", (sign * 0.14, forward * 0.02, -1.0))
        # Gentle elbow bend, forearm a touch forward.
        aim_bone(armature, f"lowerarm_{side}", (sign * 0.10, forward * 0.16, -1.0))
        aim_bone(armature, f"hand_{side}", (sign * 0.06, forward * 0.10, -1.0))


def tint_texture(name_substring, rgb):
    """Multiply a diffuse texture's colours (e.g. white hair -> dark brown)."""
    import numpy as np
    for image in bpy.data.images:
        if name_substring not in image.name:
            continue
        pixels = np.empty(len(image.pixels), dtype=np.float32)
        image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(-1, 4)
        pixels[:, 0] *= rgb[0]
        pixels[:, 1] *= rgb[1]
        pixels[:, 2] *= rgb[2]
        image.pixels.foreach_set(pixels.ravel())
        image.update()
        # Pack so renderers/exporters use the tinted pixels, not the source file.
        image.pack()
        print(f"Tinted {image.name} by {rgb}")


def downscale_textures(max_size=1024):
    for image in bpy.data.images:
        width, height = image.size
        if max(width, height) > max_size:
            scale = max_size / max(width, height)
            image.scale(max(1, int(width * scale)), max(1, int(height * scale)))
            print(f"Downscaled {image.name}: {width}x{height} -> {image.size[:]}")


def render_preview(path):
    scene = bpy.context.scene
    # Cycles on CPU: headless containers often lack the EGL libraries Eevee needs.
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.device = "CPU"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 860
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("PreviewWorld")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.08, 0.09, 0.13, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    scene.world = world

    def add_light(name, location, energy):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.shape = "DISK"
        data.size = 2.0
        obj = bpy.data.objects.new(name, data)
        obj.location = location
        scene.collection.objects.link(obj)
        direction = Vector((0, 0, 0.9)) - Vector(location)
        obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return obj

    # Character faces +Y or -Y depending on MPFB; lights on both sides cover it.
    add_light("Key", (2.2, -3.0, 2.6), 900)
    add_light("Fill", (-2.4, -2.2, 1.6), 350)
    add_light("Back", (0.5, 3.0, 2.4), 500)

    camera_data = bpy.data.cameras.new("PreviewCamera")
    camera = bpy.data.objects.new("PreviewCamera", camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera

    views = [("front", (0.9, -3.4, 1.05)), ("side", (3.4, -0.4, 1.05)),
             ("back", (-0.9, 3.4, 1.05))]
    for label, location in views:
        camera.location = location
        direction = Vector((0, 0, 0.88)) - Vector(location)
        camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = path.replace(".png", f"-{label}.png")
        bpy.ops.render.render(write_still=True)
        print(f"Preview written: {scene.render.filepath}")


def main():
    args = parse_args()
    assets = os.path.abspath(args.assets)

    # Clean scene (remove default cube/camera/light).
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

    basemesh = HumanService.create_human()
    # Slim young-adult female, proportions from the silhouette reference.
    macro = {
        "gender": 1.0, "age": 0.5, "weight": 0.42, "muscle": 0.45,
        "height": 0.45, "proportions": 0.5, "cupsize": 0.5, "firmness": 0.55,
        "caucasian": 1.0, "african": 0.0, "asian": 0.0,
    }
    for key, value in macro.items():
        HumanObjectProperties.set_value(key, value, entity_reference=basemesh)
    TargetService.reapply_macro_details(basemesh)

    skin = asset_path(assets, "skins", "young_caucasian_female",
                      "young_caucasian_female.mhmat")
    HumanService.set_character_skin(skin, basemesh, skin_type="GAMEENGINE")

    rig = HumanService.add_builtin_rig(basemesh, "game_engine")

    mhclo_assets = [
        (("eyes", "low-poly", "low-poly.mhclo"), "Eyes"),
        (("eyebrows", "eyebrow001", "eyebrow001.mhclo"), "Eyebrows"),
        (("eyelashes", "eyelashes01", "eyelashes01.mhclo"), "Eyelashes"),
        (("hair", "bob02", "bob02.mhclo"), "Hair"),
        (("clothes", "female_sportsuit01", "female_sportsuit01.mhclo"), "Clothes"),
    ]
    for parts, asset_type in mhclo_assets:
        path = asset_path(assets, *parts)
        HumanService.add_mhclo_asset(
            path, basemesh, asset_type=asset_type,
            material_type="GAMEENGINE", subdiv_levels=1)
        print(f"Added {asset_type}: {os.path.basename(path)}")

    pose_arms_down(rig)
    # bob02 ships near-white; tint it dark brown like the reference.
    # The skin texture renders very pale under studio lighting; warm it slightly.
    tint_texture("bob02_diffuse", (0.14, 0.10, 0.08))
    tint_texture("young_lightskinned_female_diffuse", (0.94, 0.84, 0.76))
    bpy.context.view_layer.update()
    print("Basemesh dimensions:", tuple(round(d, 3) for d in basemesh.dimensions))

    if args.preview:
        render_preview(os.path.abspath(args.preview))

    # Export-ready copy: helpers removed, mask/subdiv baked, rig kept.
    export_root = ExportService.create_character_copy(basemesh, name_suffix="_export")
    export_basemesh = ObjectService.find_object_of_type_amongst_nearest_relatives(
        export_root, "Basemesh")
    ExportService.bake_modifiers_remove_helpers(
        export_basemesh, bake_masks=True, bake_subdiv=True,
        remove_helpers=True, also_proxy=True)

    downscale_textures(1024)

    # Select only the export hierarchy.
    bpy.ops.object.select_all(action="DESELECT")
    export_root.select_set(True)
    for child in ObjectService.get_list_of_children(export_root):
        child.select_set(True)
    bpy.context.view_layer.objects.active = export_root
    print("Export objects:", [obj.name for obj in bpy.context.selected_objects])

    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_animations=False,
        export_skins=True,
        # Keep the arms-down pose; the exporter otherwise writes rest pose.
        export_rest_position_armature=False,
        export_yup=True,
    )
    print(f"Wrote {out_path} ({os.path.getsize(out_path) / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
