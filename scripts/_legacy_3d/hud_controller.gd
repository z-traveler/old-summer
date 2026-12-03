class_name HudController
extends CanvasLayer

signal joystick_changed(vec: Vector2)
signal ground_tapped(screen_pos: Vector2)
signal interact_requested
signal time_scale_selected(scale_val: float)
signal time_jump_selected(hour: int)
signal time_pause_toggled

var room_title_label: Label
var room_hint_label: Label
var calendar_date_label: Label
var calendar_clock_label: Label
var interact_btn: Button
var dialogue_panel: PanelContainer
var dialogue_label: Label
var joystick_overlay: Control

var _active_interactable: Dictionary = {}
var _dialogue_lines: Array = []
var _dialogue_idx: int = 0

var _joy_touch_idx: int = -1
var _joy_origin: Vector2 = Vector2.ZERO
var _joy_curr: Vector2 = Vector2.ZERO
var _joy_radius: float = 72.0
var _pointer_down_pos: Vector2 = Vector2.ZERO
var _pointer_dragging_joy: bool = false
var _mouse_down: bool = false


func _ready() -> void:
	_build_ui()


func _build_ui() -> void:
	# 1. 隐形摇杆绘制层（铺满全屏但透传按钮点击）
	joystick_overlay = _JoystickDrawLayer.new()
	joystick_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	joystick_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(joystick_overlay)

	# 2. 左上角：所在区域与白模操作提示
	var room_box := PanelContainer.new()
	room_box.position = Vector2(20, 18)
	room_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var room_style := StyleBoxFlat.new()
	room_style.bg_color = Color(0.14, 0.11, 0.09, 0.78)
	room_style.corner_radius_top_left = 8
	room_style.corner_radius_top_right = 8
	room_style.corner_radius_bottom_left = 8
	room_style.corner_radius_bottom_right = 8
	room_style.content_margin_left = 14
	room_style.content_margin_right = 14
	room_style.content_margin_top = 8
	room_style.content_margin_bottom = 8
	room_box.add_theme_stylebox_override("panel", room_style)
	add_child(room_box)

	var rv := VBoxContainer.new()
	rv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	room_box.add_child(rv)

	room_title_label = Label.new()
	room_title_label.text = "正方形大厅（堂屋）"
	room_title_label.add_theme_font_size_override("font_size", 20)
	room_title_label.add_theme_color_override("font_color", Color(0.96, 0.92, 0.82))
	rv.add_child(room_title_label)

	room_hint_label = Label.new()
	room_hint_label.text = "左半屏拖动摇杆 / 轻点地面走动 / PC可用WASD"
	room_hint_label.add_theme_font_size_override("font_size", 13)
	room_hint_label.add_theme_color_override("font_color", Color(0.80, 0.76, 0.66))
	rv.add_child(room_hint_label)

	# 3. 右上角：老式撕页挂历 + 白模快捷调时条
	var top_right := VBoxContainer.new()
	top_right.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	top_right.offset_left = -350
	top_right.offset_top = 18
	top_right.offset_right = -20
	top_right.offset_bottom = 170
	top_right.alignment = BoxContainer.ALIGNMENT_BEGIN
	add_child(top_right)

	var cal_panel := PanelContainer.new()
	var cal_style := StyleBoxFlat.new()
	cal_style.bg_color = Color(0.95, 0.91, 0.82, 0.92)
	cal_style.border_color = Color(0.68, 0.18, 0.14)
	cal_style.border_width_top = 8
	cal_style.corner_radius_bottom_left = 6
	cal_style.corner_radius_bottom_right = 6
	cal_style.content_margin_left = 14
	cal_style.content_margin_right = 14
	cal_style.content_margin_top = 6
	cal_style.content_margin_bottom = 8
	cal_panel.add_theme_stylebox_override("panel", cal_style)
	top_right.add_child(cal_panel)

	var cal_hbox := HBoxContainer.new()
	cal_hbox.add_theme_constant_override("separation", 14)
	cal_panel.add_child(cal_hbox)

	calendar_date_label = Label.new()
	calendar_date_label.text = "8月1日"
	calendar_date_label.add_theme_font_size_override("font_size", 22)
	calendar_date_label.add_theme_color_override("font_color", Color(0.68, 0.16, 0.12))
	cal_hbox.add_child(calendar_date_label)

	calendar_clock_label = Label.new()
	calendar_clock_label.text = "清晨 07:30"
	calendar_clock_label.add_theme_font_size_override("font_size", 20)
	calendar_clock_label.add_theme_color_override("font_color", Color(0.18, 0.14, 0.11))
	cal_hbox.add_child(calendar_clock_label)

	# 白模昼夜测试快捷钮
	var dbg_row := HBoxContainer.new()
	dbg_row.add_theme_constant_override("separation", 6)
	top_right.add_child(dbg_row)

	_add_small_btn(dbg_row, "暂停", func(): time_pause_toggled.emit())
	_add_small_btn(dbg_row, "1x", func(): time_scale_selected.emit(1.0))
	_add_small_btn(dbg_row, "20x", func(): time_scale_selected.emit(20.0))
	_add_small_btn(dbg_row, "早", func(): time_jump_selected.emit(7))
	_add_small_btn(dbg_row, "午", func(): time_jump_selected.emit(12))
	_add_small_btn(dbg_row, "傍", func(): time_jump_selected.emit(18))
	_add_small_btn(dbg_row, "夜", func(): time_jump_selected.emit(20))

	# 4. 右下角：靠近可交互物才出现的气泡按钮
	interact_btn = Button.new()
	interact_btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	interact_btn.offset_left = -250
	interact_btn.offset_top = -96
	interact_btn.offset_right = -28
	interact_btn.offset_bottom = -34
	interact_btn.add_theme_font_size_override("font_size", 18)
	interact_btn.visible = false
	interact_btn.pressed.connect(func(): interact_requested.emit())
	add_child(interact_btn)

	# 5. 底部简洁白模对话框
	dialogue_panel = PanelContainer.new()
	dialogue_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	dialogue_panel.offset_left = 120
	dialogue_panel.offset_right = -120
	dialogue_panel.offset_top = -150
	dialogue_panel.offset_bottom = -26
	var d_style := StyleBoxFlat.new()
	d_style.bg_color = Color(0.12, 0.10, 0.08, 0.90)
	d_style.border_color = Color(0.76, 0.68, 0.54)
	d_style.border_width_left = 2
	d_style.border_width_right = 2
	d_style.border_width_top = 2
	d_style.border_width_bottom = 2
	d_style.corner_radius_top_left = 10
	d_style.corner_radius_top_right = 10
	d_style.corner_radius_bottom_left = 10
	d_style.corner_radius_bottom_right = 10
	d_style.content_margin_left = 22
	d_style.content_margin_right = 22
	d_style.content_margin_top = 16
	d_style.content_margin_bottom = 16
	dialogue_panel.add_theme_stylebox_override("panel", d_style)
	dialogue_panel.visible = false
	dialogue_panel.gui_input.connect(_on_dialogue_panel_input)
	add_child(dialogue_panel)

	dialogue_label = Label.new()
	dialogue_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dialogue_label.add_theme_font_size_override("font_size", 20)
	dialogue_label.add_theme_color_override("font_color", Color(0.96, 0.93, 0.86))
	dialogue_panel.add_child(dialogue_label)


func _add_small_btn(parent: Node, text: String, cb: Callable) -> void:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", 13)
	b.pressed.connect(cb)
	parent.add_child(b)


func update_room(room_name: String, room_hint: String) -> void:
	room_title_label.text = room_name
	room_hint_label.text = room_hint


func update_clock(month: int, day: int, period_label: String, clock_text: String) -> void:
	calendar_date_label.text = "%d月%d日" % [month, day]
	calendar_clock_label.text = "%s %s" % [period_label, clock_text]


func set_nearby_interactable(data: Dictionary) -> void:
	_active_interactable = data
	if data.is_empty():
		interact_btn.visible = false
	else:
		interact_btn.text = "查看：%s" % String(data.get("label", ""))
		interact_btn.visible = not dialogue_panel.visible


func show_dialogue(lines: Array) -> void:
	if lines.is_empty():
		return
	_dialogue_lines = lines
	_dialogue_idx = 0
	dialogue_panel.visible = true
	interact_btn.visible = false
	_render_dialogue_line()


func is_dialogue_open() -> bool:
	return dialogue_panel.visible


func advance_dialogue() -> bool:
	if not dialogue_panel.visible:
		return false
	_dialogue_idx += 1
	if _dialogue_idx >= _dialogue_lines.size():
		dialogue_panel.visible = false
		set_nearby_interactable(_active_interactable)
		return true
	_render_dialogue_line()
	return false


func _render_dialogue_line() -> void:
	var tail := "  （轻点继续）" if _dialogue_idx < _dialogue_lines.size() - 1 else "  （轻点关闭）"
	dialogue_label.text = String(_dialogue_lines[_dialogue_idx]) + tail


func _on_dialogue_panel_input(event: InputEvent) -> void:
	if (event is InputEventMouseButton and event.pressed) or (event is InputEventScreenTouch and event.pressed):
		interact_requested.emit()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("interact"):
		interact_requested.emit()
		return

	if dialogue_panel.visible:
		if (event is InputEventMouseButton and event.pressed) or (event is InputEventScreenTouch and event.pressed):
			interact_requested.emit()
		return

	# 手机触摸：左半屏拖动为隐形摇杆，短按轻点为点地走动
	if event is InputEventScreenTouch:
		var te := event as InputEventScreenTouch
		if te.pressed and _joy_touch_idx == -1:
			_joy_touch_idx = te.index
			_pointer_down_pos = te.position
			_joy_origin = te.position
			_joy_curr = te.position
			_pointer_dragging_joy = false
		elif not te.pressed and te.index == _joy_touch_idx:
			if not _pointer_dragging_joy and te.position.distance_to(_pointer_down_pos) < 22.0:
				ground_tapped.emit(te.position)
			_reset_joystick()
	elif event is InputEventScreenDrag:
		var de := event as InputEventScreenDrag
		if de.index == _joy_touch_idx:
			_handle_drag(de.position)

	# PC 鼠标模拟：左键单击点地走动，左半屏按住拖动模拟隐形摇杆
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_mouse_down = true
				_pointer_down_pos = mb.position
				_joy_origin = mb.position
				_joy_curr = mb.position
				_pointer_dragging_joy = false
			else:
				if _mouse_down and not _pointer_dragging_joy and mb.position.distance_to(_pointer_down_pos) < 16.0:
					ground_tapped.emit(mb.position)
				_mouse_down = false
				_reset_joystick()
	elif event is InputEventMouseMotion and _mouse_down:
		_handle_drag((event as InputEventMouseMotion).position)


func _handle_drag(pos: Vector2) -> void:
	var vp_w := get_viewport().get_visible_rect().size.x
	if not _pointer_dragging_joy:
		if _pointer_down_pos.x <= vp_w * 0.55 and pos.distance_to(_pointer_down_pos) > 18.0:
			_pointer_dragging_joy = true
		else:
			return
	var offset := pos - _joy_origin
	if offset.length() > _joy_radius:
		offset = offset.normalized() * _joy_radius
	_joy_curr = _joy_origin + offset
	joystick_changed.emit(offset / _joy_radius)
	joystick_overlay.set("active", true)
	joystick_overlay.set("origin", _joy_origin)
	joystick_overlay.set("knob", _joy_curr)
	joystick_overlay.queue_redraw()


func _reset_joystick() -> void:
	_joy_touch_idx = -1
	_pointer_dragging_joy = false
	joystick_changed.emit(Vector2.ZERO)
	joystick_overlay.set("active", false)
	joystick_overlay.queue_redraw()


class _JoystickDrawLayer extends Control:
	var active: bool = false
	var origin: Vector2 = Vector2.ZERO
	var knob: Vector2 = Vector2.ZERO

	func _draw() -> void:
		if not active:
			return
		draw_arc(origin, 70.0, 0.0, TAU, 36, Color(0.14, 0.11, 0.09, 0.42), 3.0, true)
		draw_circle(origin, 68.0, Color(0.95, 0.91, 0.82, 0.14))
		draw_circle(knob, 24.0, Color(0.18, 0.14, 0.11, 0.55))
