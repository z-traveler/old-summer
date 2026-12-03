"""
从用户生成的即梦室外村庄大地图 (village_map_src.png) 中提取 3 个前景植物遮罩：
1. canopy_grandma_tree.png: 奶奶家禾场左下角枣树冠
2. canopy_neighbor_tree.png: 左邻居家禾场左下角枣树冠
3. canopy_banana_plant.png: 左邻居家禾场右侧高大芭蕉/阔叶丛
使玩家走到树冠/植物后方时能够产生星露谷式的真实遮挡与半透效果。
"""
import os
from collections import deque
import numpy as np
import bpy

SRC_PNG = r"C:\Users\Rsrnl\.gemini\antigravity\brain\3fb10656-6db8-4d5a-bf1a-906dbba10f00\scratch\bench_png\village_map_src.png"
OUT_DIR = r"z:\code\ybw\assets\2d\maps"

TARGETS = [
    {
        "name": "canopy_grandma_tree.png",
        "u0": 0.274, "u1": 0.352,
        "v0": 0.335, "v1": 0.438,
        "cx": 0.52, "cy": 0.48,
        "rx": 0.44, "ry": 0.42,
        "min_comp": 40,
    },
    {
        "name": "canopy_neighbor_tree.png",
        "u0": 0.020, "u1": 0.100,
        "v0": 0.330, "v1": 0.445,
        "cx": 0.50, "cy": 0.48,
        "rx": 0.46, "ry": 0.44,
        "min_comp": 40,
    },
    {
        "name": "canopy_banana_plant.png",
        "u0": 0.178, "u1": 0.252,
        "v0": 0.280, "v1": 0.425,
        "cx": 0.50, "cy": 0.48,
        "rx": 0.45, "ry": 0.46,
        "min_comp": 40,
    },
]


def box_blur_2d(arr, radius):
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


def extract_one(arr, w, h, spec):
    x0, x1 = int(spec["u0"] * w), int(spec["u1"] * w)
    # Blender rows are bottom-up: row = h - 1 - int(v * h)
    r_top = h - 1 - int(spec["v0"] * h)
    r_bot = h - 1 - int(spec["v1"] * h)
    r0, r1 = min(r_bot, r_top), max(r_bot, r_top)

    crop = arr[r0:r1, x0:x1, :].copy()
    ch, cw, _ = crop.shape
    rgb = crop[:, :, :3]
    r_ch, g_ch, b_ch = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    ys, xs = np.mgrid[0:ch, 0:cw]
    # Blender image buffer rows are bottom-to-top, so y=0 is bottom (v1) and y=ch-1 is top (v0).
    # v_topdown=0 at top of visual crop, 1 at bottom of visual crop:
    v_topdown = 1.0 - (ys.astype(np.float32) / float(max(ch - 1, 1)))
    u_crop = xs.astype(np.float32) / float(max(cw - 1, 1))
    d2 = ((u_crop - spec["cx"]) / spec["rx"]) ** 2 + ((v_topdown - spec["cy"]) / spec["ry"]) ** 2
    in_ellipse = d2 <= 1.0

    # Foliage filter: green/yellow-green sunlit leaves & olive shaded leaves,
    # excluding warm ochre/sandy ground and neutral/cool bluish stone shadows.
    not_sandy = ~(r_ch > g_ch * 1.15)
    not_pale_stone = ~((r_ch > 0.68) & (g_ch > 0.65) & (b_ch > 0.55) & (np.abs(r_ch - g_ch) < 0.12))
    not_blue_shadow = (g_ch > b_ch * 1.24)
    is_leaf = in_ellipse & not_sandy & not_pale_stone & not_blue_shadow & (
        ((g_ch >= r_ch * 0.84) & (g_ch > b_ch * 1.24)) |
        ((g_ch > b_ch * 1.28) & (r_ch < 0.54) & (b_ch < 0.34))
    )

    comp = np.zeros((ch, cw), dtype=np.int32)
    keep_mask = np.zeros((ch, cw), dtype=np.float32)
    cur = 0
    total_leaf_px = 0
    for sy in range(ch):
        for sx in range(cw):
            if is_leaf[sy, sx] and comp[sy, sx] == 0:
                cur += 1
                q = deque([(sy, sx)])
                comp[sy, sx] = cur
                coords = []
                while q:
                    ry, rx = q.popleft()
                    coords.append((ry, rx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = ry + dy, rx + dx
                        if 0 <= ny < ch and 0 <= nx < cw and is_leaf[ny, nx] and comp[ny, nx] == 0:
                            comp[ny, nx] = cur
                            q.append((ny, nx))
                if len(coords) >= spec["min_comp"]:
                    total_leaf_px += len(coords)
                    for ry, rx in coords:
                        keep_mask[ry, rx] = 1.0

    # Soft elliptical boundary falloff near outer edge of crop
    edge_falloff = np.clip(1.25 - np.sqrt(np.maximum(d2, 0.0)), 0.0, 1.0)
    alpha = box_blur_2d(keep_mask, 1).astype(np.float32)
    alpha = np.where(keep_mask > 0.5, np.maximum(alpha, 0.94), alpha * 0.55)
    alpha = alpha * edge_falloff
    alpha = np.where(alpha > 0.08, alpha, 0.0)

    out = np.zeros((ch, cw, 4), dtype=np.float32)
    out[:, :, :3] = rgb
    out[:, :, 3] = alpha

    out_path = os.path.join(OUT_DIR, spec["name"])
    os.makedirs(OUT_DIR, exist_ok=True)
    out_img = bpy.data.images.new("__CanopyOut", width=cw, height=ch, alpha=True)
    out_img.pixels.foreach_set(out.ravel())
    out_img.filepath_raw = out_path
    out_img.file_format = 'PNG'
    scene = bpy.context.scene
    prev_cm = scene.view_settings.view_transform
    scene.view_settings.view_transform = 'Standard'
    out_img.save()
    scene.view_settings.view_transform = prev_cm
    bpy.data.images.remove(out_img)
    print(f"[Occluder] Saved {out_path} ({cw}x{ch}, leaf_px={total_leaf_px})")


def main():
    img = bpy.data.images.load(SRC_PNG, check_existing=False)
    w, h = img.size[0], img.size[1]
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)

    for spec in TARGETS:
        extract_one(arr, w, h, spec)


if __name__ == "__main__":
    main()
