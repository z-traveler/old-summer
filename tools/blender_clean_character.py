"""
路线 A 自动化后处理脚本（Blender 4.3.2）
用途：将图生 3D（混元 3D / Tripo3D / Meshy / Rodin）导出的原始 .glb 自动清洗为符合 Art Bible 规范的游戏资产：
  1. 合并网格并重置原点至双脚底面中心 (0, 0, 0)
  2. 严格缩放到 Art Bible 指定实机身高（如女孩 1.32m / 奶奶 1.50m / 爷爷 1.74m）
  3. 自动 Decimate 减面至目标三角面数（默认 3500 面，落入 2500~4500 红线）
  4. 强制将所有材质 Roughness 锁定至 0.88 哑光、Metallic 归零，贴合手绘哑光 3D 风格
  5. 导出标准 .glb，可直接导入 Godot 4 / Mixamo / 网页预览

用法示例：
  Z:\usr\blender\blender.exe --background --python z:\code\ybw\tools\blender_clean_character.py -- \
    --input raw_girl.glb --output z:\code\ybw\assets\models\characters\girl.glb --height 1.32 --tris 3500
"""
import sys
import argparse
import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="原始 GLB/FBX 路径")
    parser.add_argument("--output", required=True, help="输出清洗后的 GLB 路径")
    parser.add_argument("--height", type=float, default=1.32, help="目标实机身高（米）")
    parser.add_argument("--tris", type=int, default=3500, help="目标三角面上限")
    parser.add_argument("--roughness", type=float, default=0.88, help="哑光粗糙度")
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_world_bbox(objs):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for obj in objs:
        if obj.type != 'MESH':
            continue
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)
    return mins, maxs


def count_tris(objs):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total = 0
    for obj in objs:
        if obj.type != 'MESH':
            continue
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        total += len(mesh.loop_triangles)
        eval_obj.to_mesh_clear()
    return total


def main():
    args = parse_args()
    clear_scene()

    if args.input.lower().endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=args.input)
    else:
        bpy.ops.import_scene.gltf(filepath=args.input)

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError("未在输入文件中找到任何网格对象")

    # 计算整体边界框并缩放到目标身高，脚底对齐 Z=0，水平居中
    mins, maxs = get_world_bbox(meshes)
    cur_h = max(maxs.z - mins.z, 1e-4)
    scale_factor = args.height / cur_h
    center_x = (mins.x + maxs.x) * 0.5
    center_y = (mins.y + maxs.y) * 0.5
    foot_z = mins.z

    root = bpy.data.objects.new("CharacterRoot", None)
    bpy.context.collection.objects.link(root)
    for o in [obj for obj in bpy.context.scene.objects if obj.parent is None and obj != root]:
        o.parent = root

    root.location = (-center_x * scale_factor, -center_y * scale_factor, -foot_z * scale_factor)
    root.scale = (scale_factor, scale_factor, scale_factor)
    bpy.context.view_layer.update()

    # 应用变换
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.data.objects.remove(root, do_unlink=True)

    # 减面至目标三角面数
    cur_tris = count_tris(meshes)
    print(f"[Clean] 原始三角面: {cur_tris}")
    if cur_tris > args.tris:
        ratio = max(0.05, float(args.tris) / float(cur_tris))
        for o in meshes:
            mod = o.modifiers.new(name="ArtBibleDecimate", type='DECIMATE')
            mod.ratio = ratio
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)

    # 锁定手绘哑光质感（Roughness 0.88, Metallic 0）
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf is None:
            continue
        for inp_name, val in [("Metallic", 0.0), ("Roughness", args.roughness)]:
            inp = bsdf.inputs.get(inp_name)
            if inp is not None:
                for link in list(inp.links):
                    mat.node_tree.links.remove(link)
                inp.default_value = val
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.18

    final_tris = count_tris(meshes)
    fmin, fmax = get_world_bbox(meshes)
    print(f"[Clean] 输出三角面: {final_tris}, 最终身高: {fmax.z - fmin.z:.3f}m")

    bpy.ops.export_scene.gltf(
        filepath=args.output,
        export_format='GLB',
        export_apply=True
    )
    print(f"[Clean] 已导出: {args.output}")


if __name__ == "__main__":
    main()
