class_name BrushArtFactory
extends RefCounted

## 程序化生成带毛笔墨线感与轻宣纸噪点的白模贴图，便于在正式出图前验证 2.5D 纸片视觉。

static func create_character_texture(body_color: Color, head_color: Color, accent_color: Color, height_px: int = 128) -> ImageTexture:
	var w := int(height_px * 0.65)
	var h := height_px
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))

	var ink := Color(0.14, 0.11, 0.09, 1.0)
	var cx := float(w) * 0.5

	# 头部圆
	var head_r := float(w) * 0.25
	var head_cy := float(h) * 0.24
	_draw_brush_circle(img, Vector2(cx, head_cy), head_r, head_color, ink, 3.0)

	# 头发/发髻点缀
	_draw_brush_ellipse(img, Vector2(cx, head_cy - head_r * 0.55), head_r * 0.95, head_r * 0.48, accent_color, ink, 2.0)

	# 身体梯形（略带手绘弧度）
	for y in range(int(h * 0.40), int(h * 0.84)):
		var t := float(y - h * 0.40) / float(h * 0.44)
		var half_w := lerpf(float(w) * 0.22, float(w) * 0.34, t)
		for x in range(int(cx - half_w - 3), int(cx + half_w + 4)):
			if x < 0 or x >= w:
				continue
			var dist := absf(float(x) - cx)
			var wobble := sin(float(y) * 0.28 + float(x) * 0.11) * 1.1
			if dist <= half_w + wobble:
				var col := body_color
				if dist > half_w - 2.6 + wobble or y < int(h * 0.43) or y > int(h * 0.81):
					col = ink
				else:
					col = _apply_paper_grain(col, x, y)
				img.set_pixel(x, y, col)

	# 两条简笔小腿
	for leg_sign: float in [-1.0, 1.0]:
		var lx: float = cx + leg_sign * float(w) * 0.13
		for y in range(int(h * 0.82), int(h * 0.96)):
			for dx in range(-4, 5):
				var px := int(lx) + dx
				if px >= 0 and px < w:
					var c := ink if abs(dx) >= 3 or y >= int(h * 0.94) else head_color.darkened(0.15)
					img.set_pixel(px, y, c)

	return ImageTexture.create_from_image(img)


static func create_prop_texture(w: int, h: int, fill_color: Color, top_color: Color, shape: String = "box") -> ImageTexture:
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var ink := Color(0.15, 0.11, 0.08, 1.0)

	match shape:
		"tree":
			# 树干
			for y in range(int(h * 0.45), h - 2):
				var half_w := lerpf(float(w) * 0.07, float(w) * 0.11, float(y - h * 0.45) / float(h * 0.55))
				for x in range(int(w * 0.5 - half_w), int(w * 0.5 + half_w)):
					if x >= 0 and x < w:
						var is_edge := absf(float(x) - w * 0.5) > half_w - 2.5
						img.set_pixel(x, y, ink if is_edge else _apply_paper_grain(fill_color, x, y))
			# 树冠（毛笔团块）
			_draw_brush_circle(img, Vector2(w * 0.5, h * 0.34), float(w) * 0.34, top_color, ink, 3.0)
			_draw_brush_circle(img, Vector2(w * 0.32, h * 0.42), float(w) * 0.22, top_color.darkened(0.08), ink, 2.5)
			_draw_brush_circle(img, Vector2(w * 0.68, h * 0.40), float(w) * 0.23, top_color.lightened(0.06), ink, 2.5)
			# 青柚子点缀
			var pomelo := Color(0.68, 0.78, 0.28, 1.0)
			_draw_brush_circle(img, Vector2(w * 0.38, h * 0.40), 7.0, pomelo, ink, 1.5)
			_draw_brush_circle(img, Vector2(w * 0.60, h * 0.32), 7.0, pomelo, ink, 1.5)
			_draw_brush_circle(img, Vector2(w * 0.52, h * 0.47), 6.0, pomelo, ink, 1.5)
		"rice":
			# 几株弯垂的稻穗纸片
			for i in range(5):
				var base_x := float(w) * (0.2 + float(i) * 0.15)
				var bend := (float(i) - 2.0) * 6.0
				for y in range(int(h * 0.15), h - 2):
					var t := 1.0 - float(y - h * 0.15) / float(h * 0.85)
					var sx := base_x + bend * t * t + sin(t * 4.0 + float(i)) * 2.0
					var thick := 2 if t < 0.7 else 3
					for dx in range(-thick, thick + 1):
						var px := int(sx) + dx
						if px >= 0 and px < w:
							var col := top_color if t > 0.68 else fill_color
							if abs(dx) == thick:
								col = col.darkened(0.45)
							img.set_pixel(px, y, _apply_paper_grain(col, px, y))
		"basket":
			# 竹筐 + 艳红鞭炮堆
			_draw_brush_ellipse(img, Vector2(w * 0.5, h * 0.38), float(w) * 0.34, float(h) * 0.22, top_color, ink, 2.5)
			for y in range(int(h * 0.42), h - 4):
				var t := float(y - h * 0.42) / float(h * 0.54)
				var half_w := lerpf(float(w) * 0.38, float(w) * 0.28, t)
				for x in range(int(w * 0.5 - half_w), int(w * 0.5 + half_w)):
					if x >= 0 and x < w:
						var edge := absf(float(x) - w * 0.5) > half_w - 2.5 or y > h - 7
						var weave := ((x / 6) + (y / 5)) % 2 == 0
						var c := fill_color if weave else fill_color.darkened(0.12)
						img.set_pixel(x, y, ink if edge else _apply_paper_grain(c, x, y))
		"chicken":
			_draw_brush_ellipse(img, Vector2(w * 0.52, h * 0.62), float(w) * 0.28, float(h) * 0.20, fill_color, ink, 2.2)
			_draw_brush_circle(img, Vector2(w * 0.30, h * 0.42), float(w) * 0.14, fill_color, ink, 2.0)
			_draw_brush_circle(img, Vector2(w * 0.28, h * 0.28), 5.0, top_color, ink, 1.2)
		_:
			# 手绘木家具/箱体
			var pad := 6
			for y in range(pad, h - pad):
				for x in range(pad, w - pad):
					var wob := int(sin(float(y) * 0.22) * 1.2)
					var is_border := x < pad + 3 + wob or x > w - pad - 4 + wob or y < pad + 3 or y > h - pad - 4
					var base := top_color if y < int(h * 0.34) else fill_color
					img.set_pixel(x, y, ink if is_border else _apply_paper_grain(base, x, y))

	return ImageTexture.create_from_image(img)


static func _draw_brush_circle(img: Image, center: Vector2, radius: float, fill: Color, ink: Color, border: float) -> void:
	var w := img.get_width()
	var h := img.get_height()
	for y in range(maxi(0, int(center.y - radius - 4)), mini(h, int(center.y + radius + 5))):
		for x in range(maxi(0, int(center.x - radius - 4)), mini(w, int(center.x + radius + 5))):
			var d := Vector2(x, y).distance_to(center)
			var wob := sin(float(x) * 0.35 + float(y) * 0.25) * 1.0
			if d <= radius + wob:
				if d >= radius - border + wob:
					img.set_pixel(x, y, ink)
				else:
					img.set_pixel(x, y, _apply_paper_grain(fill, x, y))


static func _draw_brush_ellipse(img: Image, center: Vector2, rx: float, ry: float, fill: Color, ink: Color, border: float) -> void:
	var w := img.get_width()
	var h := img.get_height()
	for y in range(maxi(0, int(center.y - ry - 4)), mini(h, int(center.y + ry + 5))):
		for x in range(maxi(0, int(center.x - rx - 4)), mini(w, int(center.x + rx + 5))):
			var nx := (float(x) - center.x) / maxf(rx, 1.0)
			var ny := (float(y) - center.y) / maxf(ry, 1.0)
			var d := sqrt(nx * nx + ny * ny)
			if d <= 1.0:
				var border_ratio := 1.0 - (border / maxf(minf(rx, ry), 2.0))
				img.set_pixel(x, y, ink if d >= border_ratio else _apply_paper_grain(fill, x, y))


static func _apply_paper_grain(col: Color, x: int, y: int) -> Color:
	var hash_v: float = sin(float(x) * 12.9898 + float(y) * 78.233) * 43758.5453
	var grain: float = (hash_v - floorf(hash_v) - 0.5) * 0.08
	return Color(
		clampf(col.r + grain, 0.0, 1.0),
		clampf(col.g + grain, 0.0, 1.0),
		clampf(col.b + grain, 0.0, 1.0),
		col.a
	)
