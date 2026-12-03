class_name PlayerController
extends CharacterBody3D

signal room_changed(room_name: String, room_hint: String, is_indoor: bool)
signal nearby_interactable_changed(interactable: Dictionary)

@export var move_speed: float = 4.6

var sprite: Sprite3D
var flashlight: SpotLight3D
var camera: Camera3D
var click_marker: MeshInstance3D

var _rooms: Array = []
var _interactables: Array = []
var _current_room_id: String = ""
var _current_interactable_id: String = ""

var _joy_input: Vector2 = Vector2.ZERO
var _click_target: Vector3 = Vector3.ZERO
var _has_click_target: bool = false
var _facing_dir: float = 1.0
var _flip_scale_x: float = 1.0
var _walk_bob_t: float = 0.0
var _input_locked: bool = false

const CAM_OFFSET := Vector3(0.0, 6.8, 8.6)
const CAM_LOOK_OFFSET := Vector3(0.0, 0.8, -0.5)


func setup(rooms_data: Array, interactables_data: Array, cam: Camera3D) -> void:
	_rooms = rooms_data
	_interactables = interactables_data
	camera = cam

	# 碰撞胶囊
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.34
	cap.height = 1.2
	cs.shape = cap
	cs.position = Vector3(0.0, 0.65, 0.0)
	add_child(cs)

	# 毛笔纸片主角
	sprite = Sprite3D.new()
	sprite.name = "PlayerSprite"
	var tex := BrushArtFactory.create_character_texture(Color(0.86, 0.56, 0.28), Color(0.95, 0.84, 0.72), Color(0.16, 0.14, 0.14), 124)
	sprite.texture = tex
	sprite.pixel_size = 0.012
	sprite.centered = true
	sprite.offset = Vector2(0.0, float(tex.get_height()) * 0.5)
	sprite.shaded = true
	sprite.double_sided = true
	sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS
	sprite.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(sprite)

	# 夜晚手电筒锥形光
	flashlight = SpotLight3D.new()
	flashlight.name = "Flashlight"
	flashlight.position = Vector3(0.0, 0.9, 0.0)
	flashlight.light_color = Color(1.0, 0.92, 0.72)
	flashlight.spot_range = 10.5
	flashlight.spot_angle = 32.0
	flashlight.light_energy = 0.0
	add_child(flashlight)

	# 点地移动淡墨圆环标记
	click_marker = MeshInstance3D.new()
	var ring := CylinderMesh.new()
	ring.top_radius = 0.36
	ring.bottom_radius = 0.36
	ring.height = 0.02
	click_marker.mesh = ring
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color(0.16, 0.13, 0.10, 0.55)
	click_marker.material_override = m
	click_marker.visible = false
	get_parent().add_child(click_marker)

	# 出生在正方形大厅里，正对老门望向沃场与水田
	position = Vector3(-0.6, 0.0, -0.4)
	if camera != null:
		camera.position = position + CAM_OFFSET
		camera.look_at(position + CAM_LOOK_OFFSET, Vector3.UP)

	_check_room()
	_check_interactables()


func set_joystick_input(vec: Vector2) -> void:
	_joy_input = vec
	if vec.length() > 0.08:
		_has_click_target = false
		if click_marker != null:
			click_marker.visible = false


func set_click_move_target(world_point: Vector3) -> void:
	if _input_locked:
		return
	_click_target = Vector3(world_point.x, 0.0, world_point.z)
	_has_click_target = true
	if click_marker != null:
		click_marker.position = Vector3(world_point.x, 0.06, world_point.z)
		click_marker.visible = true


func set_input_locked(locked: bool) -> void:
	_input_locked = locked
	if locked:
		_joy_input = Vector2.ZERO
		_has_click_target = false
		if click_marker != null:
			click_marker.visible = false


func set_flashlight_enabled(enabled: bool) -> void:
	if flashlight != null:
		flashlight.light_energy = 3.2 if enabled else 0.0


func _physics_process(delta: float) -> void:
	var move_dir := Vector2.ZERO

	if not _input_locked:
		var kb := Input.get_vector("move_left", "move_right", "move_up", "move_down")
		if kb.length() > 0.05:
			move_dir = kb
			_has_click_target = false
			if click_marker != null:
				click_marker.visible = false
		elif _joy_input.length() > 0.08:
			move_dir = _joy_input
		elif _has_click_target:
			var to_target := Vector2(_click_target.x - position.x, _click_target.z - position.z)
			if to_target.length() <= 0.25:
				_has_click_target = false
				if click_marker != null:
					click_marker.visible = false
			else:
				move_dir = to_target.normalized()

	var vel_xz := move_dir.limit_length(1.0) * move_speed
	velocity = Vector3(vel_xz.x, 0.0, vel_xz.y)
	move_and_slide()
	position.y = 0.0

	# 纸片左右翻面弹跳与行走微颠簸
	if vel_xz.length() > 0.15:
		if absf(vel_xz.x) > 0.1:
			_facing_dir = 1.0 if vel_xz.x > 0.0 else -1.0
		_walk_bob_t += delta * 12.0
		sprite.position.y = absf(sin(_walk_bob_t)) * 0.10
		# 手电筒随朝向转动
		var target_yaw := atan2(-vel_xz.x, -vel_xz.y)
		flashlight.rotation.y = lerp_angle(flashlight.rotation.y, target_yaw, clampf(delta * 10.0, 0.0, 1.0))
	else:
		sprite.position.y = lerpf(sprite.position.y, 0.0, clampf(delta * 12.0, 0.0, 1.0))

	_flip_scale_x = lerpf(_flip_scale_x, _facing_dir, clampf(delta * 16.0, 0.0, 1.0))
	var safe_x := _flip_scale_x if absf(_flip_scale_x) > 0.05 else 0.05
	sprite.scale.x = safe_x

	# 摄像机平滑斜视角跟随
	if camera != null:
		var desired := position + CAM_OFFSET
		camera.position = camera.position.lerp(desired, clampf(delta * 6.0, 0.0, 1.0))
		camera.look_at(position + CAM_LOOK_OFFSET, Vector3.UP)

	_check_room()
	_check_interactables()


func _check_room() -> void:
	for r in _rooms:
		var rmin: Array = r.get("min", [0, 0])
		var rmax: Array = r.get("max", [0, 0])
		if position.x >= float(rmin[0]) and position.x <= float(rmax[0]) and position.z >= float(rmin[1]) and position.z <= float(rmax[1]):
			var rid := String(r.get("id", ""))
			if rid != _current_room_id:
				_current_room_id = rid
				room_changed.emit(String(r.get("name", "")), String(r.get("hint", "")), bool(r.get("indoor", false)))
			return


func _check_interactables() -> void:
	var best: Dictionary = {}
	var best_dist := 999.0
	for item in _interactables:
		var p: Array = item.get("pos", [0, 0])
		var rad := float(item.get("radius", 2.0))
		var d := Vector2(position.x - float(p[0]), position.z - float(p[1])).length()
		if d <= rad and d < best_dist:
			best_dist = d
			best = item

	var new_id := String(best.get("id", ""))
	if new_id != _current_interactable_id:
		_current_interactable_id = new_id
		nearby_interactable_changed.emit(best)
