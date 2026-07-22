from pathlib import Path
from contextlib import asynccontextmanager
import sys
import json
import math

# Project Path Configuration
# Define the main project directories used by the backend service. 
# These paths allow the API to access shared data files, model files, and frontend assets.
ROOT_DIR = Path(__file__).resolve().parents[1]
WEBSITE_DIR = ROOT_DIR / "frontend"
DATA_DIR = ROOT_DIR / "data"

sys.path.insert(0, str(ROOT_DIR))

from adapters.cho_adapter import load_model as cho_load_model
from adapters.cho_adapter import export_raw_action_json as cho_export_raw_action_json

from adapters.hussein_adapter import (
    get_benchmark_scenarios as hussein_get_benchmark_scenarios,
    get_evaluation_result as hussein_get_evaluation_result,
    get_evaluation_runs_index as hussein_get_evaluation_runs_index,
    get_failure_cases as hussein_get_failure_cases,
    get_robustness_results as hussein_get_robustness_results,
)

from fastapi import FastAPI, Body, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles


# Model Initialization 
# Load the trained PPO model during application startup. 
# # If the model is unavailable, the backend will continue running and use existing action data.
CHO_MODEL_PATH = ROOT_DIR / "models" / "ppo_v1.pt"
CHO_MODEL_READY = False


from backend.data_loader import load_json_file, save_json_file
from backend.safety_filter import apply_safety_filter, generate_runtime_alerts
from backend.dashboard_frame_builder import build_dashboard_frame

# Application Startup
# Initialize backend services when the FastAPI application starts. 
# This startup process checks whether the trained model can be loaded successfully.
@asynccontextmanager
async def lifespan(app):
    global CHO_MODEL_READY

    print("[APP STARTUP] backend/app.py is running", flush=True)
    print("[CHO MODEL] Path:", CHO_MODEL_PATH, flush=True)
    print("[CHO MODEL] Exists:", CHO_MODEL_PATH.exists(), flush=True)

    try:
        cho_load_model(str(CHO_MODEL_PATH))
        CHO_MODEL_READY = True
        print("[CHO MODEL] Loaded:", CHO_MODEL_PATH, flush=True)
    except Exception as e:
        CHO_MODEL_READY = False
        print("[CHO MODEL] Failed to load:", repr(e), flush=True)

    yield

# FastAPI Application Setup 
# Create the main FastAPI application and enable cross-origin requests. 
# This allows the frontend interface to communicate with the backend APIs.
app = FastAPI(
    title="DRL Drone Website Backend",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,

    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Default Data Structures 
# Provide fallback data structures for API responses. 
# These defaults help keep the dashboard stable when a required JSON file is missing or incomplete.
DEFAULT_OBSERVATION = {
    "type": "observation",
    "run_id": "RUN-DEMO-001",
    "scenario_id": "SCN-DEMO-001",
    "episode_id": "EP-DEMO-001",
    "timestep": 150,
    "timestamp": "2026-04-28T13:30:00Z",
    "drone_id": "Drone-Alpha",
    "position": {"x": 12.5, "y": 8.3, "z": 15.2},
    "linear_velocity": {"x": 0.5, "y": 0.3, "z": 0.1},
    "orientation": {"roll": 5.0, "pitch": 10.0, "yaw": 45.0},
    "angular_velocity": {"x": 0.1, "y": 0.05, "z": 0.2},
    "nearest_obstacle_distance": 3.2,
    "goal_delta": {"x": 45.2, "y": -10.5, "z": 2.0},
    "wind": {"x": 12.5, "y": 8.3, "z": 2.1},
    "collision": False
}


DEFAULT_TRAINING_METRICS = {
    "type": "training.metrics",
    "summary": {
        "mean_reward": 125.4,
        "success_rate": 0.89,
        "collision_count": 12,
        "avg_episode_length": 150
    }
}


DEFAULT_SETTINGS = {
    "type": "settings.config",
    "runtime_safety_settings": {
        "safe_distance_threshold": 2.0,
        "collision_penalty_weight": 20,
        "emergency_stop_threshold": 0.5,
        "logging_frequency": 100,
        "telemetry_sampling_rate": 10
    }
}

DEFAULT_ENVIRONMENT_CONFIG = {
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

DEFAULT_ACTION_BOUNDS = {
    "type": "action.bounds",
    "action_mode": "attitude_thrust",
    "bounds": {
        "thrust": {"min": 0.0, "max": 1.0, "unit": "normalized"},
        "roll_command": {"min": -0.5, "max": 0.5, "unit": "rad"},
        "pitch_command": {"min": -0.5, "max": 0.5, "unit": "rad"},
        "yaw_command": {"min": -1.0, "max": 1.0, "unit": "rad/s"}
    }
}

DEFAULT_MODEL_INFO = {
    "type": "model.info",
    "model_version": "ppo_v1",
    "algorithm": "PPO",
    "model_path": "models/ppo_v1.pt",
    "observation_dim": 20,
    "action_dim": 4,
    "action_mode": "attitude_thrust",
    "framework": "PyTorch",
    "training_run_id": "RUN-20260307-001",
    "inference": {
        "deterministic": True,
        "device": "cpu",
        "input_dtype": "float32"
    }
}

DEFAULT_STATE_ORDER = {
    "type": "state.order",
    "model_version": "ppo_v1",
    "state_order": [
        "position.x",
        "position.y",
        "position.z",
        "linear_velocity.x",
        "linear_velocity.y",
        "linear_velocity.z",
        "orientation.roll",
        "orientation.pitch",
        "orientation.yaw",
        "angular_velocity.x",
        "angular_velocity.y",
        "angular_velocity.z",
        "nearest_obstacle_distance",
        "goal_delta.x",
        "goal_delta.y",
        "goal_delta.z",
        "wind.x",
        "wind.y",
        "wind.z",
        "collision"
    ],
    "normalization": {
        "enabled": True,
        "method": "z_score"
    }
}

DEFAULT_RAW_ACTION = {
    "type": "raw_action",
    "run_id": "RUN-DEMO-001",
    "scenario_id": "SCN-DEMO-001",
    "episode_id": "EP-DEMO-001",
    "timestep": 150,
    "timestamp": "2026-04-28T13:30:01Z",
    "model_version": "ppo_v1",
    "algorithm": "PPO",
    "action_mode": "attitude_thrust",
    "thrust": 0.75,
    "roll_command": -0.1,
    "pitch_command": 0.2,
    "yaw_command": 0.15,
    "inference_ms": 12.4
}

# JSON File Utilities 
# Utility functions for loading JSON data from the data directory. 
# These functions centralize file access and keep API logic cleaner.
def is_missing(data: dict) -> bool:
    return isinstance(data, dict) and "error" in data


def load_or_default(filename: str, default_data: dict) -> dict:
    data = load_json_file(filename)
    if is_missing(data):
        return default_data
    return data

def load_json_path(path: Path) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

# Training Metrics Loader 
# Load all available training metric files from the data directory. 
# Each file represents one training run and is used to populate the Training Dashboard.
def load_all_training_metrics() -> list:
    
    metrics = []

    for path in sorted(DATA_DIR.glob("training_metrics_RUN-*.json")):
        try:
            data = load_json_path(path)
            if data.get("type") == "training.metrics" and data.get("run_id"):
                data["_source_file"] = path.name
                metrics.append(data)
        except Exception as e:
            print("[TRAINING METRICS] Failed to load:", path.name, repr(e), flush=True)

    # remove duplicate run_id if duplicate files exist
    by_run_id = {}
    for item in metrics:
        by_run_id[item["run_id"]] = item

    return sorted(by_run_id.values(), key=lambda x: x.get("run_id", ""))

# Training Run Lookup 
# Find a specific training run by its run ID. 
# This is used when the frontend requests detailed metrics for one selected run.
def find_training_metrics_by_run_id(run_id: str) -> dict:
    for item in load_all_training_metrics():
        if item.get("run_id") == run_id:
            return item

    raise HTTPException(status_code=404, detail=f"Training run not found: {run_id}")

# Latest Training Run Selection 
# Return the latest available training run based on the sorted run IDs. 
# This endpoint is used as the default data source for the Training Dashboard.
def get_latest_training_metrics() -> dict:
    metrics = load_all_training_metrics()

    if not metrics:
        old_data = load_json_file("training_metrics.json")
        if not is_missing(old_data):
            return old_data

        raise HTTPException(
            status_code=404,
            detail="No training_metrics_RUN-*.json files found in data folder."
        )

    return metrics[-1]

# Training Summary Builder 
# Convert full training metric data into a compact summary format. 
# This summary is used by the frontend table and run selection dropdown.
def build_training_run_summary(item: dict) -> dict:
    config = item.get("config", {})
    summary = item.get("summary", {})
    eval_summary = item.get("eval_summary", {})
    eval_hard_summary = item.get("eval_hard_summary", {})

    return {
        "run_id": item.get("run_id"),
        "model_version": item.get("model_version"),
        "source_file": item.get("_source_file"),

        "algorithm": config.get("algorithm"),
        "environment_preset": config.get("environment_preset"),
        "episode_range": config.get("episode_range"),
        "current_episode": config.get("current_episode"),
        "learning_rate": config.get("learning_rate"),
        "gamma": config.get("gamma"),
        "clip_ratio": config.get("clip_ratio"),
        "batch_size": config.get("batch_size"),

        "mean_reward": summary.get("mean_reward"),
        "success_rate": summary.get("success_rate"),
        "collision_count": summary.get("collision_count"),
        "avg_episode_length": summary.get("avg_episode_length"),
        "convergence_status": summary.get("convergence_status"),
        "cumulative_success_rate": summary.get("cumulative_success_rate"),

        "eval_success_rate": eval_summary.get("success_rate"),
        "eval_collision_rate": eval_summary.get("collision_rate"),
        "eval_avg_reward": eval_summary.get("avg_reward"),

        "hard_success_rate": eval_hard_summary.get("success_rate"),
        "hard_collision_rate": eval_hard_summary.get("collision_rate"),
        "hard_avg_reward": eval_hard_summary.get("avg_reward")
    }

# Checkpoint Manifest Loader 
# Load checkpoint information for a selected training run. 
# This allows the frontend to display saved model checkpoints for each run.
def find_checkpoint_manifest_by_run_id(run_id: str) -> dict:
    """
    Load checkpoint manifest:
    data/checkpoint_manifest_RUN-xxxx.json
    """
    possible_paths = sorted(DATA_DIR.glob(f"checkpoint_manifest_{run_id}*.json"))

    for path in possible_paths:
        try:
            data = load_json_path(path)
            if data.get("run_id") == run_id:
                data["_source_file"] = path.name
                return data
        except Exception as e:
            print("[CHECKPOINT MANIFEST] Failed to load:", path.name, repr(e), flush=True)

    return {
        "type": "checkpoint.manifest",
        "run_id": run_id,
        "model_version": None,
        "checkpoints": [],
        "message": f"No checkpoint manifest found for {run_id}"
    }


# Simulation State Management 
# Store the current simulation status, active testing map, and replay frame index. 
# This state is used to control trajectory replay in the dashboard.
simulation_state = {
    "running": False,
    "map_code": "T1",
    "frame_index": 0
}

# Map Data Configuration 
# Map each testing environment to its corresponding trajectory and observation JSON files. 
# This supports switching between different testing maps from the frontend.
MAP_DATA_FILES = {
    "T1": {
        "trajectory": "trajectory_history_t1.json",
        "observation": "observation_latest_t1.json"
    },
    "T2": {
        "trajectory": "trajectory_history_t2.json",
        "observation": "observation_latest_t2.json"
    },
    
}

# Active Map Utilities 
# Normalize the selected map code and retrieve the corresponding data files. 
# These helper functions ensure that invalid map selections fall back to the default map.
def normalize_map_code(map_code: str) -> str:
    map_code = str(map_code or "T1").upper()
    if map_code not in MAP_DATA_FILES:
        return "T1"
    return map_code


def get_active_map_code() -> str:
    return normalize_map_code(simulation_state.get("map_code", "T1"))


def get_active_map_files() -> dict:
    return MAP_DATA_FILES[get_active_map_code()]


def load_active_observation() -> dict:
    files = get_active_map_files()
    return load_or_default(files["observation"], DEFAULT_OBSERVATION).copy()


def save_active_observation(observation: dict) -> dict:
    files = get_active_map_files()
    return save_json_file(files["observation"], observation)


def load_active_trajectory() -> dict:
    files = get_active_map_files()
    return load_json_file(files["trajectory"])


# Replay Data Processing 
# Convert stored trajectory frames into live observation data. 
# These helper functions calculate position changes, goal distance, and estimated orientation for replay.
def get_frame_position(frame: dict) -> dict:
    return frame.get("position", {}) if isinstance(frame, dict) else {}


def calculate_replay_linear_velocity(trajectory: list, index: int) -> dict:
    current_pos = get_frame_position(trajectory[index])

    if index > 0:
        previous_pos = get_frame_position(trajectory[index - 1])
    else:
        previous_pos = current_pos

    return {
        "x": float(current_pos.get("x", 0.0) - previous_pos.get("x", 0.0)),
        "y": float(current_pos.get("y", 0.0) - previous_pos.get("y", 0.0)),
        "z": float(current_pos.get("z", 0.0) - previous_pos.get("z", 0.0))
    }


def calculate_replay_goal_delta(trajectory: list, index: int) -> dict:
    current_pos = get_frame_position(trajectory[index])

    # For replay demo, use the last trajectory point as the goal point.
    goal_pos = get_frame_position(trajectory[-1])

    return {
        "x": float(goal_pos.get("x", 0.0) - current_pos.get("x", 0.0)),
        "y": float(goal_pos.get("y", 0.0) - current_pos.get("y", 0.0)),
        "z": float(goal_pos.get("z", 0.0) - current_pos.get("z", 0.0))
    }


def calculate_replay_orientation(trajectory: list, index: int, old_orientation: dict) -> dict:
    velocity = calculate_replay_linear_velocity(trajectory, index)

    vx = velocity["x"]
    vy = velocity["y"]
    vz = velocity["z"]

    old_orientation = old_orientation or {}

    if abs(vx) > 1e-6 or abs(vy) > 1e-6:
        yaw = math.degrees(math.atan2(vy, vx))
    else:
        yaw = float(old_orientation.get("yaw", 0.0))

    # These two are simple demo approximations, not real AirSim attitude.
    roll = max(min(vy * 5.0, 15.0), -15.0)
    pitch = max(min(-vz * 20.0, 15.0), -15.0)

    return {
        "roll": float(roll),
        "pitch": float(pitch),
        "yaw": float(yaw)
    }


def enrich_replay_observation(observation: dict, trajectory: list, index: int) -> dict:
    observation["linear_velocity"] = calculate_replay_linear_velocity(trajectory, index)
    observation["goal_delta"] = calculate_replay_goal_delta(trajectory, index)
    observation["orientation"] = calculate_replay_orientation(
        trajectory,
        index,
        observation.get("orientation", {})
    )

    return observation

def apply_replay_frame_to_observation(observation: dict, trajectory_data: dict, frame: dict) -> dict:
    observation["run_id"] = trajectory_data.get("run_id", observation.get("run_id"))
    observation["scenario_id"] = trajectory_data.get("scenario_id", observation.get("scenario_id"))
    observation["episode_id"] = trajectory_data.get("episode_id", observation.get("episode_id"))

    observation["timestep"] = frame.get("timestep", observation.get("timestep"))

    if "position" in frame:
        observation["position"] = frame["position"]

    if "linear_velocity" in frame:
        observation["linear_velocity"] = frame["linear_velocity"]

    if "orientation" in frame:
        observation["orientation"] = frame["orientation"]

    if "angular_velocity" in frame:
        observation["angular_velocity"] = frame["angular_velocity"]

    if "nearest_obstacle_distance" in frame:
        observation["nearest_obstacle_distance"] = frame["nearest_obstacle_distance"]

    if "goal_delta" in frame:
        observation["goal_delta"] = frame["goal_delta"]

    if "wind" in frame:
        observation["wind"] = frame["wind"]

    if "collision" in frame:
        observation["collision"] = frame["collision"]

    return observation


# Health Check API 
# Return backend status and model loading information. 
# This endpoint is useful for confirming that the backend service is running correctly.
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "message": "Backend is running",

        # Check which data folder the backend is actually reading
        "data_dir": str(DATA_DIR),
        "data_dir_exists": DATA_DIR.exists(),

        # Check whether T1 files exist in that data folder
        "t1_observation_exists": (DATA_DIR / "observation_latest_t1.json").exists(),
        "t1_trajectory_exists": (DATA_DIR / "trajectory_history_t1.json").exists(),

        # Check whether T2 files exist in that data folder
        "t2_observation_exists": (DATA_DIR / "observation_latest_t2.json").exists(),
        "t2_trajectory_exists": (DATA_DIR / "trajectory_history_t2.json").exists(),

       
        
        "cho_model_ready": CHO_MODEL_READY,
        "cho_model_path": str(CHO_MODEL_PATH),
        "cho_model_exists": CHO_MODEL_PATH.exists()
    }

# Model Action APIs 
# Provide raw action, action bounds, model information, and state order data. 
# These endpoints support model monitoring and action visualization on the frontend.
@app.get("/api/action/raw")
def get_raw_action():
    return load_or_default("raw_action.json", DEFAULT_RAW_ACTION)


@app.get("/api/action/bounds")
def get_action_bounds():
    return load_or_default("action_bounds.json", DEFAULT_ACTION_BOUNDS)

@app.get("/api/model/info")
def get_model_info():
    return load_or_default("model_info.json", DEFAULT_MODEL_INFO)


@app.get("/api/state/order")
def get_state_order():
    return load_or_default("state_order.json", DEFAULT_STATE_ORDER)


# Safety Filter Pipeline 
# Apply safety constraints to the raw model action. 
# The filtered action and runtime alerts are saved for dashboard visualization.
@app.post("/api/safety/filter")
def run_safety_filter():
    observation = load_active_observation()
    raw_action = load_or_default("raw_action.json", DEFAULT_RAW_ACTION)
    action_bounds = load_or_default("action_bounds.json", DEFAULT_ACTION_BOUNDS)
    settings = load_or_default("settings_config.json", DEFAULT_SETTINGS)

    safety_config = settings.get("runtime_safety_settings", {})

    filtered_action = apply_safety_filter(
        raw_action=raw_action,
        observation=observation,
        action_bounds=action_bounds,
        safety_config=safety_config
    )

    runtime_alerts = generate_runtime_alerts(
        observation=observation,
        raw_action=raw_action,
        filtered_action=filtered_action
    )

    save_json_file("filtered_action.json", filtered_action)
    save_json_file("runtime_alerts.json", runtime_alerts)

    return filtered_action

# Model Action Refresh 
# Generate a new model action from the latest observation. 
# The generated action is then passed through the safety filter before being displayed.
def refresh_cho_action_from_observation(observation: dict) -> dict:
    

    if not CHO_MODEL_READY:
        print("[CHO ACTION] Model not ready. Use existing filtered_action.json", flush=True)

        data = load_json_file("filtered_action.json")
        if data and not is_missing(data):
            return data

        return run_safety_filter()

    raw_action_path = DATA_DIR / "raw_action.json"

    raw_action = cho_export_raw_action_json(
        observation=observation,
        output_path=str(raw_action_path)
    )

    filtered_action = run_safety_filter()

    print(
        "[CHO ACTION]",
        "timestep:", observation.get("timestep"),
        "raw:", {
            "thrust": raw_action.get("thrust"),
            "roll": raw_action.get("roll_command"),
            "pitch": raw_action.get("pitch_command"),
            "yaw": raw_action.get("yaw_command")
        },
        flush=True
    )

    return filtered_action

@app.get("/api/action/filtered")
def get_filtered_action():
    data = load_json_file("filtered_action.json")

    if data and not is_missing(data):
        return data

    return run_safety_filter()

# Runtime Alert API 
# Return runtime alerts generated from the latest observation and action data. 
# These alerts help the dashboard highlight safety-related conditions.
@app.get("/api/runtime/alerts")
def get_runtime_alerts():
    run_safety_filter()

    data = load_json_file("runtime_alerts.json")

    if is_missing(data):
        return {
            "type": "runtime.alerts",
            "alerts": []
        }

    return data


# Observation API 
# Return the latest observation frame for the active map. 
# During simulation replay, this endpoint updates the observation according to the current trajectory frame.
@app.get("/api/observation/latest")
def get_observation_latest():

    observation = load_active_observation()

    if not simulation_state["running"]:
        return observation

    trajectory_data = load_active_trajectory()

    if is_missing(trajectory_data) or not isinstance(trajectory_data, dict):
        return observation

    trajectory = trajectory_data.get("trajectory", [])

    if not isinstance(trajectory, list) or len(trajectory) == 0:
        return observation

    observation["max_steps"] = len(trajectory)
    observation["active_map_code"] = get_active_map_code()

    if simulation_state["frame_index"] >= len(trajectory):
        simulation_state["running"] = False

        observation["max_steps"] = len(trajectory)
        observation["active_map_code"] = get_active_map_code()
        observation["simulation_running"] = False
        observation["simulation_ended"] = True

        save_active_observation(observation)
        return observation

    index = simulation_state["frame_index"]
    frame = trajectory[index]

    observation = apply_replay_frame_to_observation(
        observation=observation,
        trajectory_data=trajectory_data,
        frame=frame
    )

    observation = enrich_replay_observation(
        observation=observation,
        trajectory=trajectory,
        index=index
    )

    simulation_state["frame_index"] += 1

    if simulation_state["frame_index"] >= len(trajectory):
        simulation_state["running"] = False
        observation["simulation_ended"] = True
    else:
        observation["simulation_ended"] = False

    observation["max_steps"] = len(trajectory)
    observation["active_map_code"] = get_active_map_code()
    observation["simulation_running"] = simulation_state["running"]

    save_active_observation(observation)

    try:
        refresh_cho_action_from_observation(observation)
    except Exception as e:
        print("[CHO ACTION] Failed:", e, flush=True)

    return observation

# Training Dashboard APIs 
# Provide training metrics, run summaries, detailed run data, and checkpoint information to the frontend. 
# These endpoints allow the dashboard to display and compare multiple training runs.
@app.get("/api/training/metrics")
def get_training_metrics():
    
    return get_latest_training_metrics()


@app.get("/api/training/latest")
def get_training_latest():
    
    return get_latest_training_metrics()


@app.get("/api/training/runs")
def get_training_runs():
    
    metrics = load_all_training_metrics()

    return {
        "type": "training.runs",
        "count": len(metrics),
        "runs": [
            build_training_run_summary(item)
            for item in reversed(metrics)
        ]
    }


@app.get("/api/training/runs/{run_id}")
def get_training_run_detail(run_id: str):
    
    return find_training_metrics_by_run_id(run_id)


@app.get("/api/training/runs/{run_id}/checkpoints")
def get_training_run_checkpoints(run_id: str):
    """
    Return checkpoint list for one run.
    """
    return find_checkpoint_manifest_by_run_id(run_id)

# Dashboard Frame API 
# Build a combined dashboard frame using observation, action, training, and alert data. 
# This provides a unified data response for the main monitoring dashboard.
@app.get("/api/dashboard/frame")
def get_dashboard_frame():
    observation = load_active_observation()
    raw_action = load_or_default("raw_action.json", DEFAULT_RAW_ACTION)
    filtered_action = get_filtered_action()
    training_metrics = load_or_default("training_metrics.json", DEFAULT_TRAINING_METRICS)
    runtime_alerts = get_runtime_alerts()

    frame = build_dashboard_frame(
        observation=observation,
        raw_action=raw_action,
        filtered_action=filtered_action,
        training_metrics=training_metrics,
        runtime_alerts=runtime_alerts
    )

    save_json_file("dashboard_frame.json", frame)

    return frame



# =========================================================
# Scenario Dataset Integration
# Build Experiment-page records from:
# - Sie Yao's Stage 1–6 training metrics
# - Hussein's dataset split configuration
# - Hussein's robustness configuration
# =========================================================

STAGE_RUN_MAPPING = [
    {"stage": 1, "run_id": "RUN-20260523-0237"},
    {"stage": 2, "run_id": "RUN-20260523-1412"},
    {"stage": 3, "run_id": "RUN-20260523-2234"},
    {"stage": 4, "run_id": "RUN-20260524-0707"},
    {"stage": 5, "run_id": "RUN-20260525-0213"},
    {"stage": 6, "run_id": "RUN-20260626-0332"},
]


def format_rate(value) -> str:
    """
    Convert a numeric rate such as 0.975 into a readable percentage.
    """
    if isinstance(value, (int, float)):
        return f"{value * 100:.1f}%"
    return "N/A"


def get_runtime_map_code(map_code: str):
    """
    Convert benchmark map names into the replay map codes supported by
    MAP_DATA_FILES and normalize_map_code(): T1, T2, or T3.
    """
    code = str(map_code or "").upper()

    if code.startswith("T1"):
        return "T1"

    if code.startswith("T2"):
        return "T2"

    if code.startswith("T3"):
        return "T3"

    return None


def build_scenario_dataset_response() -> dict:
    """
    Build the unified scenario dataset response consumed by Experiment.jsx.

    Records included:
- 6 curriculum training stages from Sie Yao's training metrics
- 2 nominal Test scenario rows
- 2 elevated-wind Robustness scenario rows
    """

    dataset_data = load_json_file("dataset_split.json")
    robustness_data = load_json_file("robustness_config.json")

    if is_missing(dataset_data):
        return dataset_data

    if is_missing(robustness_data):
        return robustness_data

    splits = dataset_data.get("splits", {})
    evaluation_config = robustness_data.get("evaluation_config", {})
    conditions = robustness_data.get("conditions", [])

    condition_by_id = {
        condition.get("condition_id"): condition
        for condition in conditions
        if isinstance(condition, dict)
    }

    nominal_condition = condition_by_id.get("COND-NOMINAL", {})
    high_wind_condition = condition_by_id.get("COND-WIND-HIGH", {})

    nominal_wind_strength = nominal_condition.get("wind_strength_mps", "N/A")
    nominal_wind_schedule = nominal_condition.get("wind_enabled", "N/A")

    high_wind_strength = high_wind_condition.get("wind_strength_mps", "N/A")
    high_wind_schedule = high_wind_condition.get("wind_enabled", "N/A")

    goal_threshold_m = evaluation_config.get("goal_threshold_m", "N/A")
    max_steps = evaluation_config.get("max_steps", "N/A")
    algorithms = evaluation_config.get("algorithms", [])
    algorithm_coverage = ", ".join(algorithms) if algorithms else "N/A"

    scenarios = []

    # ---------------------------------------------------------
    # A. Training Stage 1–6
    # ---------------------------------------------------------
    training_runs = load_all_training_metrics()

    training_by_run_id = {
        item.get("run_id"): item
        for item in training_runs
        if item.get("run_id")
    }

    for mapping in STAGE_RUN_MAPPING:
        stage_number = mapping["stage"]
        run_id = mapping["run_id"]
        run = training_by_run_id.get(run_id)

        # Do not silently hide a missing training metrics file.
        if run is None:
            scenarios.append({
                "scenario_id": f"STAGE-{stage_number}",
                "split": "Train",
                "map_code": f"STAGE-{stage_number}",
                "runtime_map_code": None,

                "map_type": "Training Curriculum",
                "map_name": f"Training Stage {stage_number}",
                "description": (
                    f"Training Stage {stage_number} should use metrics from {run_id}, "
                    "but its training_metrics JSON file was not found in data/."
                ),

                "difficulty": f"Curriculum Stage {stage_number}",
                "obstacle_density": "Not available because metrics file is missing",
                "wind_level": "Not available because metrics file is missing",
                "goal_mode": "Not available because metrics file is missing",
                "route_type": "Training metrics file missing",

                "episodes": 0,
                "episodes_label": "Metrics file missing",

                "status": "missing",
                "status_label": "Metrics Missing",
                "openable": False,

                "source": f"Expected: training_metrics_{run_id}.json",
                "condition": "No training metrics record available",

                "stage_number": stage_number,
                "training_run_id": run_id,

                "model_version": "N/A",
                "algorithm": "N/A",
                "learning_rate": "N/A",
                "gamma": "N/A",
                "clip_ratio": "N/A",
                "batch_size": "N/A",

                "mean_reward": "N/A",
                "training_success_rate": "N/A",
                "evaluation_success_rate": "N/A",
                "hard_evaluation_success_rate": "N/A",
                "collision_count": "N/A",
                "checkpoint_info": "Cannot inspect checkpoint manifest without metrics record.",

                "max_steps": max_steps,
                "algorithm_coverage": algorithm_coverage,
                "benchmark_version": dataset_data.get("benchmark_version", "bench_v1"),
            })
            continue

        config = run.get("config", {})
        summary = run.get("summary", {})
        eval_summary = run.get("eval_summary", {})
        hard_summary = run.get("eval_hard_summary", {})

        checkpoint_manifest = find_checkpoint_manifest_by_run_id(run_id)
        checkpoint_count = len(checkpoint_manifest.get("checkpoints", []))

        checkpoint_info = (
            f"{checkpoint_count} checkpoint record(s) available"
            if checkpoint_count > 0
            else "No checkpoint manifest file available"
        )

        scenarios.append({
            "scenario_id": f"STAGE-{stage_number}",
            "split": "Train",
            "map_code": f"STAGE-{stage_number}",
            "runtime_map_code": None,

            "map_type": config.get("environment_preset", "Urban Navigation"),
            "map_name": f"Training Stage {stage_number}",
            "description": (
                f"Curriculum Training Stage {stage_number}, executed as {run_id}. "
                f"Final mean reward: {summary.get('mean_reward', 'N/A')}; "
                f"training success rate: {format_rate(summary.get('success_rate'))}."
            ),

            "difficulty": f"Curriculum Stage {stage_number}",
            "obstacle_density": "Not provided in supplied training metrics",
            "wind_level": "Not provided in supplied training metrics",
            "goal_mode": "Not provided in supplied training metrics",

            "route_type": (
                f"{config.get('algorithm', 'PPO')} · "
                f"Episodes {config.get('episode_range', 'N/A')} · "
                f"LR {config.get('learning_rate', 'N/A')}"
            ),

            "episodes": config.get("current_episode", 0),
            "episodes_label": (
                f"{config.get('current_episode', 0)} training episodes"
            ),

            "status": "executed",
            "status_label": (
                f"Executed · {summary.get('convergence_status', 'N/A')}"
            ),
            "openable": False,

            "source": run.get("_source_file", "training_metrics"),
            "condition": (
                f"Eval SR: {format_rate(eval_summary.get('success_rate'))} · "
                f"Hard Eval SR: {format_rate(hard_summary.get('success_rate'))}"
            ),

            "stage_number": stage_number,
            "training_run_id": run_id,

            "model_version": run.get("model_version", "N/A"),
            "algorithm": config.get("algorithm", "N/A"),
            "learning_rate": config.get("learning_rate", "N/A"),
            "gamma": config.get("gamma", "N/A"),
            "clip_ratio": config.get("clip_ratio", "N/A"),
            "batch_size": config.get("batch_size", "N/A"),

            "mean_reward": summary.get("mean_reward", "N/A"),
            "training_success_rate": summary.get("success_rate", "N/A"),
            "evaluation_success_rate": eval_summary.get("success_rate", "N/A"),
            "hard_evaluation_success_rate": hard_summary.get("success_rate", "N/A"),
            "collision_count": summary.get("collision_count", "N/A"),
            "checkpoint_info": checkpoint_info,

            "max_steps": max_steps,
            "algorithm_coverage": algorithm_coverage,
            "benchmark_version": dataset_data.get("benchmark_version", "bench_v1"),
        })


   
          


    # ---------------------------------------------------------
    # Nominal Test split
    # ---------------------------------------------------------
    test_split = splits.get("test", {})
    test_scenarios = test_split.get("scenarios", [])

    test_by_scenario_id = {
        item.get("scenario_id"): item
        for item in test_scenarios
        if isinstance(item, dict)
    }

    for item in test_scenarios:
        map_code = item.get("map_code", "")

        scenarios.append({
            "scenario_id": item.get("scenario_id", "UNKNOWN"),
            "split": "Test",
            "map_code": map_code,
            "runtime_map_code": get_runtime_map_code(map_code),

            "map_type": "AirSim Benchmark Map",
            "map_name": item.get("scenario_name", "Unnamed Test Scenario"),
            "description": (
                "Locked benchmark test scenario. The same scenario is evaluated "
                "across all six training stages for cross-stage comparability."
            ),

            "difficulty": item.get("difficulty", "N/A"),
            "obstacle_density": "Static benchmark map geometry",
            "wind_level": (
                f"Nominal · {nominal_wind_strength} m/s · stochastic per episode"
            ),
            "goal_mode": f"Goal threshold: {goal_threshold_m} m",
            "route_type": "Locked benchmark route",

            "episodes": item.get("episodes", 0),
            "episodes_label": f"{item.get('episodes', 0)} nominal test episodes",

            "status": "executed",
            "status_label": "Executed",
            "openable": get_runtime_map_code(map_code) is not None,

            "source": test_split.get(
                "source_file",
                "data/benchmark_scenarios.json"
            ),
            "condition": (
                f"COND-NOMINAL · {nominal_wind_schedule}"
            ),

            "stage_number": "N/A",
            "training_run_id": "N/A",

            "model_version": "N/A",
            "algorithm": "PPO",
            "learning_rate": "N/A",
            "gamma": "N/A",
            "clip_ratio": "N/A",
            "batch_size": "N/A",

            "mean_reward": "N/A",
            "training_success_rate": "N/A",
            "evaluation_success_rate": "N/A",
            "hard_evaluation_success_rate": "N/A",
            "collision_count": "N/A",
            "checkpoint_info": "Not applicable",

            "max_steps": max_steps,
            "algorithm_coverage": algorithm_coverage,
            "benchmark_version": dataset_data.get("benchmark_version", "bench_v1"),
        })

    # ---------------------------------------------------------
    # Robustness split: same test cases under forced high wind
    # ---------------------------------------------------------
    robustness_split = splits.get("robustness", {})

    for item in robustness_split.get("scenarios", []):
        map_code = item.get("map_code", "")
        scenario_id = item.get("scenario_id", "UNKNOWN")

        original_test_item = test_by_scenario_id.get(scenario_id, {})

        scenario_name = original_test_item.get(
            "scenario_name",
            map_code
        )

        base_difficulty = original_test_item.get(
            "difficulty",
            "N/A"
        )

        wind_strength = item.get(
            "wind_strength_mps",
            high_wind_strength
        )

        scenarios.append({
            "scenario_id": f"{scenario_id}-ROBUSTNESS",
            "split": "Robustness",
            "map_code": map_code,
            "runtime_map_code": get_runtime_map_code(map_code),

            "map_type": "AirSim Benchmark Map",
            "map_name": scenario_name,
            "description": (
                "The same locked test scenario re-evaluated under forced elevated "
                "wind disturbance to assess disturbance rejection."
            ),

            "difficulty": f"{base_difficulty} · Wind Stress Test",
            "obstacle_density": "Same static geometry as nominal test",
            "wind_level": f"Forced elevated wind · {wind_strength} m/s",
            "goal_mode": f"Goal threshold: {goal_threshold_m} m",
            "route_type": "Same locked route under elevated wind disturbance",

            "episodes": item.get("episodes", 0),
            "episodes_label": (
                f"{item.get('episodes', 0)} robustness episodes "
                f"at {wind_strength} m/s"
            ),

            "status": "executed",
            "status_label": "Executed",
            "openable": get_runtime_map_code(map_code) is not None,

            "source": robustness_split.get(
                "source_file",
                "data/robustness_config.json"
            ),
            "condition": (
                f"COND-WIND-HIGH · {high_wind_schedule}"
            ),

            "stage_number": "N/A",
            "training_run_id": "N/A",

            "model_version": "N/A",
            "algorithm": "PPO",
            "learning_rate": "N/A",
            "gamma": "N/A",
            "clip_ratio": "N/A",
            "batch_size": "N/A",

            "mean_reward": "N/A",
            "training_success_rate": "N/A",
            "evaluation_success_rate": "N/A",
            "hard_evaluation_success_rate": "N/A",
            "collision_count": "N/A",
            "checkpoint_info": "Not applicable",

            "max_steps": max_steps,
            "algorithm_coverage": algorithm_coverage,
            "benchmark_version": dataset_data.get("benchmark_version", "bench_v1"),
        })

    return {
    "type": "scenario.dataset.page",
    "benchmark_version": dataset_data.get("benchmark_version", "bench_v1"),

    # 6 training stages + 2 nominal test scenarios + 2 robustness scenarios
    "summary": {
        "total_scenarios": len(scenarios),
        "train": 6,
        "test": len(test_scenarios),
        "robustness": len(robustness_split.get("scenarios", [])),
    },

    "scenarios": scenarios
}

# Scenario and Result APIs 
# Return scenario, trajectory, evaluation, and robustness data from JSON files. 
# These endpoints support experiment review and result visualization.
@app.get("/api/scenarios")
def get_scenarios():
    return build_scenario_dataset_response()


@app.get("/api/trajectory/{episode_id}")
def get_trajectory(episode_id: str):
    data = load_active_trajectory()
    if isinstance(data, dict):
        data["requested_episode_id"] = episode_id
    return data


@app.get("/api/evaluation/result")
def get_evaluation_result():
    return load_json_file("evaluation_result.json")


@app.get("/api/robustness/results")
def get_robustness_results():
    return load_json_file("robustness_results.json")

# Evaluation Data Integration
# Read-only APIs for precomputed benchmark files.
# Existing simulation, training, safety, and legacy APIs remain unchanged.

def _load_hussein_resource(loader, *args) -> dict:
    try:
        return loader(*args)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail=f"Hussein evaluation data file not found: {exc.filename}",
        ) from exc
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Invalid Hussein evaluation JSON: {exc}",
        ) from exc


def _get_hussein_index() -> dict:
    return _load_hussein_resource(hussein_get_evaluation_runs_index)


def _get_hussein_benchmark_version() -> str:
    return str(_get_hussein_index().get("benchmark_version", "bench_v1"))


def _require_hussein_run(run_id: str) -> str:
    index = _get_hussein_index()

    available_run_ids = {
        item.get("run_id")
        for item in index.get("runs", [])
        if isinstance(item, dict) and item.get("run_id")
    }

    if run_id not in available_run_ids:
        raise HTTPException(
            status_code=404,
            detail=f"Evaluation run not found: {run_id}",
        )

    return _get_hussein_benchmark_version()


@app.get("/api/evaluation/runs")
def get_hussein_evaluation_runs():
    index = _get_hussein_index()

    unique_runs = []
    seen_run_ids = set()

    for item in index.get("runs", []):
        run_id = item.get("run_id") if isinstance(item, dict) else None

        if not run_id or run_id in seen_run_ids:
            continue

        seen_run_ids.add(run_id)
        unique_runs.append(item)

    return {
        **index,
        "runs": unique_runs,
        "count": len(unique_runs),
    }


@app.get("/api/evaluation/benchmark-scenarios")
def get_hussein_benchmark_scenarios():
    return _load_hussein_resource(hussein_get_benchmark_scenarios)


@app.get("/api/evaluation/runs/{run_id}/robustness")
def get_hussein_run_robustness(run_id: str):
    benchmark_version = _require_hussein_run(run_id)

    return _load_hussein_resource(
        hussein_get_robustness_results,
        run_id,
        benchmark_version,
    )


@app.get("/api/evaluation/runs/{run_id}/failure-cases")
def get_hussein_run_failure_cases(run_id: str):
    benchmark_version = _require_hussein_run(run_id)

    return _load_hussein_resource(
        hussein_get_failure_cases,
        run_id,
        benchmark_version,
    )


@app.get("/api/evaluation/runs/{run_id}")
def get_hussein_evaluation_run(run_id: str):
    benchmark_version = _require_hussein_run(run_id)

    return _load_hussein_resource(
        hussein_get_evaluation_result,
        run_id,
        benchmark_version,
    )

# Environment and Settings APIs 
# Read and update environment configuration and runtime safety settings. 
# These endpoints allow the frontend to manage simulation parameters.
@app.get("/api/environment/config")
def get_environment_config():
    return load_or_default("environment_config.json", DEFAULT_ENVIRONMENT_CONFIG)


@app.post("/api/environment/config")
def update_environment_config(payload: dict = Body(...)):
    config = {
        "type": "environment.config",
        "map_preset": payload.get("map_preset", "Urban"),
        "building_density": payload.get("building_density", 1),
        "moving_obstacle_count": payload.get("moving_obstacle_count", 0),
        "wind_intensity": payload.get("wind_intensity", 0),
        "goal_change_frequency": payload.get("goal_change_frequency", 0),
        "max_episode_steps": payload.get("max_episode_steps", 300),
        "available_map_presets": payload.get(
            "available_map_presets",
            ["Urban", "Rural", "Natural", "Industrial"]
        ),
        "available_goal_modes": payload.get(
            "available_goal_modes",
            ["Static", "Dynamic", "Random"]
        ),
        "note": payload.get(
            "note",
            "Environment configuration saved from Settings page."
        )
    }

    save_json_file("environment_config.json", config)

    return {
        "status": "saved",
        "environment_config": config
    }

@app.get("/api/settings")
def get_settings():
    return load_or_default("settings_config.json", DEFAULT_SETTINGS)


@app.post("/api/settings")
def update_settings(payload: dict = Body(...)):
    save_json_file("settings_config.json", payload)
    return payload

# Simulation Control APIs 
# Start, stop, and step through the active simulation replay. 
# These endpoints control how trajectory data is played back on the dashboard.
@app.post("/api/simulation/start")
def start_simulation(payload: dict = Body(default=None)):
    payload = payload or {}

    simulation_state["running"] = True
    simulation_state["map_code"] = normalize_map_code(payload.get("map_code", "T1"))
    simulation_state["frame_index"] = 0

    trajectory_data = load_active_trajectory()
    total_frames = 0

    observation = load_active_observation()

    if not is_missing(trajectory_data) and isinstance(trajectory_data, dict):
        trajectory = trajectory_data.get("trajectory", [])

        if isinstance(trajectory, list) and len(trajectory) > 0:
            total_frames = len(trajectory)

            observation["max_steps"] = total_frames
            observation["active_map_code"] = get_active_map_code()

            observation = apply_replay_frame_to_observation(
                observation=observation,
                trajectory_data=trajectory_data,
                frame=trajectory[0]
            )

            observation = enrich_replay_observation(
                observation=observation,
                trajectory=trajectory,
                index=0
            )

            save_active_observation(observation)

            try:
                refresh_cho_action_from_observation(observation)
            except Exception as e:
                print("[CHO ACTION] Failed on start:", e, flush=True)

    print("[SIMULATION START]", simulation_state, "total_frames:", total_frames, flush=True)

    frame = get_dashboard_frame()

    return {
        "status": "started",
        "map_code": simulation_state["map_code"],
        "frame_index": simulation_state["frame_index"],
        "total_frames": total_frames,
        "dashboard_frame": frame
    }

@app.post("/api/simulation/stop")
def stop_simulation(payload: dict = Body(default=None)):
    payload = payload or {}

    simulation_state["running"] = False

    return {
        "status": "stopped",
        "map_code": simulation_state["map_code"],
        "frame_index": simulation_state["frame_index"],
        "reason": payload.get("reason", "Simulation stopped")
    }

@app.post("/api/simulation/step")
def step_simulation(payload: dict = Body(default=None)):
    get_observation_latest()
    return get_dashboard_frame()



# User Authentication APIs 
# Provide basic user registration and login functions. 
# User role information is returned to support different frontend access modes.

def load_users() -> list:
    data = load_json_file("users.json")

    if is_missing(data):
        return []

    users = data.get("users", [])

    if not isinstance(users, list):
        return []

    return users


def save_users(users: list) -> dict:
    data = {
        "type": "user.accounts",
        "users": users
    }

    save_json_file("users.json", data)
    return data


def public_user(user: dict) -> dict:
    return {
        "user_id": user.get("user_id"),
        "name": user.get("name"),
        "email": user.get("email"),
        "role": user.get("role")
    }


@app.post("/api/auth/register")
def register_user(payload: dict = Body(...)):
    name = str(payload.get("name", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", "")).strip()
    role = str(payload.get("role", "")).strip().lower()

    if not name or not email or not password:
        return {
            "success": False,
            "message": "Name, email and password are required."
        }

    if role not in ["research", "company"]:
        return {
            "success": False,
            "message": "Invalid role. Role must be research or company."
        }

    users = load_users()

    for user in users:
        if user.get("email", "").lower() == email:
            return {
                "success": False,
                "message": "This email has already been registered."
            }

    new_user = {
        "user_id": f"USER-{len(users) + 1:03d}",
        "name": name,
        "email": email,
        "password": password,
        "role": role
    }

    users.append(new_user)
    save_users(users)

    return {
        "success": True,
        "message": "Account created successfully.",
        "user": public_user(new_user)
    }


@app.post("/api/auth/login")
def login_user(payload: dict = Body(...)):
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", "")).strip()

    if not email or not password:
        return {
            "success": False,
            "message": "Email and password are required."
        }

    users = load_users()

    for user in users:
        if user.get("email", "").lower() == email and user.get("password") == password:
            return {
                "success": True,
                "message": "Login successful.",
                "user": public_user(user)
            }

    return {
        "success": False,
        "message": "Invalid email or password."
    }

# Frontend Static File Hosting 
# Serve the frontend application through the FastAPI backend. 
# This allows the website and API service to run from the same backend server.
app.mount("/", StaticFiles(directory=WEBSITE_DIR, html=True), name="website")