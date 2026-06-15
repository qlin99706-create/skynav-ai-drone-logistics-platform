from datetime import datetime, timezone


def clamp(value, min_value, max_value):
    return max(min_value, min(value, max_value))


def convert_action_for_ui(raw_action: dict) -> dict:
    return {
        "action_mode": raw_action.get("action_mode", "attitude_thrust"),
        "thrust": raw_action.get("thrust", 0),
        "roll_command": raw_action.get("roll_command", 0),
        "pitch_command": raw_action.get("pitch_command", 0),
        "yaw_command": raw_action.get("yaw_command", 0),
    }


def apply_safety_filter(
    raw_action: dict,
    observation: dict,
    action_bounds: dict,
    safety_config: dict
) -> dict:
    bounds = action_bounds.get("bounds", {})

    final_action = {
        "action_mode": raw_action.get("action_mode", "attitude_thrust")
    }

    intervention = False
    reasons = []

    for key, limit in bounds.items():
        value = raw_action.get(key)

        if value is None:
            continue

        min_value = limit.get("min")
        max_value = limit.get("max")

        clamped_value = clamp(value, min_value, max_value)
        final_action[key] = clamped_value

        if clamped_value != value:
            intervention = True
            reasons.append(f"{key} outside safe range")

    nearest_distance = observation.get("nearest_obstacle_distance", 999)
    safe_distance = safety_config.get("safe_distance_threshold", 2.0)

    if nearest_distance < safe_distance:
        intervention = True
        reasons.append("near collision risk")

    return {
        "type": "filtered_action",
        "run_id": raw_action.get("run_id", observation.get("run_id")),
        "scenario_id": raw_action.get("scenario_id", observation.get("scenario_id")),
        "episode_id": raw_action.get("episode_id", observation.get("episode_id")),
        "timestep": raw_action.get("timestep", observation.get("timestep")),

        "raw_action": convert_action_for_ui(raw_action),
        "final_action": final_action,

        "intervention": intervention,
        "intervention_type": "ACTION_CLAMP" if intervention else "NONE",
        "trigger_reason": "; ".join(reasons) if reasons else "No intervention",
        "severity": "Critical" if nearest_distance < 1.5 else ("Low" if intervention else "None")
    }


def generate_runtime_alerts(observation: dict, raw_action: dict, filtered_action: dict) -> dict:
    alerts = []

    episode_id = observation.get("episode_id", "--")
    timestep = observation.get("timestep", "--")
    timestamp = observation.get("timestamp", "")
    distance = observation.get("nearest_obstacle_distance", None)
    collision = observation.get("collision", False)

    if collision:
        alerts.append({
            "alert_id": "ALT-COLLISION",
            "episode_id": episode_id,
            "timestep": timestep,
            "timestamp": timestamp,
            "alert_type": "Collision Detected",
            "severity": "Critical",
            "trigger_condition": "Collision flag is true",
            "status": "Active",
            "action_taken": "EMERGENCY_HOVER",
            "inspect_available": True,
            "replay_available": True
        })

    elif distance is not None and distance < 2.0:
        alerts.append({
            "alert_id": "ALT-NEAR-COLLISION",
            "episode_id": episode_id,
            "timestep": timestep,
            "timestamp": timestamp,
            "alert_type": "Near Collision Risk",
            "severity": "Critical",
            "trigger_condition": "Distance to obstacle < 2.0m",
            "status": "Active",
            "action_taken": "SAFE_HOVER",
            "inspect_available": True,
            "replay_available": True
        })

    if filtered_action.get("intervention") is True:
        alerts.append({
            "alert_id": "ALT-ACTION-CLAMP",
            "episode_id": filtered_action.get("episode_id", episode_id),
            "timestep": filtered_action.get("timestep", timestep),
            "timestamp": timestamp,
            "alert_type": "Policy Output Clamped",
            "severity": filtered_action.get("severity", "Low"),
            "trigger_condition": filtered_action.get("trigger_reason", "Action value outside safe range"),
            "status": "Resolved",
            "action_taken": filtered_action.get("intervention_type", "ACTION_CLAMP"),
            "inspect_available": True,
            "replay_available": False
        })

    return {
        "type": "runtime.alerts",
        "alerts": alerts
    }