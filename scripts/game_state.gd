class_name GameState
extends Node

signal time_updated(day: int, total_minutes: float, is_market: bool, weather: String)
signal weather_changed(weather: String)
signal money_changed(amount: float)
signal battery_changed(level: float, flashlight_on: bool)
signal relic_found(relic_id: String, relic_name: String)
signal notebook_updated

var data: Dictionary = {}

# 无限暑假时钟（无 30 天上限）
var month: int = 8
var day: int = 1
var total_minutes: float = 570.0 # 09:30
var minutes_per_real_sec: float = 0.85
var market_cycle_days: int = 3
var paused: bool = false

# 天气："sunny" | "rainstorm" | "power_outage"
var weather: String = "sunny"

# 经济与随身状态
var money_yuan: float = 2.0
var battery: float = 0.86 # 0.0 ~ 1.0，低于 0.30 手电明显变暗发黄
var flashlight_on: bool = false
var road_unlocked: bool = false
var grandma_affection: int = 1
var grandpa_affection: int = 1

var discovered_relics: Dictionary = {}
var unlocked_cuisine: Dictionary = {}
var diary_entries: Array[String] = [
	"8月1日 · 坐硬卧回到了临澧老屋，还是那股晒热稻草混合旧木头的味道。",
	"奶奶一边嫌弃我晒黑了，一边在堂屋门边摆好了红鞭炮筐；午后有空去柴火厨房转转。"
]
var inventory: Array[Dictionary] = [
	{ "id": "magnifier", "name": "塑料放大镜", "category": "tool", "desc": "放在手账上能看清村里动静，迎着太阳也能照石头与旧纸箱。" },
	{ "id": "flashlight", "name": "旧手电筒", "category": "tool", "desc": "装两节1号大电池的老铁壳手电，停电夜和暗房全靠它。" },
	{ "id": "pocket_notebook", "name": "《暑假手账》", "category": "tool", "desc": "记着老屋五件旧物线索、奶奶黑暗料理，还有不想那么快结束的八月。" },
	{ "id": "train_ticket_old", "name": "旧车票折页", "category": "item", "desc": "广州出发时的硬卧票根，夹在手账首页当书签。" }
]


func load_data(json_path: String) -> void:
	if not FileAccess.file_exists(json_path):
		push_warning("GameData missing: " + json_path)
		return
	var txt: String = FileAccess.get_file_as_string(json_path)
	var parsed: Variant = JSON.parse_string(txt)
	if typeof(parsed) != TYPE_DICTIONARY:
		push_warning("GameData invalid JSON")
		return
	data = parsed as Dictionary
	var t_cfg: Dictionary = data.get("time", {})
	month = int(t_cfg.get("month", 8))
	day = int(t_cfg.get("start_day", 1))
	var sh: int = int(t_cfg.get("start_hour", 9))
	var sm: int = int(t_cfg.get("start_minute", 30))
	total_minutes = float(sh * 60 + sm)
	minutes_per_real_sec = float(t_cfg.get("game_minutes_per_real_second", 0.85))
	market_cycle_days = maxi(1, int(t_cfg.get("market_cycle_days", 3)))

	var relics_arr: Array = data.get("relics", [])
	for r_item in relics_arr:
		var r: Dictionary = r_item
		discovered_relics[str(r.get("id", ""))] = bool(r.get("found", false))

	var cuisine_arr: Array = data.get("dark_cuisine", [])
	for c_item in cuisine_arr:
		var c: Dictionary = c_item
		unlocked_cuisine[str(c.get("id", ""))] = bool(c.get("unlocked", false))

	emit_all()


func emit_all() -> void:
	time_updated.emit(day, total_minutes, is_market_day(), weather)
	money_changed.emit(money_yuan)
	battery_changed.emit(battery, flashlight_on)


func is_market_day() -> bool:
	# 每逢 3 日一赶集（第 1、4、7…天为合口镇赶场日，方便开局直观看到红“集”字戳）
	return ((day - 1) % market_cycle_days) == 0


func advance_clock(delta: float) -> void:
	if paused:
		return
	total_minutes += delta * minutes_per_real_sec
	if total_minutes >= 1440.0:
		total_minutes -= 1440.0
		day += 1
		if (day % 4) == 0:
			set_weather("rainstorm")
		else:
			set_weather("sunny")
	if flashlight_on and battery > 0.0:
		battery = maxf(0.02, battery - delta * 0.0022)
		battery_changed.emit(battery, flashlight_on)
	time_updated.emit(day, total_minutes, is_market_day(), weather)


func set_hour_minute(hour: int, minute: int = 0) -> void:
	total_minutes = clampf(float(hour * 60 + minute), 0.0, 1435.0)
	if hour >= 20 and weather == "power_outage":
		flashlight_on = true
	time_updated.emit(day, total_minutes, is_market_day(), weather)
	battery_changed.emit(battery, flashlight_on)


func set_weather(w: String) -> void:
	if weather == w:
		return
	weather = w
	if weather == "power_outage" and total_minutes < 1200.0:
		total_minutes = 1260.0 # 21:00
	if weather == "power_outage":
		flashlight_on = true
	weather_changed.emit(weather)
	time_updated.emit(day, total_minutes, is_market_day(), weather)
	battery_changed.emit(battery, flashlight_on)


func toggle_flashlight() -> void:
	flashlight_on = not flashlight_on
	battery_changed.emit(battery, flashlight_on)


func add_money(delta_yuan: float) -> void:
	money_yuan = maxf(0.0, money_yuan + delta_yuan)
	money_changed.emit(money_yuan)


func add_diary(entry: String) -> void:
	if entry in diary_entries:
		return
	diary_entries.append(entry)
	notebook_updated.emit()


func mark_relic_found(relic_id: String) -> bool:
	if bool(discovered_relics.get(relic_id, false)):
		return false
	discovered_relics[relic_id] = true
	var title: String = relic_id
	var relics_arr: Array = data.get("relics", [])
	for r_item in relics_arr:
		var r: Dictionary = r_item
		if str(r.get("id", "")) == relic_id:
			title = str(r.get("name", relic_id))
			break
	inventory.append({
		"id": relic_id,
		"name": title,
		"category": "item",
		"desc": "老屋里翻出来的旧物件，带着八月午后阳光和铁锈味。"
	})
	add_diary("8月%d日 · 在老屋翻出了《%s》，已夹进《暑假手账》。" % [day, title])
	relic_found.emit(relic_id, title)
	notebook_updated.emit()
	return true


func is_kitchen_skylight_active() -> bool:
	var h: float = total_minutes / 60.0
	return h >= 14.8 and h <= 16.6 and weather == "sunny"


func get_formatted_clock() -> String:
	var m_int: int = int(total_minutes)
	var h: int = (m_int / 60) % 24
	var m: int = m_int % 60
	return "%02d:%02d" % [h, m]


func get_period_label() -> String:
	if weather == "rainstorm":
		return "雷阵雨"
	if weather == "power_outage":
		return "停电夜"
	var h: float = total_minutes / 60.0
	if h < 9.0:
		return "清晨"
	elif h < 11.5:
		return "上午"
	elif h < 14.5:
		return "正午"
	elif h < 17.2:
		return "午后"
	elif h < 19.2:
		return "黄昏"
	else:
		return "夜晚"
