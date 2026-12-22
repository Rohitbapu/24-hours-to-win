"""
Generate Arjun (Stage 0 hero character for 24 HOURS TO WIN) using MPFB2 (CC0 1.0 base)
+ VRM Add-on for Blender 4.10.6 (MIT).

Generates:
  - public/assets/models/arjun_home.vrm   (oversized grey tee & dark shorts, messy black hair, sleepy eyes)
  - public/assets/models/arjun_event.vrm  (dark blue hoodie, jeans, white sneakers, black backpack)
  - public/assets/portraits/arjun.png     (Cycles OptiX soft-key head-and-shoulders studio portrait)

Includes real FACS-derived VRM 1.0 shape keys:
  blink, aa, ih, ou, ee, oh, happy, shocked, tense, sad, angry, smug
And full 53-bone humanoid rig mapping for @pixiv/three-vrm.
"""
import gzip
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from common import MODELS_OUT, PORTRAITS_OUT, clear_scene, configure_optix, make_box, make_pbr_mat, set_smooth

from bl_ext.user_default.mpfb.services import HumanService, TargetService

USER_DATA = Path(
    r"C:\Users\S B ROHIT BAPU\AppData\Roaming\Blender Foundation\Blender\4.5\extensions\.user\user_default\mpfb\data"
)
EXT_TARGETS = Path(
    r"C:\Users\S B ROHIT BAPU\AppData\Roaming\Blender Foundation\Blender\4.5\extensions\user_default\mpfb\data\targets\expression\units\asian"
)

# Combined FACS recipes for each required VRM shape key
EXPRESSION_RECIPES = {
    "blink": [
        ("eye-left-closure", 1.0),
        ("eye-right-closure", 1.0),
    ],
    "aa": [
        ("mouth-open", 0.92),
        ("mouth-eversion", 0.25),
    ],
    "ih": [
        ("mouth-retraction", 0.72),
        ("mouth-parling", 0.55),
    ],
    "ou": [
        ("mouth-pursing", 0.88),
        ("mouth-protusion", 0.62),
    ],
    "ee": [
        ("mouth-retraction", 0.85),
        ("mouth-corner-puller", 0.35),
        ("mouth-parling", 0.35),
    ],
    "oh": [
        ("mouth-open", 0.58),
        ("mouth-pursing", 0.68),
        ("mouth-protusion", 0.35),
    ],
    "happy": [
        ("mouth-corner-puller", 0.92),
        ("mouth-elevation", 0.25),
        ("eye-left-slit", 0.22),
        ("eye-right-slit", 0.22),
    ],
    "shocked": [
        ("eyebrows-left-up", 0.92),
        ("eyebrows-right-up", 0.92),
        ("eye-left-opened-up", 0.85),
        ("eye-right-opened-up", 0.85),
        ("mouth-open", 0.34),
    ],
    "tense": [
        ("eyebrows-left-inner-up", 0.78),
        ("eyebrows-right-inner-up", 0.78),
        ("mouth-compression", 0.75),
        ("mouth-depression", 0.55),
        ("eye-left-slit", 0.28),
        ("eye-right-slit", 0.28),
    ],
    "sad": [
        ("eyebrows-left-inner-up", 0.92),
        ("eyebrows-right-inner-up", 0.92),
        ("mouth-depression", 0.88),
        ("mouth-depression-retraction", 0.55),
    ],
    "angry": [
        ("eyebrows-left-down", 0.98),
        ("eyebrows-right-down", 0.98),
        ("nose-left-elevation", 0.68),
        ("nose-right-elevation", 0.68),
        ("mouth-compression", 0.85),
        ("eye-left-slit", 0.35),
        ("eye-right-slit", 0.35),
    ],
    "smug": [
        ("mouth-corner-puller", 0.62),
        ("eyebrows-right-extern-up", 0.72),
        ("eye-left-slit", 0.35),
        ("eye-right-slit", 0.25),
    ],
}

# game_engine rig -> VRM 1.0 Humanoid bone names
GAME_ENGINE_TO_VRM1 = {
    "pelvis": "hips",
    "spine_01": "spine",
    "spine_02": "chest",
    "spine_03": "upper_chest",
    "neck_01": "neck",
    "head": "head",
    "clavicle_l": "left_shoulder",
    "upperarm_l": "left_upper_arm",
    "lowerarm_l": "left_lower_arm",
    "hand_l": "left_hand",
    "clavicle_r": "right_shoulder",
    "upperarm_r": "right_upper_arm",
    "lowerarm_r": "right_lower_arm",
    "hand_r": "right_hand",
    "thigh_l": "left_upper_leg",
    "calf_l": "left_lower_leg",
    "foot_l": "left_foot",
    "ball_l": "left_toes",
    "thigh_r": "right_upper_leg",
    "calf_r": "right_lower_leg",
    "foot_r": "right_foot",
    "ball_r": "right_toes",
    "thumb_01_l": "left_thumb_metacarpal",
    "thumb_02_l": "left_thumb_proximal",
    "thumb_03_l": "left_thumb_distal",
    "index_01_l": "left_index_proximal",
    "index_02_l": "left_index_intermediate",
    "index_03_l": "left_index_distal",
    "middle_01_l": "left_middle_proximal",
    "middle_02_l": "left_middle_intermediate",
    "middle_03_l": "left_middle_distal",
    "ring_01_l": "left_ring_proximal",
    "ring_02_l": "left_ring_intermediate",
    "ring_03_l": "left_ring_distal",
    "pinky_01_l": "left_little_proximal",
    "pinky_02_l": "left_little_intermediate",
    "pinky_03_l": "left_little_distal",
    "thumb_01_r": "right_thumb_metacarpal",
    "thumb_02_r": "right_thumb_proximal",
    "thumb_03_r": "right_thumb_distal",
    "index_01_r": "right_index_proximal",
    "index_02_r": "right_index_intermediate",
    "index_03_r": "right_index_distal",
    "middle_01_r": "right_middle_proximal",
    "middle_02_r": "right_middle_intermediate",
    "middle_03_r": "right_middle_distal",
    "ring_01_r": "right_ring_proximal",
    "ring_02_r": "right_ring_intermediate",
    "ring_03_r": "right_ring_distal",
    "pinky_01_r": "right_little_proximal",
    "pinky_02_r": "right_little_intermediate",
    "pinky_03_r": "right_little_distal",
}


def load_target_deltas(target_name: str):
    p = EXT_TARGETS / f"{target_name}.target.gz"
    if not p.exists():
        print(f"[WARN] Missing target {p}")
        return []
    deltas = []
    with gzip.open(p, "rt", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            if len(parts) == 4:
                idx = int(parts[0])
                # MPFB base coords are scaled by 0.1 during create_human(scale=0.1)
                dx, dy, dz = float(parts[1]) * 0.1, float(parts[2]) * 0.1, float(parts[3]) * 0.1
                deltas.append((idx, dx, dy, dz))
    return deltas


def strip_helper_and_hidden_verts(basemesh):
    """
    Physically delete HelperGeometry, JointCubes, and Delete.* masked skin vertices
    so VRM export NEVER shows hair-helper masks, joint cubes, or chest poke-through.
    Called AFTER adding expression shape keys so all MPFB2 vertex indices stay exact.
    """
    hidden_groups = {
        vg.index
        for vg in basemesh.vertex_groups
        if vg.name in ("HelperGeometry", "JointCubes") or vg.name.startswith("Delete.") or vg.name.startswith("helper-")
    }
    if not hidden_groups:
        return

    # Select vertices belonging to any helper / deleted vertex group
    to_delete = 0
    for v in basemesh.data.vertices:
        hit = any(g.group in hidden_groups and g.weight > 0.5 for g in v.groups)
        v.select = hit
        if hit:
            to_delete += 1

    # Remove MASK modifiers (already handled cleanly by permanent deletion!)
    for mod in list(basemesh.modifiers):
        if mod.type == "MASK":
            basemesh.modifiers.remove(mod)

    bpy.ops.object.select_all(action="DESELECT")
    basemesh.select_set(True)
    bpy.context.view_layer.objects.active = basemesh
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="VERT")
    bpy.ops.mesh.delete(type="VERT")
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"Deleted {to_delete} helper/joint/hidden vertices from {basemesh.name}; {len(basemesh.data.vertices)} verts remain.")


def add_vrm_shape_keys(basemesh):
    if not basemesh.data.shape_keys:
        basemesh.shape_key_add(name="Basis", from_mix=False)
    basis = basemesh.data.shape_keys.key_blocks["Basis"]
    n_verts = len(basemesh.data.vertices)

    # Sleepy-eye default look baked subtly on Arjun's eyelids (prompt: "sleepy eyes")
    for unit_name, w in [("eye-left-slit", 0.24), ("eye-right-slit", 0.24)]:
        for idx, dx, dy, dz in load_target_deltas(unit_name):
            if idx < n_verts:
                basis.data[idx].co += Vector((dx * w, dy * w, dz * w))
                basemesh.data.vertices[idx].co += Vector((dx * w, dy * w, dz * w))

    cache = {}
    for expr_name, parts in EXPRESSION_RECIPES.items():
        sk = basemesh.shape_key_add(name=expr_name, from_mix=False)
        for unit_name, weight in parts:
            if unit_name not in cache:
                cache[unit_name] = load_target_deltas(unit_name)
            for idx, dx, dy, dz in cache[unit_name]:
                if idx < n_verts:
                    sk.data[idx].co += Vector((dx * weight, dy * weight, dz * weight))
        sk.value = 0.0
    print(f"Built {len(EXPRESSION_RECIPES)} VRM facial expression shape keys on {basemesh.name}")


def fix_material_for_gltf(obj, tint_rgba=None, roughness=None, is_cutout=False):
    """
    Guarantee clean glTF 2.0 / VRM 1.0 material serialization:
    - Opaque parts (skin, eyes, clothes, shoes, teeth): UNLINK Alpha -> OPAQUE, depthWrite=True!
      (MPFB2 MAKESKIN links Alpha on everything, causing WebGL transparent depth-sorting chaos!)
    - Cutout parts (hair, eyebrows, eyelashes): Alpha GREATER_THAN 0.42 -> glTF alphaMode='MASK'!
    - Tint the texture pixels directly in-memory instead of inserting ShaderNodeMix, so glTF preserves
      exact diffuse + normal + roughness textures with zero warnings.
    """
    for slot in obj.material_slots:
        mat = slot.material
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        if roughness is not None:
            for lk in list(bsdf.inputs["Roughness"].links):
                nt.links.remove(lk)
            bsdf.inputs["Roughness"].default_value = roughness

        # Direct texture pixel tint (100% glTF-compatible!)
        base_in = bsdf.inputs["Base Color"]
        if tint_rgba is not None:
            if base_in.is_linked and base_in.links[0].from_node.type == "TEX_IMAGE":
                img_node = base_in.links[0].from_node
                img = img_node.image
                if img and img.size[0] > 0:
                    import array
                    # Clone once per material and tint cleanly via fast numpy foreach_get/set
                    if not img.name.startswith("__tinted_"):
                        import numpy as np
                        dup = img.copy()
                        dup.name = f"__tinted_{mat.name}"
                        arr = np.empty(dup.size[0] * dup.size[1] * 4, dtype=np.float32)
                        dup.pixels.foreach_get(arr)
                        arr = arr.reshape((-1, 4))
                        arr[:, 0] *= tint_rgba[0]
                        arr[:, 1] *= tint_rgba[1]
                        arr[:, 2] *= tint_rgba[2]
                        dup.pixels.foreach_set(arr.ravel())
                        dup.pack()
                        img_node.image = dup
            else:
                base_in.default_value = tint_rgba

        # Enforce clean Alpha mode for glTF / Three.js
        alpha_in = bsdf.inputs["Alpha"]
        if is_cutout:
            if alpha_in.is_linked:
                src = alpha_in.links[0].from_socket
                nt.links.remove(alpha_in.links[0])
                math_node = nt.nodes.new("ShaderNodeMath")
                math_node.operation = "GREATER_THAN"
                math_node.inputs[1].default_value = 0.42
                nt.links.new(src, math_node.inputs[0])
                nt.links.new(math_node.outputs["Value"], alpha_in)
            try:
                mat.blend_method = "CLIP"
                mat.alpha_threshold = 0.42
            except Exception:
                pass
        else:
            for lk in list(alpha_in.links):
                nt.links.remove(lk)
            alpha_in.default_value = 1.0
            try:
                mat.blend_method = "OPAQUE"
            except Exception:
                pass


def tint_object_material(obj, tint_rgba, roughness=None, darken_textures=True):
    fix_material_for_gltf(obj, tint_rgba=tint_rgba if darken_textures else None, roughness=roughness, is_cutout=False)


def set_solid_material(obj, name, color_rgba, roughness=0.72, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color_rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def attach_backpack(rig):
    """Add Arjun's sleek matte-black college backpack parented cleanly to spine_02."""
    bp_mat = make_pbr_mat("ArjunBackpackMat", None, tint=(0.06, 0.065, 0.08, 1), roughness=0.86)
    pkt_mat = make_pbr_mat("ArjunBackpackPocketMat", None, tint=(0.09, 0.10, 0.13, 1), roughness=0.82)
    bp = make_box(
        "ArjunBackpack",
        (0.27, 0.12, 0.36),
        (0.0, 0.17, 1.05),
        bp_mat,
        bevel=0.042,
        segs=3,
    )
    pocket = make_box(
        "ArjunBackpackPocket",
        (0.20, 0.05, 0.17),
        (0.0, 0.245, 0.99),
        pkt_mat,
        bevel=0.022,
        segs=2,
    )
    for obj in (bp, pocket):
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = rig
        vg = obj.vertex_groups.new(name="spine_02")
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
        obj.parent = rig
        obj.matrix_parent_inverse = rig.matrix_world.inverted()


def configure_vrm1(rig, basemesh, title="Arjun"):
    vrm_ext = rig.data.vrm_addon_extension
    vrm_ext.spec_version = "1.0"
    vrm1 = vrm_ext.vrm1

    # Meta
    vrm1.meta.vrm_name = title
    vrm1.meta.version = "1.0"
    vrm1.meta.license_name = "Other" if hasattr(vrm1.meta, "license_name") else ""
    try:
        vrm1.meta.commercial_usage = "personalProfit"
        vrm1.meta.avatar_permission = "everyone"
        vrm1.meta.modification = "allowModificationRedistribution"
    except Exception:
        pass
    try:
        a = vrm1.meta.authors.add()
        a.value = "24 HOURS TO WIN Team"
    except Exception:
        pass

    # Humanoid bone mapping
    hb = vrm1.humanoid.human_bones
    for ge_name, vrm_name in GAME_ENGINE_TO_VRM1.items():
        if ge_name in rig.data.bones and hasattr(hb, vrm_name):
            slot = getattr(hb, vrm_name)
            slot.node.bone_name = ge_name

    # Map ONLY VRM 1.0 preset expressions (never double-bind 'surprised' + custom 'shocked'!)
    exprs = vrm1.expressions
    preset_bindings = {
        "happy": "happy",
        "angry": "angry",
        "sad": "sad",
        "surprised": "shocked",
        "relaxed": "smug",
        "blink": "blink",
        "aa": "aa",
        "ih": "ih",
        "ou": "ou",
        "ee": "ee",
        "oh": "oh",
    }
    for vrm_expr_name, sk_name in preset_bindings.items():
        if hasattr(exprs.preset, vrm_expr_name):
            ex = getattr(exprs.preset, vrm_expr_name)
            bind = ex.morph_target_binds.add()
            bind.node.mesh_object_name = basemesh.name
            bind.index = sk_name
            bind.weight = 1.0

    # Custom expression for 'tense' only (no duplicate 'shocked' or 'smug')
    c_ex = exprs.custom.add()
    c_ex.custom_name = "tense"
    bind = c_ex.morph_target_binds.add()
    bind.node.mesh_object_name = basemesh.name
    bind.index = "tense"
    bind.weight = 1.0


def render_portrait(rig, out_path: Path):
    configure_optix(samples=96, width=768, height=768)
    scene = bpy.context.scene

    # Target exact world-space center of Arjun's head bone for perfect framing!
    head_bone = rig.data.bones.get("head")
    if head_bone:
        head_pos = rig.matrix_world @ ((head_bone.head_local + head_bone.tail_local) * 0.5)
    else:
        head_pos = Vector((0.0, 0.0, 1.44))

    target = Vector((head_pos.x, head_pos.y - 0.02, head_pos.z - 0.07))

    # Warm South Indian dark studio backdrop
    world = bpy.data.worlds.new("PortraitWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.12, 0.08, 0.065, 1.0)
    bg.inputs["Strength"].default_value = 0.65

    # Soft studio three-point lighting
    bpy.ops.object.light_add(type="AREA", location=(0.95, -1.35, target.z + 0.36))
    key = bpy.context.active_object
    key.data.energy = 68.0
    key.data.size = 1.1
    key.data.color = (1.0, 0.89, 0.76)
    key.rotation_euler = (target - key.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.object.light_add(type="AREA", location=(-1.15, -1.05, target.z + 0.12))
    fill = bpy.context.active_object
    fill.data.energy = 24.0
    fill.data.size = 1.4
    fill.data.color = (0.78, 0.88, 1.0)
    fill.rotation_euler = (target - fill.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.object.light_add(type="AREA", location=(-0.25, 1.15, target.z + 0.42))
    rim = bpy.context.active_object
    rim.data.energy = 58.0
    rim.data.size = 0.8
    rim.data.color = (1.0, 0.72, 0.38)
    rim.rotation_euler = (target - rim.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.object.camera_add(location=(0.14, -0.88, target.z + 0.06))
    cam = bpy.context.active_object
    cam.data.lens = 60
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    scene.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)
    print("Rendered portrait:", out_path)

    for obj in (key, fill, rim, cam):
        bpy.data.objects.remove(obj, do_unlink=True)


def build_arjun_variant(outfit: str, render_studio_portrait=False):
    clear_scene()

    # Lean 20-year-old South Indian male proportions
    macro = {
        "gender": 1.0,
        "age": 0.25,      # ~20 years old
        "muscle": 0.38,
        "weight": 0.32,   # lean
        "height": 0.56,   # ~173cm
        "proportions": 0.55,
        "cupsize": 0.0,
        "firmness": 0.5,
        "race": {"african": 0.14, "asian": 0.52, "caucasian": 0.34},
    }
    basemesh = HumanService.create_human(
        mask_helpers=False,
        detailed_helpers=True,
        extra_vertex_groups=True,
        feet_on_ground=True,
        scale=0.1,
        macro_detail_dict=macro,
    )
    basemesh.name = "ArjunBody"

    # Rig with full 53-bone game_engine skeleton (maps cleanly to VRM 1.0!)
    rig = HumanService.add_builtin_rig(basemesh, "game_engine", import_weights=True)
    rig.name = "ArjunRig"

    # Set skin (authentic warm South Indian medium-brown, OPAQUE glTF material!)
    skin_path = str(USER_DATA / "skins" / "young_asian_male" / "young_asian_male.mhmat")
    if Path(skin_path).exists():
        HumanService.set_character_skin(skin_path, basemesh, skin_type="MAKESKIN")
    fix_material_for_gltf(basemesh, tint_rgba=(0.68, 0.50, 0.38, 1.0), roughness=0.58, is_cutout=False)

    # Eyes (low-poly single-shell OPAQUE so brown irises/pupils never get hidden behind cornea shell!)
    eyes = HumanService.add_mhclo_asset(str(USER_DATA / "eyes" / "low-poly" / "low-poly.mhclo"), basemesh, asset_type="Eyes")
    if eyes:
        fix_material_for_gltf(eyes, tint_rgba=(0.78, 0.64, 0.54, 1.0), roughness=0.22, is_cutout=False)

    brows = HumanService.add_mhclo_asset(str(USER_DATA / "eyebrows" / "eyebrow002" / "eyebrow002.mhclo"), basemesh, asset_type="Eyebrows")
    if brows:
        fix_material_for_gltf(brows, tint_rgba=(0.08, 0.07, 0.06, 1.0), roughness=0.88, is_cutout=True)

    lashes = HumanService.add_mhclo_asset(str(USER_DATA / "eyelashes" / "eyelashes01" / "eyelashes01.mhclo"), basemesh, asset_type="Eyelashes")
    if lashes:
        fix_material_for_gltf(lashes, tint_rgba=(0.08, 0.07, 0.06, 1.0), roughness=0.86, is_cutout=True)

    teeth = HumanService.add_mhclo_asset(str(USER_DATA / "teeth" / "teeth_base" / "teeth_base.mhclo"), basemesh, asset_type="Teeth")
    if teeth:
        set_solid_material(teeth, "ArjunTeeth", (0.94, 0.90, 0.84, 1.0), roughness=0.28)

    hair = HumanService.add_mhclo_asset(str(USER_DATA / "hair" / "short04" / "short04.mhclo"), basemesh, asset_type="Hair")
    if hair:
        # Preserve original alpha strand texture as alphaMode=MASK & tint jet-black!
        fix_material_for_gltf(hair, tint_rgba=(0.12, 0.11, 0.10, 1.0), roughness=0.68, is_cutout=True)

    if outfit == "home":
        # Oversized grey T-shirt + dark shorts (no backpack, barefoot indoors)
        suit = HumanService.add_mhclo_asset(str(USER_DATA / "clothes" / "male_casualsuit06" / "male_casualsuit06.mhclo"), basemesh, asset_type="Clothes")
        if suit:
            fix_material_for_gltf(suit, tint_rgba=(0.56, 0.58, 0.62, 1.0), roughness=0.86, is_cutout=False)
    else:
        # Dark blue shirt/hoodie + jeans + white sneakers + black backpack
        suit = HumanService.add_mhclo_asset(str(USER_DATA / "clothes" / "male_casualsuit01" / "male_casualsuit01.mhclo"), basemesh, asset_type="Clothes")
        if suit:
            fix_material_for_gltf(suit, tint_rgba=(0.24, 0.40, 0.68, 1.0), roughness=0.84, is_cutout=False)
        shoes = HumanService.add_mhclo_asset(str(USER_DATA / "clothes" / "shoes02" / "shoes02.mhclo"), basemesh, asset_type="Clothes")
        if shoes:
            fix_material_for_gltf(shoes, tint_rgba=(0.98, 0.98, 0.96, 1.0), roughness=0.42, is_cutout=False)
        attach_backpack(rig)

    # Apply subtle smooth shading, add VRM FACS shape keys, THEN delete HelperGeometry / JointCubes / masked skin!
    set_smooth(basemesh)
    add_vrm_shape_keys(basemesh)
    strip_helper_and_hidden_verts(basemesh)

    # Render OptiX portrait from the event outfit (iconic look!)
    if render_studio_portrait:
        render_portrait(rig, PORTRAITS_OUT / "arjun.png")

    # Configure VRM 1.0 metadata, humanoid bones & expressions
    configure_vrm1(rig, basemesh, title=f"Arjun ({outfit})")

    # Save master .blend
    bpy.ops.wm.save_as_mainfile(filepath=str(MODELS_OUT / f"arjun_{outfit}.blend"))

    # Export VRM 1.0
    out_vrm = MODELS_OUT / f"arjun_{outfit}.vrm"
    bpy.ops.export_scene.vrm(
        filepath=str(out_vrm),
        ignore_warning=True,
        armature_object_name=rig.name,
    )
    print(f"Exported {out_vrm.name} ({out_vrm.stat().st_size / (1024*1024):.2f} MB)")


def main():
    build_arjun_variant("home", render_studio_portrait=False)
    build_arjun_variant("event", render_studio_portrait=True)


if __name__ == "__main__":
    main()
