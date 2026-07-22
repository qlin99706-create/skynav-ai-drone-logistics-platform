"""
Hussein Adapter - Evaluation & Testing API
Provides the mandatory interface for Lin's dashboard backend.
"""
import json
import os

BASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")


def run_evaluation(model_path: str, benchmark_config: dict) -> dict:
    """
    Run evaluation on locked benchmark scenarios.
    Input:
        model_path: trained PPO checkpoint path, e.g.
        models/RUN-20260523-0237_ppo_v1_ep520.pt
        benchmark_config: locked benchmark scenario configuration
    Output:
        evaluation result dictionary for one selected training run.
    """
    # Defer import so the module loads even without torch installed
    from run_live_gauntlet import SkyNavEnterpriseEvaluator

    run_id = benchmark_config.get("run_id", "RUN-UNKNOWN")
    evaluator = SkyNavEnterpriseEvaluator(target_run_id=run_id)
    evaluator.execute_gauntlet()
    return get_evaluation_result(run_id)


def get_evaluation_runs_index() -> dict:
    """
    Return available evaluation runs for Evaluation & Robustness
    dropdown selectors. Each run_id matches Sie Yao/Tan's training run_id.
    """
    path = os.path.join(BASE_DIR, "evaluation_runs_index.json")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def get_evaluation_result(run_id: str, benchmark_version: str = "bench_v1") -> dict:
    """
    Return evaluation result for Evaluation & Comparison page
    by training run_id.
    """
    filename = f"evaluation_result_{run_id}_{benchmark_version}.json"
    path = os.path.join(BASE_DIR, "evaluation", filename)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def get_robustness_results(run_id: str, benchmark_version: str = "bench_v1") -> dict:
    """
    Return robustness testing results for Robustness Testing page
    by training run_id.
    """
    filename = f"robustness_results_{run_id}_{benchmark_version}.json"
    path = os.path.join(BASE_DIR, "robustness", filename)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def get_failure_cases(run_id: str, benchmark_version: str = "bench_v1") -> dict:
    """
    Return failure case analysis for Runtime Safety / failure case
    display by training run_id.
    """
    filename = f"failure_case_report_{run_id}_{benchmark_version}.json"
    path = os.path.join(BASE_DIR, "failure_cases", filename)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def get_benchmark_scenarios(benchmark_version: str = "bench_v1") -> dict:
    """
    Return locked benchmark scenario list.
    References Woo's scenarios.json by scenario_id.
    """
    path = os.path.join(BASE_DIR, "benchmark_scenarios.json")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def export_evaluation_result_json(
    output_path: str,
    run_id: str,
    benchmark_version: str = "bench_v1",
) -> dict:
    """
    Export evaluation result JSON for one selected training run.
    """
    data = get_evaluation_result(run_id, benchmark_version)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)
    return data
