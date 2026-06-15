from pathlib import Path
import json

ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / "data"


def load_json_file(filename: str) -> dict:
    path = DATA_DIR / filename
    if not path.exists():
        return {
            "error": f"{filename} not found",
            "path": str(path)
        }
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json_file(filename: str, data: dict) -> dict:
    DATA_DIR.mkdir(exist_ok=True)
    path = DATA_DIR / filename
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return data