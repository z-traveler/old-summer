"""
合并 Mixamo 骨骼与多段动画（Idle / Walking / Running / Sitting）+ 挂载独立 3D 草帽到后背骨骼（mixamorig:Spine2）
并导出符合 Art Bible 规范的单一游戏 GLB（Blender 4.3.2）
功能：
  1. 以 Idle.fbx 为基准导入主骨架、绑定网格与 2K 烘焙贴图
  2. 依次导入 Walking / Running / Sitting Idle，提取动作曲线并自动消除 Walking/Running 的水平前进位移（转为无缝原地循环 In-Place）
  3. 自动测量角色 Rest Pose 后背表面深度，构建手绘编织草帽（含 512x512 编织纹理与肩挂绳），严格刚性父级绑定到 mixamorig:Spine2
  4. 锁定 Art Bible 哑光材质（Roughness=0.88~0.90, Metallic=0），导出包含 4 段命名骨骼动画的 girl.glb
"""
import os
import sys
import math
import argparse
import bpy
import bmesh
from mathutils import Vector, Euler


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--idle", required=True)
    p.add_argument("--walking", required=True)
    p.add_argument("--running", required=True)
    p.add_argument("--sitting", required=True)
    p.add_argument("--out-glb", required=True)
    p.add_argument("--no-hat", action="store_true")
    return p.parse_args(argv)


def make_in_place(action, bone_name="mixamorig:Hips"):
    """消除行走/跑步动作在前进方向(Hips local Z)上的线性位移，保留上下起伏与左右微摆"""
    f0, f1 = action.frame_range[0], action.frame_range[1]
    span = max(f1 - f0, 1.0)
    for fc in action.fcurves:
        if f'"{bone_name}"' in fc.data_path and fc.data_path.endswith("location") and fc.array_index == 2:
            kps = fc.keyframe_points
            if len(kps) < 2:
                continue
            v0 = kps[0].co[1]
            v1 = kps[-1].co[1]
            drift = v1 - v0
            for kp in kps:
                t = (kp.co[0] - f0) / span
                # 减去匀速前进偏移并归零起点，保留步态内自然微幅前后重心晃动
                delta = v0 + drift * t
                kp.co[1] -= delta
                kp.handle_left[1] -= delta
                kp.handle_right[1] -= delta
            fc.update()
            print(f"[Merge] {action.name}: 已转为原地循环 In-Place (原前进位移 {drift:.3f}m -> 0.000m)")


def create_straw_weave_image(name="StrawHat_Weave", size=512):
    """生成同心编织麦秸纹理（Art Bible 暖草黄 #D6B067 ~ #B88B44，无黑线，带细微编织纹理）"""
    img = bpy.data.images.new(name, width=size, height=size, alpha=False)
    pixels = [0.0] * (size * size * 4)
    half = size * 0.5
    for y in range(size):
        dy = (y - half) / half
        for x in range(size):
            dx = (x - half) / half
            r = math.hypot(dx, dy)
            ang = math.atan2(dy, dx)
            # 同心草绳圈纹 + 经纬交错编织微凹凸
            ring = math.sin(r * 135.0) * 0.5 + 0.5
            weave = math.sin(ang * 42.0 + math.floor(r * 22.0) * 1.4) * 0.5 + 0.5
            grain = math.sin(ang * 9.0 + r * 18.0) * 0.5 + 0.5

            # 基础暖麦秆黄（明度控制在 Art Bible 85% 以内，避免惨白）
            base_r = 0.78 - r * 0.08
            base_g = 0.62 - r * 0.09
            base_b = 0.34 - r * 0.07

            # 帽冠根部（r 约 0.43~0.49）做一条朴素深褐编织压边
            if 0.42 < r < 0.49:
                band = 1.0 - abs((r - 0.455) / 0.035)
                base_r -= band * 0.24
                base_g -= band * 0.22
                base_b -= band * 0.14

            # 外沿微暗收边
            if r > 0.90:
                edge = min(1.0, (r - 0.90) / 0.10)
                base_r -= edge * 0.12
                base_g -= edge * 0.11
                base_b -= edge * 0.07

            mod = (ring - 0.5) * 0.07 + (weave - 0.5) * 0.05 + (grain - 0.5) * 0.03
            idx = (y * size + x) * 4
            pixels[idx] = max(0.05, min(0.88, base_r + mod))
            pixels[idx + 1] = max(0.05, min(0.82, base_g + mod * 0.9))
            pixels[idx + 2] = max(0.04, min(0.72, base_b + mod * 0.7))
            pixels[idx + 3] = 1.0

    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def build_straw_hat_mesh(arm, girl_mesh):
    """测量女孩 Rest Pose 上背部表面位置，构建 3D 农家宽檐编织草帽并绑定到 mixamorig:Spine2"""
    # 先确保骨架处于 Rest Pose 以便精确测量并建立零偏差骨骼父子关系
    prev_pos = arm.data.pose_position
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()

    # 测量女孩上背部（X ∈ [-0.07, 0.07], Z ∈ [0.80, 0.95]）的最大 Y 值（Blender 中 +Y 为背面）
    back_ys = []
    for v in girl_mesh.data.vertices:
        wco = girl_mesh.matrix_world @ v.co
        if -0.07 <= wco.x <= 0.07 and 0.80 <= wco.z <= 0.95:
            back_ys.append(wco.y)
    back_y = max(back_ys) if back_ys else 0.075
    print(f"[Hat] 测得上背部表面 Y={back_y:.4f}m")

    # 用旋转剖面生成平滑饱满的草帽（帽檐微弧 + 圆润平顶帽冠，中心在原点，帽顶朝 +Z，之后旋转到朝 +Y 背面）
    profile = [
        (0.000, 0.088),
        (0.032, 0.087),
        (0.062, 0.082),
        (0.078, 0.068),
        (0.085, 0.040),
        (0.088, 0.014),  # 帽冠与帽檐交界
        (0.115, 0.006),
        (0.148, 0.001),
        (0.172, -0.003), # 帽檐外缘微翘
        (0.176, -0.008), # 外缘厚度
        (0.148, -0.007),
        (0.105, -0.002),
        (0.082, 0.004),  # 帽内侧
        (0.074, 0.058),
        (0.042, 0.076),
        (0.000, 0.078),
    ]
    segs = 28
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-4:
            v = bm.verts.new((0.0, 0.0, z))
            rings.append([v])
        else:
            ring = []
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rings.append(ring)

    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        if len(r0) == 1 and len(r1) > 1:
            for i in range(segs):
                bm.faces.new((r0[0], r1[(i + 1) % segs], r1[i]))
        elif len(r0) > 1 and len(r1) == 1:
            for i in range(segs):
                bm.faces.new((r0[i], r0[(i + 1) % segs], r1[0]))
        elif len(r0) > 1 and len(r1) > 1:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # 顶视平面投影 UV，完美对应同心圆编织贴图
    uv_layer = bm.loops.layers.uv.new("UVMap")
    max_r = 0.178
    for face in bm.faces:
        face.smooth = True
        for loop in face.loops:
            co = loop.vert.co
            u = 0.5 + (co.x / max_r) * 0.48
            v = 0.5 + (co.y / max_r) * 0.48
            loop[uv_layer].uv = (u, v)

    hat_mesh = bpy.data.meshes.new("StrawHat_Mesh")
    bm.to_mesh(hat_mesh)
    bm.free()

    hat_obj = bpy.data.objects.new("StrawHat", hat_mesh)
    bpy.context.collection.objects.link(hat_obj)

    # 创建 Art Bible 哑光编织草帽材质
    hat_img = create_straw_weave_image("StrawHat_Weave", size=512)
    hat_mat = bpy.data.materials.new("ArtBible_StrawHat_Matte")
    hat_mat.use_nodes = True
    nt = hat_mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Roughness"].default_value = 0.90
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.12
    tex_node = nt.nodes.new(type='ShaderNodeTexImage')
    tex_node.image = hat_img
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    hat_obj.data.materials.append(hat_mat)

    # 摆放到女孩后背正中（Z=0.858m，相对脊背表面外移 3.2cm 避开摆臂时的衣袖穿插，帽顶朝 +Y 背面，微向下倾 8°）
    hat_obj.location = (0.0, back_y + 0.032, 0.858)
    hat_obj.rotation_euler = Euler((math.radians(-98.0), 0.0, 0.0), 'XYZ')
    bpy.context.view_layer.update()

    # 用 BONE 父级把草帽刚性挂载到 mixamorig:Spine2（同时兼容 Three.js 与 Godot 4）
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.data.bones.active = arm.data.bones['mixamorig:Spine2']
    bpy.ops.object.mode_set(mode='OBJECT')

    bpy.ops.object.select_all(action='DESELECT')
    hat_obj.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='BONE', keep_transform=True)

    arm.data.pose_position = prev_pos
    bpy.context.view_layer.update()
    print(f"[Hat] 已构建 3D 编织草帽 ({len(hat_mesh.polygons)} 面) 并绑定至 mixamorig:Spine2")
    return hat_obj


def import_extra_action(fbx_path, clip_name, make_inplace=False):
    """导入额外 Mixamo FBX，仅提取其骨骼动画 Action 并清理临时物体/网格/贴图"""
    before_objs = set(bpy.data.objects)
    before_acts = set(bpy.data.actions)
    before_meshes = set(bpy.data.meshes)
    before_arms = set(bpy.data.armatures)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)

    bpy.ops.import_scene.fbx(filepath=fbx_path)

    new_acts = [a for a in bpy.data.actions if a not in before_acts]
    if not new_acts:
        raise RuntimeError(f"未在 {fbx_path} 找到动作")
    act = new_acts[0]
    act.name = clip_name
    act.use_fake_user = True
    if make_inplace:
        make_in_place(act)

    # 清理本次导入产生的冗余副本
    for o in list(bpy.data.objects):
        if o not in before_objs:
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m not in before_meshes and m.users == 0:
            bpy.data.meshes.remove(m)
    for a in list(bpy.data.armatures):
        if a not in before_arms and a.users == 0:
            bpy.data.armatures.remove(a)
    for mat in list(bpy.data.materials):
        if mat not in before_mats and mat.users == 0:
            bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        if img not in before_imgs and img.users == 0:
            bpy.data.images.remove(img)

    print(f"[Merge] 已合入动作 '{clip_name}' ({int(act.frame_range[0])}~{int(act.frame_range[1])} 帧)")
    return act


def enforce_girl_matte(girl_mesh):
    for mat in girl_mesh.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        for inp_name, val in [("Metallic", 0.0), ("Roughness", 0.88)]:
            inp = bsdf.inputs.get(inp_name)
            if inp:
                for l in list(inp.links):
                    nt.links.remove(l)
                inp.default_value = val
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.14
        base_inp = bsdf.inputs.get("Base Color")
        if base_inp and base_inp.is_linked:
            src = base_inp.links[0].from_node
            if src.type == 'TEX_IMAGE' and src.image and not src.image.packed_file:
                src.image.pack()


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30

    # 1. 导入主模型与待机动作 (Idle)
    bpy.ops.import_scene.fbx(filepath=args.idle)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    girl_mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    girl_mesh.name = "Girl_Body"
    enforce_girl_matte(girl_mesh)

    idle_act = bpy.data.actions[0]
    idle_act.name = "Idle"
    idle_act.use_fake_user = True
    print(f"[Merge] 主骨架加载完成: {arm.name}, 动作 'Idle' ({int(idle_act.frame_range[0])}~{int(idle_act.frame_range[1])} 帧)")

    # 2. 合入其余 3 段动作（Walking / Running 自动转 In-Place 原地循环）
    walk_act = import_extra_action(args.walking, "Walking", make_inplace=True)
    run_act = import_extra_action(args.running, "Running", make_inplace=True)
    sit_act = import_extra_action(args.sitting, "Sitting", make_inplace=False)

    # 3. 推送为同名 NLA 轨道，确保 glTF 2.0 完整导出 4 个独立动作剪辑
    if not arm.animation_data:
        arm.animation_data_create()
    arm.animation_data.action = None
    for act in [idle_act, walk_act, run_act, sit_act]:
        trk = arm.animation_data.nla_tracks.new()
        trk.name = act.name
        trk.strips.new(act.name, int(act.frame_range[0]), act)

    # 4. 构建并挂载独立 3D 草帽到后背骨骼 mixamorig:Spine2
    if not args.no_hat:
        build_straw_hat_mesh(arm, girl_mesh)

    # 5. 导出游戏实机用 GLB（同时兼容网页 Three.js AnimationMixer 与 Godot 4 AnimationPlayer）
    os.makedirs(os.path.dirname(args.out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=args.out_glb,
        export_format='GLB',
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='JPEG',
        export_jpeg_quality=92,
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_nla_strips=True,
        export_skins=True
    )
    print(f"[Merge] 已导出带 4 段骨骼动画 + 3D 草帽的 GLB: {args.out_glb}")


if __name__ == "__main__":
    main()
