import json
import os
from datetime import datetime, timezone

import numpy as np
import airsim
from drone_env import DroneEnv


BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")

os.makedirs(DATA_DIR, exist_ok=True)

env = None
trajectory = []
timestep = 0

RUN_ID = "RUN-T1-001"
SCENARIO_ID = "SCN-URB-TR-001"
EPISODE_ID = "EP-T1-001"
DRONE_ID = "Drone-Alpha"


def _now():
    return datetime.now(timezone.utc).isoformat()


def reset_environment(config=None):
    global env, trajectory, timestep

    if env is None:
        env = DroneEnv()

    state = env.reset()
    trajectory = []
    timestep = 0

    observation = get_observation()
    export_observation_json()

    return observation

def get_observation():
    global env, timestep

    if env is None:
        raise RuntimeError("Environment not initialized. Call reset_environment() first.")

    state = env.client.getMultirotorState()
    collision_info = env.client.simGetCollisionInfo()
    pos = state.kinematics_estimated.position
    vel = state.kinematics_estimated.linear_velocity
    orientation = state.kinematics_estimated.orientation
    angular_vel = state.kinematics_estimated.angular_velocity
    roll, pitch, yaw = airsim.to_eularian_angles(orientation)

    position = np.array([pos.x_val, pos.y_val, pos.z_val])
    goal_delta = env.target - position
    nearest_obstacle_distance = float(np.linalg.norm(goal_delta))
    observation = {
        "type": "observation",
        "run_id": RUN_ID,
        "scenario_id": SCENARIO_ID,
        "episode_id": EPISODE_ID,
        "timestep": timestep,
        "timestamp": _now(),
        "drone_id": DRONE_ID,
        "position": {
            "x": float(pos.x_val),
            "y": float(pos.y_val),
            "z": float(pos.z_val)
        },
        "linear_velocity": {
            "x": float(vel.x_val),
            "y": float(vel.y_val),
            "z": float(vel.z_val)
        },
        "orientation": {
            "roll": float(np.degrees(roll)),
            "pitch": float(np.degrees(pitch)),
            "yaw": float(np.degrees(yaw))
        },
        "angular_velocity": {
            "x": float(angular_vel.x_val),
            "y": float(angular_vel.y_val),
            "z": float(angular_vel.z_val),
            "unit": "rad/s"
        },
        "nearest_obstacle_distance": nearest_obstacle_distance,
        "goal_delta": {
            "x": float(goal_delta[0]),
            "y": float(goal_delta[1]),
            "z": float(goal_delta[2])
        },
        "wind": {
            "x": float(env.wind[0]),
            "y": float(env.wind[1]),
            "z": float(env.wind[2]),
            "unit": "m/s"
        },
        "collision": bool(collision_info.has_collided),

        "sensor": {
            "gps_noise": 0.0,
            "lidar_available": False,
            "camera_available": False
        }
    }

    return observation


def step_simulator(action):
    global timestep, trajectory

    if env is None:
        raise RuntimeError("Environment not initialized. Call reset_environment() first.")

    # Accept either:
    # 1. Velocity action: {"vx": ..., "vy": ..., "vz": ...}
    # 2. PPO action: {"thrust": ..., "roll": ..., "pitch": ..., "yaw": ...}
    #
    # PPO action is converted into velocity commands because DroneEnv
    # uses AirSim moveByVelocityAsync(vx, vy, vz).

    if (
    "thrust" in action
    or "roll_command" in action
    or "pitch_command" in action
    or "yaw_command" in action
    or "roll" in action
    or "pitch" in action
    or "yaw" in action
):
        thrust = float(action.get("thrust", 0.5))

        roll = float(action.get("roll_command", action.get("roll", 0.0)))
        pitch = float(action.get("pitch_command", action.get("pitch", 0.0)))
        yaw = float(action.get("yaw_command", action.get("yaw", 0.0)))


        # Clamp values for safety
        thrust = np.clip(thrust, 0.0, 1.0)
        roll = np.clip(roll, -0.5, 0.5)
        pitch = np.clip(pitch, -0.5, 0.5)
        yaw = np.clip(yaw, -1.0, 1.0)

        # Simple Action Interface converter:
        # pitch -> forward/backward movement
        # roll -> left/right movement
        # thrust -> up/down movement around neutral 0.5
        # yaw is accepted for report/interface consistency,
        # but not directly used by velocity control yet.
        vx = pitch * env.max_velocity
        vy = roll * env.max_velocity
        vz = -(thrust - 0.5) * 2.0

        action_array = np.array([vx, vy, vz], dtype=np.float32)

    else:
        action_array = np.array([
            action.get("vx", 0.0),
            action.get("vy", 0.0),
            action.get("vz", 0.0)
        ], dtype=np.float32)

    next_state, reward, done = env.step(action_array)
    timestep += 1

    observation = get_observation()
    observation["reward"] = float(reward)
    observation["done"] = bool(done)
    observation["collision"] = bool(getattr(env, "last_collision", observation["collision"]))

    trajectory.append({
        "timestep": timestep,
        "position": observation["position"],
        "nearest_obstacle_distance": observation["nearest_obstacle_distance"],
        "collision": observation["collision"]
    })

    export_observation_json()
    export_trajectory_json()

    return observation


def export_observation_json(output_path=None):
    if output_path is None:
        output_path = os.path.join(DATA_DIR, "observation_latest.json")

    observation = get_observation()

    with open(output_path, "w") as f:
        json.dump(observation, f, indent=4)

    return observation


def export_trajectory_json(output_path=None):
    if output_path is None:
        output_path = os.path.join(DATA_DIR, "trajectory_history.json")

    data = {
        "type": "trajectory.history",
        "run_id": RUN_ID,
        "scenario_id": SCENARIO_ID,
        "episode_id": EPISODE_ID,
        "trajectory": trajectory
    }

    with open(output_path, "w") as f:
        json.dump(data, f, indent=4)

    return data


def get_trajectory_history(episode_id=None):
    return {
        "type": "trajectory.history",
        "run_id": RUN_ID,
        "scenario_id": SCENARIO_ID,
        "episode_id": episode_id or EPISODE_ID,
        "trajectory": trajectory
    }


def get_scenario_list():
    return {
        "type": "scenario.dataset",
        "summary": {
            "total_scenarios": 3,
            "train": 3,
            "test": 0
        },
        "scenarios": [
            {
                "scenario_id": "SCN-URB-TR-001",
                "map_code": "T1",
                "split": "Train",
                "map_type": "Urban",
                "map_name": "Training Map 1",
                "description": "Urban training map with static obstacles for basic drone navigation.",
                "difficulty": "Easy",
                "obstacle_density": "Low",
                "wind_level": "None",
                "goal_mode": "Static/Random",
                "route_type": "Short Route",
                "episodes": 120,
                "status": "Ready",
                "map_version": "blocks_t1_v1",
                "config_version": "cfg_t1_v1",
                "seed": 42,

                "map_image": "assets/maps/t1_map.png",
"map_video": "",
"start_position": {

                    "x": 0.0,
                    "y": 0.0,
                    "z": -5.0
                }
            },
            {
                "scenario_id": "SCN-URB-TR-002",
                "map_code": "T2",
                "split": "Train",
                "map_type": "Urban",
                "map_name": "Training Map 2",
                "description": "Urban training map with a different obstacle layout for navigation testing.",
                "difficulty": "Medium",
                "obstacle_density": "Medium",
                "wind_level": "None",
                "goal_mode": "Static/Random",
                "route_type": "Medium Route",
                "episodes": 120,
                "status": "Ready",
                "map_version": "blocks_t2_v1",
                "config_version": "cfg_t2_v1",
                "seed": 43,
                "map_image": "assets/maps/t2_map.png",
"map_video": "assets/videos/t2_demo.mp4",
"start_position": {
                    "x": 0.0,
                    "y": 0.0,
                    "z": -5.0
                }
            },
            {
                "scenario_id": "SCN-URB-TR-003",
                "map_code": "T3",
                "split": "Train",
                "map_type": "Urban",
                "map_name": "Training Map 3",
                "description": "Urban training map with higher obstacle complexity for advanced navigation.",
                "difficulty": "Hard",
                "obstacle_density": "High",
                "wind_level": "Low",
                "goal_mode": "Static/Random",
                "route_type": "Long Route",
                "episodes": 120,
                "status": "Ready",
                "map_version": "blocks_t3_v1",
                "config_version": "cfg_t3_v1",
                "seed": 44,
                "map_image": "assets/maps/t3_map.png",
"map_video": "assets/videos/t3_demo.mp4",
"start_position": {
                    "x": 0.0,
                    "y": 0.0,
                    "z": -5.0
                }
            }
        ]
    }

def export_scenarios_json():
    output_path = os.path.join(DATA_DIR, "scenarios.json")
    data = get_scenario_list()

    with open(output_path, "w") as f:
        json.dump(data, f, indent=4)

    return data


def export_environment_config_json():
    output_path = os.path.join(DATA_DIR, "environment_config.json")

    data = {
        "type": "environment.config",
        "map_preset": "Urban",
        "building_density": 1,
        "moving_obstacle_count": 0,
        "wind_intensity": 0,
        "goal_change_frequency": 0,
        "max_episode_steps": 300,

        "available_map_presets": [
            "Urban",
            "Rural",
            "Natural",
            "Industrial"
        ],

        "available_goal_modes": [
            "Static",
            "Dynamic",
            "Random"
        ],

        "note": "Current demo uses Urban / AirSim Blocks as the active environment preset. Other presets are reserved for future scenario extensions."
    }

    with open(output_path, "w") as f:
        json.dump(data, f, indent=4)

    return data


def export_all_json():
    export_scenarios_json()
    export_environment_config_json()
    export_observation_json()
    export_trajectory_json()

    return {
        "status": "success",
        "message": "All Woo environment JSON files exported."
    }