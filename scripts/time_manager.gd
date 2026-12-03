class_name TimeManager
extends Node

signal time_changed(month: int, day: int, total_minutes: float)
signal sleep_warning_reached
signal day_force_ended

var month: int = 8
var day: int = 1
var total_minutes: float = 450.0 # 07:30
var game_minutes_per_real_second: float = 1.0
var sleep_warn_minutes: float = 1290.0 # 21:30
var sleep_force_minutes: float = 1320.0 # 22:00

var paused: bool = false
var time_scale: float = 1.0

var _warn_emitted: bool = false
var _force_emitted: bool = false


func load_from_dict(cfg: Dictionary) -> void:
	month = int(cfg.get("month", 8))
	day = int(cfg.get("start_day", 1))
	var start_h := int(cfg.get("start_hour", 7))
	var start_m := int(cfg.get("start_minute", 30))
	total_minutes = float(start_h * 60 + start_m)
	game_minutes_per_real_second = float(cfg.get("game_minutes_per_real_second", 1.0))
	sleep_warn_minutes = float(cfg.get("sleep_warn_minutes", 1290.0))
	sleep_force_minutes = float(cfg.get("sleep_force_minutes", 1320.0))
	_warn_emitted = false
	_force_emitted = false
	time_changed.emit(month, day, total_minutes)


func _process(delta: float) -> void:
	if paused:
		return
	total_minutes += delta * game_minutes_per_real_second * time_scale
	if total_minutes >= sleep_warn_minutes and not _warn_emitted:
		_warn_emitted = true
		sleep_warning_reached.emit()
	if total_minutes >= sleep_force_minutes and not _force_emitted:
		_force_emitted = true
		total_minutes = sleep_force_minutes
		day_force_ended.emit()
	time_changed.emit(month, day, total_minutes)


func set_hour_minute(hour: int, minute: int = 0) -> void:
	total_minutes = clampf(float(hour * 60 + minute), 360.0, sleep_force_minutes)
	_warn_emitted = total_minutes >= sleep_warn_minutes
	_force_emitted = total_minutes >= sleep_force_minutes
	time_changed.emit(month, day, total_minutes)


func get_formatted_clock() -> String:
	var m_int := int(total_minutes)
	var h := (m_int / 60) % 24
	var m := m_int % 60
	return "%02d:%02d" % [h, m]


func get_period_label() -> String:
	var h := total_minutes / 60.0
	if h < 9.0:
		return "清晨"
	elif h < 11.5:
		return "上午"
	elif h < 14.5:
		return "正午"
	elif h < 17.0:
		return "下午"
	elif h < 19.0:
		return "黄昏"
	else:
		return "夜晚"
