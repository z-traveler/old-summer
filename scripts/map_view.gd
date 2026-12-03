class_name MapView
extends Control

signal enter_scene_requested(scene_id: String)

var _state: GameState
var _map_rect: TextureRect
var _shader_mat: ShaderMaterial
var _radar_card: PanelContainer
var _radar_title: Label
var _radar_hint: Label
var _road_toast: Label
var _hint_bar: Label
var _truck_shadow: ColorRect

var _lens_uv: Vector2 = Vector2(0.37, 0.44)
var _target_uv: Vector2 = Vector2(0.37, 0.44)
var _dragging: bool = false
var _press_pos: Vector2 = Vector2.ZERO
var _zooming: bool = false
var _zoom_blend: float = 0.0
var _pending_scene: String = ""
var _road_flash: float = 0.0
var _shake_amp: float = 0.0
var _time_acc: float = 0.0
var _active_hotspot: Dictionary = {}


func setup(state: GameState) -> void:
	_state = state
	set_anchors_preset(Control.PRESET_TOP_LEFT)
	size = Vector2(1280, 720)
	custom_minimum_size = Vector2(1280, 720)
	mouse_filter = Control.MOUSE_FILTER_STOP

	_map_rect = TextureRect.new()
	_map_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	_map_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_map_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_map_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_map_rect.texture = _load_tex_safe("res://assets/2d/map/map_sketch.png")

	var sh: Shader = load("res://shaders/magnifying_lens.gdshader") as Shader
	_shader_mat = ShaderMaterial.new()
	_shader_mat.shader = sh
	_shader_mat.set_shader_parameter("color_tex", _load_tex_safe("res://assets/2d/map/map_color.png"))
	_shader_mat.set_shader_parameter("lens_center", _lens_uv)
	_shader_mat.set_shader_parameter("lens_radius", 0.165)
	_shader_mat.set_shader_parameter("aspect", 1280.0 / 720.0)
	_shader_mat.set_shader_parameter("zoom_blend", 0.0)
	_map_rect.material = _shader_mat
	add_child(_map_rect)

	# 乡道货车瞬闪投影（未解锁时越过乡道墨线触发）
	_truck_shadow = ColorRect.new()
	_truck_shadow.color = Color(0.10, 0.08, 0.07, 0.0)
	_truck_shadow.size = Vector2(220, 720)
	_truck_shadow.position = Vector2(880, 0)
	_truck_shadow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_truck_shadow)

	# 活记忆雷达浮签（仅在镜圈靠近地标时显现，不摆俗气任务红点）
	_radar_card = PanelContainer.new()
	_radar_card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.96, 0.92, 0.82, 0.93)
	sb.border_color = Color(0.35, 0.27, 0.21, 0.85)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(8)
	sb.set_content_margin_all(10)
	_radar_card.add_theme_stylebox_override("panel", sb)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 2)
	_radar_title = Label.new()
	_radar_title.add_theme_color_override("font_color", Color(0.28, 0.18, 0.14))
	_radar_title.add_theme_font_size_override("font_size", 16)
	_radar_hint = Label.new()
	_radar_hint.add_theme_color_override("font_color", Color(0.42, 0.34, 0.28))
	_radar_hint.add_theme_font_size_override("font_size", 13)
	vb.add_child(_radar_title)
	vb.add_child(_radar_hint)
	_radar_card.add_child(vb)
	_radar_card.visible = false
	add_child(_radar_card)

	# 乡道阻挡提示手写纸条
	_road_toast = Label.new()
	_road_toast.text = "呜——大货车呼啸过去！等大人或哥哥带路，才能过这条乡道去合口镇"
	_road_toast.add_theme_color_override("font_color", Color(0.98, 0.93, 0.84))
	_road_toast.add_theme_font_size_override("font_size", 15)
	var t_bg := StyleBoxFlat.new()
	t_bg.bg_color = Color(0.22, 0.16, 0.13, 0.88)
	t_bg.set_corner_radius_all(8)
	t_bg.set_content_margin_all(10)
	_road_toast.add_theme_stylebox_override("normal", t_bg)
	_road_toast.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_road_toast.position = Vector2(360, 76)
	_road_toast.visible = false
	add_child(_road_toast)

	# 底部极简提示条
	_hint_bar = Label.new()
	_hint_bar.text = "拖着塑料放大镜在手账草图上找动静 · 轻点镜圈中间直接钻进实景"
	_hint_bar.add_theme_color_override("font_color", Color(0.95, 0.90, 0.80, 0.92))
	_hint_bar.add_theme_font_size_override("font_size", 14)
	var h_bg := StyleBoxFlat.new()
	h_bg.bg_color = Color(0.14, 0.11, 0.09, 0.72)
	h_bg.set_corner_radius_all(6)
	h_bg.set_content_margin_all(8)
	_hint_bar.add_theme_stylebox_override("normal", h_bg)
	_hint_bar.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	_hint_bar.position = Vector2(24, 668)
	add_child(_hint_bar)


func _load_tex_safe(res_path: String) -> Texture2D:
	if ResourceLoader.exists(res_path):
		return load(res_path) as Texture2D
	var img := Image.create(64, 64, false, Image.FORMAT_RGBA8)
	img.fill(Color(0.86, 0.80, 0.68))
	return ImageTexture.create_from_image(img)


func reset_lens_for_display() -> void:
	_zooming = false
	_zoom_blend = 0.0
	_pending_scene = ""
	if _shader_mat != null:
		_shader_mat.set_shader_parameter("color_tex", _load_tex_safe("res://assets/2d/map/map_color.png"))
		_shader_mat.set_shader_parameter("zoom_blend", 0.0)
	_map_rect.texture = _load_tex_safe("res://assets/2d/map/map_sketch.png")
	_update_radar()


func refresh_color_texture() -> void:
	if _shader_mat != null:
		_shader_mat.set_shader_parameter("color_tex", _load_tex_safe("res://assets/2d/map/map_color.png"))
	_map_rect.texture = _load_tex_safe("res://assets/2d/map/map_sketch.png")


func set_lens_uv(uv: Vector2) -> void:
	_lens_uv = uv.clamp(Vector2(0.08, 0.10), Vector2(0.92, 0.90))
	_target_uv = _lens_uv
	if _shader_mat != null:
		_shader_mat.set_shader_parameter("lens_center", _lens_uv)
	_update_radar()


func _gui_input(event: InputEvent) -> void:
	if _zooming or not visible:
		return
	if event is InputEventMouseButton:
		var mb: InputEventMouseButton = event
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_dragging = true
				_press_pos = mb.position
				_move_lens_to_screen(mb.position)
			else:
				_dragging = false
				if mb.position.distance_to(_press_pos) < 18.0:
					_try_enter_from_click(mb.position)
	elif event is InputEventMouseMotion:
		var mm: InputEventMouseMotion = event
		if _dragging or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
			_move_lens_to_screen(mm.position)
		else:
			# 桌面悬停轻微跟随，方便手账雷达探索
			_move_lens_to_screen(mm.position)


func _move_lens_to_screen(pos: Vector2) -> void:
	var sz: Vector2 = size
	if sz.x < 10.0 or sz.y < 10.0:
		return
	var uv := Vector2(pos.x / sz.x, pos.y / sz.y).clamp(Vector2(0.08, 0.10), Vector2(0.92, 0.90))
	# 乡道边界斜线（草图右侧粗墨线，随 Y 微微右斜）
	var road_x: float = 0.50 + (1.0 - uv.y) * 0.19
	if _state != null and not _state.road_unlocked and uv.x > road_x:
		uv.x = road_x - 0.055
		_trigger_road_bounce(uv.y)
	_target_uv = uv


func _trigger_road_bounce(uv_y: float) -> void:
	_road_flash = 1.0
	_shake_amp = 14.0
	_truck_shadow.color = Color(0.10, 0.08, 0.07, 0.58)
	_truck_shadow.position = Vector2(size.x * 0.56, clampf(uv_y * size.y - 260.0, -100.0, 200.0))
	_road_toast.visible = true


func _try_enter_from_click(_pos: Vector2) -> void:
	if _active_hotspot.is_empty():
		return
	if bool(_active_hotspot.get("locked", false)) and _state != null and not _state.road_unlocked:
		_trigger_road_bounce(_lens_uv.y)
		return
	var sid: String = str(_active_hotspot.get("id", ""))
	if sid == "hekou_town":
		_road_toast.text = "合口镇赶场日正在加紧绘图中，先回老屋堂屋、厨房或沃场逛逛！"
		_road_toast.visible = true
		_road_flash = 0.6
		return
	_pending_scene = sid
	_zooming = true
	_zoom_blend = 0.0
	_radar_card.visible = false


func _process(delta: float) -> void:
	if not visible:
		return
	var vp_sz: Vector2 = get_viewport_rect().size
	if vp_sz.x > 10.0 and size != vp_sz:
		size = vp_sz
		_map_rect.size = vp_sz
	_time_acc += delta
	var sz: Vector2 = size
	if sz.x > 10.0 and sz.y > 10.0 and _shader_mat != null:
		_shader_mat.set_shader_parameter("aspect", sz.x / sz.y)
		_shader_mat.set_shader_parameter("pulse_time", _time_acc)

	if _zooming:
		_zoom_blend = minf(1.0, _zoom_blend + delta * 2.6)
		_shader_mat.set_shader_parameter("zoom_blend", _zoom_blend)
		if _zoom_blend >= 1.0:
			_zooming = false
			var target_id: String = _pending_scene
			_pending_scene = ""
			enter_scene_requested.emit(target_id)
		return

	_lens_uv = _lens_uv.lerp(_target_uv, clampf(delta * 16.0, 0.0, 1.0))
	if _road_flash > 0.0:
		_road_flash = maxf(0.0, _road_flash - delta * 2.1)
		_truck_shadow.color.a = _road_flash * 0.55
		_truck_shadow.position.y -= delta * 780.0
		if _road_flash <= 0.02:
			_road_toast.visible = false
	if _shake_amp > 0.0:
		_shake_amp = maxf(0.0, _shake_amp - delta * 45.0)

	var shake_off := Vector2(sin(_time_acc * 58.0), cos(_time_acc * 47.0)) * (_shake_amp / maxf(sz.x, 1.0))
	if _shader_mat != null:
		_shader_mat.set_shader_parameter("lens_center", _lens_uv + shake_off)
		_shader_mat.set_shader_parameter("road_flash", _road_flash)
	_update_radar()


func _update_radar() -> void:
	if _state == null or _state.data.is_empty():
		return
	var map_cfg: Dictionary = _state.data.get("map", {})
	var hotspots: Array = map_cfg.get("hotspots", [])
	var asp: float = maxf(size.x / maxf(size.y, 1.0), 1.0)
	var best: Dictionary = {}
	var best_d: float = 999.0
	for h_item in hotspots:
		var h: Dictionary = h_item
		var uv_arr: Array = h.get("uv", [0.5, 0.5])
		var h_uv := Vector2(float(uv_arr[0]), float(uv_arr[1]))
		var diff := _lens_uv - h_uv
		var d: float = Vector2(diff.x * asp, diff.y).length()
		var r: float = float(h.get("radius", 0.12))
		if d <= r and d < best_d:
			best_d = d
			best = h

	_active_hotspot = best
	if best.is_empty():
		_radar_card.visible = false
		return

	var sid: String = str(best.get("id", ""))
	_radar_title.text = "点击进入 · %s" % str(best.get("label", sid))
	var dyn_hint: String = str(best.get("radar_hint", ""))
	if sid == "kitchen" and _state.is_kitchen_skylight_active():
		dyn_hint = "此刻天窗斜光正照在碗柜顶的铁盒上！"
	elif _state.weather == "rainstorm":
		dyn_hint = "外面正在起大风打雷，晒谷得收好"
	elif _state.weather == "power_outage":
		dyn_hint = "停电的夏夜暗悄悄，记住把手电筒打开"
	_radar_hint.text = dyn_hint
	_radar_card.visible = true
	var px: float = clampf(_lens_uv.x * size.x - 110.0, 24.0, maxf(24.0, size.x - 280.0))
	var py: float = clampf(_lens_uv.y * size.y + 128.0, 80.0, maxf(80.0, size.y - 120.0))
	_radar_card.position = Vector2(px, py)
