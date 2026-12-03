"""
从中性平光手绘 2D 场景底图 (*_albedo.png) 批量生成多尺度平滑切线法线图 (*_normal.png)，
供 Godot 4 方案 7 CanvasTexture 原生 2D 实时光影（天窗光柱、灶火、手电筒扫描、昼夜方向光）使用。

使用 Blender 内置 Python + NumPy 运行：
  Z:/usr/blender/blender.exe -b --python z:/code/ybw/tools/generate_normal_maps.py
"""
import os
import sys
import numpy as np
import bpy


def box_blur_2d(arr, radius):
    """快速可分离积分图均值滤波（支持任意半径，零外部依赖）"""
    if radius <= 0:
        return arr.copy()
    k = 2 * radius + 1
    pad_h = np.pad(arr, ((radius, radius), (0, 0)), mode='edge')
    cs_v = np.cumsum(pad_h, axis=0, dtype=np.float64)
    cs_v = np.vstack([np.zeros((1, arr.shape[1]), dtype=np.float64), cs_v])
    blur_v = (cs_v[k:] - cs_v[:-k]) / float(k)

    pad_w = np.pad(blur_v, ((0, 0), (radius, radius)), mode='edge')
    cs_h = np.cumsum(pad_w, axis=1, dtype=np.float64)
    cs_h = np.hstack([np.zeros((arr.shape[0], 1), dtype=np.float64), cs_h])
    return (cs_h[:, k:] - cs_h[:, :-k]) / float(k)


def height_to_normal(albedo_path, normal_path, strength_macro=3.8, strength_mid=2.6, strength_fine=1.4):
    img = bpy.data.images.load(albedo_path, check_existing=False)
    w, h = img.size[0], img.size[1]
    px = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)

    # 感知亮度作为高度场（砖缝/木纹/石阶凹陷处偏暗 -> 凹，突出边沿偏亮 -> 凸）
    lum = (0.299 * px[:, :, 0] + 0.587 * px[:, :, 1] + 0.114 * px[:, :, 2]).astype(np.float64)

    # 三尺度高度场：大结构(半径10) + 中纹理(半径3) + 细肌理(原始)
    h_macro = box_blur_2d(lum, 10)
    h_mid = box_blur_2d(lum, 3) - h_macro * 0.5
    h_fine = lum - box_blur_2d(lum, 2)

    def sobel_grad(field):
        p = np.pad(field, ((1, 1), (1, 1)), mode='edge')
        dx = (
            (p[0:-2, 2:] + 2.0 * p[1:-1, 2:] + p[2:, 2:]) -
            (p[0:-2, 0:-2] + 2.0 * p[1:-1, 0:-2] + p[2:, 0:-2])
        ) * 0.25
        # 注意：Blender pixels 为底行起算 (y=0 在最下方，+y 朝上)
        dy = (
            (p[2:, 0:-2] + 2.0 * p[2:, 1:-1] + p[2:, 2:]) -
            (p[0:-2, 0:-2] + 2.0 * p[0:-2, 1:-1] + p[0:-2, 2:])
        ) * 0.25
        return dx, dy

    dx1, dy1 = sobel_grad(h_macro)
    dx2, dy2 = sobel_grad(h_mid)
    dx3, dy3 = sobel_grad(h_fine)

    gx = dx1 * strength_macro + dx2 * strength_mid + dx3 * strength_fine
    gy = dy1 * strength_macro + dy2 * strength_mid + dy3 * strength_fine

    # Godot 4 2D CanvasTexture: OpenGL 切线空间 (+X 右, +Y 上, +Z 朝屏幕外)
    nx = -gx
    ny = -gy
    nz = np.ones_like(nx)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    out = np.empty((h, w, 4), dtype=np.float32)
    out[:, :, 0] = np.clip(nx * 0.5 + 0.5, 0.0, 1.0)
    out[:, :, 1] = np.clip(ny * 0.5 + 0.5, 0.0, 1.0)
    out[:, :, 2] = np.clip(nz * 0.5 + 0.5, 0.0, 1.0)
    out[:, :, 3] = 1.0

    out_img = bpy.data.images.new("__NormalOut", width=w, height=h, alpha=False)
    out_img.colorspace_settings.name = 'Non-Color'
    out_img.pixels.foreach_set(out.ravel())
    out_img.filepath_raw = normal_path
    out_img.file_format = 'PNG'
    scene = bpy.context.scene
    prev_cm = scene.view_settings.view_transform
    scene.view_settings.view_transform = 'Raw'
    out_img.save()
    scene.view_settings.view_transform = prev_cm
    bpy.data.images.remove(out_img)
    print(f"[NormalGen] Generated {normal_path} ({w}x{h})")


def main():
    scenes_dir = r"z:\code\ybw\assets\2d\scenes"
    for name in ["kitchen", "hall", "yard"]:
        alb = os.path.join(scenes_dir, f"{name}_albedo.png")
        nrm = os.path.join(scenes_dir, f"{name}_normal.png")
        if os.path.exists(alb):
            height_to_normal(alb, nrm)
        else:
            print(f"[NormalGen] Skip missing {alb}")


if __name__ == "__main__":
    main()
