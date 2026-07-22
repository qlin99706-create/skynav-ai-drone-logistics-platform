def build_dashboard_frame(
    observation: dict,
    raw_action: dict,
    filtered_action: dict,
    training_metrics: dict,
    runtime_alerts: dict
) -> dict:
    
    summary = training_metrics.get("summary", {})
    return {
        "type": "dashboard.frame",
        "run_id": observation.get("run_id"),
        "scenario_id": observation.get("scenario_id"),
        "episode_id": observation.get("episode_id"),
        "timestep": observation.get("timestep"),
        "max_steps": observation.get("max_steps", 11),
        "timestamp": observation.get("timestamp"),
        "drone_id": observation.get("drone_id"),
        "observation": {
            "position": observation.get("position", {}),
            "linear_velocity": observation.get("linear_velocity", {}),
            "orientation": observation.get("orientation", {}),
            "angular_velocity": observation.get("angular_velocity", {}),
            "nearest_obstacle_distance": observation.get("nearest_obstacle_distance"),
            "goal_delta": observation.get("goal_delta", {}),
            "wind": observation.get("wind", {}),
            "collision": observation.get("collision")
        },
        "action_output": filtered_action.get("final_action", raw_action),

        "episode_summary": {
            "reward": summary.get("mean_reward"),
            "success_rate": summary.get("success_rate"),
            "collision_count": summary.get("collision_count"),
            "avg_episode_length": summary.get("avg_episode_length")
        },

        "event_log": [
            alert.get("trigger_condition", "")
            for alert in runtime_alerts.get("alerts", [])
        ]
    }