"""
Hussein Adapter - Evaluation & Testing API
Provides the mandatory interface for Lin's dashboard backend.
"""
import json
import csv
import os

BASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")

def load_evaluation_summary():

    path = os.path.join(
        BASE_DIR,
        "evaluation_summary.csv"
    )

    rows=[]

    with open(path, newline='', encoding="utf-8") as f:

        reader = csv.DictReader(f)

        for row in reader:
            rows.append(row)

    return rows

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
    Return available evaluation runs.
    New benchmark uses evaluation_manifest.json.
    """

    path = os.path.join(
        BASE_DIR,
        "evaluation_manifest.json"
    )

    with open(path, "r", encoding="utf-8") as f:
        manifest = json.load(f)


    run_id = manifest.get(
        "policy_under_test",
        "PPO"
    )


    return {
        "runs":[
            {
                "run_id": run_id
            }
        ],
        "default_run_id": run_id
    }

def get_evaluation_result(
    run_id=None,
    benchmark_version="testing_v1"
):

    rows = load_evaluation_summary()


    # baseline comparison

    baseline=[]


    for algorithm in [
        "PPO",
        "A_STAR",
        "DIJKSTRA",
        "RRT"
    ]:

        alg_rows=[
            r for r in rows
            if r["algorithm"]==algorithm
        ]


        if alg_rows:

            success=sum(
                float(r["success_rate"])
                for r in alg_rows
            ) / len(alg_rows)


            baseline.append(
    {

        "algorithm": algorithm,


        "success_rate": success,


        "collision_rate":
            sum(
                float(r["collision_rate"])
                for r in alg_rows
            )
            /
            len(alg_rows),


        "path_efficiency":
    sum(
        float(r["path_efficiency_ratio"])
        for r in alg_rows
    )
    /
    len(alg_rows),


        "avg_time_to_goal_sec":
            sum(
                float(r["avg_time_to_goal"])
                for r in alg_rows
                if r["avg_time_to_goal"] != ""
            )
            /
            len(
                [
                    r for r in alg_rows
                    if r["avg_time_to_goal"] != ""
                ]
            )

    }
)


    summary = {

    "run_id": run_id,

    "total_trials": len(rows),


    "success_rate":
    sum(
        float(r["success_rate"])
        for r in rows
    ) / len(rows) if rows else 0,


    "collision_rate":
        sum(
            float(r["collision_rate"])
            for r in rows
        ) / len(rows),


    "path_efficiency":
    sum(
        float(r["path_efficiency_ratio"])
        for r in rows
    )
    /
    len(rows),


    "avg_time_to_goal_sec":
        sum(
            float(r["avg_time_to_goal"])
            for r in rows
            if r["avg_time_to_goal"] != ""
        )
        /
        len(
            [
                r for r in rows
                if r["avg_time_to_goal"] != ""
            ]
        )

}

    return {

    "summary": summary,

    "baseline_comparison": baseline,

    "scenario_performance": rows
}

def get_robustness_results(
    run_id=None,
    benchmark_version="testing_v1"
):

    summary=load_evaluation_summary()


    return {

        "summary":{
            "total_conditions":
                len(summary)
        },


        "scenario_performance":
            summary

    }


def load_raw_trials():

    path=os.path.join(
        BASE_DIR,
        "raw_trials.jsonl"
    )


    trials=[]

    with open(path,"r",encoding="utf-8") as f:

        for line in f:

            trials.append(
                json.loads(line)
            )

    return trials

def get_failure_cases(
    run_id=None,
    benchmark_version="testing_v1"
):

    trials=load_raw_trials()


    failures=[]


    for t in trials:

        if (
            t.get("collision")
            or
            t.get("timeout")
            or
            t.get("out_of_bounds")
        ):

            failures.append(t)


    return {
        "failure_cases":failures
    }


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
