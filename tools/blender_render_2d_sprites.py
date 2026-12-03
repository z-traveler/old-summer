"""
使用 Blender 4.3.2 将 3D 带骨骼动画角色 (girl.glb) 与静态角色 (grandma.glb)
离线批量渲染为对位 2D Albedo + Camera-Space Tangent Normal 序列帧图集，
供 Godot 4 方案 7 原生 2D 实时光照系统 (CanvasTexture) 使用。

输出：
  - z:\code\ybw\assets\2d\characters\girl_albedo.png       (2048x1536, 8列x6行, 256x256/帧)
  - z:\code\ybw\assets\2d\characters\girl_normal.png       (同尺寸严格对位法线图)
  - z:\code\ybw\assets\2d\characters\girl_spritesheet.json (行列与动作元数据)
  - z:\code\ybw\assets\2d\characters\grandma_idle_albedo.png (256x256)
  - z:\code\ybw\assets\2d\characters\grandma_idle_normal.png (256x256)
"""
import os
import sys
import json
import math
import tempfile
import shutil
import numpy as np
import bpy
from mathutils import Vector, Euler

OUT_DIR = r"z:\code\ybw\assets\2d\characters"
GIRL_GLB = r"z:\code\ybw\assets\models\characters\girl.glb"
GRANDMA_GLB = r"z:\code\ybw\assets\models\characters\grandma.glb"

FRAME_W = 256
FRAME_H = 256
COLS = 8


def setup_ortho_camera(name, pos, look_at, ortho_scale=1.68):
    cam_data = bpy.data.cameras.new(name)
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_data.clip_start = 0.05
    cam_data.clip_end = 50.0
    cam_obj = bpy.data.objects.new(name, cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(pos)
    direction = Vector(look_at) - Vector(pos)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return cam_obj


def configure_cycles_fast(scene, samples=4):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 0
    scene.cycles.diffuse_bounces = 0
    scene.cycles.glossy_bounces = 0
    scene.cycles.transparent_max_bounces = 2
    scene.render.resolution_x = FRAME_W
    scene.render.resolution_y = FRAME_H
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'


def make_materials_shadeless_albedo(meshes):
    """将所有材质切换为纯无光 Emission(Base Color)，用于输出干净不受方向光污染的 2D Albedo"""
    for obj in meshes:
        for mat in obj.data.materials:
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
            emit.name = "__TempAlbedoEmit"
            emit.inputs["Strength"].default_value = 1.0
            base_inp = bsdf.inputs.get("Base Color")
            if base_inp and base_inp.is_linked:
                links.new(base_inp.links[0].from_socket, emit.inputs["Color"])
            elif base_inp:
                emit.inputs["Color"].default_value = base_inp.default_value
            for l in list(out.inputs["Surface"].links):
                links.remove(l)
            links.new(emit.outputs["Emission"], out.inputs["Surface"])


def make_materials_camera_normal(meshes):
    """将所有材质替换为相机空间切线法线着色器（OpenGL 约定：+X右 +Y上 +Z朝向相机）"""
    norm_mat = bpy.data.materials.new("__CameraSpaceNormal")
    norm_mat.use_nodes = True
    nt = norm_mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    emit = nt.nodes.new('ShaderNodeEmission')
    emit.inputs['Strength'].default_value = 1.0

    geom = nt.nodes.new('ShaderNodeNewGeometry')
    vtrans = nt.nodes.new('ShaderNodeVectorTransform')
    vtrans.vector_type = 'NORMAL'
    vtrans.convert_from = 'WORLD'
    vtrans.convert_to = 'CAMERA'

    # Camera space in Blender: +X right, +Y up, -Z forward toward scene (+Z toward camera)
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    comb = nt.nodes.new('ShaderNodeCombineXYZ')

    def map_half(sock_in):
        mul = nt.nodes.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        mul.inputs[1].default_value = 0.5
        add = nt.nodes.new('ShaderNodeMath')
        add.operation = 'ADD'
        add.inputs[1].default_value = 0.5
        nt.links.new(sock_in, mul.inputs[0])
        nt.links.new(mul.outputs[0], add.inputs[0])
        return add.outputs[0]

    clamp_z = nt.nodes.new('ShaderNodeClamp')
    clamp_z.inputs['Min'].default_value = 0.05
    clamp_z.inputs['Max'].default_value = 1.0

    nt.links.new(geom.outputs['Normal'], vtrans.inputs['Vector'])
    nt.links.new(vtrans.outputs['Vector'], sep.inputs['Vector'])
    nt.links.new(map_half(sep.outputs['X']), comb.inputs['X'])
    nt.links.new(map_half(sep.outputs['Y']), comb.inputs['Y'])
    nt.links.new(sep.outputs['Z'], clamp_z.inputs['Value'])
    nt.links.new(map_half(clamp_z.outputs['Result']), comb.inputs['Z'])
    nt.links.new(comb.outputs['Vector'], emit.inputs['Color'])
    nt.links.new(emit.outputs['Emission'], out.inputs['Surface'])

    for obj in meshes:
        obj.data.materials.clear()
        obj.data.materials.append(norm_mat)


def load_png_rgba(path, is_raw_data=False):
    img = bpy.data.images.load(path, check_existing=False)
    if is_raw_data:
        img.colorspace_settings.name = 'Non-Color'
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((FRAME_H, FRAME_W, 4))
    bpy.data.images.remove(img)
    return arr


def save_sheet_from_array(arr, out_path, is_raw=False):
    h, w, _ = arr.shape
    img = bpy.data.images.new("__ExportSheet", width=w, height=h, alpha=True)
    if is_raw:
        img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.clip(arr, 0.0, 1.0).ravel())
    img.filepath_raw = out_path
    img.file_format = 'PNG'
    scene = bpy.context.scene
    prev_cm = scene.view_settings.view_transform
    scene.view_settings.view_transform = 'Raw' if is_raw else 'Standard'
    img.save_render(out_path) if False else img.save()
    scene.view_settings.view_transform = prev_cm
    bpy.data.images.remove(img)


def render_girl_sheets(tmp_dir):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GIRL_GLB)

    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    valid_meshes = []
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            if 'Icosphere' in o.name:
                bpy.data.objects.remove(o, do_unlink=True)
            else:
                valid_meshes.append(o)

    print(f"[Sprite2D] Girl meshes: {[m.name for m in valid_meshes]}")
    for m in valid_meshes:
        for p in m.data.polygons:
            p.use_smooth = True

    scene = bpy.context.scene
    # 目标高度 1.32m，角色脚底在 Z=0，中心约 Z=0.66m
    target_look = (0.0, 0.0, 0.66)
    cams = {
        "front": setup_ortho_camera("Cam_Front", (0.0, -4.0, 0.66), target_look, ortho_scale=1.64),
        "side": setup_ortho_camera("Cam_Side", (-4.0, 0.0, 0.66), target_look, ortho_scale=1.64),
        "back": setup_ortho_camera("Cam_Back", (0.0, 4.0, 0.66), target_look, ortho_scale=1.64),
    }

    tracks_by_name = {t.name: t for t in arm.animation_data.nla_tracks}
    rows_spec = [
        ("idle_front", "Idle", "front"),
        ("idle_side", "Idle", "side"),
        ("idle_back", "Idle", "back"),
        ("walk_front", "Walking", "front"),
        ("walk_side", "Walking", "side"),
        ("walk_back", "Walking", "back"),
    ]

    # Precompute sample frames per row (8 evenly spaced frames across track span)
    row_frames = []
    for row_name, track_name, cam_key in rows_spec:
        trk = tracks_by_name[track_name]
        strip = trk.strips[0]
        f0 = float(strip.frame_start)
        f1 = float(strip.frame_end)
        # Skip the duplicate last frame for seamless loop
        frames = [int(round(f0 + (f1 - f0) * i / float(COLS))) for i in range(COLS)]
        row_frames.append((row_name, track_name, cam_key, frames))

    def render_pass(pass_name, samples, is_raw):
        configure_cycles_fast(scene, samples=samples)
        scene.view_settings.view_transform = 'Raw' if is_raw else 'Standard'
        sheet = np.zeros((len(rows_spec) * FRAME_H, COLS * FRAME_W, 4), dtype=np.float32)
        if is_raw:
            sheet[:, :, 0] = 0.5
            sheet[:, :, 1] = 0.5
            sheet[:, :, 2] = 1.0
            sheet[:, :, 3] = 0.0

        for r_idx, (row_name, track_name, cam_key, frames) in enumerate(row_frames):
            for t in arm.animation_data.nla_tracks:
                t.mute = (t.name != track_name)
            scene.camera = cams[cam_key]
            for c_idx, frm in enumerate(frames):
                scene.frame_set(frm)
                bpy.context.view_layer.update()
                fp = os.path.join(tmp_dir, f"{pass_name}_{r_idx}_{c_idx}.png")
                scene.render.filepath = fp
                bpy.ops.render.render(write_still=True)
                arr = load_png_rgba(fp, is_raw_data=is_raw)
                if is_raw:
                    # Fill transparent pixels with flat forward normal (0.5, 0.5, 1.0) so no dark halos appear
                    alpha = arr[:, :, 3:4]
                    flat = np.zeros_like(arr)
                    flat[:, :, 0] = 0.5
                    flat[:, :, 1] = 0.5
                    flat[:, :, 2] = 1.0
                    arr[:, :, :3] = np.where(alpha > 0.25, arr[:, :, :3], flat[:, :, :3])
                    arr[:, :, 3] = 1.0
                # Blender image pixels are bottom-up: row 0 sits at top of final sheet -> write from top down in Blender buffer
                y0 = (len(rows_spec) - 1 - r_idx) * FRAME_H
                x0 = c_idx * FRAME_W
                sheet[y0:y0 + FRAME_H, x0:x0 + FRAME_W] = arr
            print(f"[Sprite2D] {pass_name} row {r_idx} ({row_name}) done")
        return sheet

    # Pass A: Albedo
    make_materials_shadeless_albedo(valid_meshes)
    albedo_sheet = render_pass("albedo", samples=4, is_raw=False)
    albedo_path = os.path.join(OUT_DIR, "girl_albedo.png")
    save_sheet_from_array(albedo_sheet, albedo_path, is_raw=False)

    # Pass B: Camera-Space Tangent Normal (samples=1 gives crisp silhouette without blending background)
    make_materials_camera_normal(valid_meshes)
    normal_sheet = render_pass("normal", samples=1, is_raw=True)
    normal_path = os.path.join(OUT_DIR, "girl_normal.png")
    save_sheet_from_array(normal_sheet, normal_path, is_raw=True)

    meta = {
        "frame_width": FRAME_W,
        "frame_height": FRAME_H,
        "cols": COLS,
        "rows": len(rows_spec),
        "foot_anchor_y_px": int(FRAME_H * (0.5 + 0.66 / 1.64)),
        "animations": {
            row_name: {"row": idx, "frames": COLS, "fps": 8 if "idle" in row_name else 11}
            for idx, (row_name, _, _) in enumerate(rows_spec)
        }
    }
    with open(os.path.join(OUT_DIR, "girl_spritesheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(f"[Sprite2D] Saved {albedo_path} and {normal_path}")


def render_grandma_idle(tmp_dir):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GRANDMA_GLB)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for m in meshes:
        for p in m.data.polygons:
            p.use_smooth = True

    scene = bpy.context.scene
    cam = setup_ortho_camera("Cam_GM", (0.0, -4.0, 0.76), (0.0, 0.0, 0.76), ortho_scale=1.82)
    scene.camera = cam

    # Pass A: Albedo
    make_materials_shadeless_albedo(meshes)
    configure_cycles_fast(scene, samples=4)
    scene.view_settings.view_transform = 'Standard'
    albedo_path = os.path.join(OUT_DIR, "grandma_idle_albedo.png")
    scene.render.filepath = albedo_path
    bpy.ops.render.render(write_still=True)

    # Pass B: Normal
    make_materials_camera_normal(meshes)
    configure_cycles_fast(scene, samples=1)
    scene.view_settings.view_transform = 'Raw'
    tmp_norm = os.path.join(tmp_dir, "gm_norm.png")
    scene.render.filepath = tmp_norm
    bpy.ops.render.render(write_still=True)
    arr = load_png_rgba(tmp_norm, is_raw_data=True)
    alpha = arr[:, :, 3:4]
    flat = np.zeros_like(arr)
    flat[:, :, 0] = 0.5
    flat[:, :, 1] = 0.5
    flat[:, :, 2] = 1.0
    arr[:, :, :3] = np.where(alpha > 0.25, arr[:, :, :3], flat[:, :, :3])
    arr[:, :, 3] = 1.0
    norm_path = os.path.join(OUT_DIR, "grandma_idle_normal.png")
    save_sheet_from_array(arr, norm_path, is_raw=True)
    print(f"[Sprite2D] Saved {albedo_path} and {norm_path}")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    tmp_dir = tempfile.mkdtemp(prefix="sprite2d_")
    try:
        render_girl_sheets(tmp_dir)
        render_grandma_idle(tmp_dir)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
