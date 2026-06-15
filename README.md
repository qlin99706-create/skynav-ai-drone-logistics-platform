# SkyNav AI: DRL-Based Autonomous Drone Navigation & Logistics Platform

SkyNav AI is a research-oriented web platform for autonomous drone navigation, logistics mission monitoring, and runtime safety visualisation. The system integrates Deep Reinforcement Learning (DRL), JSON-based simulation data, FastAPI backend services, and HTML dashboard interfaces to demonstrate how autonomous drones can be monitored, evaluated, and controlled in dynamic urban environments.

This repository contains the system integration and dashboard prototype for the capstone project:

**Deep Reinforcement Learning-Based Autonomous Drone Navigation in Dynamic Environments**

---

## 1. Project Overview

Autonomous drones are increasingly used in logistics, smart cities, inspection, and last-mile delivery. However, real-world urban environments are dynamic and uncertain. Drones must deal with static obstacles, moving obstacles, wind disturbance, changing target points, and runtime safety constraints.

This project uses a DRL-based approach, mainly Proximal Policy Optimization (PPO), to support adaptive drone navigation and collision avoidance. The current implementation provides a FastAPI backend and an HTML-based dashboard system for replaying drone trajectory data, monitoring drone observations, applying runtime safety filters, displaying training results, and evaluating navigation performance.

In addition to the research dashboard, the system also includes a company-facing delivery portal for logistics mission monitoring.

---

## 2. Key Features

* Live simulation dashboard for drone trajectory replay
* FastAPI backend for API integration and data services
* JSON-driven observation, trajectory, action, training, and evaluation data
* PPO model integration interface
* Runtime safety filtering for policy output
* Runtime alert generation for collision risk and unsafe actions
* Training metrics dashboard
* Evaluation and robustness testing pages
* Environment and runtime settings management
* Basic login and registration demo
* Company portal for drone delivery mission monitoring

---

## 3. System Architecture

The current prototype follows this workflow:

```text
Simulation Data / Replay Data / Model Output
                    ↓
            FastAPI Backend
                    ↓
      REST API Endpoints + JSON Data Layer
                    ↓
          HTML Dashboard Interfaces
                    ↓
 Monitoring / Evaluation / Runtime Safety / Logistics Portal
```

The backend reads JSON-based observation, trajectory, training, runtime alert, and evaluation files from the `data/` folder. The frontend pages fetch data from backend API endpoints and display drone state, simulation progress, runtime safety status, training performance, evaluation results, and delivery mission information.

---

## 4. Project Structure

```text
DRL_DRONE_WEBSITE/
├── adapters/
│   ├── __init__.py
│   ├── cho_adapter.py
│   └── woo_adapter.py
│
├── backend/
│   ├── __init__.py
│   ├── app.py
│   ├── dashboard_frame_builder.py
│   ├── data_loader.py
│   └── safety_filter.py
│
├── data/
│   ├── action_bounds.json
│   ├── dashboard_frame.json
│   ├── filtered_action.json
│   ├── runtime_alerts.json
│   ├── observation_latest.json
│   ├── trajectory_history.json
│   ├── raw_action.json
│   ├── scenarios.json
│   ├── settings_config.json
│   ├── environment_config.json
│   ├── training_metrics_RUN-xxxx.json
│   └── checkpoint_manifest_RUN-xxxx.json
│
├── models/
│   ├── A_algorithm.py
│   ├── Dijkstra_algorithm.py
│   ├── ppo_algorithm.py
│   ├── RRT_algorithm.py
│   └── ppo_v1.pt
│
├── website/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── Dashboard.html
│   ├── Drone.html
│   ├── Experiment.html
│   ├── Runtime.html
│   ├── Training.html
│   ├── evaluation.html
│   ├── robustness.html
│   ├── setting.html
│   ├── company_portal.html
│   ├── jquery-1.7.1.min.js
│   └── assets/
│
├── requirements.txt
├── README.md
└── .gitignore
```

> Note: The trained PPO model file `models/ppo_v1.pt` is not included in the repository by default because model weight files can be large. To enable model-based inference, place the trained model manually at `models/ppo_v1.pt`.

---

## 5. Main Modules

### 5.1 Backend

The backend is implemented using FastAPI.

Main responsibilities:

* Load observation and trajectory JSON data
* Start, stop, and step through simulation replay
* Load PPO model output when available
* Apply runtime safety filters to raw policy actions
* Generate runtime safety alerts
* Serve dashboard frame data
* Provide training, evaluation, robustness, and settings APIs
* Serve frontend HTML pages as static files

Important backend files:

```text
backend/app.py
backend/data_loader.py
backend/safety_filter.py
backend/dashboard_frame_builder.py
```

### 5.2 Frontend

The frontend is built with HTML, CSS, JavaScript, and jQuery. It uses a dark technical dashboard style for research monitoring and logistics operation display.

Main pages:

```text
website/index.html              Main system shell and sidebar navigation
website/Dashboard.html          Live simulation monitor
website/Drone.html              Drone state and trajectory monitor
website/Experiment.html         Scenario dataset and simulation launcher
website/Training.html           RL training dashboard
website/Runtime.html            Runtime safety and alert monitor
website/evaluation.html         Evaluation and algorithm comparison
website/robustness.html         Robustness testing page
website/setting.html            Environment and runtime settings
website/login.html              Login page
website/register.html           Sign up page
website/company_portal.html     Company delivery mission portal
```

### 5.3 Data Layer

The system uses JSON files as an intermediate integration layer between simulation output, model output, backend APIs, and frontend visualisation.

Examples:

```text
data/observation_latest.json
data/trajectory_history.json
data/raw_action.json
data/filtered_action.json
data/runtime_alerts.json
data/dashboard_frame.json
data/scenarios.json
data/settings_config.json
data/environment_config.json
data/training_metrics_RUN-xxxx.json
data/checkpoint_manifest_RUN-xxxx.json
```

---

## 6. API Endpoints

Important API endpoints include:

```text
GET  /api/health
GET  /api/observation/latest
GET  /api/dashboard/frame
GET  /api/action/raw
GET  /api/action/filtered
GET  /api/action/bounds
GET  /api/runtime/alerts
POST /api/safety/filter

POST /api/simulation/start
POST /api/simulation/stop
POST /api/simulation/step

GET  /api/training/latest
GET  /api/training/runs
GET  /api/training/runs/{run_id}
GET  /api/training/runs/{run_id}/checkpoints

GET  /api/scenarios
GET  /api/trajectory/{episode_id}
GET  /api/evaluation/result
GET  /api/robustness/results

GET  /api/environment/config
POST /api/environment/config
GET  /api/settings
POST /api/settings

POST /api/auth/register
POST /api/auth/login
```

---

## 7. Installation

### Step 1: Clone the repository

```bash
git clone https://github.com/your-username/skynav-ai-drone-logistics-platform.git
cd skynav-ai-drone-logistics-platform
```

If your repository uses a different name, replace the repository URL and folder name accordingly.

### Step 2: Create a virtual environment

```bash
python -m venv venv
```

Activate the virtual environment.

Windows:

```bash
venv\Scripts\activate
```

macOS / Linux:

```bash
source venv/bin/activate
```

### Step 3: Install dependencies

```bash
pip install -r requirements.txt
```

---

## 8. Running the System

Run the FastAPI backend from the project root:

```bash
uvicorn backend.app:app --reload
```

Then open the system in a browser:

```text
http://127.0.0.1:8000
```

The backend health check can be accessed at:

```text
http://127.0.0.1:8000/api/health
```

---

## 9. Model File

The backend expects the trained PPO model file at:

```text
models/ppo_v1.pt
```

The file `ppo_v1.pt` is not included in this repository by default because trained model files are often large and should not be uploaded directly to a normal GitHub repository.

If the model file is not available, the system can still run as a JSON/replay-based dashboard prototype. In this case, model-based action inference may be inactive, but the dashboard, simulation replay, safety monitoring, training metrics, evaluation pages, and logistics portal can still be demonstrated using the provided JSON data.

To enable PPO model loading, manually place the trained model file here:

```text
models/ppo_v1.pt
```

For large model version control, Git LFS can be used in future development.

---

## 10. Authentication Notice

The login and registration module is included for demo purposes only.

The local file:

```text
data/users.json
```

is ignored by Git and should not be uploaded because it may contain user emails and passwords. In a production system, authentication should be implemented with hashed passwords, database storage, and proper access control.

---

## 11. Current Prototype Scope

This version is a system integration and visualisation prototype. It focuses on connecting replay data, model output, safety filtering, backend APIs, dashboard pages, and the company delivery portal.

Current limitations:

* The frontend is implemented with static HTML/CSS/JavaScript rather than a modern frontend framework.
* The authentication module is for demonstration only.
* Passwords should not be stored in plain JSON in production.
* The current simulation workflow is mainly JSON/replay driven.
* Real-time AirSim integration can be added in future versions.
* Large model files should be managed separately or through Git LFS.

---

## 12. Future Improvements

* Add real-time AirSim integration
* Improve authentication and user management
* Add database support
* Add WebSocket-based real-time telemetry streaming
* Add more benchmark algorithms such as A*, RRT, and Dijkstra
* Add downloadable experiment reports
* Improve responsive design for different screen sizes
* Add unit tests and backend API tests
* Add deployment support for cloud hosting

---

## 13. Technology Stack

* Python
* FastAPI
* Uvicorn
* PyTorch
* NumPy
* HTML
* CSS
* JavaScript
* jQuery
* JSON-based data integration

---

## 14. Team Context

This project was developed as part of a capstone project on DRL-based autonomous drone navigation in dynamic environments.

The system demonstrates the integration of drone simulation data, PPO-based action output, runtime safety filtering, training evaluation, robustness testing, and logistics mission monitoring.
