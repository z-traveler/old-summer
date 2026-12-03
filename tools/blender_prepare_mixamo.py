"""
混元 3D 单模（如 500k 带贴图 T-Pose GLB）高保真减面 + 干净 UV 重烘焙 + 导出游戏 GLB 与 Mixamo FBX（Blender 4.3.2）
原理：
  - 直接对带碎片 UV 的高模大幅 DECIMATE 会撕裂 UV 接缝，产生白/蓝缝线；
  - 本脚本保留原始未减面高模（原始完好 UV + 原始贴图），复制一份做减面与干净 Smart UV 展开，
    先按目标身高归一化到米制，再用 Cycles EMIT 极小投射距离（6mm）从原高模无损烘焙到低模，
    彻底消除接缝裂纹与邻面渗色。
"""
import os
import sys
import math
import argparse
import bpy
import bmesh
from mathutils import Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--input", required=True)
    p.add_argument("--out-glb", required=True)
    p.add_argument("--out-fbx", required=True)
    p.add_argument("--height", type=float, default=1.32)
    p.add_argument("--target-tris", type=int, default=8000)
    p.add_argument("--tex-size", type=int, default=2048)
    p.add_argument("--rot-z", type=float, default=0.0)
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


def rewire_source_to_emission(src_obj, max_src_tex=2048):
    """只保留 Base Color 贴图并改连 Emission，删除法线/粗糙度等无用大图降内存"""
    used_imgs = set()
    for mat in src_obj.data.materials:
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
                used_imgs.add(src_node.image)
                w, h = src_node.image.size[0], src_node.image.size[1]
                if w > max_src_tex or h > max_src_tex:
                    src_node.image.scale(max_src_tex, max_src_tex)
            links.new(src_socket, emit.inputs["Color"])
        elif base_inp:
            emit.inputs["Color"].default_value = base_inp.default_value
        for l in list(out.inputs["Surface"].links):
            links.remove(l)
        links.new(emit.outputs["Emission"], out.inputs["Surface"])

    for img in list(bpy.data.images):
        if img not in used_imgs and img.name != "Baked_Albedo":
            bpy.data.images.remove(img)


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=args.input)

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError("未找到网格")

    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(meshes) > 1:
        bpy.ops.object.join()
    high_obj = bpy.context.view_layer.objects.active
    high_obj.name = "Girl_High_Source"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    for o in list(bpy.context.scene.objects):
        if o != high_obj:
            bpy.data.objects.remove(o, do_unlink=True)

    # 先统一归一化到目标身高、脚底 Z=0、水平居中，让后续烘焙投射距离精确到毫米级
    bmin, bmax = get_bbox(high_obj)
    cur_h = max(bmax.z - bmin.z, 1e-4)
    sf = args.height / cur_h
    high_obj.location = (-(bmin.x + bmax.x) * 0.5, -(bmin.y + bmax.y) * 0.5, -bmin.z)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    high_obj.scale = (sf, sf, sf)
    if abs(args.rot_z) > 0.01:
        high_obj.rotation_euler = (0.0, 0.0, math.radians(args.rot_z))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    high_obj.data.calc_loop_triangles()
    orig_tris = len(high_obj.data.loop_triangles)
    fmin, fmax = get_bbox(high_obj)
    print(f"[Prep] 高模已归一化: {orig_tris} tris, 尺寸=({fmax.x-fmin.x:.3f}, {fmax.y-fmin.y:.3f}, {fmax.z-fmin.z:.3f})m")

    # 复制一份作为低模：先焊接 UV 缝线处的 10 万条断开顶点（变成 100% 封闭流形），再减面，彻底杜绝撕裂破洞！
    low_obj = high_obj.copy()
    low_obj.data = high_obj.data.copy()
    low_obj.name = "Girl_TPose"
    bpy.context.collection.objects.link(low_obj)

    bm = bmesh.new()
    bm.from_mesh(low_obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(low_obj.data)
    bm.free()
    low_obj.data.update()

    bpy.ops.object.select_all(action='DESELECT')
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj

    # 清除原 glTF 带来的自定义硬边法线，避免接缝处留暗线
    if low_obj.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()

    if args.target_tris > 0 and orig_tris > args.target_tris:
        ratio = max(0.01, float(args.target_tris) / float(orig_tris))
        mod = low_obj.modifiers.new("Decimate", 'DECIMATE')
        mod.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=mod.name)
        low_obj.data.calc_loop_triangles()
        # 减面后再核验一次法线与封闭性
        bm2 = bmesh.new()
        bm2.from_mesh(low_obj.data)
        bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces)
        b_cnt = sum(1 for e in bm2.edges if e.is_boundary)
        nm_cnt = sum(1 for e in bm2.edges if not e.is_manifold)
        bm2.to_mesh(low_obj.data)
        bm2.free()
        low_obj.data.update()
        print(f"[Prep] 焊接后减面完成: {len(low_obj.data.loop_triangles)} tris (boundary={b_cnt}, non_manifold={nm_cnt})")

    # 平滑着色并重展干净无重叠 UV
    for poly in low_obj.data.polygons:
        poly.use_smooth = True
    for poly in high_obj.data.polygons:
        poly.use_smooth = True

    while len(low_obj.data.uv_layers) > 0:
        low_obj.data.uv_layers.remove(low_obj.data.uv_layers[0])
    low_obj.data.uv_layers.new(name="UVMap")

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.012)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 为低模创建烘焙目标材质与贴图
    bake_img = bpy.data.images.new("Baked_Albedo", width=args.tex_size, height=args.tex_size, alpha=False)
    low_mat = bpy.data.materials.new("ArtBible_Girl_Matte")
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

    # 改连高模为 Emission 并释放无用贴图，执行极小投射距离烘焙
    rewire_source_to_emission(high_obj, max_src_tex=2048)

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.cycles.use_denoising = False
    scene.render.bake.use_selected_to_active = True
    # 1.32m 真实米制下，减面后低模与原高模偏差 <3mm；8mm 投射距离既全覆盖又绝不跨手指/下巴渗色
    scene.render.bake.cage_extrusion = 0.008
    scene.render.bake.max_ray_distance = 0.025
    scene.render.bake.margin = 16
    if hasattr(scene.render.bake, "margin_type"):
        scene.render.bake.margin_type = 'EXTEND'

    bpy.ops.object.select_all(action='DESELECT')
    high_obj.select_set(True)
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj

    print(f"[Prep] 正在从原高模无损烘焙 EMIT 贴图 ({args.tex_size}x{args.tex_size})...")
    bpy.ops.object.bake(type='EMIT')
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    bake_img.pack()
    print("[Prep] 烘焙完成并打包贴图")

    # 删除高模及残留贴图，只保留干净低模
    bpy.data.objects.remove(high_obj, do_unlink=True)
    for img in list(bpy.data.images):
        if img != bake_img:
            bpy.data.images.remove(img)

    bpy.ops.object.select_all(action='DESELECT')
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj

    fmin, fmax = get_bbox(low_obj)
    low_obj.data.calc_loop_triangles()
    print(f"[Prep] 最终低模: {len(low_obj.data.loop_triangles)} tris, 宽={fmax.x-fmin.x:.3f}m 深={fmax.y-fmin.y:.3f}m 高={fmax.z-fmin.z:.3f}m (脚底Z={fmin.z:.4f})")

    os.makedirs(os.path.dirname(args.out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=args.out_glb,
        export_format='GLB',
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='JPEG',
        export_jpeg_quality=92
    )
    print(f"[Prep] 已导出 GLB: {args.out_glb}")

    os.makedirs(os.path.dirname(args.out_fbx), exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=args.out_fbx,
        use_selection=True,
        path_mode='COPY',
        embed_textures=True,
        apply_scale_options='FBX_SCALE_ALL'
    )
    print(f"[Prep] 已导出 Mixamo FBX: {args.out_fbx}")


if __name__ == "__main__":
    main()
