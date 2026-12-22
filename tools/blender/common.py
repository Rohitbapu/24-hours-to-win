"""Shared Blender 4.5 LTS helpers for 24 HOURS TO WIN asset pipeline."""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Euler

PROJECT_ROOT = Path(__file__).resolve().parents[2]
TEX_ROOT = PROJECT_ROOT / "public" / "assets" / "textures"
MODELS_OUT = PROJECT_ROOT / "public" / "assets" / "models"
PORTRAITS_OUT = PROJECT_ROOT / "public" / "assets" / "portraits"
HDRI_ROOT = PROJECT_ROOT / "public" / "assets" / "hdri"

MODELS_OUT.mkdir(parents=True, exist_ok=True)
PORTRAITS_OUT.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_homefile(use_empty=True)
    # Remove any default objects cleanly while preserving installed extensions (MPFB2, VRM)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)


def configure_optix(samples=64, width=1024, height=1024):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type in ("OPTIX", "CUDA")
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPTIX"
    except Exception:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.0


def set_smooth(obj):
    if obj.type != "MESH":
        return
    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def add_bevel(obj, width=0.015, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    return mod


def make_pbr_mat(name, folder=None, tint=(1, 1, 1, 1), roughness=0.6, metallic=0.0, uv_scale=(1, 1), normal_strength=0.8):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = tint
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if folder:
        base_dir = TEX_ROOT / folder
        diff_p = base_dir / "diffuse.jpg"
        rough_p = base_dir / "rough.jpg"
        nor_p = base_dir / "nor_gl.jpg"

        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

        if diff_p.exists():
            img = bpy.data.images.load(str(diff_p), check_existing=True)
            img.colorspace_settings.name = "sRGB"
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])

            if tint != (1, 1, 1, 1):
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs["Factor"].default_value = 0.85
                mix.inputs[7].default_value = tint
                nt.links.new(tex.outputs["Color"], mix.inputs[6])
                nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
            else:
                nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

        if rough_p.exists():
            img = bpy.data.images.load(str(rough_p), check_existing=True)
            img.colorspace_settings.name = "Non-Color"
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])

        if nor_p.exists():
            img = bpy.data.images.load(str(nor_p), check_existing=True)
            img.colorspace_settings.name = "Non-Color"
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = normal_strength
            nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_emissive_mat(name, color=(1, 1, 1, 1), strength=2.0, image_path=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Emission Strength"].default_value = strength
    if image_path and Path(image_path).exists():
        img = bpy.data.images.load(str(image_path), check_existing=True)
        img.colorspace_settings.name = "sRGB"
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    else:
        bsdf.inputs["Emission Color"].default_value = color
    return mat


def make_box(name, size, loc, mat=None, rot=(0, 0, 0), bevel=0.012, segs=2, uv_cube=True):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if uv_cube:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.cube_project(cube_size=1.2)
        bpy.ops.object.mode_set(mode="OBJECT")
    if bevel > 0:
        add_bevel(obj, bevel, segs)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def make_cylinder(name, radius, depth, loc, mat=None, rot=(0, 0, 0), vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def parent_keep_world(child, parent):
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


def make_canvas_png(path: Path, size, draw_fn):
    from PIL import Image, ImageDraw
    img = Image.new("RGBA", size, (15, 23, 42, 255))
    draw = ImageDraw.Draw(img)
    draw_fn(img, draw, size[0], size[1])
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    return path
