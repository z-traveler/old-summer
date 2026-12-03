"""
混元 3D 高模贴图 -> 四边面低模 无损烘焙 + 标准化导出脚本（Blender 4.3.2）
功能：
  1. 同时导入混元带贴图高模 (.glb) 与低模拓扑白模 (.glb)，自动对齐几何中心消除偏移
  2. 为低模自动展开无重叠 UV（Smart UV Project），可选轻微减面
  3. 使用 Cycles EMIT 零噪点极速烘焙高模 Base Color 贴图到低模（1024x1024）
  4. 严格按 Art Bible 校准：脚底归零 Z=0、身高严格 1.32m、材质锁定哑光 (Roughness=0.88, Metallic=0)
  5. 同时导出：
     - 游戏实机用 .glb（网页 Three.js / Godot 4 立即生效）
     - Mixamo 绑骨专用内嵌贴图 .fbx（直接上传 mixamo.com 标 5 点自动绑骨骼）
"""
import os
import sys
import math
import argparse
import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--high", required=True, help="带贴图的高模 GLB")
    p.add_argument("--low", required=True, help="无贴图的四边面低模 GLB")
    p.add_argument("--out-glb", required=True, help="输出游戏 GLB 路径")
    p.add_argument("--out-fbx", required=True, help="输出 Mixamo 绑骨用 FBX 路径")
    p.add_argument("--height", type=float, default=1.32, help="目标身高（米）")
    p.add_argument("--tex-size", type=int, default=1024, help="烘焙贴图分辨率")
    p.add_argument("--rot-z", type=float, default=0.0, help="绕Z轴旋转角度(度)，用于校准正面朝向")
    p.add_argument("--target-tris", type=int, default=0, help=">0 时对低模额外减面")
    return p.parse_args(argv)


def get_bbox(obj):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for c in obj.bound_box:
        wc = obj.matrix_world @ Vector(c)
        for i in range(3):
            mins[i] = min(mins[i], wc[i])
            maxs[i] = max(maxs[i], wc[i])
    return mins, maxs


def import_single_mesh(path, name_prefix):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    added = [o for o in bpy.context.scene.objects if o not in before]
    meshes = [o for o in added if o.type == 'MESH']
    if not meshes:
        raise RuntimeError(f"未在 {path} 找到网格")

    # 清除父级保持世界变换并合并为单一网格
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name_prefix
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # 删除导入带出的空节点
    for o in added:
        if o != obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)
    return obj


def rewire_high_to_emission(high_obj, max_tex_size=1024):
    """将高模所有材质的 Base Color 贴图/颜色直接改连到 Emission，并清理多余 4K 贴图降内存防 OOM"""
    used_images = set()
    for mat in high_obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        nodes = nt.nodes
        links = nt.links
        bsdf = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
        out = next((n for n in nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not bsdf or not out:
            continue
        emit = nodes.new(type='ShaderNodeEmission')
        emit.inputs["Strength"].default_value = 1.0
        base_inp = bsdf.inputs.get("Base Color")
        if base_inp and base_inp.is_linked:
            src_node = base_inp.links[0].from_node
            src_socket = base_inp.links[0].from_socket
            if src_node.type == 'TEX_IMAGE' and src_node.image:
                used_images.add(src_node.image)
                if src_node.image.size[0] > max_tex_size:
                    src_node.image.scale(max_tex_size, max_tex_size)
            links.new(src_socket, emit.inputs["Color"])
        elif base_inp:
            emit.inputs["Color"].default_value = base_inp.default_value
        # 断开 BSDF 并移除无用贴图节点以释放显存/内存
        for l in list(out.inputs["Surface"].links):
            links.remove(l)
        links.new(emit.outputs["Emission"], out.inputs["Surface"])

    for img in list(bpy.data.images):
        if img not in used_images and img.name != "Baked_Albedo":
            bpy.data.images.remove(img)


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    low_obj = import_single_mesh(args.low, "Girl_Low")
    high_obj = import_single_mesh(args.high, "Girl_High")

    # 精确对齐高模与低模的 BBox 中心和脚底
    lmin, lmax = get_bbox(low_obj)
    hmin, hmax = get_bbox(high_obj)
    l_center = Vector(((lmin.x + lmax.x) * 0.5, (lmin.y + lmax.y) * 0.5, lmin.z))
    h_center = Vector(((hmin.x + hmax.x) * 0.5, (hmin.y + hmax.y) * 0.5, hmin.z))
    high_obj.location += (l_center - h_center)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    high_obj.select_set(True)
    bpy.context.view_layer.objects.active = high_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    print(f"[Bake] 已对齐高模偏移: {(l_center - h_center)}")

    # 可选减面
    low_obj.data.calc_loop_triangles()
    print(f"[Bake] 低模原始三角面: {len(low_obj.data.loop_triangles)}")
    if args.target_tris > 0 and len(low_obj.data.loop_triangles) > args.target_tris:
        ratio = max(0.1, float(args.target_tris) / float(len(low_obj.data.loop_triangles)))
        mod = low_obj.modifiers.new("Decimate", 'DECIMATE')
        mod.ratio = ratio
        bpy.ops.object.select_all(action='DESELECT')
        low_obj.select_set(True)
        bpy.context.view_layer.objects.active = low_obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        low_obj.data.calc_loop_triangles()
        print(f"[Bake] 减面后三角面: {len(low_obj.data.loop_triangles)}")

    # 平滑着色 + Smart UV 展开
    for poly in low_obj.data.polygons:
        poly.use_smooth = True
    bpy.ops.object.select_all(action='DESELECT')
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj
    if not low_obj.data.uv_layers:
        low_obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.015)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 预减面高模（200万面 -> ~12万面，保留完整原始 UV 与外形，Cycles BVH 内存直降 90% 防 OOM）
    high_obj.data.calc_loop_triangles()
    h_tris = len(high_obj.data.loop_triangles)
    if h_tris > 150000:
        h_ratio = 120000.0 / float(h_tris)
        h_mod = high_obj.modifiers.new("PreDecimateHigh", 'DECIMATE')
        h_mod.ratio = h_ratio
        bpy.ops.object.select_all(action='DESELECT')
        high_obj.select_set(True)
        bpy.context.view_layer.objects.active = high_obj
        bpy.ops.object.modifier_apply(modifier=h_mod.name)
        high_obj.data.calc_loop_triangles()
        print(f"[Bake] 高模预减面防OOM: {h_tris} -> {len(high_obj.data.loop_triangles)}")

    # 为低模创建烘焙目标材质与贴图（先不连 BSDF 避免循环依赖告警，烘完再连）
    bake_img = bpy.data.images.new("Baked_Albedo", width=args.tex_size, height=args.tex_size, alpha=False)
    low_mat = bpy.data.materials.new("ArtBible_Matte_Mat")
    low_mat.use_nodes = True
    nt = low_mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Roughness"].default_value = 0.88
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.14
    tex_node = nt.nodes.new(type='ShaderNodeTexImage')
    tex_node.image = bake_img
    nt.nodes.active = tex_node
    low_obj.data.materials.clear()
    low_obj.data.materials.append(low_mat)

    # 改连高模为 Emission 并清理多余 4K 贴图，开始极速无噪点烘焙
    rewire_high_to_emission(high_obj, max_tex_size=args.tex_size)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.cycles.use_denoising = False
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = 0.04
    scene.render.bake.max_ray_distance = 0.08
    scene.render.bake.margin = 10

    bpy.ops.object.select_all(action='DESELECT')
    high_obj.select_set(True)
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj

    print("[Bake] 正在执行 Cycles EMIT 烘焙 (1024x1024)...")
    bpy.ops.object.bake(type='EMIT')
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    bake_img.pack()
    print("[Bake] 烘焙完成并打包贴图！")

    # 删除高模，仅保留带高清烘焙贴图的低模
    bpy.data.objects.remove(high_obj, do_unlink=True)

    # 严格归零脚底、居中、按需要校准正面朝向并缩放到 Art Bible 目标身高
    lmin, lmax = get_bbox(low_obj)
    cur_h = max(lmax.z - lmin.z, 1e-4)
    sf = args.height / cur_h
    cx = (lmin.x + lmax.x) * 0.5
    cy = (lmin.y + lmax.y) * 0.5
    low_obj.location = (-cx, -cy, -lmin.z)
    bpy.ops.object.select_all(action='DESELECT')
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)

    low_obj.scale = (sf, sf, sf)
    if abs(args.rot_z) > 0.01:
        low_obj.rotation_euler = (0.0, 0.0, math.radians(args.rot_z))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    fmin, fmax = get_bbox(low_obj)
    low_obj.data.calc_loop_triangles()
    print(f"[Bake] 最终身高: {fmax.z - fmin.z:.3f}m (脚底 Z={fmin.z:.4f}), 最终三角面: {len(low_obj.data.loop_triangles)}")

    # 导出游戏 GLB
    os.makedirs(os.path.dirname(args.out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=args.out_glb,
        export_format='GLB',
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='AUTO'
    )
    print(f"[Bake] 已导出 GLB: {args.out_glb}")

    # 导出 Mixamo 绑骨用内嵌贴图 FBX
    os.makedirs(os.path.dirname(args.out_fbx), exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=args.out_fbx,
        use_selection=True,
        path_mode='COPY',
        embed_textures=True,
        apply_scale_options='FBX_SCALE_ALL'
    )
    print(f"[Bake] 已导出 Mixamo FBX: {args.out_fbx}")


if __name__ == "__main__":
    main()
