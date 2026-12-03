class_name UiHud
extends CanvasLayer

signal toggle_map_requested
signal time_jump_requested(hour: int, minute: int)
signal weather_requested(weather: String)
signal firecracker_completed
signal kitchen_relic_completed

var _state: GameState
var _root: Control

# 探索态极简 HUD
var _time_label: Label
var _market_stamp: Label
var _money_label: Label
var _bat_bar: ProgressBar
var _btn_flashlight: Button
var _scene_title_label: Label
var _debug_panel: HBoxContainer

# 对话栏
var _dlg_panel: PanelContainer
var _dlg_portrait: TextureRect
var _dlg_speaker: Label
var _dlg_text: Label
var _dlg_lines: Array[String] = []
var _dlg_idx: int = 0
var _dlg_cb: Callable

# 《暑假手账》5纸签翻页本
var _nb_overlay: ColorRect
var _nb_body: RichTextLabel
var _nb_tab: int = 0

# 帆布小挎包抽屉
var _bag_panel: PanelContainer
var _bag_grid: GridContainer
var _bag_desc: Label

# 堂屋扎鞭炮 3 步特写台
var _fc_panel: PanelContainer
var _fc_step: int = 0
var _fc_status: Label
var _fc_btn: Button
var _fc_progress: ProgressBar

# 旧物擦灰特写面板
var _dust_panel: PanelContainer
var _dust_cover: ColorRect
var _dust_prog: ProgressBar
var _dust_hint: Label
var _dust_pct: float = 0.0
var _dust_done: bool = false


func setup(state: GameState) -> void:
	_state = state
	layer = 10

	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.theme = _build_chinese_theme()
	add_child(_root)

	_build_top_hud()
	_build_bottom_hud()
	_build_dialogue_strip()
	_build_notebook_modal()
	_build_bag_drawer()
	_build_firecracker_closeup()
	_build_dust_closeup()

	_state.time_updated.connect(_on_time_updated)
	_state.money_changed.connect(_on_money_changed)
	_state.battery_changed.connect(_on_battery_changed)
	_state.notebook_updated.connect(_refresh_notebook_body)
	_state.emit_all()


func _build_chinese_theme() -> Theme:
	var th := Theme.new()
	var sf := SystemFont.new()
	sf.font_names = PackedStringArray(["Microsoft YaHei", "SimHei", "PingFang SC", "Noto Sans CJK SC"])
	th.default_font = sf
	th.default_font_size = 15
	return th


func _paper_style(bg: Color = Color(0.96, 0.92, 0.83, 0.92), border: Color = Color(0.35, 0.27, 0.21, 0.78), radius: int = 8) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 12
	sb.content_margin_right = 12
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	return sb


func _build_top_hud() -> void:
	# 左上：极简手写时间天气标 + 赶场红“集”字戳
	var tl := PanelContainer.new()
	tl.add_theme_stylebox_override("panel", _paper_style())
	tl.position = Vector2(18, 16)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 10)
	_time_label = Label.new()
	_time_label.add_theme_color_override("font_color", Color(0.23, 0.17, 0.13))
	_time_label.add_theme_font_size_override("font_size", 16)
	hb.add_child(_time_label)

	_market_stamp = Label.new()
	_market_stamp.text = " 集 "
	_market_stamp.add_theme_color_override("font_color", Color(0.98, 0.93, 0.86))
	_market_stamp.add_theme_font_size_override("font_size", 14)
	var m_sb := StyleBoxFlat.new()
	m_sb.bg_color = Color(0.78, 0.22, 0.17, 0.95)
	m_sb.set_corner_radius_all(5)
	m_sb.set_content_margin_all(4)
	_market_stamp.add_theme_stylebox_override("normal", m_sb)
	hb.add_child(_market_stamp)

	_scene_title_label = Label.new()
	_scene_title_label.text = "· 暑假手账村落"
	_scene_title_label.add_theme_color_override("font_color", Color(0.42, 0.32, 0.25))
	_scene_title_label.add_theme_font_size_override("font_size", 14)
	hb.add_child(_scene_title_label)
	tl.add_child(hb)
	_root.add_child(tl)

	# 右上：零花钱 + 折叠光影测试条
	var tr_vbox := VBoxContainer.new()
	tr_vbox.anchor_left = 1.0
	tr_vbox.anchor_right = 1.0
	tr_vbox.offset_left = -580
	tr_vbox.offset_right = -18
	tr_vbox.offset_top = 16
	tr_vbox.alignment = BoxContainer.ALIGNMENT_BEGIN
	tr_vbox.mouse_filter = Control.MOUSE_FILTER_IGNORE

	var top_line := HBoxContainer.new()
	top_line.alignment = BoxContainer.ALIGNMENT_END
	top_line.add_theme_constant_override("separation", 8)

	var money_pc := PanelContainer.new()
	money_pc.add_theme_stylebox_override("panel", _paper_style(Color(0.95, 0.90, 0.78, 0.88)))
	_money_label = Label.new()
	_money_label.add_theme_color_override("font_color", Color(0.28, 0.19, 0.13))
	money_pc.add_child(_money_label)
	top_line.add_child(money_pc)

	var btn_dbg_toggle := Button.new()
	btn_dbg_toggle.text = "调时/光影测试 ▾"
	btn_dbg_toggle.pressed.connect(func(): _debug_panel.visible = not _debug_panel.visible)
	top_line.add_child(btn_dbg_toggle)

	var btn_map := Button.new()
	btn_map.text = "摊开手账地图"
	btn_map.pressed.connect(func(): toggle_map_requested.emit())
	top_line.add_child(btn_map)
	tr_vbox.add_child(top_line)

	_debug_panel = HBoxContainer.new()
	_debug_panel.alignment = BoxContainer.ALIGNMENT_END
	_debug_panel.add_theme_constant_override("separation", 4)
	_debug_panel.visible = false
	var presets: Array = [
		["早08:00", 8, 0, "sunny"],
		["午12:00", 12, 0, "sunny"],
		["天窗15:30", 15, 30, "sunny"],
		["黄昏18:20", 18, 20, "sunny"],
		["停电夜", 21, 0, "power_outage"],
		["雷雨", 16, 15, "rainstorm"]
	]
	for p_item in presets:
		var pr: Array = p_item
		var b := Button.new()
		b.text = str(pr[0])
		b.pressed.connect(func():
			weather_requested.emit(str(pr[3]))
			time_jump_requested.emit(int(pr[1]), int(pr[2]))
		)
		_debug_panel.add_child(b)
	tr_vbox.add_child(_debug_panel)
	_root.add_child(tr_vbox)


func _build_bottom_hud() -> void:
	# 右下：3 个实体化核心钮（手电含电量条、帆布小挎包、暑假手账）
	var br := PanelContainer.new()
	br.add_theme_stylebox_override("panel", _paper_style(Color(0.95, 0.90, 0.80, 0.90)))
	br.anchor_left = 1.0
	br.anchor_top = 1.0
	br.anchor_right = 1.0
	br.anchor_bottom = 1.0
	br.offset_left = -395
	br.offset_top = -76
	br.offset_right = -18
	br.offset_bottom = -16

	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 10)

	var fl_box := VBoxContainer.new()
	fl_box.add_theme_constant_override("separation", 3)
	_btn_flashlight = Button.new()
	_btn_flashlight.text = "手电筒：关"
	_btn_flashlight.pressed.connect(func(): _state.toggle_flashlight())
	fl_box.add_child(_btn_flashlight)
	_bat_bar = ProgressBar.new()
	_bat_bar.min_value = 0.0
	_bat_bar.max_value = 100.0
	_bat_bar.value = 86.0
	_bat_bar.custom_minimum_size = Vector2(105, 8)
	_bat_bar.show_percentage = false
	fl_box.add_child(_bat_bar)
	hb.add_child(fl_box)

	var btn_bag := Button.new()
	btn_bag.text = "帆布小挎包"
	btn_bag.pressed.connect(func():
		_bag_panel.visible = not _bag_panel.visible
		if _bag_panel.visible:
			_refresh_bag()
	)
	hb.add_child(btn_bag)

	var btn_nb := Button.new()
	btn_nb.text = "《暑假手账》"
	btn_nb.pressed.connect(func(): open_notebook(0))
	hb.add_child(btn_nb)

	br.add_child(hb)
	_root.add_child(br)


func _build_dialogue_strip() -> void:
	_dlg_panel = PanelContainer.new()
	_dlg_panel.add_theme_stylebox_override("panel", _paper_style(Color(0.96, 0.92, 0.84, 0.95), Color(0.35, 0.27, 0.21, 0.9), 10))
	_dlg_panel.anchor_left = 0.5
	_dlg_panel.anchor_right = 0.5
	_dlg_panel.anchor_top = 1.0
	_dlg_panel.anchor_bottom = 1.0
	_dlg_panel.offset_left = -430
	_dlg_panel.offset_right = 430
	_dlg_panel.offset_top = -175
	_dlg_panel.offset_bottom = -20
	_dlg_panel.visible = false

	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 14)

	_dlg_portrait = TextureRect.new()
	_dlg_portrait.custom_minimum_size = Vector2(118, 128)
	_dlg_portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_dlg_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	hb.add_child(_dlg_portrait)

	var vb := VBoxContainer.new()
	vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vb.add_theme_constant_override("separation", 6)
	_dlg_speaker = Label.new()
	_dlg_speaker.add_theme_color_override("font_color", Color(0.68, 0.25, 0.19))
	_dlg_speaker.add_theme_font_size_override("font_size", 16)
	vb.add_child(_dlg_speaker)

	_dlg_text = Label.new()
	_dlg_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_dlg_text.add_theme_color_override("font_color", Color(0.22, 0.16, 0.13))
	_dlg_text.add_theme_font_size_override("font_size", 18)
	_dlg_text.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(_dlg_text)

	var tip := Label.new()
	tip.text = "点击纸条或按空格继续 →"
	tip.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tip.add_theme_color_override("font_color", Color(0.48, 0.39, 0.32))
	tip.add_theme_font_size_override("font_size", 13)
	vb.add_child(tip)

	hb.add_child(vb)
	_dlg_panel.add_child(hb)
	_dlg_panel.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed:
			advance_dialogue()
	)
	_root.add_child(_dlg_panel)


func _build_notebook_modal() -> void:
	_nb_overlay = ColorRect.new()
	_nb_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_nb_overlay.color = Color(0.08, 0.11, 0.16, 0.62)
	_nb_overlay.visible = false

	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _paper_style(Color(0.96, 0.92, 0.82, 0.98), Color(0.36, 0.27, 0.20, 0.95), 12))
	card.set_anchors_preset(Control.PRESET_CENTER)
	card.offset_left = -410
	card.offset_right = 410
	card.offset_top = -255
	card.offset_bottom = 255

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)

	var head := HBoxContainer.new()
	var title := Label.new()
	title.text = "《暑假手账》· 临澧老屋八月"
	title.add_theme_color_override("font_color", Color(0.26, 0.18, 0.13))
	title.add_theme_font_size_override("font_size", 20)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	var close_btn := Button.new()
	close_btn.text = "合上手账 ✕"
	close_btn.pressed.connect(func():
		_nb_overlay.visible = false
		_state.paused = false
	)
	head.add_child(close_btn)
	vb.add_child(head)

	# 5 个纸签页
	var tabs := HBoxContainer.new()
	tabs.add_theme_constant_override("separation", 8)
	var tab_names: Array[String] = ["① 日记碎碎念", "② 风物收集", "③ 奶奶饭桌求生录", "④ 老屋五件旧物", "⑤ 设置与返城"]
	for i in range(tab_names.size()):
		var idx: int = i
		var tb := Button.new()
		tb.text = tab_names[i]
		tb.pressed.connect(func():
			_nb_tab = idx
			_refresh_notebook_body()
		)
		tabs.add_child(tb)
	vb.add_child(tabs)

	_nb_body = RichTextLabel.new()
	_nb_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_nb_body.bbcode_enabled = true
	_nb_body.add_theme_color_override("default_color", Color(0.22, 0.16, 0.13))
	_nb_body.add_theme_font_size_override("normal_font_size", 16)
	vb.add_child(_nb_body)

	card.add_child(vb)
	_nb_overlay.add_child(card)
	_root.add_child(_nb_overlay)


func _build_bag_drawer() -> void:
	_bag_panel = PanelContainer.new()
	_bag_panel.add_theme_stylebox_override("panel", _paper_style(Color(0.95, 0.91, 0.82, 0.96)))
	_bag_panel.anchor_left = 0.5
	_bag_panel.anchor_right = 0.5
	_bag_panel.anchor_top = 1.0
	_bag_panel.anchor_bottom = 1.0
	_bag_panel.offset_left = -330
	_bag_panel.offset_right = 330
	_bag_panel.offset_top = -235
	_bag_panel.offset_bottom = -86
	_bag_panel.visible = false

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 8)
	var h := HBoxContainer.new()
	var lb := Label.new()
	lb.text = "帆布小挎包（上排随身工具 / 下排捡到的小物）"
	lb.add_theme_color_override("font_color", Color(0.30, 0.21, 0.15))
	lb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(lb)
	var cb := Button.new()
	cb.text = "收起"
	cb.pressed.connect(func(): _bag_panel.visible = false)
	h.add_child(cb)
	vb.add_child(h)

	_bag_grid = GridContainer.new()
	_bag_grid.columns = 4
	_bag_grid.add_theme_constant_override("h_separation", 8)
	_bag_grid.add_theme_constant_override("v_separation", 8)
	vb.add_child(_bag_grid)

	_bag_desc = Label.new()
	_bag_desc.text = "点一个小物件细看。"
	_bag_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_bag_desc.add_theme_color_override("font_color", Color(0.35, 0.26, 0.20))
	vb.add_child(_bag_desc)

	_bag_panel.add_child(vb)
	_root.add_child(_bag_panel)


func _build_firecracker_closeup() -> void:
	_fc_panel = PanelContainer.new()
	_fc_panel.add_theme_stylebox_override("panel", _paper_style(Color(0.95, 0.90, 0.80, 0.97), Color(0.55, 0.25, 0.18, 0.95), 12))
	_fc_panel.set_anchors_preset(Control.PRESET_CENTER)
	_fc_panel.offset_left = -260
	_fc_panel.offset_right = 260
	_fc_panel.offset_top = -155
	_fc_panel.offset_bottom = 155
	_fc_panel.visible = false

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	var t := Label.new()
	t.text = "堂屋竹匾台 · 帮奶奶扎红鞭炮"
	t.add_theme_color_override("font_color", Color(0.68, 0.22, 0.16))
	t.add_theme_font_size_override("font_size", 19)
	vb.add_child(t)

	_fc_status = Label.new()
	_fc_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_fc_status.add_theme_color_override("font_color", Color(0.24, 0.17, 0.13))
	vb.add_child(_fc_status)

	_fc_progress = ProgressBar.new()
	_fc_progress.max_value = 3.0
	_fc_progress.value = 0.0
	vb.add_child(_fc_progress)

	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 10)
	_fc_btn = Button.new()
	_fc_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_fc_btn.pressed.connect(_advance_firecracker_step)
	hb.add_child(_fc_btn)
	var cancel := Button.new()
	cancel.text = "先停手"
	cancel.pressed.connect(func():
		_fc_panel.visible = false
		_state.paused = false
	)
	hb.add_child(cancel)
	vb.add_child(hb)

	_fc_panel.add_child(vb)
	_root.add_child(_fc_panel)


func _build_dust_closeup() -> void:
	_dust_panel = PanelContainer.new()
	_dust_panel.add_theme_stylebox_override("panel", _paper_style(Color(0.95, 0.90, 0.80, 0.97), Color(0.45, 0.31, 0.21, 0.95), 12))
	_dust_panel.set_anchors_preset(Control.PRESET_CENTER)
	_dust_panel.offset_left = -255
	_dust_panel.offset_right = 255
	_dust_panel.offset_top = -175
	_dust_panel.offset_bottom = 175
	_dust_panel.visible = false

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	var t := Label.new()
	t.text = "老木碗柜顶 · 锈铁盒擦灰"
	t.add_theme_color_override("font_color", Color(0.32, 0.21, 0.14))
	t.add_theme_font_size_override("font_size", 19)
	vb.add_child(t)

	_dust_hint = Label.new()
	_dust_hint.text = "在铁盒盖上来回拖擦，把多年灶灰抹掉："
	_dust_hint.add_theme_color_override("font_color", Color(0.28, 0.21, 0.16))
	vb.add_child(_dust_hint)

	# 底层亮铁盒 + 上层积灰蒙版
	var box_wrap := PanelContainer.new()
	box_wrap.custom_minimum_size = Vector2(440, 140)
	var inner_sb := StyleBoxFlat.new()
	inner_sb.bg_color = Color(0.62, 0.34, 0.24, 1.0)
	inner_sb.border_color = Color(0.34, 0.20, 0.14)
	inner_sb.set_border_width_all(3)
	inner_sb.set_corner_radius_all(8)
	box_wrap.add_theme_stylebox_override("panel", inner_sb)

	var inner_lbl := Label.new()
	inner_lbl.text = "【 2000–2005 广州 — 常德 硬卧票根 一叠 】\n奶奶嘴硬说留着引柴火，却一张张压得平平整整。"
	inner_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	inner_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	inner_lbl.add_theme_color_override("font_color", Color(0.98, 0.94, 0.85))
	box_wrap.add_child(inner_lbl)

	_dust_cover = ColorRect.new()
	_dust_cover.color = Color(0.35, 0.33, 0.31, 0.94)
	_dust_cover.set_anchors_preset(Control.PRESET_FULL_RECT)
	_dust_cover.gui_input.connect(_on_dust_scrub)
	box_wrap.add_child(_dust_cover)
	vb.add_child(box_wrap)

	_dust_prog = ProgressBar.new()
	_dust_prog.max_value = 100.0
	vb.add_child(_dust_prog)

	var cls := Button.new()
	cls.text = "收进《暑假手账》并关闭"
	cls.pressed.connect(func():
		_dust_panel.visible = false
		_state.paused = false
	)
	vb.add_child(cls)

	_dust_panel.add_child(vb)
	_root.add_child(_dust_panel)


func set_scene_title(t: String) -> void:
	if _scene_title_label != null:
		_scene_title_label.text = "· " + t


func start_dialogue(speaker: String, lines: Array[String], portrait_key: String = "girl", cb: Callable = Callable()) -> void:
	_dlg_speaker.text = speaker
	_dlg_lines = lines
	_dlg_idx = 0
	_dlg_cb = cb
	var p_path: String = "res://assets/2d/portraits/grandma_front.png" if portrait_key == "grandma" else "res://assets/2d/portraits/girl_front.png"
	if ResourceLoader.exists(p_path):
		_dlg_portrait.texture = load(p_path) as Texture2D
	_dlg_text.text = _dlg_lines[0] if not _dlg_lines.is_empty() else ""
	_dlg_panel.visible = true
	_state.paused = true


func is_modal_open() -> bool:
	return _dlg_panel.visible or _nb_overlay.visible or _fc_panel.visible or _dust_panel.visible


func advance_dialogue() -> void:
	if not _dlg_panel.visible:
		return
	_dlg_idx += 1
	if _dlg_idx >= _dlg_lines.size():
		_dlg_panel.visible = false
		_state.paused = false
		if _dlg_cb.is_valid():
			_dlg_cb.call()
	else:
		_dlg_text.text = _dlg_lines[_dlg_idx]


func open_firecracker_minigame() -> void:
	_fc_step = 0
	_fc_progress.value = 0.0
	_fc_status.text = "第 1 步：把筐里散着的红纸炮筒一排排码齐。"
	_fc_btn.text = "划齐红纸炮筒 (1/3)"
	_fc_panel.visible = true
	_state.paused = true


func _advance_firecracker_step() -> void:
	_fc_step += 1
	_fc_progress.value = float(_fc_step)
	if _fc_step == 1:
		_fc_status.text = "第 2 步：按节奏左右交叉穿麻绳引线，把炮头编紧！"
		_fc_btn.text = "左右穿引结鞭 (2/3)"
	elif _fc_step == 2:
		_fc_status.text = "第 3 步：收口扎紧成一盘，整齐码回竹筐里。"
		_fc_btn.text = "捆扎入筐 (3/3)"
	else:
		_fc_panel.visible = false
		_state.paused = false
		_state.add_money(1.5)
		_state.grandma_affection += 1
		var banter: Array = _state.data.get("firecracker_banter", [])
		var line: String = str(banter[_state.grandma_affection % maxi(1, banter.size())]) if not banter.is_empty() else "奶奶：这回结得倒齐整，拿着这块钱买汤圆去。"
		_state.add_diary("8月%d日 · 午后在堂屋帮奶奶扎红鞭炮，她嘴上唠叨，手里又往我兜里塞了一块五毛零钱。" % _state.day)
		start_dialogue("奶奶", [line], "grandma", func(): firecracker_completed.emit())


func open_kitchen_dust_minigame() -> void:
	if not _state.is_kitchen_skylight_active() and not bool(_state.discovered_relics.get("kitchen_tickets", false)):
		start_dialogue("老木碗柜", ["碗柜顶落了厚厚一层灰，好像压着个东西，下午 15:00～16:30 天窗斜光照过来时看得更清楚。"], "girl")
		return
	_dust_pct = 100.0 if bool(_state.discovered_relics.get("kitchen_tickets", false)) else 0.0
	_dust_done = (_dust_pct >= 100.0)
	_dust_prog.value = _dust_pct
	_dust_cover.color.a = 0.0 if _dust_done else 0.94
	_dust_hint.text = "早已擦净，旧票根已经收进《暑假手账》。" if _dust_done else "按住鼠标在灰蒙蒙的铁盒盖上来回拖擦："
	_dust_panel.visible = true
	_state.paused = true


func _on_dust_scrub(ev: InputEvent) -> void:
	if _dust_done:
		return
	var do_scrub: bool = false
	if ev is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		do_scrub = true
	elif ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed:
		do_scrub = true
	if do_scrub:
		_dust_pct = minf(100.0, _dust_pct + 4.5)
		_dust_prog.value = _dust_pct
		_dust_cover.color.a = 0.94 * (1.0 - _dust_pct / 100.0)
		if _dust_pct >= 100.0:
			_dust_done = true
			_dust_hint.text = "擦亮了！盒里整整齐齐码着 2000–2005 广州—常德 火车票根！"
			_state.mark_relic_found("kitchen_tickets")
			kitchen_relic_completed.emit()


func open_notebook(tab_idx: int = 0) -> void:
	_nb_tab = tab_idx
	_refresh_notebook_body()
	_nb_overlay.visible = true
	_state.paused = true


func _refresh_notebook_body() -> void:
	if _nb_body == null or _state == null:
		return
	var txt: String = ""
	if _nb_tab == 0:
		txt += "[b]八月随笔与涂鸦[/b]\n\n"
		for d in _state.diary_entries:
			txt += "• " + d + "\n\n"
	elif _nb_tab == 1:
		txt += "[b]临澧风物采集图鉴[/b]\n\n"
		txt += "• 已解锁合口镇赶场风物：待过乡道后沿河滩与大汤圆摊补充。\n"
		txt += "• 当前状态：第 %d 天 · %s（无截止日期，慢慢过完这个八月）。" % [_state.day, _state.get_period_label()]
	elif _nb_tab == 2:
		txt += "[b]《奶奶饭桌求生录》[/b]\n\n"
		var c_arr: Array = _state.data.get("dark_cuisine", [])
		for c_item in c_arr:
			var c: Dictionary = c_item
			var ok: bool = bool(_state.unlocked_cuisine.get(str(c.get("id", "")), false))
			if ok:
				txt += "• [b]%s[/b]：%s\n\n" % [str(c.get("name", "")), str(c.get("desc", ""))]
			else:
				txt += "• [color=#7a695b]？？？[/color]（未尝到）\n\n"
	elif _nb_tab == 3:
		txt += "[b]老屋六间房 · 五件旧物暗线[/b]\n\n"
		var r_arr: Array = _state.data.get("relics", [])
		for r_item in r_arr:
			var r: Dictionary = r_item
			var found: bool = bool(_state.discovered_relics.get(str(r.get("id", "")), false))
			var tag: String = "[color=#b84434][已找到][/color]" if found else "[待发现]"
			txt += "• %s [b]%s — %s[/b]\n  线索：%s\n\n" % [tag, str(r.get("room", "")), str(r.get("name", "")), str(r.get("hint", ""))]
	else:
		txt += "[b]设置与八月进度[/b]\n\n"
		txt += "• 时间制：《星露谷物语》式无限八月，无强制倒计时。\n"
		txt += "• 返城终幕入口：集齐老屋五件旧物后，于卧室收拾行李自由触发《路上小心》。"
	_nb_body.text = txt


func _refresh_bag() -> void:
	for c in _bag_grid.get_children():
		c.queue_free()
	for it in _state.inventory:
		var item: Dictionary = it
		var b := Button.new()
		b.text = str(item.get("name", ""))
		b.pressed.connect(func(): _bag_desc.text = "%s：%s" % [str(item.get("name", "")), str(item.get("desc", ""))])
		_bag_grid.add_child(b)


func _on_time_updated(day: int, _total_min: float, is_market: bool, _weather: String) -> void:
	if _time_label != null:
		_time_label.text = "8月%d日 · %s %s" % [day, _state.get_period_label(), _state.get_formatted_clock()]
	if _market_stamp != null:
		_market_stamp.visible = is_market


func _on_money_changed(amount: float) -> void:
	if _money_label != null:
		_money_label.text = "皱巴零钱：¥ %.1f" % amount


func _on_battery_changed(level: float, fl_on: bool) -> void:
	if _bat_bar != null:
		_bat_bar.value = level * 100.0
	if _btn_flashlight != null:
		_btn_flashlight.text = "手电筒：开" if fl_on else "手电筒：关"
