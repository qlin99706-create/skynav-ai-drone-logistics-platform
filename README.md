# SkyNav AI: DRL-Based Autonomous Drone Navigation & Logistics Platform

SkyNav AI is a research-oriented web platform for autonomous drone navigation, runtime safety monitoring, reinforcement learning training visualisation, evaluation comparison, robustness testing, and company-side delivery mission management.

The system is built with a **React + Vite frontend**, a **FastAPI backend**, JSON-based simulation data, and a PPO model integration interface. It demonstrates how autonomous drones can be monitored, evaluated, and controlled in dynamic urban environments.

Project title:

**Deep Reinforcement Learning-Based Autonomous Drone Navigation in Dynamic Environments**

---

## 1. Project Overview

Autonomous drones are increasingly used in logistics, smart cities, inspection, and last-mile delivery. However, real-world urban environments are dynamic and uncertain. Drones must deal with static obstacles, moving obstacles, wind disturbance, changing target points, and runtime safety constraints.

This project uses a Deep Reinforcement Learning approach, mainly **Proximal Policy Optimization (PPO)**, to support adaptive drone navigation and collision avoidance. The current system provides a React-based dashboard interface and a FastAPI backend for simulation replay, drone observation monitoring, safety filtering, training result visualisation, evaluation comparison, robustness testing, and logistics mission management.

The system includes two major user flows:

1. **Researcher View**
   Used for DRL simulation monitoring, drone state inspection, training result analysis, runtime alert monitoring, evaluation, robustness testing, and system settings.

2. **Company Portal**
   Used for delivery mission creation, mission monitoring, live delivery trajectory display, delivery progress tracking, and logistics status management.

---

## 2. Key Features

* React + Vite single-page frontend
* FastAPI backend API services
* Sidebar navigation with React Router
* Login and registration demo
* Research dashboard for DRL drone simulation
* Live simulation monitor with map selection
* Support for T1 / T2 / T3 simulation maps
* Image-based and video-based simulation replay
* Real-time state and observation display
* Runtime safety and alert monitor
* Drone trajectory monitor
* Training metrics dashboard
* Evaluation and algorithm comparison page
* Robustness testing page
* Environment, PPO, runtime, and safety settings page
* Company delivery mission portal
* JSON-based data integration
* PPO model loading interface
* One-click startup scripts for backend and frontend

---

## 3. System Architecture

```text
Simulation Data / PPO Model / JSON Files
                    ↓
              FastAPI Backend
                    ↓
          REST API Endpoints
                    ↓
        React + Vite Frontend
                    ↓
 Dashboard / Training / Runtime Safety / Evaluation / Company Portal
```

The backend reads JSON-based observation, trajectory, training, runtime alert, evaluation, settings, and simulation data from the `data/` folder. The React frontend calls backend API endpoints and displays the data through dashboard cards, charts, tables, forms, and navigation pages.

---



## 4. Main Frontend Pages

The React frontend contains the following main pages:

```text
Login.jsx              Login page
Register.jsx           Account registration page
Dashboard.jsx          Live simulation monitor
Experiment.jsx         Simulation scenario dataset page
Drone.jsx              Drone state and trajectory monitor
Training.jsx           RL training dashboard
Runtime.jsx            Runtime safety and alert monitor
Evaluation.jsx         Evaluation and comparison page
Robustness.jsx         Robustness testing page
Setting.jsx            Research settings page
CompanyPortal.jsx      Company delivery mission portal
MainLayout.jsx         Research dashboard layout, top bar, and sidebar
```

The old `website/` folder is kept only as a legacy HTML backup. The current frontend should be opened through the React Vite server.

---

## 5. Backend API Endpoints

Important backend API endpoints include:

```text
GET  /api/health

GET  /api/observation/latest
GET  /api/dashboard/frame

GET  /api/action/raw
GET  /api/action/filtered
GET  /api/action/bounds
POST /api/safety/filter

GET  /api/runtime/alerts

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

## 6. Technology Stack

### Frontend

* React
* Vite
* React Router
* JavaScript
* CSS
* HTML
* Canvas-based chart rendering
* LocalStorage / SessionStorage for demo state

### Backend

* Python
* FastAPI
* Uvicorn
* PyTorch
* NumPy
* JSON-based data loading

### Data and Model

* JSON files for observation, trajectory, action, training, runtime, settings, and evaluation data
* PPO model file interface
* Map images and simulation videos

---

## 7. How to Run the System

This project should not be opened by double-clicking HTML files. It must be run as a local web system with both backend and frontend services.

### Step 1: Start the backend

Double-click:

```text
start_backend.bat
```

Or run this command from the project root:

```bash
.\Scripts\uvicorn.exe backend.app:app --reload --port 8000
```

When the backend starts successfully, the terminal should show:

```text
Uvicorn running on http://127.0.0.1:8000
Application startup complete.
```

Keep this terminal window open.

---

### Step 2: Start the frontend

Double-click:

```text
start_frontend.bat
```

Or run these commands manually:

```bash
cd frontend
npm.cmd run dev
```

When the frontend starts successfully, the terminal should show a local URL such as:

```text
http://localhost:5173/
```

If port `5173` is already in use, Vite may automatically use another port such as `5174` or `5175`.

---

### Step 3: Open the website

Open the browser and visit:

```text
http://localhost:5173/login
```

If Vite uses another port, use that port instead. For example:

```text
http://localhost:5175/login
```

---

## 8. One-Click Startup Scripts

The project includes two Windows batch scripts:

```text
start_backend.bat
start_frontend.bat
```

`start_backend.bat` starts the FastAPI backend:

```bat
@echo off
cd /d %~dp0
.\Scripts\uvicorn.exe backend.app:app --reload --port 8000
pause
```

`start_frontend.bat` starts the React Vite frontend:

```bat
@echo off
cd /d %~dp0frontend
npm.cmd run dev
pause
```

Both terminal windows must remain open while using the system.

---

## 9. Model File

The backend expects the trained PPO model file at:

```text
models/ppo_v1.pt
```

The system can still run as a JSON/replay-based dashboard prototype if the model file is unavailable. In that case, model-based inference may be inactive, but dashboard display, simulation replay, runtime alert monitoring, training metrics, evaluation pages, robustness testing, and the company portal can still be demonstrated using the provided JSON data.

---

## 10. Authentication Notice

The login and registration module is included for demo purposes only.

The local file:

```text
data/users.json
```

should not be uploaded publicly if it contains real user emails or passwords.

In a production environment, authentication should use password hashing, database storage, session management, and proper access control.



