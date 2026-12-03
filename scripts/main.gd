extends Node

var _state: GameState
var _map_layer: CanvasLayer
var _map_view: MapView
var _scene_view: Scene2DView
var _ui_hud: UiHud
var _in_map: bool = true


func _ready() -> void:
	_state = GameState.new()
	_state.name = "GameState"
	add_child(_state)
	_state.load_data("res://data/game_data.json")

	_scene_view = Scene2DView.new()
	_scene_view.name = "Scene2DView"
	add_child(_scene_view)
	_scene_view.setup(_state)
	_scene_view.visible = false

	# 把方案 6 手账地图放进独立 CanvasLayer(layer=2)，彻底隔离实景层的 CanvasModulate
	_map_layer = CanvasLayer.new()
	_map_layer.name = "MapLayer"
	_map_layer.layer = 2
	add_child(_map_layer)

	_map_view = MapView.new()
	_map_view.name = "MapView"
	_map_layer.add_child(_map_view)
	_map_view.setup(_state)

	_ui_hud = UiHud.new()
	_ui_hud.name = "UiHud"
	add_child(_ui_hud)
	_ui_hud.setup(_state)

	_map_view.enter_scene_requested.connect(_on_enter_scene)
	_scene_view.request_open_map.connect(_open_map)
	_scene_view.interact_requested.connect(_on_interact_requested)

	_ui_hud.toggle_map_requested.connect(func():
		if _in_map:
			_on_enter_scene(_scene_view.get_current_scene_id())
		else:
			_open_map()
	)
	_ui_hud.time_jump_requested.connect(func(h: int, m: int): _state.set_hour_minute(h, m))
	_ui_hud.weather_requested.connect(func(w: String): _state.set_weather(w))

	var user_args: PackedStringArray = OS.get_cmdline_user_args()
	if "--capture-demo" in user_args:
		_run_capture_demo()
		return

	_open_map()


func _process(delta: float) -> void:
	if _state != null:
		_state.advance_clock(delta)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("interact"):
		if _ui_hud.is_modal_open():
			_ui_hud.advance_dialogue()
		elif not _in_map:
			_scene_view.trigger_nearby_interaction()


func _open_map() -> void:
	_in_map = true
	_scene_view.visible = false
	_map_layer.visible = true
	_map_view.visible = true
	_map_view.reset_lens_for_display()
	_ui_hud.set_scene_title("《暑假手账》大地图")


func _on_enter_scene(scene_id: String) -> void:
	_in_map = false
	_map_view.visible = false
	_map_layer.visible = false
	_scene_view.visible = true
	_scene_view.enter_scene(scene_id)
	_ui_hud.set_scene_title(_scene_view.get_current_scene_title())


func _on_interact_requested(item: Dictionary) -> void:
	var act: String = str(item.get("action", "dialogue"))
	if act == "firecracker":
		_ui_hud.open_firecracker_minigame()
	elif act == "kitchen_relic":
		_ui_hud.open_kitchen_dust_minigame()
	else:
		var raw_lines: Array = item.get("lines", [])
		var lines: Array[String] = []
		for l in raw_lines:
			lines.append(str(l))
		_ui_hud.start_dialogue(str(item.get("label", "随想")), lines, "girl")


func _run_capture_demo() -> void:
	var out_dir: String = "C:/Users/Rsrnl/.gemini/antigravity/brain/3fb10656-6db8-4d5a-bf1a-906dbba10f00/scratch/godot_verify"
	DirAccess.make_dir_recursive_absolute(out_dir)
	_state.paused = true

	# 1. 方案 6 手账放大镜大地图
	_open_map()
	_map_view.set_lens_uv(Vector2(0.34, 0.41))
	await _wait_frames(5)
	_save_shot(out_dir + "/01_plan6_map.png")

	# 2. 方案 7 柴火厨房 15:30 午后天窗光柱 + 碗柜顶反光 + 法线角色踏地投影
	_state.set_weather("sunny")
	_state.set_hour_minute(15, 30)
	_state.flashlight_on = false
	_state.emit_all()
	_on_enter_scene("kitchen")
	_scene_view.set_demo_pose(Vector2(545, 615), "side", true, Vector2(400, 400))
	await _wait_frames(5)
	_save_shot(out_dir + "/02_kitchen_1530.png")

	# 3. 方案 7 柴火厨房 21:00 停电夜 + 手电筒扫过法线贴图砖灶与角色
	_state.set_weather("power_outage")
	_state.set_hour_minute(21, 0)
	_state.flashlight_on = true
	_state.emit_all()
	_scene_view.set_demo_pose(Vector2(610, 618), "front", false, Vector2(760, 520))
	await _wait_frames(5)
	_save_shot(out_dir + "/03_kitchen_night_flashlight.png")

	# 4. 方案 7 堂屋正午：奶奶 + 红鞭炮筐 + 门槛暖光 + 女孩
	_state.set_weather("sunny")
	_state.set_hour_minute(12, 15)
	_state.flashlight_on = false
	_state.emit_all()
	_on_enter_scene("hall")
	_scene_view.set_demo_pose(Vector2(560, 610), "front", false, Vector2(640, 500))
	await _wait_frames(5)
	_save_shot(out_dir + "/04_hall_day.png")

	print("[CaptureDemo] All 4 screenshots saved cleanly.")
	get_tree().quit()


func _wait_frames(n: int) -> void:
	for _i in range(n):
		await get_tree().process_frame


func _save_shot(abs_path: String) -> void:
	var img: Image = get_viewport().get_texture().get_image()
	if img != null:
		img.save_png(abs_path)
		print("[CaptureDemo] Saved " + abs_path)
