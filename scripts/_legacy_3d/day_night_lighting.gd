class_name DayNightLighting
extends Node3D

var sun_light: DirectionalLight3D
var world_env: WorldEnvironment
var skylight_beam: MeshInstance3D
var skylight_spot: SpotLight3D
var indoor_lamps: Array[OmniLight3D] = []

var _indoor_blend: float = 1.0 # 1 = 室内压暗对比，0 = 室外明朗
var _target_indoor: float = 1.0
var _current_minutes: float = 450.0


func setup(parent_root: Node3D) -> void:
	# 太阳方向光（实时昼夜旋转 + 投影）
	sun_light = DirectionalLight3D.new()
	sun_light.name = "SunLight"
	sun_light.shadow_enabled = true
	sun_light.shadow_bias = 0.05
	sun_light.shadow_opacity = 0.72
	parent_root.add_child(sun_light)

	# 环境光与天色
	world_env = WorldEnvironment.new()
	world_env.name = "WorldEnv"
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.58, 0.72, 0.66)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.68, 0.74, 0.68)
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	world_env.environment = env
	parent_root.add_child(world_env)

	# 厨房天窗斜射光柱（视觉锚点）
	skylight_beam = MeshInstance3D.new()
	skylight_beam.name = "KitchenSkylightBeam"
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.55
	cyl.bottom_radius = 1.15
	cyl.height = 4.6
	skylight_beam.mesh = cyl
	var beam_mat := StandardMaterial3D.new()
	beam_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	beam_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	beam_mat.albedo_color = Color(1.0, 0.96, 0.78, 0.20)
	beam_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	beam_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	skylight_beam.material_override = beam_mat
	skylight_beam.position = Vector3(-0.6, 2.0, -6.1)
	skylight_beam.rotation_degrees = Vector3(12, 0, -14)
	parent_root.add_child(skylight_beam)

	skylight_spot = SpotLight3D.new()
	skylight_spot.name = "KitchenSkylightSpot"
	skylight_spot.position = Vector3(-0.6, 4.1, -6.1)
	skylight_spot.rotation_degrees = Vector3(-78, 0, 0)
	skylight_spot.spot_range = 7.5
	skylight_spot.spot_angle = 26.0
	skylight_spot.light_color = Color(1.0, 0.95, 0.80)
	skylight_spot.light_energy = 2.6
	parent_root.add_child(skylight_spot)

	# 老屋室内昏黄钨丝灯（大厅 + 厨房 + 卧室）
	var lamp_positions := [
		Vector3(0.0, 2.8, -1.1),
		Vector3(-0.6, 2.7, -6.0),
		Vector3(-5.0, 2.7, 0.0)
	]
	for i in range(lamp_positions.size()):
		var lamp := OmniLight3D.new()
		lamp.name = "IndoorLamp_%d" % i
		lamp.position = lamp_positions[i]
		lamp.light_color = Color(1.0, 0.77, 0.46)
		lamp.omni_range = 7.5
		lamp.omni_attenuation = 1.35
		lamp.light_energy = 0.0
		parent_root.add_child(lamp)
		indoor_lamps.append(lamp)


func set_indoor_state(is_indoor: bool) -> void:
	_target_indoor = 1.0 if is_indoor else 0.0


func update_for_minutes(total_minutes: float) -> void:
	_current_minutes = total_minutes
	_apply_lighting()


func _process(delta: float) -> void:
	if not is_equal_approx(_indoor_blend, _target_indoor):
		_indoor_blend = lerpf(_indoor_blend, _target_indoor, clampf(delta * 4.5, 0.0, 1.0))
		_apply_lighting()


func _apply_lighting() -> void:
	if sun_light == null or world_env == null:
		return

	var hour := _current_minutes / 60.0
	# 太阳从东 (+X) 到西 (-X) 跨过天空，06:00 ~ 19:00
	var day_t := clampf((hour - 6.0) / 13.0, 0.0, 1.0)
	var yaw := lerpf(-68.0, 68.0, day_t)
	var pitch := lerpf(-22.0, -70.0, sin(day_t * PI))
	sun_light.rotation_degrees = Vector3(pitch, yaw, 0.0)

	# 分段插值色温、亮度与天色
	var sun_col: Color
	var sun_energy: float
	var amb_col: Color
	var amb_energy: float
	var sky_col: Color
	var lamp_energy: float = 0.0
	var skylight_alpha: float = 0.0

	if hour < 9.5:
		# 清晨青白 -> 上午明亮
		var t := clampf((hour - 7.0) / 2.5, 0.0, 1.0)
		sun_col = Color(0.92, 0.96, 1.0).lerp(Color(1.0, 0.97, 0.88), t)
		sun_energy = lerpf(1.15, 1.65, t)
		amb_col = Color(0.56, 0.67, 0.66).lerp(Color(0.70, 0.78, 0.68), t)
		amb_energy = lerpf(0.52, 0.68, t)
		sky_col = Color(0.60, 0.76, 0.74).lerp(Color(0.68, 0.84, 0.78), t)
		skylight_alpha = lerpf(0.10, 0.18, t)
	elif hour < 14.5:
		# 正午白晃晃烈日，天窗光柱最明显
		var t := clampf((hour - 9.5) / 5.0, 0.0, 1.0)
		var peak := sin(t * PI)
		sun_col = Color(1.0, 0.97, 0.88).lerp(Color(1.0, 0.99, 0.93), peak)
		sun_energy = lerpf(1.65, 2.05, peak)
		amb_col = Color(0.70, 0.78, 0.68).lerp(Color(0.80, 0.84, 0.74), peak)
		amb_energy = lerpf(0.68, 0.78, peak)
		sky_col = Color(0.68, 0.84, 0.78).lerp(Color(0.78, 0.89, 0.84), peak)
		skylight_alpha = lerpf(0.18, 0.28, peak)
	elif hour < 19.0:
		# 下午 -> 滚烫橘红黄昏
		var t := clampf((hour - 14.5) / 4.5, 0.0, 1.0)
		sun_col = Color(1.0, 0.95, 0.84).lerp(Color(1.0, 0.56, 0.28), t)
		sun_energy = lerpf(1.65, 0.85, t)
		amb_col = Color(0.70, 0.75, 0.64).lerp(Color(0.56, 0.42, 0.38), t)
		amb_energy = lerpf(0.66, 0.42, t)
		sky_col = Color(0.70, 0.82, 0.76).lerp(Color(0.58, 0.42, 0.36), t)
		skylight_alpha = lerpf(0.18, 0.06, t)
		lamp_energy = lerpf(0.0, 1.35, clampf((hour - 17.5) / 1.5, 0.0, 1.0))
	else:
		# 夜晚黛蓝 + 室内暖黄灯
		var t := clampf((hour - 19.0) / 1.5, 0.0, 1.0)
		sun_col = Color(0.42, 0.48, 0.70).lerp(Color(0.28, 0.38, 0.65), t)
		sun_energy = lerpf(0.45, 0.24, t)
		amb_col = Color(0.24, 0.30, 0.44).lerp(Color(0.14, 0.20, 0.34), t)
		amb_energy = lerpf(0.32, 0.22, t)
		sky_col = Color(0.18, 0.23, 0.35).lerp(Color(0.08, 0.11, 0.20), t)
		skylight_alpha = 0.0
		lamp_energy = 2.15

	# 进老屋时适度压暗环境光，凸显“暗木室内 vs 门外亮绿田野”的对比
	var indoor_dim := lerpf(1.0, 0.62, _indoor_blend)
	var env := world_env.environment
	sun_light.light_color = sun_col
	sun_light.light_energy = sun_energy
	env.ambient_light_color = amb_col.lerp(Color(0.32, 0.26, 0.22), _indoor_blend * 0.45)
	env.ambient_light_energy = amb_energy * indoor_dim
	env.background_color = sky_col

	# 室内钨丝灯（白天在昏暗室内也给一点极微弱暖调，夜晚全亮）
	var final_lamp := maxf(lamp_energy, 0.22 * _indoor_blend)
	for lamp in indoor_lamps:
		lamp.light_energy = final_lamp

	# 厨房天窗光柱随太阳位置微移
	if skylight_beam != null:
		var beam_mat := skylight_beam.material_override as StandardMaterial3D
		if beam_mat != null:
			beam_mat.albedo_color = Color(sun_col.r, sun_col.g, sun_col.b, skylight_alpha)
		skylight_beam.visible = skylight_alpha > 0.01
		skylight_beam.rotation_degrees = Vector3(10.0, 0.0, lerpf(24.0, -24.0, day_t))
		skylight_beam.position = Vector3(-0.6 + lerpf(-0.45, 0.45, day_t), 2.0, -6.1)
	if skylight_spot != null:
		skylight_spot.light_energy = skylight_alpha * 11.0
		skylight_spot.light_color = sun_col
		skylight_spot.position = Vector3(-0.6 + lerpf(-0.55, 0.55, day_t), 4.0, -6.1)
