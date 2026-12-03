"""
本地生成方案 6+7 对齐 2D 美术资产（无外部网络依赖，Blender Python + NumPy 运行）：
  1. assets/2d/map/map_color.png — 基于 map_sketch.png 1:1 像素对齐的明快夏日水粉着色版
  2. assets/2d/scenes/hall_albedo.png / kitchen_albedo.png / yard_albedo.png — 清洗原母版静态女孩与水印并适配 2D 实时打光
  3. assets/2d/characters/grandma_idle_albedo.png / grandma_idle_normal.png — 从奶奶厚涂正面立绘去背并生成切线法线图
"""
import os
import math
from collections import deque
import numpy as np
import bpy


SCRATCH_BENCH = r"C:\Users\Rsrnl\.gemini\antigravity\brain\3fb10656-6db8-4d5a-bf1a-906dbba10f00\scratch\bench_png"
MAP_SKETCH = r"z:\code\ybw\assets\2d\map\map_sketch.png"
MAP_COLOR = r"z:\code\ybw\assets\2d\map\map_color.png"
SCENES_DIR = r"z:\code\ybw\assets\2d\scenes"
CHARS_DIR = r"z:\code\ybw\assets\2d\characters"
GRANDMA_SRC = r"z:\code\ybw\assets\references\turnarounds\grandma_front.png"


def load_image_np(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size[0], img.size[1]
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    return arr, w, h


def save_image_np(arr, path, alpha=False, is_raw=False):
    h, w, _ = arr.shape
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img = bpy.data.images.new("__OutImg", width=w, height=h, alpha=alpha)
    if is_raw:
        img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.clip(arr, 0.0, 1.0).ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    scene = bpy.context.scene
    prev_cm = scene.view_settings.view_transform
    scene.view_settings.view_transform = 'Raw' if is_raw else 'Standard'
    img.save()
    scene.view_settings.view_transform = prev_cm
    bpy.data.images.remove(img)
    print(f"[Assets] Saved {path} ({w}x{h})")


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


def build_map_color():
    """以 map_sketch.png 为底做 1:1 像素对齐夏日明快水粉上色（确保放大镜内外建筑物丝滑重合）"""
    arr, w, h = load_image_np(MAP_SKETCH)
    rgb = arr[:, :, :3].copy()

    # uv: u ∈ [0,1] left->right, v ∈ [0,1] top->bottom (Blender row 0 is bottom -> flip v)
    ys, xs = np.mgrid[0:h, 0:w]
    u = xs.astype(np.float32) / float(w - 1)
    v = 1.0 - (ys.astype(np.float32) / float(h - 1))

    # 归一化亮度提取墨线强度与纸面质感
    lum = np.clip(0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2], 0.0, 1.0)
    # 纸张底色内页区域 (大致位于木桌边缘内)
    in_book = ((u > 0.055) & (u < 0.945) & (v > 0.075) & (v < 0.915)).astype(np.float32)
    in_book = box_blur_2d(in_book, 8).astype(np.float32)

    # 基础明快夏日底色层（默认暖绿乡野）
    wash = np.zeros((h, w, 3), dtype=np.float32)
    wash[:, :, 0] = 0.72
    wash[:, :, 1] = 0.84
    wash[:, :, 2] = 0.52

    def paint_ellipse(cu, cv, ru, rv, color, blur_r=18, strength=1.0):
        nonlocal wash
        d2 = ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2
        m = np.clip(1.0 - d2, 0.0, 1.0)
        m = box_blur_2d(m, blur_r).astype(np.float32) * strength
        for c in range(3):
            wash[:, :, c] = wash[:, :, c] * (1.0 - m) + color[c] * m

    def paint_band(mask_bool, color, blur_r=14, strength=1.0):
        nonlocal wash
        m = box_blur_2d(mask_bool.astype(np.float32), blur_r).astype(np.float32) * strength
        for c in range(3):
            wash[:, :, c] = wash[:, :, c] * (1.0 - m) + color[c] * m

    # 左上柚子树与菜园葱郁翠绿
    paint_ellipse(0.20, 0.21, 0.13, 0.14, (0.42, 0.76, 0.34), blur_r=16, strength=0.95)
    # 树上青黄小柚子点缀与鸡舍暖木屋顶
    paint_ellipse(0.14, 0.26, 0.045, 0.045, (0.86, 0.62, 0.34), blur_r=8, strength=0.88)

    # 老屋堂屋与厨房（青瓦蓝灰带暖晒谷沃场）
    paint_ellipse(0.32, 0.37, 0.14, 0.12, (0.56, 0.64, 0.74), blur_r=10, strength=0.88)
    # 门前沃场金黄晒谷阳光地
    paint_ellipse(0.34, 0.46, 0.09, 0.06, (0.97, 0.83, 0.44), blur_r=10, strength=0.94)

    # 中间斜穿的乡道（暖金尘土路）
    road_center = 0.51 + (1.0 - v) * 0.20

    # 左下梯田绿油油水田（顺着斜乡道左侧自然铺满，不再垂直硬截断）
    paint_band((u < road_center - 0.015) & (v > 0.48), (0.46, 0.80, 0.38), blur_r=14, strength=0.92)
    # 水田中心清亮水塘（青蓝倒影）
    paint_ellipse(0.30, 0.75, 0.085, 0.068, (0.34, 0.76, 0.84), blur_r=8, strength=0.98)

    # 右侧合口镇集市热热闹闹的暖砖红+红蓝蓬布+阳光土街
    paint_band((u > road_center + 0.015) & (u < 0.82), (0.92, 0.77, 0.56), blur_r=14, strength=0.90)
    paint_ellipse(0.67, 0.35, 0.10, 0.18, (0.84, 0.52, 0.42), blur_r=14, strength=0.65)
    paint_ellipse(0.71, 0.66, 0.09, 0.16, (0.64, 0.68, 0.82), blur_r=12, strength=0.68)

    paint_band(np.abs(u - road_center) < 0.025, (0.90, 0.75, 0.50), blur_r=8, strength=0.95)

    # 最右侧大河与渡船木码头（夏日透亮水蓝）
    paint_band(u > 0.81, (0.36, 0.75, 0.90), blur_r=10, strength=0.96)
    paint_ellipse(0.86, 0.60, 0.055, 0.045, (0.82, 0.60, 0.34), blur_r=6, strength=0.82)

    # 用略抬高的纸面亮度与墨线（把纯灰纸变成高亮度高饱和水粉，墨线转为温润深茶色）
    ink = np.clip((lum - 0.16) / 0.72, 0.0, 1.0)
    # 轻微水彩肌理提亮，保留手绘笔触感
    lit_tex = (0.32 + 0.68 * ink)[:, :, None]
    colored_book = wash * lit_tex
    # 高亮纸面再提暖阳光辉
    sun_boost = np.clip((ink - 0.70) / 0.30, 0.0, 1.0)[:, :, None]
    colored_book = np.clip(colored_book + sun_boost * np.array([0.08, 0.07, 0.03], dtype=np.float32), 0.0, 1.0)

    # 木桌外框也稍微转暖（体现放大镜下阳光照到桌沿的感觉）
    desk_warm = np.clip(rgb * np.array([1.14, 1.06, 0.94], dtype=np.float32), 0.0, 1.0)
    out_rgb = desk_warm * (1.0 - in_book[:, :, None]) + colored_book * in_book[:, :, None]

    out = np.ones((h, w, 4), dtype=np.float32)
    out[:, :, :3] = out_rgb
    save_image_np(out, MAP_COLOR, alpha=False, is_raw=False)


def patch_rect_horiz(rgb, w, h, u0, u1, v0, v1, seed=42, brighten_only=False):
    """用左右邻域行内插值 + 匹配噪点无痕抹除静态小人/水印，完整保留横向背景结构"""
    x0 = max(2, int(u0 * w))
    x1 = min(w, int(u1 * w))
    # v0, v1 in top-down [0..1] -> Blender bottom-up rows
    row_top = min(h - 1, max(0, h - 1 - int(v0 * h)))
    row_bot = min(h - 1, max(0, h - 1 - int(v1 * h)))
    r0 = min(row_bot, row_top)
    r1 = max(row_bot, row_top)

    rng = np.random.default_rng(seed)
    span = max(1, x1 - x0)
    margin = max(8, int(span * 0.28))

    has_left = x0 >= 4
    has_right = x1 <= w - 4
    left_band = rgb[r0:r1 + 1, max(0, x0 - margin):x0, :] if has_left else rgb[r0:r1 + 1, x1:min(w, x1 + margin), :]
    right_band = rgb[r0:r1 + 1, x1:min(w, x1 + margin), :] if has_right else left_band
    left_col = np.mean(left_band, axis=1, keepdims=True)
    right_col = np.mean(right_band, axis=1, keepdims=True)

    # 从邻域中估算当地高频笔触纹理标准差
    noise_std = np.clip(np.std(left_band, axis=1, keepdims=True) * 0.45, 0.005, 0.025)

    t = np.linspace(0.0, 1.0, span, dtype=np.float32)[None, :, None]
    fill = left_col * (1.0 - t) + right_col * t
    grain = rng.normal(0.0, 1.0, size=fill.shape).astype(np.float32) * noise_std
    # 让竖向稍微平滑一点避免出现横纹条
    for c in range(3):
        fill[:, :, c] = box_blur_2d(fill[:, :, c] + grain[:, :, c], 2).astype(np.float32)

    # 椭圆形柔和羽化遮罩（靠近图像外边界一侧不羽化，直达边缘抹干净）
    yy = np.linspace(-1.0, 1.0, r1 - r0 + 1, dtype=np.float32)[:, None, None]
    xx = np.linspace(-1.0, 1.0, span, dtype=np.float32)[None, :, None]
    fx_left = np.clip((1.0 + xx) / 0.22, 0.0, 1.0) if has_left else np.ones_like(xx)
    fx_right = np.clip((1.0 - xx) / 0.22, 0.0, 1.0) if has_right else np.ones_like(xx)
    fy_bot = np.clip((1.0 + yy) / 0.16, 0.0, 1.0) if r0 > 2 else np.ones_like(yy)
    fy_top = np.clip((1.0 - yy) / 0.16, 0.0, 1.0) if r1 < h - 3 else np.ones_like(yy)
    mask = np.minimum(fx_left, fx_right) * np.minimum(fy_bot, fy_top)

    orig = rgb[r0:r1 + 1, x0:x1, :]
    if brighten_only:
        # 用于地板投射人影：按局部色温柔和提亮阴影同时完整保留原图高频石缝/刷痕纹理！
        high_freq = orig - np.stack([box_blur_2d(orig[:, :, c], 5).astype(np.float32) for c in range(3)], axis=2)
        orig_l = np.mean(orig, axis=2, keepdims=True)
        fill_l = np.mean(fill, axis=2, keepdims=True)
        boost = np.clip((fill_l - orig_l) * 0.78, 0.0, 0.42)
        reconstructed = np.clip(orig + fill * boost + high_freq * 0.35, 0.0, 1.0)
        rgb[r0:r1 + 1, x0:x1, :] = orig * (1.0 - mask) + reconstructed * mask
    else:
        # 复原紧邻左右两侧真实笔触噪点，消除光滑条带感
        src_tex_x0 = max(0, x0 - span)
        src_slice = rgb[r0:r1 + 1, src_tex_x0:src_tex_x0 + span, :]
        if src_slice.shape[1] == span:
            hf = src_slice - np.stack([box_blur_2d(src_slice[:, :, c], 4).astype(np.float32) for c in range(3)], axis=2)
            fill = np.clip(fill + hf * 0.55, 0.0, 1.0)
        rgb[r0:r1 + 1, x0:x1, :] = orig * (1.0 - mask) + fill * mask


def process_benchmark_scenes():
    # 1. Hall (media_1796176506577_932a316b)
    hall, w, h = load_image_np(os.path.join(SCRATCH_BENCH, "hall_raw.png"))
    hrgb = hall[:, :, :3].copy()
    patch_rect_horiz(hrgb, w, h, 0.512, 0.594, 0.495, 0.794, seed=11)
    patch_rect_horiz(hrgb, w, h, 0.448, 0.580, 0.786, 0.870, seed=12, brighten_only=True)
    patch_rect_horiz(hrgb, w, h, 0.758, 1.000, 0.855, 1.000, seed=13)
    hrgb = np.clip(hrgb * 0.92 + 0.035, 0.0, 1.0)
    hall[:, :, :3] = hrgb
    save_image_np(hall, os.path.join(SCENES_DIR, "hall_albedo.png"), alpha=False)

    # 2. Kitchen (media_1796180556115_83c0fe22)
    kit, w, h = load_image_np(os.path.join(SCRATCH_BENCH, "kitchen_raw.png"))
    krgb = kit[:, :, :3].copy()
    patch_rect_horiz(krgb, w, h, 0.502, 0.570, 0.520, 0.838, seed=21)
    patch_rect_horiz(krgb, w, h, 0.525, 0.665, 0.785, 0.860, seed=22, brighten_only=True)
    krgb = np.clip(krgb * 0.90 + 0.04, 0.0, 1.0)
    kit[:, :, :3] = krgb
    save_image_np(kit, os.path.join(SCENES_DIR, "kitchen_albedo.png"), alpha=False)

    # 3. Yard (media_1796183632606_912c9ec0)
    yard, w, h = load_image_np(os.path.join(SCRATCH_BENCH, "yard_raw.png"))
    yrgb = yard[:, :, :3].copy()
    patch_rect_horiz(yrgb, w, h, 0.410, 0.472, 0.680, 0.935, seed=31)
    patch_rect_horiz(yrgb, w, h, 0.330, 0.445, 0.880, 0.955, seed=32, brighten_only=True)
    yrgb = np.clip(yrgb * 0.94 + 0.03, 0.0, 1.0)
    yard[:, :, :3] = yrgb
    save_image_np(yard, os.path.join(SCENES_DIR, "yard_albedo.png"), alpha=False)


def build_grandma_2d_sprite():
    """从厚涂正面立绘 grandma_front.png 抠取透明人物并生成对应 256x256 切线法线图"""
    arr, w, h = load_image_np(GRANDMA_SRC)
    rgb = arr[:, :, :3].copy()

    # 从四边边缘泛洪抠出均匀浅暖灰摄影棚背景
    bg_sample = np.mean(
        np.concatenate([rgb[0, :12, :], rgb[-1, :12, :], rgb[:12, 0, :], rgb[:12, -1, :]], axis=0),
        axis=0
    )
    diff = np.linalg.norm(rgb - bg_sample[None, None, :], axis=2)
    is_bg_cand = diff < 0.145
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = 1.0 - box_blur_2d(visited.astype(np.float32), 1).astype(np.float32)
    alpha = np.where(visited, np.clip(alpha, 0.0, 0.4), 1.0)

    # 仅保留最大连通前景块（奶奶主体），彻底清除孤立灰背景噪点斑块
    fg = alpha > 0.5
    comp_id = np.zeros((h, w), dtype=np.int32)
    cur_id = 0
    best_id = 0
    best_cnt = 0
    for sy in range(h):
        for sx in range(w):
            if fg[sy, sx] and comp_id[sy, sx] == 0:
                cur_id += 1
                cq = deque([(sy, sx)])
                comp_id[sy, sx] = cur_id
                cnt = 0
                while cq:
                    ry, rx = cq.popleft()
                    cnt += 1
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = ry + dy, rx + dx
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and comp_id[ny, nx] == 0:
                            comp_id[ny, nx] = cur_id
                            cq.append((ny, nx))
                if cnt > best_cnt:
                    best_cnt = cnt
                    best_id = cur_id
    keep_fg = box_blur_2d((comp_id == best_id).astype(np.float32), 1).astype(np.float32)
    alpha = alpha * keep_fg
    alpha = np.where(comp_id == best_id, np.maximum(alpha, 0.95), alpha * 0.35)
    alpha = np.where(keep_fg > 0.05, alpha, 0.0)

    # 裁剪有效人物包围盒并等比放入 256x256 画布（居中，脚底留在 y≈236）
    ys, xs = np.where(alpha > 0.5)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    crop_rgba = np.zeros((y1 - y0 + 1, x1 - x0 + 1, 4), dtype=np.float32)
    crop_rgba[:, :, :3] = rgb[y0:y1 + 1, x0:x1 + 1, :]
    crop_rgba[:, :, 3] = alpha[y0:y1 + 1, x0:x1 + 1]

    # 用 Blender 图像对象缩放后贴入 256x256
    ch, cw, _ = crop_rgba.shape
    target_h = 218
    target_w = max(1, int(round(cw * target_h / float(ch))))
    tmp_img = bpy.data.images.new("__GMCrop", width=cw, height=ch, alpha=True)
    tmp_img.pixels.foreach_set(crop_rgba.ravel())
    tmp_img.scale(target_w, target_h)
    scaled = np.array(tmp_img.pixels[:], dtype=np.float32).reshape((target_h, target_w, 4))
    bpy.data.images.remove(tmp_img)

    out_alb = np.zeros((256, 256, 4), dtype=np.float32)
    ox = max(0, (256 - target_w) // 2)
    oy = 20  # Blender bottom-up: y=20 leaves ~20px margin under feet
    ex = min(256, ox + target_w)
    ey = min(256, oy + target_h)
    out_alb[oy:ey, ox:ex, :] = scaled[:ey - oy, :ex - ox, :]
    save_image_np(out_alb, os.path.join(CHARS_DIR, "grandma_idle_albedo.png"), alpha=True, is_raw=False)

    # 为奶奶立绘生成带柱状体积感 + 五官褶皱的切线法线图
    lum = (0.299 * out_alb[:, :, 0] + 0.587 * out_alb[:, :, 1] + 0.114 * out_alb[:, :, 2]).astype(np.float64)
    p = np.pad(lum, ((1, 1), (1, 1)), mode='edge')
    dx = ((p[0:-2, 2:] + 2 * p[1:-1, 2:] + p[2:, 2:]) - (p[0:-2, 0:-2] + 2 * p[1:-1, 0:-2] + p[2:, 0:-2])) * 0.25
    dy = ((p[2:, 0:-2] + 2 * p[2:, 1:-1] + p[2:, 2:]) - (p[0:-2, 0:-2] + 2 * p[0:-2, 1:-1] + p[0:-2, 2:])) * 0.25

    # 加上柔和柱形轮廓法线 (左右半身稍微朝外偏转)
    _, xgrid = np.mgrid[0:256, 0:256]
    cyl_x = np.clip((xgrid.astype(np.float64) - 128.0) / float(max(target_w * 0.5, 24.0)), -0.75, 0.75) * 0.45
    nx = np.where(out_alb[:, :, 3] > 0.25, cyl_x - dx * 2.2, 0.0)
    ny = np.where(out_alb[:, :, 3] > 0.25, -dy * 2.2 + 0.08, 0.0)
    nz = np.ones_like(nx)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nx *= inv_l
    ny *= inv_l
    nz *= inv_l

    out_nrm = np.ones((256, 256, 4), dtype=np.float32)
    out_nrm[:, :, 0] = np.clip(nx * 0.5 + 0.5, 0.0, 1.0)
    out_nrm[:, :, 1] = np.clip(ny * 0.5 + 0.5, 0.0, 1.0)
    out_nrm[:, :, 2] = np.clip(nz * 0.5 + 0.5, 0.0, 1.0)
    save_image_np(out_nrm, os.path.join(CHARS_DIR, "grandma_idle_normal.png"), alpha=False, is_raw=True)


def main():
    build_map_color()
    process_benchmark_scenes()
    build_grandma_2d_sprite()


if __name__ == "__main__":
    main()
