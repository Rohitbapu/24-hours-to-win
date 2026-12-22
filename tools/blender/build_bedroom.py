"""
Generate Arjun's South Indian home bedroom for Stage 0 of 24 HOURS TO WIN.
Builds:
  - Room shell (terrazzo floor, cream plaster + muted terracotta accent wall, baseboards, ceiling molding)
  - Unmade teak bed with sculpted rumpled sheet, diagonal crumpled blanket, two pillows
  - Spinning 3-blade ceiling fan (named 'CeilingFan' for live Three.js rotation)
  - Wooden clothes chair with naturally draped hoodie & jeans
  - Study desk with charging smartphone (glowing 09:05 AM notice), laptop, charger cable, 3-pin switchboard, books, steel tumbler, lamp
  - Black backpack + white sneakers + wardrobe + wall clock + calendar + corkboard
  - Iron-grilled sunrise window with sheer cream & saffron patterned curtains
Outputs:
  - public/assets/models/bedroom.glb
  - public/assets/models/bedroom_lightmap.png (Cycles OptiX baked diffuse indirect light)
  - public/assets/portraits/bedroom_preview.png (OptiX beauty render)
"""
import math
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from common import (
    HDRI_ROOT,
    MODELS_OUT,
    PORTRAITS_OUT,
    add_bevel,
    clear_scene,
    configure_optix,
    make_box,
    make_canvas_png,
    make_cylinder,
    make_emissive_mat,
    make_pbr_mat,
    set_smooth,
)

TMP_TEX = MODELS_OUT / "_generated_tex"
TMP_TEX.mkdir(parents=True, exist_ok=True)


def generate_ui_textures():
    return (
        TMP_TEX / "phone_notice.png",
        TMP_TEX / "laptop_screen.png",
        TMP_TEX / "wall_poster.png",
        TMP_TEX / "wall_clock.png",
    )
    from PIL import ImageFont

    def load_font(sz):
        for name in ("arialbd.ttf", "arial.ttf", "DejaVuSans-Bold.ttf"):
            try:
                return ImageFont.truetype(name, sz)
            except Exception:
                pass
        return ImageFont.load_default()

    # Phone charging lockscreen showing 09:05 AM hackathon notice
    phone_tex = TMP_TEX / "phone_notice.png"
    def draw_phone(img, d, w, h):
        d.rectangle([0, 0, w, h], fill=(10, 18, 36, 255))
        d.text((w // 2, 110), "09:05", fill=(255, 248, 225, 255), font=load_font(120), anchor="mm")
        d.text((w // 2, 185), "TUE · DEC 22", fill=(245, 158, 11, 255), font=load_font(28), anchor="mm")
        d.rounded_rectangle([32, 260, w - 32, 470], radius=24, fill=(185, 28, 28, 240))
        d.text((w // 2, 312), "HACKATHON NOTICE", fill=(254, 240, 138, 255), font=load_font(30), anchor="mm")
        d.text((w // 2, 366), "Registration closes", fill=(255, 255, 255, 255), font=load_font(26), anchor="mm")
        d.text((w // 2, 412), "in 29:42 !!", fill=(254, 202, 202, 255), font=load_font(38), anchor="mm")
        d.rounded_rectangle([32, 505, w - 32, 615], radius=20, fill=(30, 41, 59, 235))
        d.text((w // 2, 540), "Karthik · 6 missed calls", fill=(56, 189, 248, 255), font=load_font(24), anchor="mm")
        d.text((w // 2, 582), "\"Machan wake up!!\"", fill=(226, 232, 240, 255), font=load_font(23), anchor="mm")
        d.rounded_rectangle([140, 695, w - 140, 745], radius=12, fill=(22, 163, 74, 220))
        d.text((w // 2, 720), "CHARGING 18%", fill=(255, 255, 255, 255), font=load_font(22), anchor="mm")
    make_canvas_png(phone_tex, (440, 820), draw_phone)

    # Laptop screen
    laptop_tex = TMP_TEX / "laptop_screen.png"
    def draw_lap(img, d, w, h):
        d.rectangle([0, 0, w, h], fill=(12, 20, 38, 255))
        d.rectangle([0, 0, w, 52], fill=(24, 34, 58, 255))
        d.text((34, 26), "24 HOURS TO WIN · CHENNAI HACKATHON", fill=(245, 158, 11, 255), font=load_font(24), anchor="lm")
        d.rounded_rectangle([40, 92, w - 40, 260], radius=18, fill=(23, 37, 68, 255), outline=(56, 189, 248, 255), width=3)
        d.text((w // 2, 148), "XYZ COLLEGE OF ENGINEERING", fill=(241, 245, 249, 255), font=load_font(34), anchor="mm")
        d.text((w // 2, 205), "REGISTRATION CLOSES AT 09:35 AM", fill=(251, 113, 133, 255), font=load_font(28), anchor="mm")
        d.text((52, 320), "Team slots remaining: 4 / 60", fill=(52, 211, 153, 255), font=load_font(26))
        d.text((52, 368), "Required: 3 teammates + 1 reserve", fill=(203, 213, 225, 255), font=load_font(24))
    make_canvas_png(laptop_tex, (840, 500), draw_lap)

    # South Indian wall poster
    poster_tex = TMP_TEX / "wall_poster.png"
    def draw_poster(img, d, w, h):
        d.rectangle([0, 0, w, h], fill=(124, 45, 18, 255))
        d.rectangle([20, 20, w - 20, h - 20], outline=(251, 191, 36, 255), width=8)
        d.ellipse([w // 2 - 90, 95, w // 2 + 90, 275], fill=(245, 158, 11, 255))
        d.text((w // 2, 185), "24H", fill=(28, 25, 23, 255), font=load_font(72), anchor="mm")
        d.text((w // 2, 355), "BUILD", fill=(254, 243, 199, 255), font=load_font(62), anchor="mm")
        d.text((w // 2, 430), "SHIP", fill=(56, 189, 248, 255), font=load_font(62), anchor="mm")
        d.text((w // 2, 505), "WIN.", fill=(251, 191, 36, 255), font=load_font(62), anchor="mm")
        d.text((w // 2, 600), "CHENNAI · 2026", fill=(254, 215, 170, 255), font=load_font(28), anchor="mm")
    make_canvas_png(poster_tex, (512, 680), draw_poster)

    # Wall clock 09:05
    clock_tex = TMP_TEX / "wall_clock.png"
    def draw_clock(img, d, w, h):
        d.ellipse([8, 8, w - 8, h - 8], fill=(248, 244, 235, 255), outline=(92, 58, 33, 255), width=16)
        cx, cy = w // 2, h // 2
        for i in range(12):
            a = i * math.pi / 6 - math.pi / 2
            d.line([cx + math.cos(a) * 145, cy + math.sin(a) * 145, cx + math.cos(a) * 168, cy + math.sin(a) * 168], fill=(30, 41, 59, 255), width=8 if i % 3 == 0 else 4)
        # Hour hand -> 9:05
        d.line([cx, cy, cx - 95, cy - 8], fill=(15, 23, 42, 255), width=14)
        # Minute hand -> 5
        a_min = (5 / 60.0) * math.tau - math.pi / 2
        d.line([cx, cy, cx + math.cos(a_min) * 135, cy + math.sin(a_min) * 135], fill=(185, 28, 28, 255), width=8)
        d.ellipse([cx - 12, cy - 12, cx + 12, cy + 12], fill=(180, 83, 9, 255))
    make_canvas_png(clock_tex, (400, 400), draw_clock)

    return phone_tex, laptop_tex, poster_tex, clock_tex


def build_rumpled_sheet(name, w, d, z_base, mat, fold_amp=0.055):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=26, y_subdivisions=34, size=1.0, location=(0, 0, z_base))
    obj = bpy.context.active_object
    obj.name = name
    for v in obj.data.vertices:
        x = v.co.x * w
        y = v.co.y * d
        ripple = (
            math.sin(x * 5.2 + y * 2.8) * fold_amp * 0.55
            + math.cos(x * 9.0 - y * 4.2) * fold_amp * 0.25
            + math.sin(y * 7.5) * fold_amp * 0.2
        )
        # Drape downward softly at edges
        edge_x = max(0.0, abs(v.co.x) - 0.42) / 0.08
        edge_y = max(0.0, abs(v.co.y) - 0.44) / 0.06
        drape = -(edge_x ** 2 + edge_y ** 2) * 0.14
        v.co = Vector((x, y, z_base + ripple + drape))
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def build_curtain(name, x_center, y_wall, z_bottom, z_top, width, mat):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=24, y_subdivisions=18, size=1.0)
    obj = bpy.context.active_object
    obj.name = name
    h = z_top - z_bottom
    for v in obj.data.vertices:
        u = v.co.x + 0.5  # 0..1
        t = v.co.y + 0.5  # 0..1 bottom..top
        x = x_center + v.co.x * width
        # Tighter gathers near top, flowing slightly outward below
        pleat = math.sin(u * math.tau * 4.5) * (0.045 + (1.0 - t) * 0.04)
        sway = math.sin(t * math.pi) * 0.03
        y = y_wall + pleat + sway
        z = z_bottom + t * h
        v.co = Vector((x, y, z))
    obj.data.materials.append(mat)
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.012
    set_smooth(obj)
    return obj


def build_ceiling_fan(loc, mat_body, mat_blade):
    root = bpy.data.objects.new("CeilingFan", None)
    root.location = loc
    bpy.context.collection.objects.link(root)

    rod = make_cylinder("FanRod", 0.022, 0.42, (loc[0], loc[1], loc[2] + 0.21), mat_body, vertices=16)
    rod.parent = root
    rod.matrix_parent_inverse = root.matrix_world.inverted()

    hub = make_cylinder("FanHub", 0.16, 0.095, loc, mat_body, vertices=28)
    hub.parent = root
    hub.matrix_parent_inverse = root.matrix_world.inverted()

    canopy = make_cylinder("FanCanopy", 0.09, 0.07, (loc[0], loc[1], loc[2] + 0.40), mat_body, vertices=20)
    canopy.parent = root
    canopy.matrix_parent_inverse = root.matrix_world.inverted()

    for i in range(3):
        ang = i * math.tau / 3.0
        bx = loc[0] + math.cos(ang) * 0.56
        by = loc[1] + math.sin(ang) * 0.56
        blade = make_box(f"FanBlade_{i}", (0.86, 0.145, 0.016), (bx, by, loc[2]), mat_blade, rot=(0.09, 0, ang), bevel=0.006, segs=2)
        blade.parent = root
        blade.matrix_parent_inverse = root.matrix_world.inverted()
    return root


def build_bedroom():
    clear_scene()
    configure_optix(samples=96, width=1280, height=720)
    phone_tex, laptop_tex, poster_tex, clock_tex = generate_ui_textures()

    # Materials (warm South Indian palette using Poly Haven CC0 maps)
    mat_floor = make_pbr_mat("FloorTerrazzo", "terrazzo_tiles", tint=(0.98, 0.94, 0.88, 1), roughness=0.45, uv_scale=(2.6, 2.8), normal_strength=0.6)
    mat_wall = make_pbr_mat("WallCreamPlaster", "painted_plaster_wall", tint=(0.98, 0.94, 0.86, 1), roughness=0.88, uv_scale=(1.0, 1.0), normal_strength=0.35)
    mat_accent = make_pbr_mat("WallTerracotta", "painted_plaster_wall", tint=(0.72, 0.36, 0.24, 1), roughness=0.86, uv_scale=(1.0, 1.0), normal_strength=0.4)
    mat_ceiling = make_pbr_mat("CeilingPlaster", None, tint=(0.95, 0.93, 0.88, 1), roughness=0.92)
    mat_teak = make_pbr_mat("TeakWood", "wood_table_001", tint=(0.72, 0.46, 0.28, 1), roughness=0.48, uv_scale=(1.4, 1.4), normal_strength=0.7)
    mat_dark_wood = make_pbr_mat("DarkTeak", "dark_wood", tint=(0.56, 0.36, 0.22, 1), roughness=0.44, uv_scale=(1.2, 1.2))
    mat_sheet = make_pbr_mat("BedSheetCotton", None, tint=(0.24, 0.42, 0.56, 1), roughness=0.88)
    mat_blanket = make_pbr_mat("BedBlanketSaffron", "fabric_pattern_07", tint=(0.92, 0.52, 0.22, 1), roughness=0.92, uv_scale=(2.2, 2.2))
    mat_pillow = make_pbr_mat("PillowCream", None, tint=(0.95, 0.91, 0.82, 1), roughness=0.88)
    mat_curtain = make_pbr_mat("CurtainSaffronSheer", "fabric_pattern_07", tint=(0.96, 0.72, 0.38, 1), roughness=0.82, uv_scale=(1.8, 2.8))
    mat_curtain.node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.5
    mat_metal_dark = make_pbr_mat("DarkSteel", None, tint=(0.12, 0.14, 0.17, 1), roughness=0.35, metallic=0.82)
    mat_metal_light = make_pbr_mat("BrushedSteel", None, tint=(0.76, 0.78, 0.82, 1), roughness=0.25, metallic=0.9)
    mat_brass = make_pbr_mat("Brass", None, tint=(0.82, 0.62, 0.24, 1), roughness=0.28, metallic=0.88)
    mat_hoodie_cloth = make_pbr_mat("DrapeHoodieBlue", None, tint=(0.12, 0.24, 0.46, 1), roughness=0.86)
    mat_backpack = make_pbr_mat("BackpackBlack", None, tint=(0.10, 0.12, 0.15, 1), roughness=0.78)
    mat_white_rubber = make_pbr_mat("SneakerWhite", None, tint=(0.92, 0.92, 0.90, 1), roughness=0.42)
    mat_rug = make_pbr_mat("RugTerracotta", None, tint=(0.56, 0.22, 0.15, 1), roughness=0.96)

    mat_phone_scr = make_emissive_mat("PhoneNoticeScreen", strength=2.6, image_path=phone_tex)
    mat_lap_scr = make_emissive_mat("LaptopHackathonScreen", strength=1.7, image_path=laptop_tex)
    mat_poster = make_pbr_mat("WallPoster", None, roughness=0.65)
    p_img = bpy.data.images.load(str(poster_tex), check_existing=True)
    p_node = mat_poster.node_tree.nodes.new("ShaderNodeTexImage")
    p_node.image = p_img
    mat_poster.node_tree.links.new(p_node.outputs["Color"], mat_poster.node_tree.nodes["Principled BSDF"].inputs["Base Color"])

    mat_clock = make_pbr_mat("WallClockFace", None, roughness=0.3)
    c_img = bpy.data.images.load(str(clock_tex), check_existing=True)
    c_node = mat_clock.node_tree.nodes.new("ShaderNodeTexImage")
    c_node.image = c_img
    mat_clock.node_tree.links.new(c_node.outputs["Color"], mat_clock.node_tree.nodes["Principled BSDF"].inputs["Base Color"])

    # Room shell (W=4.8, D=5.4, H=3.0) centered at X=0, Y=0, floor Z=0
    # North wall at Y=+2.7 has large sunrise window centered at X=0.25
    W, D, H = 4.8, 5.4, 3.0
    make_box("Floor", (W, D, 0.08), (0, 0, -0.04), mat_floor, bevel=0)
    make_box("Ceiling", (W, D, 0.08), (0, 0, H + 0.04), mat_ceiling, bevel=0)

    # Back/North wall with window cutout (3 segments + top + bottom)
    # Window opening: X in [-0.75, 1.25], Z in [0.95, 2.35]
    make_box("WallNorthLeft", (1.65, 0.16, H), (-1.575, D / 2, H / 2), mat_wall, bevel=0)
    make_box("WallNorthRight", (1.15, 0.16, H), (1.825, D / 2, H / 2), mat_wall, bevel=0)
    make_box("WallNorthBottom", (2.0, 0.16, 0.95), (0.25, D / 2, 0.475), mat_wall, bevel=0)
    make_box("WallNorthTop", (2.0, 0.16, 0.65), (0.25, D / 2, 2.675), mat_wall, bevel=0)

    # Other walls (West is terracotta accent wall behind bed!)
    make_box("WallWestAccent", (0.16, D, H), (-W / 2, 0, H / 2), mat_accent, bevel=0)
    make_box("WallEast", (0.16, D, H), (W / 2, 0, H / 2), mat_wall, bevel=0)
    make_box("WallSouth", (W, 0.16, H), (0, -D / 2, H / 2), mat_wall, bevel=0)

    # Teak baseboards
    make_box("BaseNorth", (W, 0.04, 0.11), (0, D / 2 - 0.09, 0.055), mat_dark_wood, bevel=0.005)
    make_box("BaseWest", (0.04, D, 0.11), (-W / 2 + 0.09, 0, 0.055), mat_dark_wood, bevel=0.005)
    make_box("BaseEast", (0.04, D, 0.11), (W / 2 - 0.09, 0, 0.055), mat_dark_wood, bevel=0.005)

    # Window frame, deep sill, South Indian iron security grills, curtains
    make_box("WinSill", (2.18, 0.34, 0.055), (0.25, D / 2 - 0.05, 0.95), mat_teak, bevel=0.01)
    make_box("WinFrameTop", (2.04, 0.22, 0.07), (0.25, D / 2, 2.35), mat_dark_wood, bevel=0.008)
    make_box("WinFrameL", (0.07, 0.22, 1.44), (-0.75, D / 2, 1.65), mat_dark_wood, bevel=0.008)
    make_box("WinFrameR", (0.07, 0.22, 1.44), (1.25, D / 2, 1.65), mat_dark_wood, bevel=0.008)
    for gx in (-0.42, -0.09, 0.25, 0.59, 0.92):
        make_cylinder(f"WinGrillV_{gx:.2f}", 0.011, 1.4, (gx, D / 2 + 0.04, 1.65), mat_metal_dark, vertices=10)
    for gz in (1.3, 1.65, 2.0):
        make_cylinder(f"WinGrillH_{gz:.2f}", 0.01, 1.98, (0.25, D / 2 + 0.04, gz), mat_metal_dark, rot=(0, math.pi / 2, 0), vertices=10)
    # Curtain rod + gathered saffron curtains flanking the bright morning window
    make_cylinder("CurtainRod", 0.016, 2.55, (0.25, D / 2 - 0.22, 2.48), mat_brass, rot=(0, math.pi / 2, 0), vertices=16)
    build_curtain("CurtainLeft", -0.78, D / 2 - 0.22, 0.25, 2.46, 0.68, mat_curtain)
    build_curtain("CurtainRight", 1.28, D / 2 - 0.22, 0.25, 2.46, 0.68, mat_curtain)

    # Subtle glowing sunrise sky plane outside window (never blocks sunbeams!)
    sky_mat = make_emissive_mat("MorningSkyBackdrop", color=(1.0, 0.82, 0.56, 1.0), strength=4.2)
    sky_obj = make_box("WindowSkyGlow", (3.2, 0.05, 2.4), (0.25, D / 2 + 1.2, 1.75), sky_mat, bevel=0)
    sky_obj.visible_shadow = False

    # UNMADE BED (along West accent wall: X=-1.28, Y=0.72)
    bx, by = -1.32, 0.68
    make_box("BedFrame", (1.68, 2.12, 0.24), (bx, by, 0.26), mat_teak, bevel=0.016)
    make_box("BedHeadboard", (0.10, 2.18, 0.98), (bx - 0.88, by, 0.56), mat_dark_wood, bevel=0.018)
    for lx in (-0.76, 0.76):
        for ly in (-0.98, 0.98):
            make_box(f"BedLeg_{lx}_{ly}", (0.10, 0.10, 0.22), (bx + lx, by + ly, 0.11), mat_dark_wood, bevel=0.008)
    make_box("BedMattress", (1.58, 2.02, 0.21), (bx, by, 0.47), mat_pillow, bevel=0.04, segs=3)
    sheet = build_rumpled_sheet("BedSheet", 1.66, 2.08, 0.608, mat_sheet, fold_amp=0.028)
    sheet.location = (bx, by, 0)
    blanket = build_rumpled_sheet("BedBlanket", 1.48, 1.24, 0.658, mat_blanket, fold_amp=0.058)
    blanket.location = (bx + 0.10, by - 0.34, 0)
    blanket.rotation_euler = (0, 0, 0.16)
    # Two soft pillows
    p1 = make_box("Pillow1", (0.44, 0.68, 0.15), (bx - 0.52, by + 0.42, 0.66), mat_pillow, rot=(0.04, 0.16, 0.08), bevel=0.065, segs=4)
    p2 = make_box("Pillow2", (0.42, 0.64, 0.14), (bx - 0.50, by - 0.40, 0.65), mat_pillow, rot=(-0.03, 0.12, -0.14), bevel=0.06, segs=4)

    # Terracotta woven floor rug
    make_box("FloorRug", (2.05, 1.45, 0.02), (0.35, 0.15, 0.01), mat_rug, bevel=0.006)

    # STUDY DESK & CHARGING PHONE (East wall: X=1.72, Y=0.72)
    dx, dy = 1.72, 0.72
    make_box("DeskTop", (0.78, 1.62, 0.05), (dx, dy, 0.74), mat_teak, bevel=0.012)
    for lx in (-0.33, 0.33):
        for ly in (-0.74, 0.74):
            make_box(f"DeskLeg_{lx}_{ly}", (0.06, 0.06, 0.72), (dx + lx, dy + ly, 0.36), mat_dark_wood, bevel=0.008)
    make_box("DeskDrawerUnit", (0.64, 0.42, 0.34), (dx, dy - 0.48, 0.54), mat_dark_wood, bevel=0.01)
    make_cylinder("DrawerKnob", 0.02, 0.03, (dx - 0.335, dy - 0.48, 0.54), mat_brass, rot=(0, math.pi / 2, 0))

    # Open Laptop on desk facing -X (into room), cleanly hinged upright!
    make_box("LaptopBase", (0.26, 0.38, 0.018), (dx + 0.04, dy + 0.24, 0.774), mat_metal_dark, bevel=0.005)
    lap_lid = make_box("LaptopLid", (0.016, 0.38, 0.24), (dx + 0.165, dy + 0.24, 0.892), mat_metal_dark, rot=(0, 0.16, 0), bevel=0.004)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(dx + 0.155, dy + 0.24, 0.892))
    lap_scr = bpy.context.active_object
    lap_scr.name = "LaptopScreen"
    lap_scr.scale = (0.35, 0.215, 1.0)
    lap_scr.rotation_euler = (math.pi / 2, 0.0, -math.pi / 2)
    lap_scr.data.materials.append(mat_lap_scr)

    # Charging Smartphone resting face-up near front edge of desk
    make_box("PhoneBody", (0.088, 0.168, 0.012), (dx - 0.22, dy - 0.18, 0.772), mat_metal_dark, rot=(0, 0, -0.24), bevel=0.006)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(dx - 0.22, dy - 0.18, 0.7795), rotation=(0, 0, -0.24))
    pscr = bpy.context.active_object
    pscr.name = "PhoneScreen"
    pscr.scale = (0.078, 0.156, 1.0)
    pscr.data.materials.append(mat_phone_scr)
    # Wall switchboard + white charger cord running cleanly into phone's bottom port!
    make_box("Switchboard", (0.04, 0.22, 0.13), (W / 2 - 0.09, dy - 0.26, 0.96), mat_white_rubber, bevel=0.008)
    curve_data = bpy.data.curves.new("ChargerCable", "CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.006
    spline = curve_data.splines.new("NURBS")
    pts = [
        (W / 2 - 0.11, dy - 0.26, 0.95),
        (W / 2 - 0.24, dy - 0.34, 0.81),
        (dx + 0.04, dy - 0.36, 0.774),
        (dx - 0.19, dy - 0.30, 0.772),
        (dx - 0.20, dy - 0.255, 0.772),
    ]
    spline.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        spline.points[i].co = (*p, 1.0)
    spline.use_endpoint_u = True
    cable_obj = bpy.data.objects.new("ChargerCable", curve_data)
    cable_obj.data.materials.append(mat_white_rubber)
    bpy.context.collection.objects.link(cable_obj)

    # Steel tumbler + books + desk lamp
    make_cylinder("SteelTumbler", 0.042, 0.11, (dx - 0.18, dy + 0.62, 0.82), mat_metal_light, vertices=22)
    make_box("Book1", (0.24, 0.18, 0.036), (dx + 0.1, dy - 0.56, 0.785), make_pbr_mat("BookCoverBlue", None, tint=(0.14, 0.30, 0.58, 1), roughness=0.55), rot=(0, 0, 0.12), bevel=0.005)
    make_box("Book2", (0.22, 0.16, 0.032), (dx + 0.08, dy - 0.55, 0.818), make_pbr_mat("BookCoverOrange", None, tint=(0.82, 0.42, 0.16, 1), roughness=0.58), rot=(0, 0, -0.08), bevel=0.005)
    make_cylinder("DeskLampBase", 0.09, 0.03, (dx + 0.14, dy + 0.66, 0.78), mat_brass, vertices=22)
    make_cylinder("DeskLampArm", 0.012, 0.42, (dx + 0.16, dy + 0.66, 0.99), mat_brass, rot=(0, -0.25, 0), vertices=12)
    bpy.ops.mesh.primitive_cone_add(vertices=22, radius1=0.11, radius2=0.035, depth=0.14, location=(dx + 0.06, dy + 0.64, 1.18), rotation=(0, 0.42, 0))
    shade = bpy.context.active_object
    shade.name = "DeskLampShade"
    shade.data.materials.append(make_emissive_mat("LampWarmGlow", color=(1.0, 0.82, 0.55, 1.0), strength=1.2))
    set_smooth(shade)

    # CLOTHES CHAIR with draped blue hoodie!
    cx, cy = 0.86, 0.45
    make_box("ChairSeat", (0.46, 0.46, 0.045), (cx, cy, 0.46), mat_teak, rot=(0, 0, -0.35), bevel=0.01)
    for lx in (-0.19, 0.19):
        for ly in (-0.19, 0.19):
            ang = -0.35
            rx = cx + lx * math.cos(ang) - ly * math.sin(ang)
            ry = cy + lx * math.sin(ang) + ly * math.cos(ang)
            make_box(f"ChairLeg_{lx}_{ly}", (0.04, 0.04, 0.45), (rx, ry, 0.225), mat_dark_wood, rot=(0, 0, ang), bevel=0.006)
    make_box("ChairBack", (0.04, 0.46, 0.52), (cx - 0.19 * math.cos(-0.35), cy - 0.19 * math.sin(-0.35), 0.72), mat_dark_wood, rot=(0, 0, -0.35), bevel=0.01)
    # Draped hoodie folded smoothly over the chair backrest (zero clipping!)
    ang = -0.35
    bx_ch = cx - 0.19 * math.cos(ang)
    by_ch = cy - 0.19 * math.sin(ang)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=18, y_subdivisions=14, size=1.0)
    hoodie = bpy.context.active_object
    hoodie.name = "DrapedHoodie"
    for v in hoodie.data.vertices:
        # u wraps over top rail: -0.5 front .. 0 top .. +0.5 back
        u = v.co.x
        t = v.co.y * 0.34
        drop = abs(u) * 0.46
        side_x = math.copysign(0.052, u) * min(1.0, abs(u) * 5.0)
        wrinkle = math.sin(t * 18.0 + u * 8.0) * 0.012
        v.co = Vector((side_x + wrinkle, t, -drop + 0.035))
    hoodie.location = (bx_ch, by_ch, 0.96)
    hoodie.rotation_euler = (0, 0, ang)
    sol = hoodie.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.018
    hoodie.data.materials.append(mat_hoodie_cloth)
    set_smooth(hoodie)

    # Black backpack resting cleanly beside desk leg (zero clipping!) + white sneakers
    make_box("Backpack", (0.24, 0.34, 0.44), (dx - 0.56, dy + 0.72, 0.22), mat_backpack, rot=(0.08, 0.12, 0.35), bevel=0.055, segs=3)
    make_box("SneakerL", (0.11, 0.27, 0.095), (0.62, -0.95, 0.05), mat_white_rubber, rot=(0, 0, 0.22), bevel=0.03, segs=3)
    make_box("SneakerR", (0.11, 0.27, 0.095), (0.82, -0.82, 0.05), mat_white_rubber, rot=(0, 0, -0.18), bevel=0.03, segs=3)

    # Teakwood Wardrobe (South-West corner)
    make_box("Wardrobe", (0.68, 1.48, 2.05), (-1.92, -1.68, 1.025), mat_dark_wood, bevel=0.016)
    make_box("WardrobeDoorLine", (0.02, 0.02, 1.92), (-1.57, -1.68, 1.02), mat_brass, bevel=0)

    # Wall Poster + Wall Clock (on West terracotta wall above bed & East wall)
    make_box("WallPosterFrame", (0.03, 0.74, 0.98), (-W / 2 + 0.095, 0.68, 1.85), mat_dark_wood, bevel=0.008)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-W / 2 + 0.115, 0.68, 1.85), rotation=(math.pi / 2, 0, math.pi / 2))
    po = bpy.context.active_object
    po.name = "WallPosterArt"
    po.scale = (0.68, 0.92, 1.0)
    po.data.materials.append(mat_poster)

    clock_cyl = make_cylinder("WallClock", 0.20, 0.04, (-1.62, D / 2 - 0.10, 2.15), mat_clock, rot=(math.pi / 2, 0, 0), vertices=32)
    uv_layer = clock_cyl.data.uv_layers.active or clock_cyl.data.uv_layers.new(name="UVMap")
    for poly in clock_cyl.data.polygons:
        for li in poly.loop_indices:
            co = clock_cyl.data.vertices[clock_cyl.data.loops[li].vertex_index].co
            uv_layer.data[li].uv = (co.x / 0.40 + 0.5, co.y / 0.40 + 0.5)

    # Spinning Ceiling Fan
    build_ceiling_fan((0.0, 0.25, 2.55), mat_dark_wood, make_pbr_mat("FanBladesCream", None, tint=(0.88, 0.84, 0.76, 1), roughness=0.4, metallic=0.35))

    # Lighting — Warm South Indian Sunrise through Window!
    world = bpy.data.worlds.new("BedroomWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    w_nt = world.node_tree
    bg = w_nt.nodes["Background"]
    bg.inputs["Color"].default_value = (1.0, 0.82, 0.62, 1.0)
    bg.inputs["Strength"].default_value = 0.65

    # Low warm sunrise SUN shining diagonally from North-East through window grills onto bed & floor!
    bpy.ops.object.light_add(type="SUN", location=(2.2, 5.2, 3.8), rotation=(math.radians(66), 0, math.radians(142)))
    sun = bpy.context.active_object
    sun.name = "SunriseSun"
    sun.data.energy = 11.5
    sun.data.color = (1.0, 0.80, 0.52)
    sun.data.angle = math.radians(1.6)

    # Window sky bounce portal
    bpy.ops.object.light_add(type="AREA", location=(0.25, D / 2 - 0.28, 1.65), rotation=(math.radians(-90), 0, 0))
    win_area = bpy.context.active_object
    win_area.name = "WindowFill"
    win_area.data.shape = "RECTANGLE"
    win_area.data.size = 1.85
    win_area.data.size_y = 1.25
    win_area.data.energy = 120.0
    win_area.data.color = (1.0, 0.91, 0.78)

    # Warm soft desk lamp fill
    bpy.ops.object.light_add(type="POINT", location=(dx + 0.02, dy + 0.60, 1.06))
    lamp_pt = bpy.context.active_object
    lamp_pt.name = "DeskLampLight"
    lamp_pt.data.energy = 14.0
    lamp_pt.data.color = (1.0, 0.78, 0.45)
    lamp_pt.data.shadow_soft_size = 0.14

    # Beauty camera shot (OptiX Cycles preview render!)
    bpy.ops.object.camera_add(location=(1.85, -2.18, 1.56), rotation=(math.radians(82), 0, math.radians(32)))
    cam = bpy.context.active_object
    cam.name = "HeroCamera"
    cam.data.lens = 24
    bpy.context.scene.camera = cam

    # Save master .blend
    bpy.ops.wm.save_as_mainfile(filepath=str(MODELS_OUT / "bedroom.blend"))

    # Render Cycles OptiX beauty preview
    bpy.context.scene.render.filepath = str(PORTRAITS_OUT / "bedroom_preview.png")
    bpy.ops.render.render(write_still=True)
    print("Rendered bedroom_preview.png")

    # Export clean GLB (exclude lights/camera/sky backdrop so Three.js drives live sunrise + dust + HDRI)
    for obj in list(bpy.data.objects):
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
    print("Exported bedroom.glb")


if __name__ == "__main__":
    build_bedroom()
