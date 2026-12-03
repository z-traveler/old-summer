"""
《临澧的夏天》风格化无线哑光低模 3D 人物生成脚本（Blender 4.3.2）
严格遵循 docs/art_direction_bible.md：
  - 零黑描边，哑光手绘质感（Roughness 0.86~0.94, Metallic 0）
  - 实机身高 1:1 严格对齐：
      girl.glb    -> 1.32m (5.0 头身，假小子短发+右额小红发卡+红滚边白T+深靛蓝短裤+背挂草帽+砖红凉鞋)
      grandma.glb -> 1.50m (4.8 头身，矮壮敦实+乌黑短发+下垂眼尾+暗红复古碎花衫+青灰围裙蝴蝶结+黑布鞋)
      grandpa.glb -> 1.74m (6.3 头身，全员最高清瘦微驼+灰白短发+米白宽大汗衫+深褐布裤+大蒲扇)
  - 输出干净关节层级（CharacterRoot / BodyPivot / Torso / Head / Arm_L / Arm_R / Leg_L / Leg_R），
    便于网页 Three.js 和 Godot 4 直接驱动行走、摆臂、呼吸动画。
"""
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = r"z:\code\ybw\assets\models\characters"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, 1.0)


def make_matte_material(name, hex_color, roughness=0.90, image=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.14
    if image is not None:
        tex = nodes.new(type='ShaderNodeTexImage')
        tex.image = image
        links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    return mat


def create_floral_image(name="GrandmaFloral", size=256):
    """生成奶奶深枣红复古小碎花夏衫贴图（遵循明度 V 25%~88%）"""
    img = bpy.data.images.new(name, width=size, height=size)
    pixels = [0.0] * (size * size * 4)
    rng = random.Random(2005)
    base_r, base_g, base_b = 0.44, 0.18, 0.20

    # 底色 + 织物轻微手绘笔触颗粒
    for y in range(size):
        for x in range(size):
            idx = (y * size + x) * 4
            n = (rng.random() - 0.5) * 0.045
            weave = math.sin(x * 0.6) * 0.012 + math.cos(y * 0.6) * 0.012
            pixels[idx + 0] = max(0.0, min(1.0, base_r + n + weave))
            pixels[idx + 1] = max(0.0, min(1.0, base_g + n * 0.7 + weave))
            pixels[idx + 2] = max(0.0, min(1.0, base_b + n * 0.7 + weave))
            pixels[idx + 3] = 1.0

    # 复古小花朵与小绿叶
    def paint_dot(cx, cy, rad, col):
        r2 = rad * rad
        for dy in range(-int(rad) - 1, int(rad) + 2):
            for dx in range(-int(rad) - 1, int(rad) + 2):
                if dx * dx + dy * dy <= r2:
                    px = (cx + dx) % size
                    py = (cy + dy) % size
                    idx = (py * size + px) * 4
                    pixels[idx + 0] = col[0]
                    pixels[idx + 1] = col[1]
                    pixels[idx + 2] = col[2]

    flower_cols = [(0.84, 0.68, 0.60), (0.86, 0.78, 0.66), (0.76, 0.54, 0.52)]
    leaf_col = (0.36, 0.45, 0.34)
    center_col = (0.82, 0.66, 0.34)

    for _ in range(44):
        fx = rng.randint(0, size - 1)
        fy = rng.randint(0, size - 1)
        fcol = rng.choice(flower_cols)
        # 2 片小叶
        paint_dot(fx - 7, fy + 5, 3.2, leaf_col)
        paint_dot(fx + 7, fy - 4, 3.0, leaf_col)
        # 5 片花瓣
        for k in range(5):
            ang = k * (math.tau / 5.0)
            px = int(fx + math.cos(ang) * 5.2)
            py = int(fy + math.sin(ang) * 5.2)
            paint_dot(px, py, 3.3, fcol)
        paint_dot(fx, fy, 2.3, center_col)

    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def create_worn_fabric_image(name, base_rgb, dirt_rgb, dirt_bottom=True, size=128):
    """生成带轻微暖宣纸/旧衣做旧渐变的哑光布纹贴图"""
    img = bpy.data.images.new(name, width=size, height=size)
    pixels = [0.0] * (size * size * 4)
    rng = random.Random(hash(name) & 0xFFFF)
    for y in range(size):
        v = y / float(size - 1)
        dirt_t = ((1.0 - v) ** 2.2) * 0.42 if dirt_bottom else 0.0
        for x in range(size):
            u = x / float(size - 1)
            patch = max(0.0, math.sin(u * 9.0 + v * 5.0) * math.cos(u * 6.0 - v * 7.0)) * 0.28
            t = min(0.55, dirt_t * (0.6 + patch * 2.2))
            n = (rng.random() - 0.5) * 0.035
            idx = (y * size + x) * 4
            pixels[idx + 0] = max(0.0, min(1.0, base_rgb[0] * (1 - t) + dirt_rgb[0] * t + n))
            pixels[idx + 1] = max(0.0, min(1.0, base_rgb[1] * (1 - t) + dirt_rgb[1] * t + n))
            pixels[idx + 2] = max(0.0, min(1.0, base_rgb[2] * (1 - t) + dirt_rgb[2] * t + n))
            pixels[idx + 3] = 1.0
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def create_straw_hat_image(name="StrawWeave", size=128):
    """草帽同心圆草编纹"""
    img = bpy.data.images.new(name, width=size, height=size)
    pixels = [0.0] * (size * size * 4)
    rng = random.Random(88)
    for y in range(size):
        for x in range(size):
            u = (x / float(size)) - 0.5
            v = (y / float(size)) - 0.5
            r = math.hypot(u, v)
            ang = math.atan2(v, u)
            ring = math.sin(r * 95.0) * 0.045 + math.sin(ang * 24.0) * 0.02
            n = (rng.random() - 0.5) * 0.03
            idx = (y * size + x) * 4
            pixels[idx + 0] = max(0.0, min(1.0, 0.78 + ring + n))
            pixels[idx + 1] = max(0.0, min(1.0, 0.63 + ring * 0.85 + n))
            pixels[idx + 2] = max(0.0, min(1.0, 0.37 + ring * 0.6 + n))
            pixels[idx + 3] = 1.0
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def set_smooth(obj):
    if obj.type != 'MESH':
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def assign_box_uv(mesh_data):
    """简单圆柱/平面 UV，确保程序化布纹贴图均匀展开"""
    bm = bmesh.new()
    bm.from_mesh(mesh_data)
    uv_layer = bm.loops.layers.uv.verify()
    verts = list(bm.verts)
    if not verts:
        bm.free()
        return
    min_z = min(v.co.z for v in verts)
    max_z = max(v.co.z for v in verts)
    dz = max(max_z - min_z, 1e-4)
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            u = (math.atan2(co.y, co.x) / math.tau) + 0.5
            v = (co.z - min_z) / dz
            loop[uv_layer].uv = (u * 2.0, v)
    bm.to_mesh(mesh_data)
    bm.free()


def make_empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def add_loft(name, parent, rings, mat, segs=12, cap_bottom=True, cap_top=True, do_uv=False):
    """
    通过椭圆截面环放样出有机圆润低模网格（躯干、衣裙、四肢、头型、草帽）
    rings: list of (z, rx, ry, offset_y)
    """
    bm = bmesh.new()
    ring_verts = []
    for (z, rx, ry, oy) in rings:
        rv = []
        for i in range(segs):
            a = i * math.tau / segs
            x = math.cos(a) * rx
            y = math.sin(a) * ry + oy
            rv.append(bm.verts.new((x, y, z)))
        ring_verts.append(rv)

    for r_idx in range(len(ring_verts) - 1):
        r0 = ring_verts[r_idx]
        r1 = ring_verts[r_idx + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    if cap_bottom and len(ring_verts) > 0:
        bm.faces.new(list(reversed(ring_verts[0])))
    if cap_top and len(ring_verts) > 0:
        bm.faces.new(ring_verts[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    if do_uv:
        assign_box_uv(mesh)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_ellipsoid(name, parent, loc, scale, mat, rot=(0, 0, 0), u_seg=12, v_seg=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = loc
    obj.scale = scale
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_box(name, parent, loc, scale, mat, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.14, segments=1, affect='EDGES')
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = loc
    obj.scale = scale
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def normalize_height_and_export(root, target_height, out_path):
    """严格校准模型总高至 target_height，脚底归零 Z=0，并统计三角面导出 GLB"""
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for c in o.bound_box:
            wc = o.matrix_world @ Vector(c)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)

    cur_h = max(maxs.z - mins.z, 1e-4)
    sf = target_height / cur_h
    root.scale = (sf, sf, sf)
    root.location = (0.0, 0.0, -mins.z * sf)
    bpy.context.view_layer.update()

    # 统计三角面
    deps = bpy.context.evaluated_depsgraph_get()
    tris = 0
    for o in meshes:
        eo = o.evaluated_get(deps)
        m = eo.to_mesh()
        m.calc_loop_triangles()
        tris += len(m.loop_triangles)
        eo.to_mesh_clear()

    # 二次校验边界框
    mins2, maxs2 = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for c in o.bound_box:
            wc = o.matrix_world @ Vector(c)
            mins2.z = min(mins2.z, wc.z)
            maxs2.z = max(maxs2.z, wc.z)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='AUTO'
    )
    print(f"[Build] {os.path.basename(out_path)} -> 身高: {maxs2.z - mins2.z:.3f}m (脚底 Z={mins2.z:.4f}), 三角面: {tris}")


# ==============================================================================
# 1. 主角女孩（1.32m / 5.0 头身 · 假小子短发 + 右额小红发卡 + 红滚边白T + 背挂草帽 + 砖红凉鞋）
# ==============================================================================
def build_girl():
    clear_scene()
    root = make_empty("CharacterRoot")

    # 材质（全部哑光、符合 Art Bible 固有色 V 25%~88%）
    m_skin = make_matte_material("Girl_Skin", "#C9895B", 0.88)          # 晒黑暖古铜小麦色
    m_blush = make_matte_material("Girl_Blush", "#C66D52", 0.92)        # 日晒微红两颊与膝擦伤
    m_hair = make_matte_material("Girl_Hair", "#442E20", 0.90)          # 深暖棕极短碎发
    m_clip = make_matte_material("Girl_HairClip", "#C83B32", 0.84)      # 右额小红一字发卡
    m_eye = make_matte_material("Girl_Eye", "#2C1E16", 0.65)
    m_eye_hl = make_matte_material("Girl_EyeHL", "#EFE9DC", 0.4)
    m_tshirt_img = create_worn_fabric_image("GirlTShirt", (0.90, 0.87, 0.79), (0.66, 0.58, 0.48), True)
    m_tshirt = make_matte_material("Girl_TShirt", "#E6DEC8", 0.92, m_tshirt_img)
    m_collar = make_matte_material("Girl_RedTrim", "#B74036", 0.90)     # 旧红滚边领口
    m_shorts_img = create_worn_fabric_image("GirlShorts", (0.21, 0.26, 0.34), (0.34, 0.33, 0.32), True)
    m_shorts = make_matte_material("Girl_Shorts", "#344256", 0.92, m_shorts_img)
    m_sandal = make_matte_material("Girl_Sandal", "#9D4A42", 0.86)      # 褪色暗砖红塑料凉鞋
    m_hat_img = create_straw_hat_image("GirlHatWeave")
    m_hat = make_matte_material("Girl_StrawHat", "#CAA563", 0.94, m_hat_img)
    m_cord = make_matte_material("Girl_HatCord", "#9D4238", 0.92)

    # 关节容器（面向 -Y，导出 glTF 后为标准 +Z 朝向？注意 Blender export_yup=True 会把 -Y 映为 +Z！）
    # 在 Blender 中：+X 右，-Y 为正前方（面向镜头），+Z 为上方！
    body_pivot = make_empty("BodyPivot", root, (0, 0, 0.60))
    torso = make_empty("Torso", body_pivot, (0, 0, 0))
    head = make_empty("Head", body_pivot, (0, 0, 0.44))
    arm_l = make_empty("Arm_L", body_pivot, (-0.165, 0, 0.36))
    arm_r = make_empty("Arm_R", body_pivot, (0.165, 0, 0.36))
    leg_l = make_empty("Leg_L", root, (-0.078, 0, 0.58))
    leg_r = make_empty("Leg_R", root, (0.078, 0, 0.58))

    # --- 躯干：宽松旧白 T 恤 + 红滚边领口 + 脖子 ---
    add_loft("TShirtBody", torso, [
        (0.00, 0.155, 0.115, 0.005),
        (0.08, 0.145, 0.108, 0.004),
        (0.22, 0.138, 0.102, 0.002),
        (0.34, 0.142, 0.098, 0.0),
        (0.40, 0.110, 0.082, 0.0),
    ], m_tshirt, segs=14, do_uv=True)
    # 红色滚边领口圈
    add_loft("RedCollar", torso, [
        (0.382, 0.082, 0.072, -0.006),
        (0.405, 0.074, 0.066, -0.006),
        (0.415, 0.066, 0.060, -0.004),
    ], m_collar, segs=14)
    # 脖子
    add_loft("Neck", torso, [
        (0.39, 0.046, 0.044, 0.0),
        (0.46, 0.042, 0.040, 0.0),
    ], m_skin, segs=10)

    # 短裤骨盆段
    add_loft("ShortsPelvis", torso, [
        (-0.07, 0.142, 0.106, 0.0),
        (0.02, 0.144, 0.106, 0.0),
    ], m_shorts, segs=14, do_uv=True)

    # --- 背挂草帽（贴合背部 +Y 方向斜挂，正侧面都看得出标志剪影） ---
    hat_pivot = make_empty("StrawHat", torso, (0.0, 0.145, 0.25), (math.radians(-78), 0, 0))
    add_loft("HatBrim", hat_pivot, [
        (0.00, 0.225, 0.225, 0.0),
        (0.018, 0.220, 0.220, 0.0),
        (0.025, 0.115, 0.115, 0.0),
        (0.115, 0.092, 0.092, 0.0),
        (0.125, 0.065, 0.065, 0.0),
    ], m_hat, segs=16, do_uv=True)
    # 帽绳搭在双肩
    add_ellipsoid("HatCord_L", torso, (-0.095, 0.02, 0.365), (0.012, 0.095, 0.032), m_cord, (math.radians(16), 0, 0), 8, 6)
    add_ellipsoid("HatCord_R", torso, (0.095, 0.02, 0.365), (0.012, 0.095, 0.032), m_cord, (math.radians(16), 0, 0), 8, 6)

    # --- 头部：5 头身童颜（头高约 0.25m） ---
    add_loft("HeadBase", head, [
        (0.00, 0.055, 0.052, -0.008),
        (0.03, 0.095, 0.094, -0.010),
        (0.09, 0.118, 0.116, -0.006),
        (0.16, 0.122, 0.122, 0.0),
        (0.22, 0.105, 0.108, 0.004),
        (0.25, 0.055, 0.058, 0.004),
    ], m_skin, segs=14)
    # 露出的双耳
    add_ellipsoid("Ear_L", head, (-0.118, 0.005, 0.105), (0.018, 0.024, 0.030), m_skin, (0, 0, math.radians(-10)), 8, 6)
    add_ellipsoid("Ear_R", head, (0.118, 0.005, 0.105), (0.018, 0.024, 0.030), m_skin, (0, 0, math.radians(10)), 8, 6)
    # 五官（朝向 -Y 前方）
    add_ellipsoid("Eye_L", head, (-0.044, -0.108, 0.115), (0.018, 0.012, 0.021), m_eye, (0, 0, 0), 8, 6)
    add_ellipsoid("Eye_R", head, (0.044, -0.108, 0.115), (0.018, 0.012, 0.021), m_eye, (0, 0, 0), 8, 6)
    add_ellipsoid("EyeHL_L", head, (-0.039, -0.118, 0.121), (0.005, 0.004, 0.005), m_eye_hl, (0, 0, 0), 6, 4)
    add_ellipsoid("EyeHL_R", head, (0.049, -0.118, 0.121), (0.005, 0.004, 0.005), m_eye_hl, (0, 0, 0), 6, 4)
    add_ellipsoid("Brow_L", head, (-0.045, -0.108, 0.148), (0.024, 0.008, 0.007), m_hair, (0, math.radians(8), 0), 6, 4)
    add_ellipsoid("Brow_R", head, (0.045, -0.108, 0.148), (0.024, 0.008, 0.007), m_hair, (0, math.radians(-8), 0), 6, 4)
    add_ellipsoid("Nose", head, (0.0, -0.118, 0.088), (0.012, 0.014, 0.011), m_skin, (0, 0, 0), 8, 6)
    add_ellipsoid("Cheek_L", head, (-0.068, -0.098, 0.082), (0.024, 0.012, 0.015), m_blush, (0, 0, 0), 8, 6)
    add_ellipsoid("Cheek_R", head, (0.068, -0.098, 0.082), (0.024, 0.012, 0.015), m_blush, (0, 0, 0), 8, 6)
    # 浅笑小嘴
    add_ellipsoid("Mouth", head, (0.0, -0.109, 0.056), (0.022, 0.007, 0.005), m_blush, (0, 0, 0), 8, 4)

    # 假小子极短碎发（发冠 + 多片立体碎发缕）
    add_ellipsoid("HairCap", head, (0.0, 0.014, 0.165), (0.132, 0.132, 0.105), m_hair, (math.radians(-10), 0, 0), 12, 8)
    hair_tufts = [
        # 前额碎刘海
        ((-0.055, -0.098, 0.195), (0.042, 0.028, 0.048), (math.radians(24), math.radians(14), math.radians(-18))),
        ((0.005, -0.108, 0.205), (0.044, 0.026, 0.044), (math.radians(26), 0, 0)),
        ((0.065, -0.092, 0.190), (0.040, 0.028, 0.050), (math.radians(22), math.radians(-18), math.radians(20))),
        # 左右鬓角微翘碎发
        ((-0.118, -0.020, 0.125), (0.028, 0.042, 0.058), (0, math.radians(16), math.radians(-14))),
        ((0.118, -0.020, 0.125), (0.028, 0.042, 0.058), (0, math.radians(-16), math.radians(14))),
        # 后脑勺翘发尾
        ((-0.072, 0.112, 0.095), (0.042, 0.036, 0.052), (math.radians(-22), math.radians(14), 0)),
        ((0.000, 0.122, 0.092), (0.048, 0.038, 0.055), (math.radians(-25), 0, 0)),
        ((0.072, 0.112, 0.095), (0.042, 0.036, 0.052), (math.radians(-22), math.radians(-14), 0)),
        # 头顶俏皮呆毛
        ((0.015, 0.005, 0.258), (0.036, 0.024, 0.024), (0, math.radians(-18), math.radians(20))),
    ]
    for idx, (loc, sc, rot) in enumerate(hair_tufts):
        add_ellipsoid(f"HairTuft_{idx}", head, loc, sc, m_hair, rot, 8, 6)

    # 标志物：主角右侧额头小红一字发卡（面向 -Y 时，人物自身右侧为 -X，在正面三视图中居画面左侧额头）
    add_box("RedHairClip", head, (-0.088, -0.086, 0.188), (0.042, 0.012, 0.014), m_clip, (math.radians(15), math.radians(-38), math.radians(22)))

    # --- 双臂（宽松短袖 + 晒黑小细臂 + 圆润小手） ---
    for side, parent_arm in [(-1, arm_l), (1, arm_r)]:
        s_tag = "L" if side < 0 else "R"
        # 短袖
        add_loft(f"Sleeve_{s_tag}", parent_arm, [
            (-0.15, 0.056, 0.054, 0.0),
            (-0.04, 0.050, 0.048, 0.0),
            (0.03, 0.044, 0.044, 0.0),
        ], m_tshirt, segs=10, do_uv=True)
        # 小臂
        add_loft(f"ArmLimb_{s_tag}", parent_arm, [
            (-0.37, 0.028, 0.027, 0.0),
            (-0.24, 0.033, 0.032, 0.0),
            (-0.12, 0.036, 0.035, 0.0),
        ], m_skin, segs=10)
        # 小手
        add_ellipsoid(f"Hand_{s_tag}", parent_arm, (0.0, -0.005, -0.395), (0.028, 0.024, 0.038), m_skin, (0, 0, 0), 8, 6)
        parent_arm.rotation_euler = (0, math.radians(side * -10), 0)

    # --- 双腿（靛蓝短裤裤腿 + 晒黑腿与膝盖旧疤 + 砖红塑料凉鞋） ---
    for side, parent_leg in [(-1, leg_l), (1, leg_r)]:
        s_tag = "L" if side < 0 else "R"
        # 短裤裤腿
        add_loft(f"ShortsLeg_{s_tag}", parent_leg, [
            (-0.17, 0.072, 0.072, 0.0),
            (-0.08, 0.068, 0.068, 0.0),
            (0.00, 0.065, 0.065, 0.0),
        ], m_shorts, segs=10, do_uv=True)
        # 大腿下段至小腿脚踝
        add_loft(f"LegLimb_{s_tag}", parent_leg, [
            (-0.54, 0.030, 0.030, 0.0),
            (-0.40, 0.039, 0.040, 0.0),
            (-0.28, 0.042, 0.042, 0.0),
            (-0.15, 0.048, 0.048, 0.0),
        ], m_skin, segs=10)
        # 膝盖微红旧擦伤标记
        add_ellipsoid(f"KneeScar_{s_tag}", parent_leg, (0.0, -0.040, -0.30), (0.015, 0.008, 0.018), m_blush, (0, 0, 0), 6, 4)
        # 光脚 + 暗砖红塑料凉鞋（鞋底 + 脚面双带 + 踝带）
        add_ellipsoid(f"Foot_{s_tag}", parent_leg, (0.0, -0.028, -0.556), (0.034, 0.068, 0.022), m_skin, (0, 0, 0), 8, 6)
        add_box(f"SandalSole_{s_tag}", parent_leg, (0.0, -0.028, -0.574), (0.078, 0.155, 0.022), m_sandal)
        add_box(f"SandalStrap1_{s_tag}", parent_leg, (0.0, -0.050, -0.550), (0.078, 0.026, 0.032), m_sandal)
        add_box(f"SandalStrap2_{s_tag}", parent_leg, (0.0, -0.004, -0.535), (0.076, 0.028, 0.030), m_sandal)

    normalize_height_and_export(root, 1.32, os.path.join(OUT_DIR, "girl.glb"))


# ==============================================================================
# 2. 奶奶（1.50m / 4.8 头身 · 矮壮敦实 + 乌黑碎刘海短发 + 下垂小眼 + 暗红碎花衫 + 青灰围裙）
# ==============================================================================
def build_grandma():
    clear_scene()
    root = make_empty("CharacterRoot")

    m_skin = make_matte_material("GM_Skin", "#C88E68", 0.90)
    m_blush = make_matte_material("GM_Blush", "#B86B55", 0.92)
    m_hair = make_matte_material("GM_Hair", "#2B2828", 0.90)        # 乌黑短发（不死黑）
    m_eye = make_matte_material("GM_Eye", "#231B16", 0.70)
    m_floral_img = create_floral_image("GM_FloralImg")
    m_shirt = make_matte_material("GM_FloralShirt", "#6E2C30", 0.92, m_floral_img)
    m_apron_img = create_worn_fabric_image("GM_ApronImg", (0.24, 0.30, 0.34), (0.38, 0.34, 0.28), True)
    m_apron = make_matte_material("GM_Apron", "#3D4A52", 0.93, m_apron_img)
    m_pants = make_matte_material("GM_Pants", "#3B3735", 0.93)
    m_shoe = make_matte_material("GM_ClothShoe", "#2D2927", 0.92)

    body_pivot = make_empty("BodyPivot", root, (0, 0, 0.62))
    torso = make_empty("Torso", body_pivot, (0, 0, 0))
    head = make_empty("Head", body_pivot, (0, -0.015, 0.50))
    arm_l = make_empty("Arm_L", body_pivot, (-0.245, 0, 0.41))
    arm_r = make_empty("Arm_R", body_pivot, (0.245, 0, 0.41))
    leg_l = make_empty("Leg_L", root, (-0.105, 0, 0.60))
    leg_r = make_empty("Leg_R", root, (0.105, 0, 0.60))

    # --- 矮壮敦实躯干（丰满宽实） ---
    add_loft("FloralShirtBody", torso, [
        (-0.04, 0.235, 0.175, 0.005),
        (0.08, 0.242, 0.186, -0.008),
        (0.22, 0.248, 0.192, -0.012),
        (0.36, 0.235, 0.168, -0.006),
        (0.46, 0.195, 0.132, 0.0),
        (0.50, 0.110, 0.095, 0.0),
    ], m_shirt, segs=16, do_uv=True)
    # 脖子
    add_loft("Neck", torso, [
        (0.46, 0.072, 0.068, 0.0),
        (0.54, 0.066, 0.062, 0.0),
    ], m_skin, segs=10)

    # --- 深青灰围裙（前垂裙片 + 环腰系带 + 背后蝴蝶结） ---
    # 围裙腰带环
    add_loft("ApronBelt", torso, [
        (0.115, 0.248, 0.194, -0.006),
        (0.145, 0.248, 0.194, -0.006),
    ], m_apron, segs=16)
    # 围裙前半片（略向外包裹垂到大腿中段）
    bm = bmesh.new()
    segs = 10
    z_levels = [(0.13, 0.252, 0.198), (-0.04, 0.262, 0.208), (-0.22, 0.270, 0.214)]
    rows = []
    for (z, rx, ry) in z_levels:
        row = []
        for i in range(segs + 1):
            # 覆盖前方半周 -165° 到 -15°（即 -Y 前方）
            ang = math.radians(-165.0 + (150.0 * i / segs))
            x = math.cos(ang) * rx
            y = math.sin(ang) * ry - 0.008
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for r in range(len(rows) - 1):
        for i in range(segs):
            bm.faces.new((rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.014)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apron_mesh = bpy.data.meshes.new("ApronFront")
    bm.to_mesh(apron_mesh)
    bm.free()
    assign_box_uv(apron_mesh)
    apron_obj = bpy.data.objects.new("ApronFront", apron_mesh)
    bpy.context.collection.objects.link(apron_obj)
    apron_obj.parent = torso
    apron_obj.data.materials.append(m_apron)
    set_smooth(apron_obj)

    # 背后围裙蝴蝶结与垂带（+Y 背后）
    add_ellipsoid("ApronBow_L", torso, (-0.042, 0.205, 0.128), (0.045, 0.018, 0.022), m_apron, (0, 0, math.radians(-18)), 8, 6)
    add_ellipsoid("ApronBow_R", torso, (0.042, 0.205, 0.128), (0.045, 0.018, 0.022), m_apron, (0, 0, math.radians(18)), 8, 6)
    add_box("ApronTail_L", torso, (-0.025, 0.202, 0.055), (0.024, 0.012, 0.125), m_apron, (math.radians(8), math.radians(-14), 0))
    add_box("ApronTail_R", torso, (0.025, 0.202, 0.055), (0.024, 0.012, 0.125), m_apron, (math.radians(8), math.radians(14), 0))

    # --- 扁圆厚实脸 + 聚拢五官 + 微翘朝天鼻 + 下垂小眼 + 乌黑短发 ---
    add_loft("GMHeadBase", head, [
        (0.00, 0.088, 0.082, -0.008),
        (0.04, 0.132, 0.122, -0.012),
        (0.11, 0.142, 0.132, -0.008),
        (0.18, 0.136, 0.132, 0.0),
        (0.24, 0.115, 0.118, 0.006),
        (0.28, 0.058, 0.062, 0.006),
    ], m_skin, segs=14)
    add_ellipsoid("GMEar_L", head, (-0.138, 0.005, 0.115), (0.020, 0.026, 0.036), m_skin, (0, 0, 0), 8, 6)
    add_ellipsoid("GMEar_R", head, (0.138, 0.005, 0.115), (0.020, 0.026, 0.036), m_skin, (0, 0, 0), 8, 6)

    # 下垂小眼（外眼角轻斜向下，符合 Art Bible 备注定稿）
    add_ellipsoid("GMEye_L", head, (-0.042, -0.126, 0.135), (0.019, 0.010, 0.010), m_eye, (0, math.radians(-12), 0), 8, 6)
    add_ellipsoid("GMEye_R", head, (0.042, -0.126, 0.135), (0.019, 0.010, 0.010), m_eye, (0, math.radians(12), 0), 8, 6)
    add_ellipsoid("GMBrow_L", head, (-0.044, -0.125, 0.162), (0.026, 0.008, 0.007), m_hair, (0, math.radians(-10), 0), 6, 4)
    add_ellipsoid("GMBrow_R", head, (0.044, -0.125, 0.162), (0.026, 0.008, 0.007), m_hair, (0, math.radians(10), 0), 6, 4)
    # 圆润微翘朝天鼻
    add_ellipsoid("GMNose", head, (0.0, -0.138, 0.104), (0.022, 0.022, 0.018), m_blush, (math.radians(-14), 0, 0), 8, 6)
    # 脸颊微红与常态略下撇的嘴
    add_ellipsoid("GMCheek_L", head, (-0.072, -0.116, 0.095), (0.028, 0.014, 0.018), m_blush, (0, 0, 0), 8, 6)
    add_ellipsoid("GMCheek_R", head, (0.072, -0.116, 0.095), (0.028, 0.014, 0.018), m_blush, (0, 0, 0), 8, 6)
    add_ellipsoid("GMMouth", head, (0.0, -0.126, 0.064), (0.026, 0.009, 0.006), m_blush, (0, 0, 0), 8, 4)

    # 乌黑厚实复古短发 + 碎刘海
    add_ellipsoid("GMHairCap", head, (0.0, 0.022, 0.180), (0.152, 0.150, 0.118), m_hair, (math.radians(-8), 0, 0), 14, 8)
    add_ellipsoid("GMHairBack", head, (0.0, 0.092, 0.112), (0.144, 0.095, 0.092), m_hair, (math.radians(12), 0, 0), 12, 8)
    for idx, (loc, sc, rot) in enumerate([
        ((-0.058, -0.108, 0.212), (0.052, 0.028, 0.036), (math.radians(22), math.radians(18), 0)),
        ((0.022, -0.114, 0.218), (0.058, 0.026, 0.032), (math.radians(24), math.radians(-14), 0)),
        ((-0.132, -0.005, 0.125), (0.030, 0.052, 0.068), (0, 0, 0)),
        ((0.132, -0.005, 0.125), (0.030, 0.052, 0.068), (0, 0, 0)),
    ]):
        add_ellipsoid(f"GMHairLock_{idx}", head, loc, sc, m_hair, rot, 8, 6)

    # --- 粗壮双臂与老茧大手 ---
    for side, parent_arm in [(-1, arm_l), (1, arm_r)]:
        s_tag = "L" if side < 0 else "R"
        add_loft(f"GMSleeve_{s_tag}", parent_arm, [
            (-0.18, 0.088, 0.084, 0.0),
            (-0.06, 0.084, 0.080, 0.0),
            (0.04, 0.072, 0.070, 0.0),
        ], m_shirt, segs=12, do_uv=True)
        add_loft(f"GMArm_{s_tag}", parent_arm, [
            (-0.42, 0.046, 0.044, 0.0),
            (-0.28, 0.056, 0.054, 0.0),
            (-0.15, 0.062, 0.060, 0.0),
        ], m_skin, segs=10)
        add_ellipsoid(f"GMHand_{s_tag}", parent_arm, (0.0, -0.008, -0.455), (0.044, 0.036, 0.050), m_skin, (0, 0, 0), 8, 6)
        parent_arm.rotation_euler = (0, math.radians(side * -12), 0)

    # --- 深色宽夏裤 + 圆头黑布鞋 ---
    for side, parent_leg in [(-1, leg_l), (1, leg_r)]:
        s_tag = "L" if side < 0 else "R"
        add_loft(f"GMPantsLeg_{s_tag}", parent_leg, [
            (-0.50, 0.076, 0.078, 0.0),
            (-0.30, 0.092, 0.094, 0.0),
            (-0.10, 0.104, 0.106, 0.0),
            (0.02, 0.110, 0.112, 0.0),
        ], m_pants, segs=12)
        add_loft(f"GMAnkle_{s_tag}", parent_leg, [
            (-0.55, 0.046, 0.046, 0.0),
            (-0.48, 0.050, 0.050, 0.0),
        ], m_skin, segs=8)
        # 圆头黑布鞋
        add_ellipsoid(f"GMShoe_{s_tag}", parent_leg, (0.0, -0.036, -0.578), (0.054, 0.098, 0.036), m_shoe, (0, 0, 0), 10, 6)

    normalize_height_and_export(root, 1.50, os.path.join(OUT_DIR, "grandma.glb"))


# ==============================================================================
# 3. 爷爷（1.74m / 6.3 头身 · 全员最高、清瘦微驼 + 灰白短发 + 米白宽汗衫 + 深褐布裤 + 大蒲扇）
# ==============================================================================
def build_grandpa():
    clear_scene()
    root = make_empty("CharacterRoot")

    m_skin = make_matte_material("GP_Skin", "#BE8965", 0.90)
    m_hair = make_matte_material("GP_Hair", "#9D9A94", 0.92)        # 灰白短平头
    m_eye = make_matte_material("GP_Eye", "#2B211B", 0.72)
    m_shirt_img = create_worn_fabric_image("GP_ShirtImg", (0.88, 0.84, 0.73), (0.72, 0.66, 0.54), True)
    m_shirt = make_matte_material("GP_WhiteShirt", "#E2D7BC", 0.93, m_shirt_img)
    m_pants = make_matte_material("GP_BrownPants", "#4A3E35", 0.93)
    m_shoe = make_matte_material("GP_Shoe", "#332C27", 0.92)
    m_fan_img = create_straw_hat_image("GP_FanWeave")
    m_fan = make_matte_material("GP_PalmFan", "#C8AB6A", 0.94, m_fan_img)
    m_bamboo = make_matte_material("GP_Bamboo", "#8B6F42", 0.90)

    body_pivot = make_empty("BodyPivot", root, (0, 0, 0.84))
    # 微微前倾的年代微驼背体态
    torso = make_empty("Torso", body_pivot, (0, 0, 0), (math.radians(5), 0, 0))
    head = make_empty("Head", body_pivot, (0, -0.045, 0.56))
    arm_l = make_empty("Arm_L", body_pivot, (-0.195, -0.02, 0.48))
    arm_r = make_empty("Arm_R", body_pivot, (0.195, -0.02, 0.48))
    leg_l = make_empty("Leg_L", root, (-0.088, 0, 0.82))
    leg_r = make_empty("Leg_R", root, (0.088, 0, 0.82))

    # 清瘦高挑宽大米白汗衫
    add_loft("GPShirtBody", torso, [
        (-0.04, 0.175, 0.125, 0.0),
        (0.14, 0.168, 0.120, 0.0),
        (0.32, 0.174, 0.122, 0.005),
        (0.48, 0.180, 0.115, 0.008),
        (0.54, 0.095, 0.082, 0.005),
    ], m_shirt, segs=14, do_uv=True)
    add_loft("GPNeck", torso, [
        (0.51, 0.056, 0.054, 0.0),
        (0.60, 0.052, 0.050, 0.0),
    ], m_skin, segs=10)

    # 清瘦略长温和头型
    add_loft("GPHeadBase", head, [
        (0.00, 0.068, 0.072, -0.008),
        (0.05, 0.096, 0.104, -0.010),
        (0.13, 0.108, 0.116, -0.006),
        (0.21, 0.106, 0.115, 0.0),
        (0.27, 0.088, 0.098, 0.004),
        (0.30, 0.045, 0.050, 0.004),
    ], m_skin, segs=14)
    add_ellipsoid("GPEar_L", head, (-0.108, 0.005, 0.135), (0.018, 0.024, 0.036), m_skin, (0, 0, 0), 8, 6)
    add_ellipsoid("GPEar_R", head, (0.108, 0.005, 0.135), (0.018, 0.024, 0.036), m_skin, (0, 0, 0), 8, 6)
    add_ellipsoid("GPHair", head, (0.0, 0.012, 0.218), (0.112, 0.122, 0.086), m_hair, (math.radians(-6), 0, 0), 12, 8)
    # 温和弯眼与白眉
    add_ellipsoid("GPEye_L", head, (-0.036, -0.110, 0.148), (0.016, 0.009, 0.008), m_eye, (0, 0, 0), 8, 4)
    add_ellipsoid("GPEye_R", head, (0.036, -0.110, 0.148), (0.016, 0.009, 0.008), m_eye, (0, 0, 0), 8, 4)
    add_ellipsoid("GPBrow_L", head, (-0.038, -0.110, 0.174), (0.024, 0.008, 0.007), m_hair, (0, math.radians(6), 0), 6, 4)
    add_ellipsoid("GPBrow_R", head, (0.038, -0.110, 0.174), (0.024, 0.008, 0.007), m_hair, (0, math.radians(-6), 0), 6, 4)
    add_ellipsoid("GPNose", head, (0.0, -0.122, 0.118), (0.015, 0.018, 0.022), m_skin, (0, 0, 0), 8, 6)

    # 双臂（右手握大蒲扇）
    for side, parent_arm in [(-1, arm_l), (1, arm_r)]:
        s_tag = "L" if side < 0 else "R"
        add_loft(f"GPSleeve_{s_tag}", parent_arm, [
            (-0.18, 0.062, 0.060, 0.0),
            (-0.05, 0.056, 0.054, 0.0),
            (0.03, 0.050, 0.048, 0.0),
        ], m_shirt, segs=10, do_uv=True)
        add_loft(f"GPArm_{s_tag}", parent_arm, [
            (-0.52, 0.034, 0.032, 0.0),
            (-0.34, 0.040, 0.038, 0.0),
            (-0.16, 0.044, 0.042, 0.0),
        ], m_skin, segs=10)
        add_ellipsoid(f"GPHand_{s_tag}", parent_arm, (0.0, -0.006, -0.555), (0.034, 0.028, 0.044), m_skin, (0, 0, 0), 8, 6)
        parent_arm.rotation_euler = (0, math.radians(side * -7), 0)

    # 标志小物：大蒲扇（握在右手 arm_l [-X 为人物右侧]）
    fan_pivot = make_empty("PalmFan", arm_l, (0.0, -0.03, -0.56), (math.radians(-65), 0, math.radians(12)))
    add_loft("FanHandle", fan_pivot, [
        (-0.05, 0.010, 0.010, 0.0),
        (0.14, 0.009, 0.009, 0.0),
    ], m_bamboo, segs=8)
    add_ellipsoid("FanLeaf", fan_pivot, (0.0, 0.0, 0.25), (0.135, 0.012, 0.145), m_fan, (0, 0, 0), 12, 6)

    # 修长宽脚深褐布裤 + 布鞋
    for side, parent_leg in [(-1, leg_l), (1, leg_r)]:
        s_tag = "L" if side < 0 else "R"
        add_loft(f"GPPantsLeg_{s_tag}", parent_leg, [
            (-0.74, 0.068, 0.070, 0.0),
            (-0.42, 0.078, 0.080, 0.0),
            (-0.10, 0.084, 0.086, 0.0),
            (0.02, 0.088, 0.088, 0.0),
        ], m_pants, segs=12)
        add_ellipsoid(f"GPShoe_{s_tag}", parent_leg, (0.0, -0.042, -0.80), (0.048, 0.105, 0.034), m_shoe, (0, 0, 0), 10, 6)

    normalize_height_and_export(root, 1.74, os.path.join(OUT_DIR, "grandpa.glb"))


if __name__ == "__main__":
    build_girl()
    build_grandma()
    build_grandpa()
    print("[Build] 全部 3 位角色低模 .glb 构建完成！")
