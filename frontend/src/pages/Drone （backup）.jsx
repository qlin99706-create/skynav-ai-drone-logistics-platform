import { useCallback, useEffect, useRef, useState } from 'react';
import '../styles/drone.css';

// Default Episode Setting
// Define the fallback episode ID used before live observation data is loaded.
const DEFAULT_EPISODE_ID = 'EP-T1-001';

// Display Formatting Helper
// Format numeric values for consistent display in the Drone Monitor.
function fmt(value, digits = 2) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return 'N/A';
  }

  return Number(value).toFixed(digits);
}

// Trajectory Summary Builder
// Generate key trajectory statistics, including total points,
// start/end steps, minimum obstacle distance, and collision result.
function buildTrajectorySummary(trajectory) {
  if (!trajectory || trajectory.length === 0) {
    return {
      totalPoints: '0',
      startStep: '--',
      endStep: '--',
      minDistance: '--',
      collisionResult: 'No Data',
      collisionColor: '#aaa',
    };
  }

  const startPoint = trajectory[0];
  const endPoint = trajectory[trajectory.length - 1];

  const distances = trajectory
    .map((point) => Number(point.nearest_obstacle_distance))
    .filter((value) => !Number.isNaN(value));

  const minDistance = distances.length > 0 ? Math.min(...distances) : null;
  const hasCollision = trajectory.some((point) => point.collision === true);
  const collisionPoint = trajectory.find((point) => point.collision === true);

  return {
    totalPoints: trajectory.length,
    startStep: startPoint.timestep ?? '--',
    endStep: endPoint.timestep ?? '--',
    minDistance: minDistance === null ? '--' : `${fmt(minDistance)}m`,
    collisionResult: hasCollision
      ? `Yes, Step ${collisionPoint?.timestep}`
      : 'No',
    collisionColor: hasCollision ? '#ff5555' : '#00ff00',
  };
}

// Trajectory Chart Renderer
// Build SVG markup for the 2D trajectory path and obstacle-distance trend.
function buildTrajectoryChartMarkup(trajectory) {
  if (!trajectory || trajectory.length === 0) {
    return `
      <text x="450" y="160" text-anchor="middle" fill="#aaa" font-size="14">
        No trajectory data available.
      </text>
    `;
  }

  const width = 900;
  const height = 320;

  const pathTop = 45;
  const pathHeight = 175;
  const trendTop = 250;
  const trendHeight = 45;

  const paddingLeft = 45;
  const paddingRight = 35;

  const pointsData = trajectory
    .map((point) => {
      const p = point.position || {};

      return {
        timestep: point.timestep,
        x: Number(p.x),
        y: Number(p.y),
        z: Number(p.z),
        distance: Number(point.nearest_obstacle_distance),
        collision: point.collision === true,
      };
    })
    .filter((point) => !Number.isNaN(point.x) && !Number.isNaN(point.y));

  if (pointsData.length === 0) {
    return `
      <text x="450" y="160" text-anchor="middle" fill="#aaa" font-size="14">
        Invalid trajectory data.
      </text>
    `;
  }

  let minX = Math.min(...pointsData.map((p) => p.x));
  let maxX = Math.max(...pointsData.map((p) => p.x));
  let minY = Math.min(...pointsData.map((p) => p.y));
  let maxY = Math.max(...pointsData.map((p) => p.y));

  if (minX === maxX) {
    minX -= 1;
    maxX += 1;
  }

  if (minY === maxY) {
    minY -= 1;
    maxY += 1;
  }

  const xRange = maxX - minX;
  const yRange = maxY - minY;

  minX -= xRange * 0.08;
  maxX += xRange * 0.08;
  minY -= yRange * 0.25;
  maxY += yRange * 0.25;

  function scaleX(x) {
    return paddingLeft + ((x - minX) / (maxX - minX)) * (width - paddingLeft - paddingRight);
  }

  function scaleY(y) {
    return pathTop + pathHeight - ((y - minY) / (maxY - minY)) * pathHeight;
  }

  const pathLine = pointsData
    .map((point) => `${scaleX(point.x)},${scaleY(point.y)}`)
    .join(' ');

  const start = pointsData[0];
  const end = pointsData[pointsData.length - 1];

  const distances = pointsData
    .map((point) => point.distance)
    .filter((value) => !Number.isNaN(value));

  const minDist = distances.length ? Math.min(...distances) : 0;
  const maxDist = distances.length ? Math.max(...distances) : 1;

  function scaleTrendX(index) {
    if (pointsData.length === 1) {
      return paddingLeft;
    }

    return paddingLeft + (index / (pointsData.length - 1)) * (width - paddingLeft - paddingRight);
  }

  function scaleTrendY(distance) {
    if (maxDist === minDist) {
      return trendTop + trendHeight / 2;
    }

    return trendTop + trendHeight - ((distance - minDist) / (maxDist - minDist)) * trendHeight;
  }

  const distanceLine = pointsData
    .map((point, index) => {
      const y = Number.isNaN(point.distance)
        ? trendTop + trendHeight
        : scaleTrendY(point.distance);

      return `${scaleTrendX(index)},${y}`;
    })
    .join(' ');

  const gridLines = [];

  for (let i = 0; i <= 4; i += 1) {
    const y = pathTop + (pathHeight / 4) * i;

    gridLines.push(`
      <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}"
            stroke="#333" stroke-width="1" stroke-dasharray="4 4"></line>
    `);
  }

  for (let i = 0; i <= 6; i += 1) {
    const x = paddingLeft + ((width - paddingLeft - paddingRight) / 6) * i;

    gridLines.push(`
      <line x1="${x}" y1="${pathTop}" x2="${x}" y2="${pathTop + pathHeight}"
            stroke="#2d2d2d" stroke-width="1" stroke-dasharray="4 4"></line>
    `);
  }

  const pointCircles = pointsData
    .map((point, index) => {
      const cx = scaleX(point.x);
      const cy = scaleY(point.y);

      let fillColor = '#00ff66';
      let radius = 4;

      if (point.collision) {
        fillColor = '#ff4444';
        radius = 7;
      }

      if (index === 0 || index === pointsData.length - 1) {
        radius = 7;
      }

      const label =
        index % 2 === 0 || point.collision
          ? `<text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="#cccccc" font-size="10">${point.timestep}</text>`
          : '';

      return `
        <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fillColor}" stroke="#ffffff" stroke-width="1.5"></circle>
        ${label}
      `;
    })
    .join('');

  const trendCircles = pointsData
    .map((point, index) => {
      if (Number.isNaN(point.distance)) {
        return '';
      }

      const cx = scaleTrendX(index);
      const cy = scaleTrendY(point.distance);
      const color = point.collision ? '#ff4444' : '#ffaa00';

      return `
        <circle cx="${cx}" cy="${cy}" r="3.5" fill="${color}" stroke="#ffffff" stroke-width="0.8"></circle>
      `;
    })
    .join('');

  return `
    <rect x="0" y="0" width="${width}" height="${height}" fill="#202020"></rect>

    <text x="24" y="24" fill="#ffffff" font-size="15" font-weight="700">
      2D X-Y Trajectory Projection
    </text>

    <text x="24" y="40" fill="#999999" font-size="11">
      Green = safe waypoint, Red = collision/end point, Blue line = flight path
    </text>

    ${gridLines.join('')}

    <line x1="${paddingLeft}" y1="${pathTop + pathHeight}" x2="${width - paddingRight}" y2="${pathTop + pathHeight}"
          stroke="#666" stroke-width="1.2"></line>

    <line x1="${paddingLeft}" y1="${pathTop}" x2="${paddingLeft}" y2="${pathTop + pathHeight}"
          stroke="#666" stroke-width="1.2"></line>

    <text x="${width - paddingRight}" y="${pathTop + pathHeight + 20}" text-anchor="end" fill="#aaaaaa" font-size="12">PosX</text>
    <text x="${paddingLeft - 12}" y="${pathTop + 8}" text-anchor="end" fill="#aaaaaa" font-size="12">PosY</text>

    <polyline
      points="${pathLine}"
      fill="none"
      stroke="#00aaff"
      stroke-width="4"
      stroke-linecap="round"
      stroke-linejoin="round">
    </polyline>

    ${pointCircles}

    <text x="${scaleX(start.x) + 12}" y="${scaleY(start.y) - 12}" fill="#ffffff" font-size="13" font-weight="700">
      Start
    </text>

    <text x="${scaleX(end.x) + 12}" y="${scaleY(end.y) - 12}" fill="#ffffff" font-size="13" font-weight="700">
      End
    </text>

    <rect x="24" y="232" width="${width - 48}" height="70" fill="#1a1a1a" rx="6" stroke="#333"></rect>

    <text x="38" y="248" fill="#ffffff" font-size="13" font-weight="700">
      Nearest Obstacle Distance Trend
    </text>

    <text x="${width - 38}" y="248" text-anchor="end" fill="#aaaaaa" font-size="11">
      Min: ${fmt(minDist)}m / Max: ${fmt(maxDist)}m
    </text>

    <line x1="${paddingLeft}" y1="${trendTop + trendHeight}" x2="${width - paddingRight}" y2="${trendTop + trendHeight}"
          stroke="#555" stroke-width="1"></line>

    <polyline
      points="${distanceLine}"
      fill="none"
      stroke="#ffaa00"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round">
    </polyline>

    ${trendCircles}

    <text x="${paddingLeft}" y="${trendTop + trendHeight + 16}" fill="#888" font-size="10">
      Step ${start.timestep}
    </text>

    <text x="${width - paddingRight}" y="${trendTop + trendHeight + 16}" text-anchor="end" fill="#888" font-size="10">
      Step ${end.timestep}
    </text>
  `;
}

// Drone Monitor Component
// Main interface for inspecting live drone observation data
// and reviewing trajectory history.
function Drone() {
  const currentEpisodeIdRef = useRef(DEFAULT_EPISODE_ID);

  const [activeTab, setActiveTab] = useState('state');
  const [observation, setObservation] = useState(null);
  const [trajectory, setTrajectory] = useState([]);
  const [trajectoryStatus, setTrajectoryStatus] = useState('loading');
  const [trajectorySummary, setTrajectorySummary] = useState({
    totalPoints: '--',
    startStep: '--',
    endStep: '--',
    minDistance: '--',
    collisionResult: '--',
    collisionColor: '#ffffff',
  });
  const [trajectorySvgMarkup, setTrajectorySvgMarkup] = useState(`
    <text x="450" y="160" text-anchor="middle" fill="#aaa" font-size="14">
      Loading trajectory chart...
    </text>
  `);

// Observation Data Loading
// Load the latest drone observation from the backend API.
  const loadDroneObservationOutput = useCallback(async () => {
    try {
      const res = await fetch('/api/observation/latest');
      const obs = await res.json();

      if (obs.episode_id) {
        currentEpisodeIdRef.current = obs.episode_id;
      }

      setObservation(obs);

      console.log('Drone Monitor observation loaded:', obs);
    } catch (error) {
      console.error('Failed to load Drone Monitor observation:', error);
    }
  }, []);

// Trajectory Data Loading
// Load trajectory records for the current episode and update
// the chart, summary cards, and trajectory table.
  const loadTrajectoryTable = useCallback(async () => {
    try {
      setTrajectoryStatus((currentStatus) =>
        currentStatus === 'loaded' ? 'loaded' : 'loading'
      );

      const res = await fetch(`/api/trajectory/${currentEpisodeIdRef.current}`);

      if (!res.ok) {
        throw new Error(`HTTP error: ${res.status}`);
      }

      const data = await res.json();
      const nextTrajectory = Array.isArray(data.trajectory) ? data.trajectory : [];

      setTrajectory(nextTrajectory);
      setTrajectorySummary(buildTrajectorySummary(nextTrajectory));
      setTrajectorySvgMarkup(buildTrajectoryChartMarkup(nextTrajectory));
      setTrajectoryStatus('loaded');

      console.log('Trajectory data loaded:', data);
    } catch (error) {
      console.error('Failed to load trajectory data:', error);

      setTrajectoryStatus('error');
      setTrajectory([]);
      setTrajectorySummary({
        totalPoints: '--',
        startStep: '--',
        endStep: '--',
        minDistance: '--',
        collisionResult: '--',
        collisionColor: '#ffffff',
      });
      setTrajectorySvgMarkup(`
        <text x="450" y="160" text-anchor="middle" fill="#aaa" font-size="14">
          Failed to load trajectory data.
        </text>
      `);
    }
  }, []);

// Auto Refresh Setup
// Refresh observation data every second and trajectory data every three seconds.
// Timers are cleared when the component is unmounted.
  useEffect(() => {
    loadDroneObservationOutput();
    const observationTimer = setInterval(loadDroneObservationOutput, 1000);

    loadTrajectoryTable();
    const trajectoryTimer = setInterval(loadTrajectoryTable, 3000);

    return () => {
      clearInterval(observationTimer);
      clearInterval(trajectoryTimer);
    };
  }, [loadDroneObservationOutput, loadTrajectoryTable]);

// Tab Navigation Handler
// Switch between the state inspector and trajectory monitor tabs.
// The related data is refreshed when a tab becomes active.
  const handleSwitchTab = (tabId) => {
    setActiveTab(tabId);

    if (tabId === 'state') {
      loadDroneObservationOutput();
    }

    if (tabId === 'trajectory') {
      loadTrajectoryTable();
    }
  };

  const p = observation?.position || {};
  const v = observation?.linear_velocity || {};
  const o = observation?.orientation || {};
  const g = observation?.goal_delta || {};
  const w = observation?.wind || {};

// State Display Data
// Prepare observation values for the State & Observation Inspector.
  const stateItems = [
    {
      label: 'Time Step',
      value: observation ? observation.timestep ?? 'N/A' : 'Loading...',
    },
    {
      label: 'PosX',
      value: observation ? fmt(p.x) : 'Loading...',
    },
    {
      label: 'PosY',
      value: observation ? fmt(p.y) : 'Loading...',
    },
    {
      label: 'PosZ',
      value: observation ? fmt(p.z) : 'Loading...',
    },
    {
      label: 'VelX',
      value: observation ? fmt(v.x) : 'Loading...',
    },
    {
      label: 'VelY',
      value: observation ? fmt(v.y) : 'Loading...',
    },
    {
      label: 'VelZ',
      value: observation ? fmt(v.z) : 'Loading...',
    },
    {
      label: 'Roll',
      value: observation ? `${fmt(o.roll)}°` : 'Loading...',
    },
    {
      label: 'Pitch',
      value: observation ? `${fmt(o.pitch)}°` : 'Loading...',
    },
    {
      label: 'Yaw',
      value: observation ? `${fmt(o.yaw)}°` : 'Loading...',
    },
    {
      label: 'Dist to Obstacle',
      value: observation ? `${fmt(observation.nearest_obstacle_distance)}m` : 'Loading...',
    },
    {
      label: 'GoalDeltaX',
      value: observation ? fmt(g.x) : 'Loading...',
    },
    {
      label: 'GoalDeltaY',
      value: observation ? fmt(g.y) : 'Loading...',
    },
    {
      label: 'GoalDeltaZ',
      value: observation ? fmt(g.z) : 'Loading...',
    },
    {
      label: 'WindX',
      value: observation ? fmt(w.x) : 'Loading...',
    },
    {
      label: 'WindY',
      value: observation ? fmt(w.y) : 'Loading...',
    },
    {
      label: 'WindZ',
      value: observation ? fmt(w.z) : 'Loading...',
    },
  ];

// Collision Display Status
// Convert the collision flag into readable text and display color.
  const collisionText = observation
    ? observation.collision === true
      ? 'Yes'
      : 'No'
    : 'Loading...';

  const collisionColor = observation
    ? observation.collision === true
      ? '#ff4444'
      : '#00ff00'
    : undefined;

  
  // Drone Monitor Layout

// Render the state inspector, trajectory chart,
// trajectory summary, and trajectory data table.

  return (
    <div className="drone-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">Drone Monitor</div>
        </div>

        <div className="mk-tabs">
          <button
            type="button"
            className={`mk-tab ${activeTab === 'state' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('state')}
          >
            State &amp; Observation Inspector
          </button>

          <button
            type="button"
            className={`mk-tab ${activeTab === 'trajectory' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('trajectory')}
          >
            Trajectory Monitor
          </button>
        </div>

        <div className={`mk-tab-content ${activeTab === 'state' ? 'active' : ''}`}>
          <div className="mk-state-inspector">
            <div className="mk-state-header">State &amp; Observation Data</div>

            <div className="mk-state-grid">
              {stateItems.map((item) => (
                <div className="mk-state-item" key={item.label}>
                  <div className="mk-state-label">{item.label}</div>
                  <div className="mk-state-value">{item.value}</div>
                </div>
              ))}

              <div className="mk-state-item">
                <div className="mk-state-label">Collision Flag</div>
                <div className="mk-state-value" style={{ color: collisionColor }}>
                  {collisionText}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={`mk-tab-content ${activeTab === 'trajectory' ? 'active' : ''}`}>
          <div className="mk-trajectory-monitor">
            <div className="mk-trajectory-header">Trajectory Data &amp; Analysis</div>

            <div className="mk-trajectory-chart">
              <svg
                id="trajectory-svg"
                width="100%"
                height="100%"
                viewBox="0 0 900 320"
                preserveAspectRatio="none"
                dangerouslySetInnerHTML={{ __html: trajectorySvgMarkup }}
              />
            </div>

            <div className="mk-trajectory-summary" id="trajectory-summary">
              <div className="mk-trajectory-summary-card">
                <div className="mk-trajectory-summary-label">Total Points</div>
                <div className="mk-trajectory-summary-value">
                  {trajectorySummary.totalPoints}
                </div>
              </div>

              <div className="mk-trajectory-summary-card">
                <div className="mk-trajectory-summary-label">Start Step</div>
                <div className="mk-trajectory-summary-value">
                  {trajectorySummary.startStep}
                </div>
              </div>

              <div className="mk-trajectory-summary-card">
                <div className="mk-trajectory-summary-label">End Step</div>
                <div className="mk-trajectory-summary-value">
                  {trajectorySummary.endStep}
                </div>
              </div>

              <div className="mk-trajectory-summary-card">
                <div className="mk-trajectory-summary-label">Min Obstacle Distance</div>
                <div className="mk-trajectory-summary-value">
                  {trajectorySummary.minDistance}
                </div>
              </div>

              <div className="mk-trajectory-summary-card">
                <div className="mk-trajectory-summary-label">Collision Result</div>
                <div
                  className="mk-trajectory-summary-value"
                  style={{ color: trajectorySummary.collisionColor }}
                >
                  {trajectorySummary.collisionResult}
                </div>
              </div>
            </div>

            <div className="mk-table-scroll">
              <table className="mk-trajectory-table">
                <thead>
                  <tr>
                    <th>Time Step</th>
                    <th>PosX</th>
                    <th>PosY</th>
                    <th>PosZ</th>
                    <th>Dist to Obstacle</th>
                    <th>Collision Flag</th>
                  </tr>
                </thead>

                <tbody id="trajectory-table-body">
                  {trajectoryStatus === 'loading' && trajectory.length === 0 && (
                    <tr>
                      <td colSpan="6">Loading trajectory data...</td>
                    </tr>
                  )}

                  {trajectoryStatus === 'error' && (
                    <tr>
                      <td colSpan="6">Failed to load trajectory data.</td>
                    </tr>
                  )}

                  {trajectoryStatus === 'loaded' && trajectory.length === 0 && (
                    <tr>
                      <td colSpan="6">No trajectory data available.</td>
                    </tr>
                  )}

                  {trajectoryStatus === 'loaded' &&
                    trajectory.length > 0 &&
                    trajectory.map((point, index) => {
                      const pointPosition = point.position || {};
                      const isStart = index === 0;
                      const isEnd = index === trajectory.length - 1;
                      const hasCollision = point.collision === true;

                      const rowClass = [
                        isStart ? 'start-row' : '',
                        isEnd ? 'end-row' : '',
                        hasCollision ? 'collision-row' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');

                      return (
                        <tr className={rowClass} key={`${point.timestep}-${index}`}>
                          <td>
                            {point.timestep ?? 'N/A'}

                            {isStart && (
                              <span className="point-tag start-tag">Start</span>
                            )}

                            {isEnd && (
                              <span className="point-tag end-tag">End</span>
                            )}
                          </td>

                          <td>{fmt(pointPosition.x)}</td>
                          <td>{fmt(pointPosition.y)}</td>
                          <td>{fmt(pointPosition.z)}</td>
                          <td>{fmt(point.nearest_obstacle_distance)}m</td>
                          <td>
                            {hasCollision ? (
                              <span className="status-badge badge-collision">Yes</span>
                            ) : (
                              <span className="status-badge badge-safe">No</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div className="mk-modal" id="map-modal">
        <div className="mk-modal-content">
          <div className="mk-modal-header">
            <div className="mk-modal-title">
              无人机位置 - <span id="modal-drone-name"></span>
            </div>

            <button className="mk-modal-close" type="button">
              ×
            </button>
          </div>

          <div className="mk-modal-map" id="modal-map">
            <div style={{ textAlign: 'center', color: '#aaa' }}>
              <div style={{ fontSize: '48px', marginBottom: '20px' }}>🗺️</div>
              <div>地图加载中...</div>
              <div style={{ fontSize: '14px', marginTop: '10px' }}>
                经度: <span id="modal-lng"></span>, 纬度:{' '}
                <span id="modal-lat"></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Drone;