import json
import os
from datetime import datetime

project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
data_dir = os.path.join(project_root, "data")

def _load_metrics():
    path = os.path.join(data_dir, "training_metrics.json")
    if not os.path.exists(path):
        return {}
    with open(path, 'r') as f:
        return json.load(f)

def get_active_run_id() -> str:
    """Returns the ID of the current training session."""
    data = _load_metrics()
    return data.get("run_id", "NO_ACTIVE_RUN")

def get_training_config(run_id: str = None) -> dict:
    """Return training configuration (LR, Gamma, etc.)."""
    data = _load_metrics()
    return data.get("config", {})

def get_latest_training_metrics(run_id: str) -> dict:
    """Return latest training summary (Mean reward, Success rate)."""
    data = _load_metrics()
    return data.get("summary", {})

def get_training_history(run_id: str) -> dict:
    """Return reward / success / collision / episode length history lists."""
    data = _load_metrics()
    return {
        "reward_history": data.get("reward_history", []),
        "success_collision_history": data.get("success_collision_history", []),
        "episode_length_history": data.get("episode_length_history", [])
    }

def get_checkpoint_manifest(run_id: str) -> dict:
    """Return the list of saved model checkpoints."""
    path = os.path.join(data_dir, "checkpoint_manifest.json")
    if not os.path.exists(path):
        return {"checkpoints": []}
    with open(path, 'r') as f:
        return json.load(f)

def export_training_metrics_json(output_path: str) -> dict:
    """Export the current training dashboard data to a specific JSON path."""
    data = _load_metrics()
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(data, f, indent=2)
    return data

def save_formatted_json(data, path):
    json_string = json.dumps(data, indent=2)
    
    sections = ['"config":', '"summary":', '"reward_history":', 
                '"episode_length_history":', '"success_collision_history":', '"training_runs":']
    
    for section in sections:
        json_string = json_string.replace(f'  {section}', f'\n  {section}')
    
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write(json_string)

def get_training_run_history() -> list:
    """Return the list of all historical training sessions."""
    data = _load_metrics()
    return data.get("training_runs", [])