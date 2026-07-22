"""
Hussein Adapter - Evaluation & Testing API

This adapter converts the new benchmark files:

- evaluation_manifest.json
- evaluation_summary.csv
- raw_trials.jsonl
- switch_log.jsonl

into the legacy API shape expected by the existing frontend pages:
Evaluation, Runtime Safety, and Robustness Testing.
"""

import csv
import json
import os
from collections import defaultdict


BASE_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "data"
)

MANIFEST_FILE = os.path.join(BASE_DIR, "evaluation_manifest.json")
SUMMARY_FILE = os.path.join(BASE_DIR, "evaluation_summary.csv")
RAW_TRIALS_FILE = os.path.join(BASE_DIR, "raw_trials.jsonl")
SWITCH_LOG_FILE = os.path.join(BASE_DIR, "switch_log.jsonl")


ALGORITHM_ORDER = ["PPO", "A_STAR", "DIJKSTRA", "RRT"]


def safe_float(value, default=0.0):
    """
    Safely convert CSV / JSON values to float.
    Handles empty string, None, and invalid values.
    """
    if value is None or value == "":
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default
    
def safe_int(value, default=0):
    """
    Safely convert CSV / JSON values to int.
    """
    if value is None or value == "":
        return default

    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def load_manifest() -> dict:
    with open(MANIFEST_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def load_evaluation_summary() -> list:
    rows = []

    with open(SUMMARY_FILE, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)

        for row in reader:
            rows.append(row)

    return rows


def load_raw_trials() -> list:
    trials = []

    with open(RAW_TRIALS_FILE, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()

            if not line:
                continue

            trials.append(json.loads(line))

    return trials


def load_switch_log() -> list:
    if not os.path.exists(SWITCH_LOG_FILE):
        return []

    rows = []

    with open(SWITCH_LOG_FILE, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()

            if not line:
                continue

            rows.append(json.loads(line))

    return rows


def normalize_summary_row(row: dict) -> dict:
    """
    Convert one row from evaluation_summary.csv into frontend-compatible fields.

    CSV field names:
    - avg_time_to_goal
    - path_efficiency_ratio

    Frontend-compatible API field names:
    - avg_time_to_goal_sec
    - path_efficiency
    """

    n_trials = safe_int(row.get("n_trials"))

    success_rate = safe_float(row.get("success_rate"))
    collision_rate = safe_float(row.get("collision_rate"))
    timeout_rate = safe_float(row.get("timeout_rate"))
    oob_rate = safe_float(row.get("oob_rate"))

    return {
        "experiment_id": row.get("experiment_id"),
        "task_type": row.get("task_type"),
        "algorithm": row.get("algorithm"),
        "map_id": row.get("map_id"),
        "scenario_id": row.get("scenario_id"),
        "wind_speed": safe_float(row.get("wind_speed")),
        "n_trials": n_trials,

        "success_rate": success_rate,
        "collision_rate": collision_rate,
        "timeout_rate": timeout_rate,
        "oob_rate": oob_rate,

        "avg_time_to_goal_sec": safe_float(row.get("avg_time_to_goal"), None),
        "std_time_to_goal_sec": safe_float(row.get("std_time_to_goal"), None),

        "path_efficiency": safe_float(row.get("path_efficiency_ratio")),
        "avg_path_length": safe_float(row.get("avg_path_length"), None),

        "avg_replanning_count": safe_float(row.get("avg_replanning_count"), None),
        "avg_final_distance_to_goal": safe_float(
            row.get("avg_final_distance_to_goal"),
            None
        ),

        "RT1_mean": safe_float(row.get("RT1_mean"), None),
        "RT1_std": safe_float(row.get("RT1_std"), None),
        "RT2_mean": safe_float(row.get("RT2_mean"), None),
        "RT2_std": safe_float(row.get("RT2_std"), None),

        "episodes_total": n_trials,
        "episodes_success": round(success_rate * n_trials),
        "episodes_collision": round(collision_rate * n_trials),
        "episodes_timeout": round(timeout_rate * n_trials),
        "episodes_oob": round(oob_rate * n_trials),

        "condition_status": row.get("condition_status"),
"status_reason_code": row.get("status_reason_code"),
"status_reason_detail": row.get("status_reason_detail"),
"n_trials_planned": safe_int(row.get("n_trials_planned")),
"n_trials_completed": safe_int(row.get("n_trials_completed")),
"n_trials_valid": safe_int(row.get("n_trials_valid")),
    }


def mean(values, default=0.0):
    values = [
        value for value in values
        if value is not None
    ]

    if not values:
        return default

    return sum(values) / len(values)


def weighted_rate(rows: list, key: str) -> float:
    """
    Weighted average by number of trials.
    Used for success_rate, collision_rate, timeout_rate, oob_rate.
    """

    total_trials = sum(
        safe_int(row.get("episodes_total"))
        for row in rows
    )

    if total_trials <= 0:
        return 0.0

    weighted_sum = sum(
        safe_float(row.get(key)) * safe_int(row.get("episodes_total"))
        for row in rows
    )

    return weighted_sum / total_trials


def aggregate_rows(rows: list) -> dict:
    """
    Aggregate several normalized condition rows into one metric object.
    """

    if not rows:
        return {
            "success_rate": 0.0,
            "collision_rate": 0.0,
            "timeout_rate": 0.0,
            "oob_rate": 0.0,
            "path_efficiency": 0.0,
            "avg_time_to_goal_sec": 0.0,
            "episodes_total": 0,
            "episodes_success": 0,
        }

    episodes_total = sum(
        safe_int(row.get("episodes_total"))
        for row in rows
    )

    episodes_success = sum(
        safe_int(row.get("episodes_success"))
        for row in rows
    )

    return {
        "algorithm": rows[0].get("algorithm"),
        "task_type": rows[0].get("task_type"),
        "map_id": rows[0].get("map_id"),
        "scenario_id": rows[0].get("scenario_id"),

        "success_rate": weighted_rate(rows, "success_rate"),
        "collision_rate": weighted_rate(rows, "collision_rate"),
        "timeout_rate": weighted_rate(rows, "timeout_rate"),
        "oob_rate": weighted_rate(rows, "oob_rate"),

        "path_efficiency": mean(
            [row.get("path_efficiency") for row in rows]
        ),

        "avg_time_to_goal_sec": mean(
            [row.get("avg_time_to_goal_sec") for row in rows]
        ),

        "avg_path_length": mean(
            [row.get("avg_path_length") for row in rows]
        ),

        "avg_replanning_count": mean(
            [row.get("avg_replanning_count") for row in rows],
            default=None
        ),

        "avg_final_distance_to_goal": mean(
            [row.get("avg_final_distance_to_goal") for row in rows]
        ),

        "RT1_mean": mean(
            [row.get("RT1_mean") for row in rows],
            default=None
        ),

        "RT2_mean": mean(
            [row.get("RT2_mean") for row in rows],
            default=None
        ),

        "episodes_total": episodes_total,
        "episodes_success": episodes_success,
        "episodes_failed": max(episodes_total - episodes_success, 0),

        "wind_speeds": sorted(
            {
                row.get("wind_speed")
                for row in rows
                if row.get("wind_speed") is not None
            }
        ),
    }


def build_baseline_comparison(normalized_rows: list) -> list:
    """
    Build algorithm-level comparison:
    PPO vs A_STAR vs DIJKSTRA vs RRT.
    """

    result = []

    for algorithm in ALGORITHM_ORDER:
        alg_rows = [
            row for row in normalized_rows
            if row.get("algorithm") == algorithm
        ]

        if not alg_rows:
            continue

        metrics = aggregate_rows(alg_rows)
        metrics["algorithm"] = algorithm

        result.append(metrics)

    return result


def build_scenario_performance(normalized_rows: list) -> dict:
    """
    Build legacy frontend shape:

    {
      "M1-A": {
        "PPO": {...},
        "A_STAR": {...},
        "DIJKSTRA": {...},
        "RRT": {...}
      }
    }
    """

    grouped = defaultdict(lambda: defaultdict(list))

    for row in normalized_rows:
        scenario_id = row.get("scenario_id")
        algorithm = row.get("algorithm")

        if not scenario_id or not algorithm:
            continue

        grouped[scenario_id][algorithm].append(row)

    scenario_performance = {}

    for scenario_id, algorithm_groups in grouped.items():
        scenario_performance[scenario_id] = {}

        for algorithm, rows in algorithm_groups.items():
            metrics = aggregate_rows(rows)
            metrics["algorithm"] = algorithm
            metrics["scenario_id"] = scenario_id
            scenario_performance[scenario_id][algorithm] = metrics

    return scenario_performance


def run_evaluation(model_path: str, benchmark_config: dict) -> dict:
    """
    Keep this function for compatibility with the old API.
    In the current website flow, evaluation results are precomputed.
    """
    from run_live_gauntlet import SkyNavEnterpriseEvaluator

    run_id = benchmark_config.get("run_id", "RUN-UNKNOWN")
    evaluator = SkyNavEnterpriseEvaluator(target_run_id=run_id)
    evaluator.execute_gauntlet()

    return get_evaluation_result(run_id)


def get_evaluation_runs_index() -> dict:
    """
    Return available evaluation runs.

    The new benchmark package has one policy under test.
    That is why the frontend shows one run_id.
    """

    manifest = load_manifest()

    run_id = manifest.get(
        "policy_under_test",
        "PPO"
    )

    return {
        "benchmark_version": manifest.get("benchmark_version", "testing_v1"),
        "schema_version": manifest.get("schema_version", "testing_v1"),
        "runs": [
            {
                "run_id": run_id
            }
        ],
        "default_run_id": run_id,
        "count": 1
    }


def get_evaluation_result(
    run_id=None,
    benchmark_version="testing_v1"
) -> dict:
    """
    Return data for Evaluation & Comparison page.
    """

    raw_rows = load_evaluation_summary()
    normalized_rows = [
        normalize_summary_row(row)
        for row in raw_rows
    ]

    baseline = build_baseline_comparison(normalized_rows)

    scenario_performance = build_scenario_performance(normalized_rows)

    ppo_rows = [
        row for row in normalized_rows
        if row.get("algorithm") == "PPO"
    ]

    summary = aggregate_rows(ppo_rows)
    summary["run_id"] = run_id
    summary["total_conditions"] = len(raw_rows)
    summary["total_trials"] = sum(
        safe_int(row.get("episodes_total"))
        for row in ppo_rows
    )

    return {
    "summary": summary,
    "baseline_comparison": baseline,
    "scenario_performance": scenario_performance,
    "condition_rows": normalized_rows
}
def enrich_switch_log(normalized_rows: list) -> list:
    row_by_experiment = {
        row.get("experiment_id"): row
        for row in normalized_rows
        if row.get("experiment_id")
    }

    enriched = []

    for item in load_switch_log():
        experiment_id = item.get("experiment_id")
        summary_row = row_by_experiment.get(experiment_id, {})

        enriched.append({
            **item,
            "task_type": summary_row.get("task_type"),
            "algorithm": summary_row.get("algorithm"),
            "map_id": summary_row.get("map_id"),
            "scenario_id": summary_row.get("scenario_id"),
            "wind_speed": summary_row.get("wind_speed"),
        })

    return enriched

def get_robustness_results(
    run_id=None,
    benchmark_version="testing_v1"
) -> dict:
    """
    Return data for Robustness Testing page.

    Robustness here is represented by non-static tasks:
    - one_switch
    - two_switch
    """

    raw_rows = load_evaluation_summary()

    normalized_rows = [
        normalize_summary_row(row)
        for row in raw_rows
    ]

    robustness_rows = [
        row for row in normalized_rows
        if row.get("task_type") in {"one_switch", "two_switch"}
    ]

    ppo_robustness_rows = [
        row for row in robustness_rows
        if row.get("algorithm") == "PPO"
    ]

    scenario_performance = build_scenario_performance(robustness_rows)

    summary = aggregate_rows(ppo_robustness_rows)
    summary["run_id"] = run_id
    summary["total_conditions"] = len(robustness_rows)
    summary["total_trials"] = sum(
        safe_int(row.get("episodes_total"))
        for row in ppo_robustness_rows
    )

    return {
        "summary": summary,
        "scenario_performance": scenario_performance,
        "switch_log": enrich_switch_log(normalized_rows)
    }


def normalize_failure_case(item: dict, index: int) -> dict:
    """
    Convert raw_trials.jsonl failure rows into the fields expected by
    Runtime.jsx and Evaluation.jsx.
    """

    if item.get("collision"):
        failure_type = "collision"
    elif item.get("timeout"):
        failure_type = "timeout"
    elif item.get("oob"):
        failure_type = "oob"
    else:
        failure_type = item.get("failure_reason") or item.get("outcome") or "failure"

    return {
        "failure_id": item.get("run_id") or f"FAIL-{index + 1}",
        "run_id": item.get("run_id"),
        "experiment_id": item.get("experiment_id"),

        "episode": item.get("trial_number"),
        "trial_number": item.get("trial_number"),

        "model": item.get("algorithm"),
        "algorithm": item.get("algorithm"),

        "map": item.get("map_id"),
        "map_id": item.get("map_id"),
        "scenario_id": item.get("scenario_id"),
        "task_type": item.get("task_type"),
        "wind_speed": item.get("wind_speed"),

        "timestep": item.get("terminal_timestep"),
        "terminal_time_sec": item.get("terminal_time_sec"),

        "failure_type": failure_type,
        "failure_reason": item.get("failure_reason"),

        "final_distance_to_goal": item.get("final_distance_to_goal"),
        "minimum_obstacle_distance": item.get("minimum_obstacle_distance"),

        "position": item.get("final_position") or {},
        "start_position": item.get("start_position") or {},
        "final_position": item.get("final_position") or {},

        "collision": item.get("collision"),
        "timeout": item.get("timeout"),
        "oob": item.get("oob"),
        "outcome": item.get("outcome"),

        "seed": item.get("seed"),
"time_to_goal": item.get("time_to_goal"),
"RT1": item.get("RT1"),
"RT2": item.get("RT2"),
"path_length": item.get("path_length"),
"path_efficiency_ratio": item.get("path_efficiency_ratio"),
"replanning_count": item.get("replanning_count"),
"replanning_time_ms": item.get("replanning_time_ms"),
"goal_switch_1_time": item.get("goal_switch_1_time"),
"goal_switch_2_time": item.get("goal_switch_2_time"),
"wind_vector_mps": item.get("wind_vector_mps"),
    }


def get_failure_cases(
    run_id=None,
    benchmark_version="testing_v1"
) -> dict:
    """
    Return failure cases for Runtime Safety & Alert Monitor
    and PPO failure cards in Evaluation page.
    """

    trials = load_raw_trials()

    failures = []

    for index, trial in enumerate(trials):
        is_failure = (
            trial.get("collision")
            or trial.get("timeout")
            or trial.get("oob")
            or trial.get("outcome") != "success"
        )

        if not is_failure:
            continue

        failures.append(
            normalize_failure_case(trial, index)
        )

    return {
        "failure_cases": failures,
        "count": len(failures)
    }


def get_benchmark_scenarios(
    benchmark_version: str = "testing_v1"
) -> dict:
    """
    Return scenario list from evaluation_manifest.json.

    The frontend Evaluation page expects benchmark.locked_test_set.
    """

    manifest = load_manifest()

    scenario_catalog = manifest.get("scenario_catalog", [])

    locked_test_set = []

    for scenario in scenario_catalog:
        scenario_id = scenario.get("scenario_id")

        locked_test_set.append(
            {
                "map_code": scenario_id,
                "scenario_id": scenario_id,
                "scenario_name": scenario.get("short_description") or scenario_id,
                "difficulty": scenario.get("task_type"),
                "task_type": scenario.get("task_type"),
                "map_id": scenario.get("map_id"),
                "goal_sequence": scenario.get("goal_sequence", []),
                "goal_success_radius_m": scenario.get("goal_success_radius_m"),
                "switch_trigger_type": scenario.get("switch_trigger_type"),
                "switch_distance_threshold_m": scenario.get(
                    "switch_distance_threshold_m"
                ),
            }
        )

    return {
        "benchmark_version": manifest.get("benchmark_version", "testing_v1"),
        "schema_version": manifest.get("schema_version", "testing_v1"),
        "locked_test_set": locked_test_set,
        "scenario_catalog": scenario_catalog,
        "goal_catalog": manifest.get("goal_catalog", {}),
        "algorithms": manifest.get("algorithms", []),
        "task_types": manifest.get("task_types", []),
        "wind_levels": manifest.get("wind_levels", []),
        "trials_per_condition": manifest.get("trials_per_condition"),
        "planned_total_trials": manifest.get("planned_total_trials"),
        "valid_total_trials": manifest.get("valid_total_trials"),
    }


def export_evaluation_result_json(
    output_path: str,
    run_id: str,
    benchmark_version: str = "testing_v1",
) -> dict:
    """
    Export evaluation result JSON for one selected training run.
    """

    data = get_evaluation_result(run_id, benchmark_version)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)

    return data