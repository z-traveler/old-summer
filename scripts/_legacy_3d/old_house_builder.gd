class_name OldHouseBuilder
extends Node3D

## 构建临澧老屋 3x2 六间房白模（其余五间房均直通大厅）+ 门外沃场 + 绿油油水田 + 后门鸡圈柚子树。

var roof_root: Node3D
var roof_materials: Array[StandardMaterial3D] = []
var sway_nodes: Array[Node3D] = []

var _roof_alpha: float = 0.0
var _target_roof_alpha: float = 0.0
var _sway_time: float = 0.0


func build_world() -> void:
	_build_ground_and_fields()
	_build_old_house_walls()
	_build_roof()
	_build_props_and_characters()


func set_roof_visible(show_roof: bool) -> void:
	_target_roof_alpha = 1.0 if show_roof else 0.0


func _process(delta: float) -> void:
	# 屋顶平滑淡入淡出
	if not is_equal_approx(_roof_alpha, _target_roof_alpha):
		_roof_alpha = lerpf(_roof_alpha, _target_roof_alpha, clampf(delta * 5.0, 0.0, 1.0))
		for mat in roof_materials:
			var c := mat.albedo_color
			c.a = _roof_alpha
			mat.albedo_color = c
		if roof_root != null:
			roof_root.visible = _roof_alpha > 0.03

	# 稻穗轻微风吹摆动
	_sway_time += delta * 1.8
	for i in range(sway_nodes.size()):
		var n := sway_nodes[i]
		n.rotation.z = sin(_sway_time + float(i) * 0.7) * 0.06


func _build_ground_and_fields() -> void:
	# 1. 大地底板（带碰撞体供玩家走动与点地射线检测）
	var base_floor := _create_box(
		"WorldGround",
		Vector3(0, -0.25, 4.0),
		Vector3(44.0, 0.5, 48.0),
		Color(0.36, 0.48, 0.25),
		true
	)
	base_floor.set_meta("walkable_ground", true)

	# 2. 老屋室内深色水泥/老木地板（营造昏暗感）
	_create_box("HouseFloor_Front", Vector3(0.0, 0.02, -2.1), Vector3(14.8, 0.04, 8.2), Color(0.24, 0.20, 0.17), false)
	_create_box("HouseFloor_Kitchen", Vector3(0.0, 0.02, -6.2), Vector3(5.6, 0.04, 4.0), Color(0.20, 0.17, 0.15), false)
	# 木门槛（老门视觉锚点）
	_create_box("ThresholdWood", Vector3(0.0, 0.07, 2.0), Vector3(2.3, 0.14, 0.28), Color(0.34, 0.21, 0.12), false)

	# 3. 门外沃场（晒谷空地）
	_create_box("WochangGround", Vector3(0.0, 0.015, 5.75), Vector3(20.0, 0.03, 7.5), Color(0.68, 0.62, 0.49), false)
	# 晒着的金黄稻谷区
	_create_box("GrainMat", Vector3(-2.8, 0.04, 5.6), Vector3(4.6, 0.04, 3.2), Color(0.86, 0.72, 0.30), false)

	# 4. 门外连片绿油油水田 + 田埂
	_create_box("PaddyLeft", Vector3(-7.0, 0.02, 16.5), Vector3(12.2, 0.04, 13.0), Color(0.32, 0.62, 0.24), false)
	_create_box("PaddyRight", Vector3(7.0, 0.02, 16.5), Vector3(12.2, 0.04, 13.0), Color(0.36, 0.66, 0.26), false)
	# 中间泥巴田埂
	_create_box("RidgeCenter", Vector3(0.0, 0.05, 16.5), Vector3(1.6, 0.08, 13.5), Color(0.55, 0.47, 0.34), false)

	# 5. 后门鸡圈泥地
	_create_box("BackyardGround", Vector3(0.0, 0.015, -11.0), Vector3(11.0, 0.03, 5.6), Color(0.45, 0.39, 0.28), false)

	# 6. 右侧吵过架邻居奶奶的院墙边界（视觉暗示）
	_create_box("NeighborWall", Vector3(11.2, 1.0, 3.0), Vector3(0.4, 2.0, 13.0), Color(0.56, 0.33, 0.25), true)


func _build_old_house_walls() -> void:
	# 昏暗老屋墙体配色：老土砖/旧灰墙，高度 2.35m（斜视角下既有压迫感又方便看清六间房）
	var wall_col := Color(0.35, 0.29, 0.24)
	var inner_col := Color(0.28, 0.22, 0.18)
	var h := 2.35
	var t := 0.26

	# --- 外墙 ---
	# 前墙（Z = 2.0），中央 [-1.1, 1.1] 敞开为老门
	_create_wall("FrontWall_L", Vector3(-4.25, h * 0.5, 2.0), Vector3(6.3, h, t), wall_col)
	_create_wall("FrontWall_R", Vector3(4.25, h * 0.5, 2.0), Vector3(6.3, h, t), wall_col)
	# 老门门框立柱（加深老门构图存在感）
	_create_wall("DoorFrame_L", Vector3(-1.15, h * 0.55, 2.0), Vector3(0.22, h * 1.1, 0.34), Color(0.22, 0.14, 0.09))
	_create_wall("DoorFrame_R", Vector3(1.15, h * 0.55, 2.0), Vector3(0.22, h * 1.1, 0.34), Color(0.22, 0.14, 0.09))

	# 左右外墙（覆盖前排卧室/农具房与后排农药房/澡房，Z ∈ [-6.2, 2.0]）
	_create_wall("OuterWall_W", Vector3(-7.4, h * 0.5, -2.1), Vector3(t, h, 8.4), wall_col)
	_create_wall("OuterWall_E", Vector3(7.4, h * 0.5, -2.1), Vector3(t, h, 8.4), wall_col)

	# 后排左右房间的北外墙（Z = -6.2）
	_create_wall("BackWall_NW", Vector3(-5.1, h * 0.5, -6.2), Vector3(4.8, h, t), wall_col)
	_create_wall("BackWall_NE", Vector3(5.1, h * 0.5, -6.2), Vector3(4.8, h, t), wall_col)

	# 厨房伸出的左右外墙（Z ∈ [-8.2, -6.2]）与后门北墙（Z = -8.2，门洞 X ∈ [-0.8, 0.6]）
	_create_wall("KitchenOuter_W", Vector3(-2.8, h * 0.5, -7.2), Vector3(t, h, 2.2), wall_col)
	_create_wall("KitchenOuter_E", Vector3(2.8, h * 0.5, -7.2), Vector3(t, h, 2.2), wall_col)
	_create_wall("KitchenBack_L", Vector3(-1.8, h * 0.5, -8.2), Vector3(2.0, h, t), wall_col)
	_create_wall("KitchenBack_R", Vector3(1.7, h * 0.5, -8.2), Vector3(2.2, h, t), wall_col)

	# --- 内部隔墙（确保五间房全部直接开门通大厅！） ---
	# 1. 左卧室与左上农药房之间的横隔墙（Z = -2.0）
	_create_wall("Div_WestMid", Vector3(-5.1, h * 0.5, -2.0), Vector3(4.6, h, t), inner_col)
	# 2. 右农具房与右上澡房之间的横隔墙（Z = -2.0）
	_create_wall("Div_EastMid", Vector3(5.1, h * 0.5, -2.0), Vector3(4.6, h, t), inner_col)

	# 3. 大厅西墙（X = -2.8）：
	#    - 卧室门洞：Z ∈ [-0.6, 0.7]
	#    - 左上农药房门洞：Z ∈ [-3.7, -2.5]（直接开在大厅后半段！）
	_create_wall("HallW_Seg1", Vector3(-2.8, h * 0.5, 1.35), Vector3(t, h, 1.3), inner_col)
	_create_wall("HallW_Seg2", Vector3(-2.8, h * 0.5, -1.55), Vector3(t, h, 1.9), inner_col)
	_create_wall("HallW_Seg3", Vector3(-2.8, h * 0.5, -4.95), Vector3(t, h, 2.5), inner_col)

	# 4. 大厅东墙（X = 2.8）：
	#    - 右农具房门洞：Z ∈ [-0.6, 0.7]
	#    - 右上澡房兼鸡窝门洞：Z ∈ [-3.7, -2.5]（直接开在大厅后半段！）
	_create_wall("HallE_Seg1", Vector3(2.8, h * 0.5, 1.35), Vector3(t, h, 1.3), inner_col)
	_create_wall("HallE_Seg2", Vector3(2.8, h * 0.5, -1.55), Vector3(t, h, 1.9), inner_col)
	_create_wall("HallE_Seg3", Vector3(2.8, h * 0.5, -4.95), Vector3(t, h, 2.5), inner_col)

	# 5. 大厅与正前靠左厨房的隔墙（Z = -4.2）：入口靠左 X ∈ [-2.1, -0.5]
	_create_wall("HallN_Left", Vector3(-2.45, h * 0.5, -4.2), Vector3(0.7, h, t), inner_col)
	_create_wall("HallN_Right", Vector3(1.15, h * 0.5, -4.2), Vector3(3.3, h, t), inner_col)

	# 后院鸡圈低矮竹篱笆
	var fence_col := Color(0.48, 0.38, 0.24)
	_create_wall("Fence_W", Vector3(-5.2, 0.45, -11.0), Vector3(0.16, 0.9, 5.6), fence_col)
	_create_wall("Fence_E", Vector3(5.2, 0.45, -11.0), Vector3(0.16, 0.9, 5.6), fence_col)
	_create_wall("Fence_N", Vector3(0.0, 0.45, -13.8), Vector3(10.6, 0.9, 0.16), fence_col)


func _build_roof() -> void:
	roof_root = Node3D.new()
	roof_root.name = "HouseRoof"
	add_child(roof_root)

	var roof_col := Color(0.24, 0.25, 0.28, 1.0) # 青瓦暗色
	# 主屋顶分成左/中/右三片，厨房正上方留出天窗开口
	_add_roof_slab(Vector3(-5.1, 2.75, -2.1), Vector3(5.0, 0.25, 8.8), roof_col)
	_add_roof_slab(Vector3(5.1, 2.75, -2.1), Vector3(5.0, 0.25, 8.8), roof_col)
	_add_roof_slab(Vector3(0.0, 2.85, -1.1), Vector3(5.8, 0.25, 6.8), roof_col)
	# 厨房后半屋顶（绕开天窗中心 X=-0.6, Z=-6.1）
	_add_roof_slab(Vector3(1.4, 2.75, -6.4), Vector3(2.8, 0.25, 4.0), roof_col)
	_add_roof_slab(Vector3(-1.8, 2.75, -6.4), Vector3(1.8, 0.25, 4.0), roof_col)


func _add_roof_slab(pos: Vector3, size: Vector3, col: Color) -> void:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = col
	mat.roughness = 0.92
	mi.material_override = mat
	roof_materials.append(mat)
	roof_root.add_child(mi)


func _build_props_and_characters() -> void:
	# 奶奶（坐大厅门边扎鞭炮）
	var grandma_tex := BrushArtFactory.create_character_texture(Color(0.32, 0.36, 0.46), Color(0.88, 0.76, 0.65), Color(0.55, 0.55, 0.58), 140)
	_spawn_paper_sprite("Grandma", grandma_tex, Vector3(1.3, 0.0, 0.2), 0.0135)

	# 爷爷（在右边农具房修农具）
	var grandpa_tex := BrushArtFactory.create_character_texture(Color(0.45, 0.42, 0.34), Color(0.84, 0.72, 0.60), Color(0.68, 0.68, 0.70), 144)
	_spawn_paper_sprite("Grandpa", grandpa_tex, Vector3(4.6, 0.0, 0.2), 0.0138)

	# 大厅老木餐桌 + 艳红鞭炮筐
	var table_tex := BrushArtFactory.create_prop_texture(120, 84, Color(0.34, 0.21, 0.13), Color(0.42, 0.27, 0.17), "box")
	_spawn_paper_sprite("HallTable", table_tex, Vector3(-0.3, 0.0, -1.6), 0.013)
	var basket_tex := BrushArtFactory.create_prop_texture(92, 76, Color(0.62, 0.48, 0.28), Color(0.84, 0.16, 0.14), "basket")
	_spawn_paper_sprite("FirecrackerBasket", basket_tex, Vector3(0.4, 0.0, 0.4), 0.0105)

	# 左边卧室：两张老木床 + 前方凉席床
	var wood_bed_tex := BrushArtFactory.create_prop_texture(130, 82, Color(0.30, 0.19, 0.12), Color(0.48, 0.36, 0.26), "box")
	_spawn_paper_sprite("WoodBed_1", wood_bed_tex, Vector3(-6.0, 0.0, -0.9), 0.013)
	_spawn_paper_sprite("WoodBed_2", wood_bed_tex, Vector3(-4.1, 0.0, -0.9), 0.013)
	var cool_bed_tex := BrushArtFactory.create_prop_texture(136, 68, Color(0.56, 0.44, 0.24), Color(0.78, 0.68, 0.42), "box")
	_spawn_paper_sprite("CoolMatBed", cool_bed_tex, Vector3(-5.0, 0.0, 0.9), 0.0125)

	# 柴火厨房：烧柴灶台
	var stove_tex := BrushArtFactory.create_prop_texture(140, 96, Color(0.28, 0.25, 0.23), Color(0.16, 0.15, 0.15), "box")
	_spawn_paper_sprite("WoodStove", stove_tex, Vector3(-0.6, 0.0, -6.5), 0.0135)

	# 左上农药农具房 & 右边农具房 & 右上澡房占位纸片
	var shelf_tex := BrushArtFactory.create_prop_texture(110, 120, Color(0.28, 0.23, 0.18), Color(0.38, 0.32, 0.24), "box")
	_spawn_paper_sprite("PesticideRack", shelf_tex, Vector3(-5.5, 0.0, -4.5), 0.013)
	_spawn_paper_sprite("ToolRack", shelf_tex, Vector3(5.8, 0.0, -0.8), 0.013)
	var tub_tex := BrushArtFactory.create_prop_texture(104, 72, Color(0.42, 0.34, 0.26), Color(0.55, 0.48, 0.38), "box")
	_spawn_paper_sprite("BathTub", tub_tex, Vector3(5.4, 0.0, -4.5), 0.012)

	# 后门鸡圈：柚子树 + 几只鸡
	var pomelo_tex := BrushArtFactory.create_prop_texture(180, 210, Color(0.38, 0.26, 0.17), Color(0.24, 0.48, 0.22), "tree")
	_spawn_paper_sprite("PomeloTree", pomelo_tex, Vector3(-1.8, 0.0, -10.8), 0.018)
	var chicken_tex := BrushArtFactory.create_prop_texture(68, 60, Color(0.86, 0.78, 0.62), Color(0.82, 0.20, 0.16), "chicken")
	_spawn_paper_sprite("Chicken_1", chicken_tex, Vector3(1.4, 0.0, -10.2), 0.009)
	_spawn_paper_sprite("Chicken_2", chicken_tex, Vector3(2.3, 0.0, -11.4), 0.009)
	_spawn_paper_sprite("Chicken_3", chicken_tex, Vector3(4.6, 0.0, -3.6), 0.0085) # 澡房角落的鸡窝小鸡

	# 门外绿油油水田：成排纸片稻穗（随风微摆）
	var rice_tex := BrushArtFactory.create_prop_texture(96, 84, Color(0.28, 0.58, 0.20), Color(0.48, 0.74, 0.26), "rice")
	var rice_rows := [10.8, 12.6, 14.5, 16.5, 18.5, 20.5]
	for rz in rice_rows:
		for rx in [-10.5, -7.8, -5.2, -2.5, 2.5, 5.2, 7.8, 10.5]:
			var jitter_x := sin(float(rz) * 1.7 + float(rx)) * 0.45
			var sp := _spawn_paper_sprite("Rice", rice_tex, Vector3(rx + jitter_x, 0.0, rz), 0.014)
			sway_nodes.append(sp)


func _spawn_paper_sprite(node_name: String, tex: Texture2D, world_pos: Vector3, pixel_size: float) -> Sprite3D:
	var sp := Sprite3D.new()
	sp.name = node_name
	sp.texture = tex
	sp.pixel_size = pixel_size
	sp.centered = true
	sp.offset = Vector2(0.0, float(tex.get_height()) * 0.5)
	sp.position = world_pos
	sp.shaded = true
	sp.double_sided = true
	sp.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS
	sp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(sp)
	return sp


func _create_wall(node_name: String, pos: Vector3, size: Vector3, col: Color) -> StaticBody3D:
	return _create_box(node_name, pos, size, col, true)


func _create_box(node_name: String, pos: Vector3, size: Vector3, col: Color, with_collision: bool) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.name = node_name
	body.position = pos

	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.roughness = 0.94
	mi.material_override = mat
	body.add_child(mi)

	if with_collision:
		var cs := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		cs.shape = shape
		body.add_child(cs)

	add_child(body)
	return body
