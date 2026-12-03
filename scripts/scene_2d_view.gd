class_name Scene2DView
extends Node2D

signal request_open_map
signal interact_requested(item: Dictionary)

var _state: GameState
var _scene_id: String = "hall"
var _scene_cfg: Dictionary = {}

var _bg_sprite: Sprite2D
var _canvas_mod: CanvasModulate
var _sun_dir_light: DirectionalLight2D
var _door_light: PointLight2D
var _skylight_light: PointLight2D
var _stove_light: PointLight2D
var _flashlight: PointLight2D

var _skylight_beam: Polygon2D
var _cupboard_glint: Node2D
var _rain_layer: Node2D
var _rain_lines: Array[Line2D] = []
var _dust_pts: Array[Sprite2D] = []

var _girl_root: Node2D
var _girl_sprite: Sprite2D
var _girl_shadow: Sprite2D
var _grandma_root: Node2D
var _grandma_sprite: Sprite2D
var _grandma_shadow: Sprite2D

var _portal_nodes: Node2D
var _hint_chip: PanelContainer
var _hint_label: Label
var _portal_chip: PanelContainer
var _portal_label: Label

var _player_pos: Vector2 = Vector2(565, 610)
var _walk_target: Vector2 = Vector2.ZERO
var _has_walk_target: bool = false
var _facing: String = "front" # "front" | "side" | "back"
var _facing_left: bool = false
var _is_walking: bool = false
var _anim_timer: float = 0.0
var _time_acc: float = 0.0
var _lightning_flash: float = 0.0
var _portal_cooldown: float = 0.0
var _pointer_pos: Vector2 = Vector2(640, 420)
var _near_interactable: Dictionary = {}
var _near_portal: Dictionary = {}

var _tex_radial_soft: Texture2D
var _tex_shadow_soft: Texture2D
var _tex_dot: Texture2D


func setup(state: GameState) -> void:
	_state = state
	_tex_radial_soft = _make_radial_tex(256, Color(1, 1, 1, 1), Color(1, 1, 1, 0.0), 0.72)
	_tex_shadow_soft = _make_radial_tex(128, Color(0.08, 0.11, 0.22, 0.56), Color(0.08, 0.11, 0.22, 0.0), 0.45)
	_tex_dot = _make_radial_tex(32, Color(1.0, 0.96, 0.78, 0.85), Color(1.0, 0.96, 0.78, 0.0), 0.35)

	_bg_sprite = Sprite2D.new()
	_bg_sprite.position = Vector2(640, 360)
	_bg_sprite.scale = Vector2(1.045, 1.045)
	_bg_sprite.z_index = -10
	add_child(_bg_sprite)

	_canvas_mod = CanvasModulate.new()
	_canvas_mod.color = Color.WHITE
	add_child(_canvas_mod)

	_sun_dir_light = DirectionalLight2D.new()
	_sun_dir_light.blend_mode = Light2D.BLEND_MODE_ADD
	_sun_dir_light.height = 0.55
	_sun_dir_light.energy = 0.35
	add_child(_sun_dir_light)

	_door_light = PointLight2D.new()
	_door_light.texture = _tex_radial_soft
	_door_light.blend_mode = Light2D.BLEND_MODE_ADD
	_door_light.height = 140.0
	_door_light.visible = false
	add_child(_door_light)

	_skylight_light = PointLight2D.new()
	_skylight_light.texture = _tex_radial_soft
	_skylight_light.blend_mode = Light2D.BLEND_MODE_ADD
	_skylight_light.height = 170.0
	_skylight_light.visible = false
	add_child(_skylight_light)

	_stove_light = PointLight2D.new()
	_stove_light.texture = _tex_radial_soft
	_stove_light.blend_mode = Light2D.BLEND_MODE_ADD
	_stove_light.height = 75.0
	_stove_light.visible = false
	add_child(_stove_light)

	_flashlight = PointLight2D.new()
	_flashlight.texture = _tex_radial_soft
	_flashlight.blend_mode = Light2D.BLEND_MODE_ADD
	_flashlight.height = 95.0
	_flashlight.texture_scale = 2.6
	_flashlight.energy = 1.65
	_flashlight.color = Color(1.0, 0.94, 0.76)
	_flashlight.visible = false
	add_child(_flashlight)

	# 厨房天窗立体散射光柱（加色淡彩柔光）
	_skylight_beam = Polygon2D.new()
	var beam_mat := CanvasItemMaterial.new()
	beam_mat.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_skylight_beam.material = beam_mat
	_skylight_beam.color = Color(1.0, 0.88, 0.56, 0.22)
	_skylight_beam.z_index = 4
	_skylight_beam.visible = false
	add_child(_skylight_beam)

	for i in range(14):
		var d := Sprite2D.new()
		d.texture = _tex_dot
		d.scale = Vector2(0.18, 0.18)
		d.modulate = Color(1.0, 0.94, 0.75, 0.55)
		d.z_index = 5
		d.visible = false
		add_child(d)
		_dust_pts.append(d)

	# 碗柜顶午后铁盒反光星芒
	_cupboard_glint = Node2D.new()
	_cupboard_glint.z_index = 6
	_cupboard_glint.visible = false
	var glow := Sprite2D.new()
	glow.texture = _tex_radial_soft
	glow.scale = Vector2(0.09, 0.09)
	glow.modulate = Color(1.0, 0.94, 0.62, 0.92)
	_cupboard_glint.add_child(glow)
	add_child(_cupboard_glint)

	# 奶奶（仅在堂屋显示，用厚涂人物 CanvasTexture 挂载法线实时受光）
	_grandma_root = Node2D.new()
	_grandma_root.z_index = 1
	_grandma_shadow = Sprite2D.new()
	_grandma_shadow.texture = _tex_shadow_soft
	_grandma_shadow.scale = Vector2(0.95, 0.30)
	_grandma_shadow.position = Vector2(0, 2)
	_grandma_root.add_child(_grandma_shadow)

	_grandma_sprite = Sprite2D.new()
	_grandma_sprite.texture = _make_canvas_tex(
		"res://assets/2d/characters/grandma_idle_albedo.png",
		"res://assets/2d/characters/grandma_idle_normal.png"
	)
	_grandma_sprite.offset = Vector2(0, -108)
	_grandma_root.add_child(_grandma_sprite)
	add_child(_grandma_root)

	# 主角女孩（Blender 4.3.2 渲染序列帧 Albedo + Camera-Space Normal）
	_girl_root = Node2D.new()
	_girl_root.z_index = 2
	_girl_shadow = Sprite2D.new()
	_girl_shadow.texture = _tex_shadow_soft
	_girl_shadow.scale = Vector2(0.84, 0.28)
	_girl_shadow.position = Vector2(0, 2)
	_girl_root.add_child(_girl_shadow)

	_girl_sprite = Sprite2D.new()
	_girl_sprite.texture = _make_canvas_tex(
		"res://assets/2d/characters/girl_albedo.png",
		"res://assets/2d/characters/girl_normal.png"
	)
	_girl_sprite.hframes = 8
	_girl_sprite.vframes = 6
	_girl_sprite.offset = Vector2(0, -103)
	_girl_root.add_child(_girl_sprite)
	add_child(_girl_root)

	_portal_nodes = Node2D.new()
	_portal_nodes.z_index = 7
	add_child(_portal_nodes)

	# 雷阵雨雨线层
	_rain_layer = Node2D.new()
	_rain_layer.z_index = 8
	_rain_layer.visible = false
	for i in range(42):
		var rl := Line2D.new()
		rl.width = 1.4
		rl.default_color = Color(0.78, 0.86, 0.96, 0.42)
		var rx: float = fmod(float(i * 97), 1320.0)
		var ry: float = fmod(float(i * 53), 720.0)
		rl.points = PackedVector2Array([Vector2(rx, ry), Vector2(rx - 14, ry + 34)])
		_rain_layer.add_child(rl)
		_rain_lines.append(rl)
	add_child(_rain_layer)

	# 靠近交互物时浮现的暖纸小标签
	_hint_chip = _make_paper_chip()
	_hint_chip.z_index = 15
	_hint_label = _hint_chip.get_meta("label_node") as Label
	_hint_chip.visible = false
	add_child(_hint_chip)

	_portal_chip = _make_paper_chip(Color(0.26, 0.20, 0.16, 0.84), Color(0.97, 0.93, 0.85))
	_portal_chip.z_index = 14
	_portal_label = _portal_chip.get_meta("label_node") as Label
	_portal_chip.visible = false
	add_child(_portal_chip)


func _make_paper_chip(bg_col: Color = Color(0.96, 0.91, 0.80, 0.94), txt_col: Color = Color(0.24, 0.17, 0.13)) -> PanelContainer:
	var pc := PanelContainer.new()
	pc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg_col
	sb.border_color = Color(0.42, 0.31, 0.23, 0.78)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(6)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 4
	sb.content_margin_bottom = 4
	pc.add_theme_stylebox_override("panel", sb)
	var lb := Label.new()
	lb.add_theme_color_override("font_color", txt_col)
	lb.add_theme_font_size_override("font_size", 14)
	pc.add_child(lb)
	pc.set_meta("label_node", lb)
	return pc


func _make_canvas_tex(albedo_path: String, normal_path: String) -> CanvasTexture:
	var ct := CanvasTexture.new()
	if ResourceLoader.exists(albedo_path):
		ct.diffuse_texture = load(albedo_path) as Texture2D
	if ResourceLoader.exists(normal_path):
		ct.normal_texture = load(normal_path) as Texture2D
	ct.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	return ct


func _make_radial_tex(sz: int, c_in: Color, c_out: Color, mid_stop: float) -> GradientTexture2D:
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, mid_stop, 1.0])
	var c_mid := c_in.lerp(c_out, 0.55)
	grad.colors = PackedColorArray([c_in, c_mid, c_out])
	var gt := GradientTexture2D.new()
	gt.width = sz
	gt.height = sz
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.5)
	gt.fill_to = Vector2(0.5, 0.0)
	gt.gradient = grad
	return gt


func enter_scene(scene_id: String, spawn_override: Vector2 = Vector2(-1, -1)) -> void:
	if _state == null:
		return
	var scenes_dict: Dictionary = _state.data.get("scenes", {})
	if not scenes_dict.has(scene_id):
		return
	_scene_id = scene_id
	_scene_cfg = scenes_dict[scene_id]
	_bg_sprite.texture = _make_canvas_tex(
		str(_scene_cfg.get("albedo", "")),
		str(_scene_cfg.get("normal", ""))
	)

	var sp_arr: Array = _scene_cfg.get("spawn", [640, 600])
	_player_pos = spawn_override if spawn_override.x >= 0.0 else Vector2(float(sp_arr[0]), float(sp_arr[1]))
	_has_walk_target = false
	_facing = "front"
	_facing_left = false
	_portal_cooldown = 0.55

	_grandma_root.visible = (_scene_id == "hall")
	if _scene_id == "hall":
		_grandma_root.position = Vector2(835, 602)
		_grandma_root.scale = Vector2(1.08, 1.08)

	_rebuild_portal_markers()
	_apply_perspective_and_sprite()
	_update_lighting(0.0)


func get_current_scene_id() -> String:
	return _scene_id


func get_current_scene_title() -> String:
	return str(_scene_cfg.get("title", _scene_id))


func set_demo_pose(player_pos: Vector2, facing: String, facing_left: bool, pointer_pos: Vector2) -> void:
	_player_pos = player_pos
	_facing = facing
	_facing_left = facing_left
	_is_walking = false
	_has_walk_target = false
	_pointer_pos = pointer_pos
	_apply_perspective_and_sprite()
	_update_lighting(0.016)


func _rebuild_portal_markers() -> void:
	for c in _portal_nodes.get_children():
		c.queue_free()
	var portals: Array = _scene_cfg.get("portals", [])
	for p_item in portals:
		var p: Dictionary = p_item
		var r_arr: Array = p.get("rect", [0, 0, 100, 100])
		var cx: float = (float(r_arr[0]) + float(r_arr[2])) * 0.5
		var cy: float = (float(r_arr[1]) + float(r_arr[3])) * 0.5
		var badge := _make_paper_chip(Color(0.95, 0.90, 0.78, 0.78), Color(0.32, 0.22, 0.16))
		(badge.get_meta("label_node") as Label).text = str(p.get("label", ""))
		badge.position = Vector2(cx - 52.0, cy - 16.0)
		_portal_nodes.add_child(badge)


func _unhandled_input(event: InputEvent) -> void:
	if not visible or _state == null or _state.paused:
		return
	if event is InputEventMouseMotion:
		_pointer_pos = (event as InputEventMouseMotion).position
	elif event is InputEventMouseButton:
		var mb: InputEventMouseButton = event
		_pointer_pos = mb.position
		if mb.button_index == MOUSE_BUTTON_LEFT and mb.pressed:
			# 1. 点中可交互物附近直接触发交互
			var inters: Array = _scene_cfg.get("interactables", [])
			for i_item in inters:
				var it: Dictionary = i_item
				var p_arr: Array = it.get("pos", [0, 0])
				var ipos := Vector2(float(p_arr[0]), float(p_arr[1]))
				var click_check := ipos
				if str(it.get("id", "")) == "cupboard_tin_box" and mb.position.y < 420.0:
					var g_arr: Array = it.get("glint_pos", p_arr)
					click_check = Vector2(float(g_arr[0]), float(g_arr[1]))
				if mb.position.distance_to(click_check) < 88.0:
					if _player_pos.distance_to(ipos) < float(it.get("radius", 140.0)):
						interact_requested.emit(it)
						return
					else:
						_walk_target = _clamp_to_walk_rect(ipos)
						_has_walk_target = true
						return
			# 2. 点中传送门热区
			var portals: Array = _scene_cfg.get("portals", [])
			for p_item in portals:
				var p: Dictionary = p_item
				var r_arr: Array = p.get("rect", [0, 0, 100, 100])
				var rect := Rect2(float(r_arr[0]), float(r_arr[1]), float(r_arr[2]) - float(r_arr[0]), float(r_arr[3]) - float(r_arr[1]))
				if rect.has_point(mb.position):
					var tgt: String = str(p.get("target", ""))
					if tgt == "__map__":
						request_open_map.emit()
						return
					var sp_arr: Array = p.get("spawn", [640, 600])
					enter_scene(tgt, Vector2(float(sp_arr[0]), float(sp_arr[1])))
					return
			# 3. 优先“点哪走哪”
			_walk_target = _clamp_to_walk_rect(mb.position)
			_has_walk_target = true


func trigger_nearby_interaction() -> void:
	if not _near_interactable.is_empty():
		interact_requested.emit(_near_interactable)


func _clamp_to_walk_rect(pt: Vector2) -> Vector2:
	var wr: Dictionary = _scene_cfg.get("walk_rect", {})
	var xmin: float = float(wr.get("x_min", 180.0))
	var xmax: float = float(wr.get("x_max", 1100.0))
	var ymin: float = float(wr.get("y_min", 500.0))
	var ymax: float = float(wr.get("y_max", 685.0))
	return Vector2(clampf(pt.x, xmin, xmax), clampf(pt.y, ymin, ymax))


func _process(delta: float) -> void:
	if not visible or _state == null:
		return
	_time_acc += delta
	if _portal_cooldown > 0.0:
		_portal_cooldown = maxf(0.0, _portal_cooldown - delta)

	if not _state.paused:
		_process_movement(delta)
	_apply_perspective_and_sprite()
	_update_lighting(delta)
	_check_proximity()


func _process_movement(delta: float) -> void:
	var move_vec := Vector2.ZERO
	if Input.is_action_pressed("move_left"):
		move_vec.x -= 1.0
	if Input.is_action_pressed("move_right"):
		move_vec.x += 1.0
	if Input.is_action_pressed("move_up"):
		move_vec.y -= 1.0
	if Input.is_action_pressed("move_down"):
		move_vec.y += 1.0

	if move_vec.length_squared() > 0.01:
		_has_walk_target = false
		move_vec = move_vec.normalized()
	elif _has_walk_target:
		var to_t: Vector2 = _walk_target - _player_pos
		if to_t.length() < 8.0:
			_has_walk_target = false
		else:
			move_vec = to_t.normalized()

	_is_walking = move_vec.length_squared() > 0.01
	if _is_walking:
		# 水平速度略快于透视纵深速度
		var step := Vector2(move_vec.x * 235.0, move_vec.y * 135.0) * delta
		_player_pos = _clamp_to_walk_rect(_player_pos + step)
		if absf(move_vec.x) > absf(move_vec.y) * 0.72:
			_facing = "side"
			_facing_left = move_vec.x < 0.0
		elif move_vec.y < -0.1:
			_facing = "back"
			_facing_left = false
		else:
			_facing = "front"
			_facing_left = false
		_anim_timer += delta * 11.0
	else:
		_anim_timer += delta * 6.5

	if _portal_cooldown <= 0.0:
		var portals: Array = _scene_cfg.get("portals", [])
		for p_item in portals:
			var p: Dictionary = p_item
			var r_arr: Array = p.get("rect", [0, 0, 100, 100])
			var rect := Rect2(float(r_arr[0]), float(r_arr[1]), float(r_arr[2]) - float(r_arr[0]), float(r_arr[3]) - float(r_arr[1]))
			if rect.has_point(_player_pos):
				var tgt: String = str(p.get("target", ""))
				if tgt == "__map__":
					request_open_map.emit()
					return
				var sp_arr: Array = p.get("spawn", [640, 600])
				enter_scene(tgt, Vector2(float(sp_arr[0]), float(sp_arr[1])))
				return


func _apply_perspective_and_sprite() -> void:
	var wr: Dictionary = _scene_cfg.get("walk_rect", {})
	var ymin: float = float(wr.get("y_min", 500.0))
	var ymax: float = float(wr.get("y_max", 685.0))
	var depth_t: float = clampf((_player_pos.y - ymin) / maxf(ymax - ymin, 1.0), 0.0, 1.0)
	var s_top: float = float(_scene_cfg.get("scale_top", 0.78))
	var s_bot: float = float(_scene_cfg.get("scale_bottom", 1.15))
	var sc: float = lerpf(s_top, s_bot, depth_t)

	# 极简水平微视差（镜头微跟主角，增强场景纵深立体感）
	var px_off: float = clampf((640.0 - _player_pos.x) * 0.042, -24.0, 24.0)
	_bg_sprite.position.x = 640.0 + px_off

	_girl_root.position = Vector2(_player_pos.x + px_off * 0.45, _player_pos.y)
	_girl_root.scale = Vector2(sc, sc)
	if _scene_id == "hall":
		_grandma_root.position.x = 835.0 + px_off * 0.45

	var row_base: int = 3 if _is_walking else 0
	var dir_off: int = 0 if _facing == "front" else (1 if _facing == "side" else 2)
	var row: int = row_base + dir_off
	var col: int = int(floor(_anim_timer)) % 8
	_girl_sprite.frame = row * 8 + col
	_girl_sprite.flip_h = _facing_left


func _update_lighting(delta: float) -> void:
	var hour: float = _state.total_minutes / 60.0
	var w: String = _state.weather
	var is_indoor: bool = bool(_scene_cfg.get("indoor", true))

	# 1. 基础环境色温与方向光（严格冷暖互补：受光面暖，暗部清透冷蓝紫）
	var mod_col := Color(0.90, 0.92, 0.96)
	var sun_col := Color(1.0, 0.96, 0.86)
	var sun_e: float = 0.45

	if w == "power_outage":
		mod_col = Color(0.16, 0.21, 0.34)
		sun_col = Color(0.42, 0.56, 0.85)
		sun_e = 0.12
	elif w == "rainstorm":
		mod_col = Color(0.58, 0.65, 0.76)
		sun_col = Color(0.76, 0.84, 0.96)
		sun_e = 0.22
		if fmod(_time_acc, 7.5) < 0.14:
			_lightning_flash = 0.45
		else:
			_lightning_flash = maxf(0.0, _lightning_flash - delta * 3.0)
		mod_col = mod_col.lerp(Color(0.95, 0.98, 1.0), _lightning_flash)
	elif hour < 9.5:
		mod_col = Color(0.74, 0.84, 0.90)
		sun_col = Color(1.0, 0.96, 0.88)
		sun_e = 0.36
	elif hour < 14.5:
		mod_col = Color(0.90, 0.93, 0.96)
		sun_col = Color(1.0, 0.98, 0.90)
		sun_e = 0.48
	elif hour < 17.2:
		mod_col = Color(0.86, 0.84, 0.88)
		sun_col = Color(1.0, 0.86, 0.62)
		sun_e = 0.50
	elif hour < 19.2:
		mod_col = Color(0.64, 0.56, 0.72)
		sun_col = Color(1.0, 0.60, 0.32)
		sun_e = 0.55
	else:
		mod_col = Color(0.24, 0.31, 0.48)
		sun_col = Color(0.55, 0.68, 0.92)
		sun_e = 0.20

	if is_indoor and w != "power_outage":
		var dim: float = float(_scene_cfg.get("ambient_dim", 0.56))
		# 室内压暗但保持清透冷蓝紫底色
		mod_col = mod_col.lerp(Color(mod_col.r * 0.68, mod_col.g * 0.72, mod_col.b * 0.88), 1.0 - dim)

	_canvas_mod.color = mod_col
	_sun_dir_light.color = sun_col
	_sun_dir_light.energy = sun_e * 0.45 if not is_indoor else sun_e * 0.22
	var sun_prog: float = clampf((hour - 6.0) / 13.0, 0.0, 1.0)
	_sun_dir_light.rotation = lerpf(-0.95, 0.95, sun_prog)

	# 2. 厨房天窗移动光柱 + 灶膛跳动红火 + 15:00-16:30 碗柜顶旧物反光
	_skylight_light.visible = false
	_skylight_beam.visible = false
	_stove_light.visible = false
	_cupboard_glint.visible = false
	_door_light.visible = false
	for d in _dust_pts:
		d.visible = false

	var px_off: float = _bg_sprite.position.x - 640.0
	if _scene_id == "kitchen":
		if _scene_cfg.has("stove_light"):
			var sl: Dictionary = _scene_cfg["stove_light"]
			var sp: Array = sl.get("pos", [1085, 565])
			_stove_light.visible = true
			_stove_light.position = Vector2(float(sp[0]) + px_off, float(sp[1]))
			_stove_light.color = Color(str(sl.get("color", "#ff873b")))
			var flicker: float = sin(_time_acc * 9.2) * 0.14 + sin(_time_acc * 15.7) * 0.08
			_stove_light.energy = float(sl.get("energy", 1.35)) + flicker
			_stove_light.texture_scale = float(sl.get("radius", 440)) / 128.0

		if w == "sunny" and hour >= 8.0 and hour <= 17.5:
			var sky_cfg: Dictionary = _scene_cfg.get("skylight", {})
			var org_arr: Array = sky_cfg.get("origin", [745, 78])
			var ox: float = float(org_arr[0]) + px_off
			var oy: float = float(org_arr[1])
			var day_t: float = clampf((hour - 8.0) / 9.5, 0.0, 1.0)
			# 上午偏右 -> 下午 15:30 偏左斜向碗柜
			var spot_x: float = lerpf(820.0, 390.0, day_t) + px_off
			var spot_y: float = float(sky_cfg.get("floor_y", 605.0))
			_skylight_light.visible = true
			_skylight_light.position = Vector2(spot_x, spot_y)
			_skylight_light.color = sun_col
			_skylight_light.energy = 0.72 if _state.is_kitchen_skylight_active() else 0.50
			_skylight_light.texture_scale = 2.0

			_skylight_beam.visible = true
			_skylight_beam.color = Color.WHITE
			var ba: float = 0.14 if _state.is_kitchen_skylight_active() else 0.08
			var bc := Color(sun_col.r, sun_col.g, sun_col.b, ba)
			var bc_zero := Color(sun_col.r, sun_col.g, sun_col.b, 0.0)
			# 用左右渐隐顶点色形成柔和梯形光柱，避免生硬多边形边缘
			_skylight_beam.polygon = PackedVector2Array([
				Vector2(ox - 52, oy),
				Vector2(ox, oy + 4),
				Vector2(ox + 52, oy),
				Vector2(spot_x + 145, spot_y + 20),
				Vector2(spot_x, spot_y + 24),
				Vector2(spot_x - 145, spot_y + 20)
			])
			_skylight_beam.vertex_colors = PackedColorArray([
				bc_zero, bc, bc_zero,
				bc_zero, bc, bc_zero
			])
			for idx in range(_dust_pts.size()):
				var d: Sprite2D = _dust_pts[idx]
				d.visible = true
				var u: float = fmod(float(idx) * 0.137 + _time_acc * 0.04, 1.0)
				var bx: float = lerpf(ox, spot_x, u) + sin(_time_acc * 1.4 + float(idx)) * 42.0
				var by: float = lerpf(oy + 25.0, spot_y, u)
				d.position = Vector2(bx, by)

		# 15:00-16:30 碗柜顶锈铁盒反光提示
		if _state.is_kitchen_skylight_active() and not bool(_state.discovered_relics.get("kitchen_tickets", false)):
			_cupboard_glint.visible = true
			_cupboard_glint.position = Vector2(200.0 + px_off, 295.0)
			var p_sc: float = 0.75 + 0.35 * absf(sin(_time_acc * 3.8))
			_cupboard_glint.scale = Vector2(p_sc, p_sc)

	elif _scene_id == "hall" and _scene_cfg.has("door_light") and w != "power_outage":
		var dl: Dictionary = _scene_cfg["door_light"]
		var dp: Array = dl.get("pos", [635, 455])
		_door_light.visible = true
		_door_light.position = Vector2(float(dp[0]) + px_off, float(dp[1]))
		_door_light.color = sun_col
		_door_light.energy = float(dl.get("energy", 1.75)) * (0.35 if hour >= 19.2 else (0.55 if w == "rainstorm" else 1.0))
		_door_light.texture_scale = float(dl.get("radius", 650)) / 128.0

	# 3. 停电夜 / 夜间交互手电筒（受 1 号大电池电量影响：电量低明显发黄变暗）
	_flashlight.visible = _state.flashlight_on
	if _flashlight.visible:
		_flashlight.position = _flashlight.position.lerp(_pointer_pos, clampf(delta * 18.0 + 0.15, 0.0, 1.0))
		var bat: float = _state.battery
		var low_bat: float = clampf((0.35 - bat) / 0.35, 0.0, 1.0)
		_flashlight.color = Color(1.0, 0.96, 0.80).lerp(Color(0.95, 0.68, 0.25), low_bat)
		_flashlight.energy = lerpf(0.75, 2.25, bat)
		_flashlight.texture_scale = lerpf(1.7, 2.8, bat)

	# 4. 雷阵雨动画
	_rain_layer.visible = (w == "rainstorm")
	if _rain_layer.visible:
		for rl in _rain_lines:
			rl.position.x -= delta * 260.0
			rl.position.y += delta * 640.0
			if rl.position.y > 720.0:
				rl.position.y -= 760.0
				rl.position.x = fmod(rl.position.x + 1320.0, 1320.0)

	# 5. 角色焊地实时软投影：根据最近强光源偏转投影方向和透明度
	var active_src := Vector2(640.0, 180.0)
	var shadow_alpha: float = 0.50
	if _flashlight.visible:
		active_src = _flashlight.position
		shadow_alpha = 0.62
	elif _skylight_light.visible:
		active_src = Vector2(_skylight_light.position.x, 120.0)
		shadow_alpha = 0.56
	elif _door_light.visible:
		active_src = _door_light.position
		shadow_alpha = 0.52
	elif w == "rainstorm" or w == "power_outage":
		shadow_alpha = 0.22

	var dir_x: float = clampf((_girl_root.position.x - active_src.x) / 260.0, -1.2, 1.2)
	_girl_shadow.position = Vector2(dir_x * 16.0, 3.0)
	_girl_shadow.modulate.a = shadow_alpha
	if _grandma_root.visible:
		var gdx: float = clampf((_grandma_root.position.x - active_src.x) / 260.0, -1.2, 1.2)
		_grandma_shadow.position = Vector2(gdx * 16.0, 3.0)
		_grandma_shadow.modulate.a = shadow_alpha


func _check_proximity() -> void:
	var best: Dictionary = {}
	var best_d: float = 9999.0
	var inters: Array = _scene_cfg.get("interactables", [])
	for i_item in inters:
		var it: Dictionary = i_item
		var p_arr: Array = it.get("pos", [0, 0])
		var ipos := Vector2(float(p_arr[0]), float(p_arr[1]))
		var d: float = _player_pos.distance_to(ipos)
		if d <= float(it.get("radius", 140.0)) and d < best_d:
			best_d = d
			best = it

	_near_interactable = best
	if not best.is_empty():
		var px_off: float = _bg_sprite.position.x - 640.0
		var p_arr: Array = best.get("pos", [640, 560])
		_hint_label.text = "[E / 点击] %s" % str(best.get("label", ""))
		_hint_chip.position = Vector2(clampf(float(p_arr[0]) + px_off - 75.0, 16.0, 1020.0), clampf(float(p_arr[1]) - 115.0, 72.0, 620.0))
		_hint_chip.visible = true
	else:
		_hint_chip.visible = false
