import json
import time
from pathlib import Path
from datetime import datetime

import torch
import numpy as np


# =========================
# PATHS
# =========================
PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_ROOT / "data"


# =========================
# GLOBALS
# =========================
MODEL = None
MODEL_INFO = None
ACTION_BOUNDS = None
STATE_ORDER = None


# =========================
# LOAD MODEL
# =========================
def load_model(model_path: str) -> dict:
    global MODEL, MODEL_INFO

    model_path = str(model_path)

    if model_path.endswith(".pt"):
        with open(model_path, "rb") as f:
            MODEL = torch.jit.load(f, map_location="cpu")
    else:
        MODEL = torch.load(model_path, map_location="cpu")

    MODEL.eval()

    with open(DATA_DIR / "model_info.json", "r", encoding="utf-8") as f:
        MODEL_INFO = json.load(f)

    return MODEL_INFO


# =========================
# LOAD CONFIGS
# =========================
def get_action_bounds() -> dict:
    global ACTION_BOUNDS

    if ACTION_BOUNDS is None:
        with open(DATA_DIR / "action_bounds.json", "r", encoding="utf-8") as f:
            ACTION_BOUNDS = json.load(f)

    return ACTION_BOUNDS


def get_state_order() -> dict:
    global STATE_ORDER

    if STATE_ORDER is None:
        with open(DATA_DIR / "state_order.json", "r", encoding="utf-8") as f:
            STATE_ORDER = json.load(f)

    return STATE_ORDER


# =========================
# NORMALIZE OBSERVATION
# =========================
def normalize_observation(observation: dict) -> list:
    config = get_state_order()
    order = config["state_order"]

    def extract_value(key):
        keys = key.split(".")
        val = observation

        for k in keys:
            if isinstance(val, dict):
                val = val.get(k, 0)
            else:
                val = 0

        if isinstance(val, bool):
            return 1.0 if val else 0.0

        try:
            return float(val)
        except Exception:
            return 0.0

    state_vector = np.array([extract_value(k) for k in order], dtype=np.float32)

    norm_cfg = config.get("normalization", {})
    if norm_cfg.get("enabled", False):
        mean = np.array(norm_cfg.get("mean", []), dtype=np.float32)
        std = np.array(norm_cfg.get("std", []), dtype=np.float32)

        if len(mean) == len(state_vector) and len(std) == len(state_vector):
            state_vector = (state_vector - mean) / (std + 1e-8)

    return state_vector.tolist()


# =========================
# CLAMP ACTION
# =========================
def clamp_action(action: np.ndarray) -> dict:
    bounds = get_action_bounds()["bounds"]

    keys = ["thrust", "roll_command", "pitch_command", "yaw_command"]
    clamped = {}

    for i, key in enumerate(keys):
        min_v = bounds[key]["min"]
        max_v = bounds[key]["max"]
        clamped[key] = float(np.clip(action[i], min_v, max_v))

    return clamped


# =========================
# PREDICT ACTION
# =========================
def predict_action(observation: dict) -> dict:
    global MODEL

    if MODEL is None:
        raise RuntimeError("Cho PPO model is not loaded. Call load_model() first.")

    start_time = time.time()

    state = normalize_observation(observation)
    state_tensor = torch.FloatTensor(state).unsqueeze(0)

    with torch.no_grad():
        action = MODEL(state_tensor)
        action = action.detach().cpu().numpy().reshape(-1)

    action_dict = clamp_action(action)

    inference_ms = (time.time() - start_time) * 1000
    action_dict["inference_ms"] = round(inference_ms, 3)

    return action_dict


# =========================
# EXPORT JSON
# =========================
def export_raw_action_json(observation: dict, output_path: str) -> dict:
    action = predict_action(observation)

    output = {
        "type": "raw_action",
        "run_id": observation.get("run_id", "UNKNOWN"),
        "scenario_id": observation.get("scenario_id", "UNKNOWN"),
        "episode_id": observation.get("episode_id", "UNKNOWN"),
        "timestep": observation.get("timestep", 0),
        "timestamp": datetime.utcnow().isoformat(),

        "model_version": "ppo_v1",
        "algorithm": "PPO",
        "action_mode": "attitude_thrust",

        "thrust": action["thrust"],
        "roll_command": action["roll_command"],
        "pitch_command": action["pitch_command"],
        "yaw_command": action["yaw_command"],

        "inference_ms": action["inference_ms"]
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)

    return output