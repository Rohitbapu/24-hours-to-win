"""
Bake Cycles OptiX indirect+direct diffuse lightmap (1024x1024) for bedroom.blend
into UV2 ('LightmapUV'), save public/assets/models/bedroom_lightmap.png, and
re-export public/assets/models/bedroom.glb with preserved TEXCOORD_1.
"""
import math
import sys
from pathlib import Path
import bpy

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from common import MODELS_OUT, configure_optix

STATIC_PREFIXES = (
    "Floor", "Ceiling", "WallNorth", "WallWestAccent", "WallEast", "WallSouth",
    "BaseNorth", "BaseWest", "BaseEast", "WinSill", "WinFrame", "Wardrobe",
)


def bake_lightmap():
    bpy.ops.wm.open_mainfile(filepath=str(MODELS_OUT / "bedroom.blend"))
    configure_optix(samples=48, width=1024, height=1024)

    static_objs = [
        o for o in bpy.data.objects
        if o.type == "MESH" and any(o.name.startswith(p) for p in STATIC_PREFIXES)
    ]
    print(f"Baking lightmap for {len(static_objs)} static room meshes...")

    # Ensure unique UVMap + LightmapUV slot on each static mesh
    bpy.ops.object.select_all(action="DESELECT")
    for o in static_objs:
        if len(o.data.uv_layers) == 0:
            o.data.uv_layers.new(name="UVMap")
        lm = o.data.uv_layers.get("LightmapUV") or o.data.uv_layers.new(name="LightmapUV")
        o.data.uv_layers.active = lm
        o.select_set(True)

    bpy.context.view_layer.objects.active = static_objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.012, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Create target bake image (1024x1024 float)
    bake_img = bpy.data.images.new("bedroom_lightmap", width=1024, height=1024, alpha=False, float_buffer=False)
    bake_img.colorspace_settings.name = "sRGB"

    # Insert active unselected image texture node on every material used by static_objs
    used_mats = set()
    for o in static_objs:
        for slot in o.material_slots:
            if slot.material and slot.material.use_nodes:
                used_mats.add(slot.material)

    temp_nodes = []
    for mat in used_mats:
        nt = mat.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = bake_img
        node.name = "__LM_BAKE__"
        for n in nt.nodes:
            n.select = False
        node.select = True
        nt.nodes.active = node
        temp_nodes.append((nt, node))

    # Bake DIFFUSE (DIRECT + INDIRECT, no color so base albedo isn't double-multiplied!)
    scene = bpy.context.scene
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    scene.render.bake.margin = 6
    scene.render.bake.use_clear = True

    bpy.ops.object.bake(type="DIFFUSE")

    out_path = MODELS_OUT / "bedroom_lightmap.png"
    bake_img.filepath_raw = str(out_path)
    bake_img.file_format = "PNG"
    bake_img.save()
    print("Saved lightmap:", out_path)

    # Clean up temp bake nodes & restore UVMap as active render UV while keeping LightmapUV as index 1
    for nt, node in temp_nodes:
        nt.nodes.remove(node)
    for o in static_objs:
        o.data.uv_layers.active_index = 0

    # Export clean GLB with both UVMap (TEXCOORD_0) and LightmapUV (TEXCOORD_1)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.name in ("SunriseSun", "WindowFill", "DeskLampLight", "HeroCamera", "WindowSkyGlow"):
            obj.select_set(False)
        else:
            obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(MODELS_OUT / "bedroom.glb"),
        use_selection=True,
        export_format="GLB",
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print("Re-exported bedroom.glb with baked TEXCOORD_1 lightmap UVs")


if __name__ == "__main__":
    bake_lightmap()
