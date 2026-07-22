import { useEffect, useMemo, useRef, useState } from 'react';
import '../styles/dashboard.css';

// Dashboard Storage Keys
// Define local storage keys used to preserve the selected simulation map
// and simulation running state across page refreshes.
const DASHBOARD_SIM_MAP_KEY = 'dashboard_simulation_map_code';
const DASHBOARD_SIM_RUNNING_KEY = 'dashboard_simulation_running';
const MAX_DEMO_TIMESTEP = 11;

// Display Formatting Helpers
// Format numeric values, vector data, and orientation data for dashboard display.
// These helpers keep telemetry values readable and consistent in the interface.

function formatNumber(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'N/A';
  }

  return Number(value).toFixed(digits);
}

function formatVector(vector, digits = 2) {
  if (!vector) {
    return 'Loading...';
  }

  return `x: ${formatNumber(vector.x, digits)}, y: ${formatNumber(vector.y, digits)}, z: ${formatNumber(vector.z, digits)}`;
}

function formatVectorWithLabels(vector, labels = ['x', 'y', 'z'], digits = 2) {
  if (!vector) {
    return 'Loading...';
  }

  return `${labels[0]}: ${formatNumber(vector.x, digits)}, ${labels[1]}: ${formatNumber(vector.y, digits)}, ${labels[2]}: ${formatNumber(vector.z, digits)}`;
}

function formatOrientation(orientation) {
  if (!orientation) {
    return 'Loading...';
  }

  return `Roll: ${formatNumber(orientation.roll, 2)}°, Pitch: ${formatNumber(orientation.pitch, 2)}°, Yaw: ${formatNumber(orientation.yaw, 2)}°`;
}

// Action Data Normalization
// Extract the most relevant action payload from the backend action response.
// This supports raw, filtered, and final action formats.
function getActionPayload(actionData) {
  if (!actionData) {
    return null;
  }

  return actionData.final_action || actionData.filtered_action || actionData.raw_action || actionData;
}

// Dashboard Component
// Main monitoring interface for live simulation playback, telemetry,
// action output, event logs, and episode progress visualization.
function Dashboard() {
  const videoRef = useRef(null);
const canvasRef = useRef(null);
const dashboardRefreshTimerRef = useRef(null);
const simulationStartedRef = useRef(false);
const selectedMapRef = useRef(null);

// Scenario Map Configuration
// Define available testing maps and their related image or video assets.
// The selected map determines what is displayed in the simulation monitor.
  const scenarioMaps = useMemo(
    () => ({
      T1: {
        title: 'T1 - Simple Open Urban Grid',
        image: '/assets/maps/t1_map.png',
        video: null,
      },
      T2: {
        title: 'T2 - Medium City Blocks',
        image: '/assets/maps/t2_map.png',
        video: '/assets/videos/t2_demo.mp4',
      },
      T3: {
        title: 'T3 - Dense Urban Maze',
        image: '/assets/maps/t3_map.png',
        video: '/assets/videos/t3_demo.mp4',
      },
    }),
    []
  );

// Initial Map Selection
// Select the initial map from the URL parameter, saved local storage value,
// or default testing map.
  const getInitialMapCode = () => {
    const params = new URLSearchParams(window.location.search);
    const mapCodeFromUrl = params.get('map_code');

    if (mapCodeFromUrl && scenarioMaps[mapCodeFromUrl]) {
      return mapCodeFromUrl;
    }

    const savedMapCode = localStorage.getItem(DASHBOARD_SIM_MAP_KEY);

    if (savedMapCode && scenarioMaps[savedMapCode]) {
      return savedMapCode;
    }

    return 'T1';
  };

// Dashboard State Management
// Store selected map, zoom level, backend data responses, runtime alerts,
// simulation status, and episode chart data.
  const [selectedMap, setSelectedMap] = useState(getInitialMapCode);
  const [scale, setScale] = useState(1);

  const [observation, setObservation] = useState(null);
const [actionData, setActionData] = useState(null);
const [frameData, setFrameData] = useState(null);
const [alerts, setAlerts] = useState([]);

const [eventLogData, setEventLogData] = useState({
  alerts: [],
  obs: null,
  actionData: null,
});

const [isRunning, setIsRunning] = useState(false);
const [buttonLabel, setButtonLabel] = useState('Start Simulation');
const [episodeChartData, setEpisodeChartData] = useState([]);


  const currentMap = scenarioMaps[selectedMap];
  selectedMapRef.current = selectedMap;
  const currentAction = getActionPayload(actionData);

// Map Selection Handler
// Update the active map and reset simulation-related state when the user
// switches to another testing environment.

  const handleMapChange = (e) => {
  const nextMap = e.target.value;

  setSelectedMap(nextMap);
  selectedMapRef.current = nextMap;

  setScale(1);
  setEpisodeChartData([]);
  setButtonLabel('Start Simulation');
  

  simulationStartedRef.current = false;
  setIsRunning(false);

  clearDashboardRefreshLoop();
  saveDashboardSimulationState(false, nextMap);
};

// Map View Controls
// Control map zoom level through buttons and mouse wheel interaction.
  const zoomIn = () => {
    setScale((current) => Math.min(current + 0.2, 3));
  };

  const zoomOut = () => {
    setScale((current) => Math.max(current - 0.2, 0.5));
  };

  const resetView = () => {
    setScale(1);
  };

  const handleWheelZoom = (e) => {
    e.preventDefault();

    if (e.deltaY < 0) {
      zoomIn();
    } else {
      zoomOut();
    }
  };

// Simulation State Persistence
// Save and restore simulation state using local storage.
// This helps the dashboard maintain the selected map and running state after refresh.
  const saveDashboardSimulationState = (running, mapCode) => {
  localStorage.setItem(DASHBOARD_SIM_RUNNING_KEY, running ? '1' : '0');
  localStorage.setItem(DASHBOARD_SIM_MAP_KEY, mapCode || 'T1');
};

const isDashboardSimulationRunning = () => {
  return localStorage.getItem(DASHBOARD_SIM_RUNNING_KEY) === '1';
};

const clearDashboardRefreshLoop = () => {
  if (dashboardRefreshTimerRef.current !== null) {
    clearInterval(dashboardRefreshTimerRef.current);
    dashboardRefreshTimerRef.current = null;
  }
};

// Backend Data Loading
// Load observation, filtered action, dashboard frame, and runtime alert data
// from the FastAPI backend endpoints.
const loadObservationOutput = async () => {
  try {
    const res = await fetch(`/api/observation/latest?t=${Date.now()}`);

    if (!res.ok) {
      throw new Error(`Observation API failed: ${res.status}`);
    }

    const obs = await res.json();

    setObservation(obs);
    setIsRunning(Boolean(obs.simulation_running));

    return obs;
  } catch (error) {
    console.error('Failed to load observation:', error);

    setObservation(null);

    return null;
  }
};

const loadChoActionOutput = async () => {
  try {
    const res = await fetch(`/api/action/filtered?t=${Date.now()}`);

    if (!res.ok) {
      throw new Error(`Filtered action API failed: ${res.status}`);
    }

    const data = await res.json();

    setActionData(data);

    return data;
  } catch (error) {
    console.error('Failed to load Cho action:', error);

    setActionData({
      action_error: true,
    });

    return null;
  }
};

const loadEpisodeSummary = async () => {
  const res = await fetch(`/api/dashboard/frame?t=${Date.now()}`);

  if (!res.ok) {
    throw new Error(`Dashboard frame API failed: ${res.status}`);
  }

  const frame = await res.json();
  setFrameData(frame);

  return frame;
};

const loadDashboardEventLog = async (obs = null, nextActionData = null) => {
  try {
    const res = await fetch(`/api/runtime/alerts?t=${Date.now()}`);

    if (!res.ok) {
      throw new Error(`Runtime alerts API failed: ${res.status}`);
    }

    const data = await res.json();
    const nextAlerts = Array.isArray(data.alerts) ? data.alerts : [];

    setAlerts(nextAlerts);

    return {
      alerts: nextAlerts,
      obs,
      actionData: nextActionData,
    };
  } catch (error) {
    console.error('Failed to load dashboard event log:', error);

    setAlerts([]);

    return {
      alerts: [],
      obs,
      actionData: nextActionData,
    };
  }
};

// Episode Chart Data Update
// Convert the latest observation into chart data for obstacle-distance tracking.
// Collision states are stored so they can be highlighted in the chart.
const updateEpisodeProgressChart = (obs) => {
  if (!obs) return;

  const step = Number(obs.timestep);
  const distance = Number(obs.nearest_obstacle_distance);

  if (Number.isNaN(step) || Number.isNaN(distance)) {
    return;
  }

  setEpisodeChartData((prev) => {
    const next = prev.filter((item) => item.step !== step);

    next.push({
      step,
      value: distance,
      collision: obs.collision === true,
    });

    return next.sort((a, b) => a.step - b.step);
  });
};

// Simulation Refresh Control
// Start or stop the automatic dashboard refresh loop.
// The refresh loop updates telemetry, action output, event logs, and chart data.

const stopDashboardRefreshLoop = (nextButtonLabel = 'Simulation Ended') => {
  clearDashboardRefreshLoop();

  simulationStartedRef.current = false;
  setIsRunning(false);
  setButtonLabel(nextButtonLabel);

  saveDashboardSimulationState(false, selectedMapRef.current);

  fetch('/api/simulation/stop', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason: nextButtonLabel,
    }),
  }).catch((error) => {
    console.warn('Failed to stop backend simulation:', error);
  });
};

// Single Dashboard Refresh
// Refresh all dashboard data once by loading the latest observation,
// action output, episode summary, and event log from the backend.
const refreshDashboardOnce = async () => {
  try {
    const obs = await loadObservationOutput();

    updateEpisodeProgressChart(obs);

    const nextActionData = await loadChoActionOutput();

    await loadEpisodeSummary();

    const nextEventLogData = await loadDashboardEventLog(obs, nextActionData);
setEventLogData(nextEventLogData);

    

    if (simulationStartedRef.current && obs) {
      const timestep = Number(obs.timestep);
      const maxSteps = Number(obs.max_steps || MAX_DEMO_TIMESTEP);

      if (obs.collision === true || timestep >= maxSteps || obs.simulation_ended === true) {
        stopDashboardRefreshLoop('Simulation Ended');
      }
    }
  } catch (error) {
    console.error('Dashboard refresh failed:', error);
    
  }
};

const startDashboardRefreshLoop = () => {
  clearDashboardRefreshLoop();

  dashboardRefreshTimerRef.current = setInterval(() => {
    refreshDashboardOnce();
  }, 1000);
};

// Start Simulation Handler
// Start the selected simulation map from the backend and begin the dashboard
// refresh loop for live monitoring.
  const handleStartSimulation = async () => {
  const mapCode = selectedMapRef.current || selectedMap || 'T1';

  clearDashboardRefreshLoop();

  setButtonLabel('Starting...');
  
  setEpisodeChartData([]);

  saveDashboardSimulationState(true, mapCode);

  try {
    const response = await fetch('/api/simulation/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        map_code: mapCode,
      }),
    });

    if (!response.ok) {
      throw new Error(`Start simulation failed: ${response.status}`);
    }

    const data = await response.json();

    console.log('Simulation started:', data);

    simulationStartedRef.current = true;
    setIsRunning(true);
    setButtonLabel('Simulation Running');


    await refreshDashboardOnce();
    startDashboardRefreshLoop();
  } catch (error) {
    console.error('Failed to start simulation:', error);

    simulationStartedRef.current = false;
    setIsRunning(false);
    setButtonLabel('Start Simulation');
    

    saveDashboardSimulationState(false, mapCode);
  }
};

// Initial Dashboard Setup
// Load the first dashboard frame when the page opens.
// If a simulation was already running, resume the refresh loop automatically.
  useEffect(() => {
  refreshDashboardOnce();

  const params = new URLSearchParams(window.location.search);
  const autoStartFromExperiment = params.get('auto_start') === '1';
  const savedSimulationRunning = isDashboardSimulationRunning();

  if (autoStartFromExperiment || savedSimulationRunning) {
    simulationStartedRef.current = true;
    setIsRunning(true);
    setButtonLabel('Simulation Running');

    saveDashboardSimulationState(true, selectedMapRef.current);
    startDashboardRefreshLoop();

    console.log('Dashboard auto-resumed simulation refresh');
  }

  return () => {
    clearDashboardRefreshLoop();
  };
}, []);
// Map Video Playback
// Attempt to play the selected map video when a video-based map is active.
  useEffect(() => {
    if (!currentMap.video || !videoRef.current) {
      return;
    }

    const playPromise = videoRef.current.play();

    if (playPromise !== undefined) {
      playPromise.catch((error) => {
        console.warn('Video autoplay blocked or failed:', error);
      });
    }
  }, [currentMap.video, selectedMap]);

  // Episode Progress Chart Rendering

// Draw the obstacle-distance chart on the canvas.
// Collision points are highlighted to support safety monitoring.

  useEffect(() => {
  const canvas = canvasRef.current;

  if (!canvas) return;

  const rect = canvas.getBoundingClientRect();
  const width = Math.floor(rect.width);
  const height = Math.floor(rect.height);

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(0, 0, width, height);

  const paddingLeft = 42;
  const paddingRight = 26;
  const paddingTop = 24;
  const paddingBottom = 28;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  ctx.strokeStyle = '#444';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 3; i += 1) {
    const y = paddingTop + (chartHeight / 3) * i;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, y);
    ctx.lineTo(width - paddingRight, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#aaa';
  ctx.font = '12px Segoe UI';
  ctx.fillText('Obstacle Distance', 10, 16);
  ctx.fillText('Steps', width - 58, 16);

  if (!episodeChartData.length) {
    ctx.fillStyle = '#777';
    ctx.font = '13px Segoe UI';
    ctx.fillText('Waiting for simulation data...', paddingLeft, height / 2);
    return;
  }

  const values = episodeChartData
    .map((item) => Number(item.value))
    .filter((value) => !Number.isNaN(value));

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);

  const safeMin = minValue === maxValue ? minValue - 1 : minValue;
  const safeMax = minValue === maxValue ? maxValue + 1 : maxValue;

  const getX = (index) => {
    if (episodeChartData.length === 1) {
      return paddingLeft;
    }

    return paddingLeft + (chartWidth * index) / (episodeChartData.length - 1);
  };

  const getY = (value) => {
    return paddingTop + chartHeight - ((value - safeMin) / (safeMax - safeMin)) * chartHeight;
  };

  ctx.strokeStyle = '#00aaff';
  ctx.lineWidth = 3;
  ctx.beginPath();

  episodeChartData.forEach((item, index) => {
    const x = getX(index);
    const y = getY(Number(item.value));

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();

  episodeChartData.forEach((item, index) => {
    const x = getX(index);
    const y = getY(Number(item.value));

    ctx.fillStyle = item.collision ? '#ff4444' : '#00aaff';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  const firstStep = episodeChartData[0]?.step ?? 1;
  const lastStep = episodeChartData[episodeChartData.length - 1]?.step ?? '-';

  ctx.fillStyle = '#aaa';
  ctx.font = '11px Segoe UI';
  ctx.fillText(`Step ${firstStep}`, paddingLeft, height - 8);
  ctx.fillText(`Step ${lastStep}`, width - paddingRight - 55, height - 8);

  ctx.fillText(formatNumber(safeMax), 8, paddingTop + 5);
  ctx.fillText(formatNumber(safeMin), 8, height - paddingBottom);
}, [episodeChartData]);

// Event Log Display Data
// Prepare observation, action, and alert values for the Event Log panel.

const eventObs = eventLogData.obs || observation;
const eventActionData = eventLogData.actionData || actionData;
const eventAlerts = eventLogData.alerts || [];

const eventTimestep = eventObs?.timestep ?? eventActionData?.timestep ?? 'N/A';
const eventDistance = eventObs?.nearest_obstacle_distance;
const eventCollision = eventObs?.collision === true ? 'Yes' : 'No';
const eventIntervention = eventActionData?.intervention === true;
const eventTriggerReason = eventActionData?.trigger_reason || 'No intervention';
const actionLoadError = actionData?.action_error === true;
const summaryLoadError = frameData?.summary_error === true;


// Dashboard Layout
// Render the simulation monitor, telemetry panel, episode summary,
// event log, and action output cards.
  return (
    <div className="dashboard-page">
      <div className="mk-main-content">
        <div className="mk-simulation-view">
          <div className="mk-simulation-header">
            <div className="mk-simulation-title">Live Simulation Monitor</div>

            <div className="mk-simulation-controls">
              <select
                className="mk-scenario-select"
                value={selectedMap}
                onChange={handleMapChange}
              >
                <option value="T1">T1 - Simple Open Urban Grid</option>
                <option value="T2">T2 - Medium City Blocks</option>
                <option value="T3">T3 - Dense Urban Maze</option>
              </select>

              <div className="mk-top-icon" onClick={zoomIn}>+</div>
              <div className="mk-top-icon" onClick={zoomOut}>-</div>
            </div>
          </div>

          <div className="mk-map-container">
            {currentMap.video ? (
              <video
                ref={videoRef}
                key={currentMap.video}
                className="mk-map-media"
                muted
                loop
                playsInline
                autoPlay
                onWheel={handleWheelZoom}
                style={{ transform: `scale(${scale})` }}
              >
                <source src={currentMap.video} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            ) : (
              <img
                className="mk-map-media"
                alt={currentMap.title}
                src={currentMap.image}
                onWheel={handleWheelZoom}
                style={{ transform: `scale(${scale})` }}
              />
            )}

            <div className="mk-map-controls">
              <button className="mk-control-btn primary" type="button" onClick={zoomIn}>
                Zoom In
              </button>

              <button className="mk-control-btn" type="button" onClick={zoomOut}>
                Zoom Out
              </button>

              <button className="mk-control-btn" type="button" onClick={resetView}>
                Reset View
              </button>

              <button
  className="mk-control-btn"
  type="button"
  onClick={handleStartSimulation}
  disabled={buttonLabel === 'Starting...'}
>
  {buttonLabel}
</button>
            </div>
          </div>
        </div>

        <div className="mk-drone-telemetry">
          <div className="mk-telemetry-header">State &amp; Observation</div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Position:</span>
            <span className="mk-telemetry-value">
              {formatVector(observation?.position)}
            </span>
          </div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Linear Velocity:</span>
            <span className="mk-telemetry-value">
              {formatVectorWithLabels(observation?.linear_velocity, ['vx', 'vy', 'vz'])}
            </span>
          </div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Orientation:</span>
            <span className="mk-telemetry-value">
              {formatOrientation(observation?.orientation)}
            </span>
          </div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Nearest Obstacle Distance:</span>
            <span className="mk-telemetry-value">
              {observation ? `${formatNumber(observation.nearest_obstacle_distance, 2)} m` : 'Loading...'}
            </span>
          </div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Relative Goal Position:</span>
            <span className="mk-telemetry-value">
              {formatVectorWithLabels(observation?.goal_delta, ['dx', 'dy', 'dz'])}
            </span>
          </div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Wind Disturbance:</span>
            <span className="mk-telemetry-value">
              
              {formatVectorWithLabels(observation?.wind, ['wx', 'wy', 'wz'])}
            </span>
          </div>

          <div className="mk-telemetry-item">
            <span className="mk-telemetry-label">Collision Indicator:</span>
            <span
              className={`mk-telemetry-value ${
                observation?.collision ? 'danger' : 'safe'
              }`}
            >
              {observation ? (observation.collision ? 'Yes' : 'No') : 'Loading...'}
            </span>
          </div>

          <div className="mk-telemetry-header" style={{ marginTop: '4px' }}>
            Mini Map
          </div>

          <div className="mk-mini-map">
            <img alt={`${currentMap.title} Mini Map`} src={currentMap.image} />
          </div>
        </div>

        <div className="mk-training-progress">
          <div className="mk-progress-header">
            <div className="mk-progress-title">Current Episode Summary</div>

            <div className="mk-progress-stats">
  <div className="mk-progress-stat">
  <div className="mk-progress-stat-label">Episode ID:</div>
  <div className="mk-progress-stat-value">
    {summaryLoadError
      ? 'Error'
      : frameData?.episode_id || observation?.episode_id || 'Loading...'}
  </div>
</div>

  <div className="mk-progress-stat">
    <div className="mk-progress-stat-label">Step:</div>
    <div className="mk-progress-stat-value">
      {summaryLoadError
  ? 'Error'
  : frameData || observation
    ? `${frameData?.timestep ?? observation?.timestep ?? 'N/A'}/${frameData?.max_steps ?? observation?.max_steps ?? MAX_DEMO_TIMESTEP}`
    : 'Loading...'}
    </div>
  </div>

  <div className="mk-progress-stat">
    <div className="mk-progress-stat-label">Elapsed Time:</div>
    <div className="mk-progress-stat-value">
      {summaryLoadError
  ? 'Error'
  : frameData?.elapsed_time_sec !== undefined && frameData?.elapsed_time_sec !== null
    ? `${frameData.elapsed_time_sec}s`
    : 'N/A'}
    </div>
  </div>
</div>
          </div>

          <div className="mk-chart">
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
          </div>
        </div>

        <div className="mk-dashboard-event-card">
  <div className="mk-metrics-header">Event Log</div>

  <div className="mk-dashboard-event-log-box">
    {eventAlerts.length > 0 ? (
      eventAlerts.map((alert) => {
        const step = alert.timestep ?? eventTimestep;
        const type = alert.alert_type ?? 'Runtime Alert';
        const severity = alert.severity ?? 'Info';
        const condition = alert.trigger_condition ?? '-';
        const status = alert.status ?? '-';
        const actionTaken = alert.action_taken ?? '-';

        return (
          <div
            key={alert.alert_id || `${type}-${step}`}
            style={{ marginBottom: '4px' }}
          >
            <span style={{ color: '#ff4444', fontWeight: 600 }}>
              Step {step}: {type}
            </span>
            <span> - {condition}</span>

            <div style={{ color: '#aaa', fontSize: '11px' }}>
              Severity: {severity} | Status: {status} | Action: {actionTaken}
            </div>
          </div>
        );
      })
    ) : (
      <>
        <div style={{ color: '#aaa' }}>
          Step {eventTimestep}: No active runtime alerts
        </div>

        <div>
          Obstacle Distance:{' '}
          {eventDistance !== undefined && eventDistance !== null
            ? `${formatNumber(eventDistance)} m`
            : 'N/A'}{' '}
          | Collision: {eventCollision}
        </div>

        <div>
          Safety Filter:{' '}
          {eventIntervention
            ? `Intervention active - ${eventTriggerReason}`
            : 'No intervention'}
        </div>
      </>
    )}
  </div>
</div>

        <div className="mk-performance-metrics">
          <div className="mk-metrics-header mk-action-output-header">
            <span>Action Output</span>

            <div className="mk-action-timestep-inline">
              <span className="mk-action-timestep-label">Action Timestep</span>
              <span className="mk-action-timestep-value">
                {actionLoadError ? 'Error' : actionData?.timestep ?? observation?.timestep ?? 'Loading...'}
              </span>
            </div>
          </div>

          <div className="mk-metrics-grid">
            <div className="mk-metric-card">
              <div className="mk-metric-label">Thrust</div>
              <div className="mk-metric-value medium">
                {actionLoadError ? 'Error' : currentAction ? formatNumber(currentAction.thrust, 2) : 'Loading...'}
              </div>
            </div>

            <div className="mk-metric-card">
              <div className="mk-metric-label">Roll Command</div>
              <div className="mk-metric-value medium">
                {actionLoadError ? 'Error' : currentAction ? formatNumber(currentAction.roll_command, 2) : 'Loading...'}
              </div>
            </div>

            <div className="mk-metric-card">
              <div className="mk-metric-label">Pitch Command</div>
              <div className="mk-metric-value medium">
                {actionLoadError ? 'Error' : currentAction ? formatNumber(currentAction.pitch_command, 2) : 'Loading...'}
              </div>
            </div>

            <div className="mk-metric-card">
              <div className="mk-metric-label">Yaw Command</div>
              <div className="mk-metric-value medium">
                {actionLoadError ? 'Error' : currentAction ? formatNumber(currentAction.yaw_command, 2) : 'Loading...'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;