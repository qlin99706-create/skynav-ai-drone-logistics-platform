import sys
import os
import time

sys.path.append(os.path.join(os.path.dirname(__file__), "adapters"))

from woo_adapter import (
    reset_environment,
    step_simulator,
    export_all_json
)

print("Resetting T1 environment...")
obs = reset_environment()
print("Initial observation exported.")

for i in range(30):
    print(f"Step {i + 1}")

    action = {
        "thrust": 0.5,
        "roll": 0.0,
        "pitch": 0.7,
        "yaw": 0.0
    }

    obs = step_simulator(action)
    print("Action sent:", action)
    print("Position:", obs["position"])
    print("Velocity:", obs["linear_velocity"])
    print("Orientation:", obs["orientation"])
    print("Angular velocity:", obs["angular_velocity"])
    print("Nearest obstacle distance:", obs["nearest_obstacle_distance"])
    print("Goal delta:", obs["goal_delta"])
    print("Wind:", obs["wind"])
    print("Collision:", obs["collision"])
    print("Reward:", obs.get("reward"))
    print("Done:", obs.get("done"))

    if obs.get ("done"):
        print ("Episode ended. Stopping test.")
        break

    time.sleep(0.2)

export_all_json()

print("Done. JSON files exported to data folder.")