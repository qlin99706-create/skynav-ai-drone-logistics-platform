import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/robustness.css';

function getWindLevelLabel(value) {
  const numberValue = Number(value);

  if (numberValue <= 2) {
    return 'Low';
  }

  if (numberValue === 3) {
    return 'Medium';
  }

  return 'High';
}

function normalizeGoalMode(goalMode) {
  if (goalMode === 'static') {
    return 'Static Goal';
  }

  if (goalMode === 'dynamic') {
    return 'Dynamic Goal';
  }

  if (goalMode === 'random') {
    return 'Random Goal';
  }

  return 'Static Goal';
}

const obstacleDensityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'very-high', label: 'Very High' },
];

const mapVariantOptions = [
  { value: 'T1', label: 'T1 - Simple Open Urban Grid' },
  { value: 'T2', label: 'T2 - Medium City Blocks' },
  { value: 'T3', label: 'T3 - Dense Urban Maze' },
];

const stressRows = [
  {
    condition: 'Normal Conditions',
    successRate: '92%',
    successClass: 'high',
    collisionRate: '5%',
    collisionClass: 'low',
    timeToGoal: '14 sec',
    degradation: '0%',
    degradationClass: 'high',
  },
  {
    condition: 'Increased Wind Disturbances',
    successRate: '78%',
    successClass: 'medium',
    collisionRate: '18%',
    collisionClass: 'medium',
    timeToGoal: '18 sec',
    degradation: '15%',
    degradationClass: 'medium',
  },
  {
    condition: 'Increase in Obstacle Density',
    successRate: '82%',
    successClass: 'medium',
    collisionRate: '15%',
    collisionClass: 'medium',
    timeToGoal: '16 sec',
    degradation: '11%',
    degradationClass: 'medium',
  },
  {
    condition: 'Multiple Moving Obstacles',
    successRate: '75%',
    successClass: 'medium',
    collisionRate: '22%',
    collisionClass: 'medium',
    timeToGoal: '20 sec',
    degradation: '18%',
    degradationClass: 'medium',
  },
  {
    condition: 'Dynamic In-flight Goal Alterations',
    successRate: '80%',
    successClass: 'medium',
    collisionRate: '12%',
    collisionClass: 'medium',
    timeToGoal: '17 sec',
    degradation: '13%',
    degradationClass: 'medium',
  },
  {
    condition: 'Unfamiliar Map Layouts',
    successRate: '70%',
    successClass: 'medium',
    collisionRate: '25%',
    collisionClass: 'low',
    timeToGoal: '22 sec',
    degradation: '24%',
    degradationClass: 'low',
  },
  {
    condition: 'All Conditions Combined',
    successRate: '55%',
    successClass: 'low',
    collisionRate: '40%',
    collisionClass: 'low',
    timeToGoal: '28 sec',
    degradation: '40%',
    degradationClass: 'low',
  },
];

function Robustness() {
  const navigate = useNavigate();

  const [windLevel, setWindLevel] = useState('3');
  const [obstacleDensity, setObstacleDensity] = useState('medium');
  const [goalMode, setGoalMode] = useState('static');
  const [mapVariant, setMapVariant] = useState('T2');

  const runRobustnessTest = () => {
    const mapCode = mapVariant;

    const selectedMap = mapVariantOptions.find((item) => item.value === mapVariant);
    const selectedObstacle = obstacleDensityOptions.find(
      (item) => item.value === obstacleDensity
    );

    const mapVariantText = selectedMap ? selectedMap.label : 'Unfamiliar Map';
    const obstacleDensityText = selectedObstacle ? selectedObstacle.label : 'Medium';
    const goalModeText = normalizeGoalMode(goalMode);
    const windLabel = getWindLevelLabel(windLevel);

    window.alert(
      'Robustness test started with configuration:\n' +
        'Wind Level: ' +
        windLabel +
        '\n' +
        'Obstacle Density: ' +
        obstacleDensityText +
        '\n' +
        'Goal Update Mode: ' +
        goalModeText +
        '\n' +
        'Map Variant: ' +
        mapVariantText
    );

    navigate(
      `/dashboard?map_code=${encodeURIComponent(mapCode)}&auto_start=1`
    );
  };

  return (
    <div className="robustness-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">Robustness Testing</div>
          <div className="mk-page-subtitle">
            Test system performance under challenging conditions
          </div>
        </div>

        <div className="mk-test-controls">
          <div className="mk-section-header">
            <div className="mk-section-title">Test Configuration</div>
          </div>

          <div className="mk-controls-grid">
            <div className="mk-control-group">
              <div className="mk-control-label">Wind Level</div>

              <div className="mk-slider-container">
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={windLevel}
                  className="mk-slider"
                  id="wind-slider"
                  onChange={(event) => setWindLevel(event.target.value)}
                />

                <div className="mk-slider-value">
                  <span>Low</span>
                  <span>Medium</span>
                  <span>High</span>
                </div>
              </div>
            </div>

            <div className="mk-control-group">
              <div className="mk-control-label">Obstacle Density</div>

              <select
                className="mk-select"
                id="obstacle-density"
                value={obstacleDensity}
                onChange={(event) => setObstacleDensity(event.target.value)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="very-high">Very High</option>
              </select>
            </div>

            <div className="mk-control-group">
              <div className="mk-control-label">Goal Update Mode</div>

              <div className="mk-radio-group">
                <div className="mk-radio-item">
                  <input
                    type="radio"
                    id="goal-static"
                    name="goal-mode"
                    value="static"
                    checked={goalMode === 'static'}
                    onChange={() => setGoalMode('static')}
                  />
                  <label htmlFor="goal-static">Static Goal</label>
                </div>

                <div className="mk-radio-item">
                  <input
                    type="radio"
                    id="goal-dynamic"
                    name="goal-mode"
                    value="dynamic"
                    checked={goalMode === 'dynamic'}
                    onChange={() => setGoalMode('dynamic')}
                  />
                  <label htmlFor="goal-dynamic">Dynamic Goal</label>
                </div>

                <div className="mk-radio-item">
                  <input
                    type="radio"
                    id="goal-random"
                    name="goal-mode"
                    value="random"
                    checked={goalMode === 'random'}
                    onChange={() => setGoalMode('random')}
                  />
                  <label htmlFor="goal-random">Random Goal</label>
                </div>
              </div>
            </div>

            <div className="mk-control-group">
              <div className="mk-control-label">Map Variant</div>

              <select
                className="mk-select"
                id="map-variant"
                value={mapVariant}
                onChange={(event) => setMapVariant(event.target.value)}
              >
                <option value="T1">T1 - Simple Open Urban Grid</option>
<option value="T2">T2 - Medium City Blocks</option>
<option value="T3">T3 - Dense Urban Maze</option>
              </select>
            </div>
          </div>

          <button
            className="mk-run-test-btn"
            type="button"
            onClick={runRobustnessTest}
          >
            Run Robustness Test
          </button>
        </div>

        <div className="mk-stress-matrix">
          <div className="mk-section-header">
            <div className="mk-section-title">Stress Test Matrix</div>
          </div>

          <table className="mk-table">
            <thead>
              <tr>
                <th>Test Condition</th>
                <th>PPO Success Rate</th>
                <th>Collision Rate</th>
                <th>Time to Goal</th>
                <th>Degradation</th>
              </tr>
            </thead>

            <tbody>
              {stressRows.map((row) => (
                <tr key={row.condition}>
                  <td>{row.condition}</td>
                  <td className={row.successClass}>{row.successRate}</td>
                  <td className={row.collisionClass}>{row.collisionRate}</td>
                  <td>{row.timeToGoal}</td>
                  <td className={row.degradationClass}>{row.degradation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mk-test-results">
          <div className="mk-section-header">
            <div className="mk-section-title">Latest Test Results</div>
          </div>

          <div className="mk-results-grid">
            <div className="mk-result-card">
              <div className="mk-result-header">Success Rate</div>
              <div className="mk-result-value high">78%</div>
              <div className="mk-result-desc">
                Under increased wind disturbances
              </div>
            </div>

            <div className="mk-result-card">
              <div className="mk-result-header">Collision Rate</div>
              <div className="mk-result-value medium">18%</div>
              <div className="mk-result-desc">
                Under increased wind disturbances
              </div>
            </div>

            <div className="mk-result-card">
              <div className="mk-result-header">Time to Goal</div>
              <div className="mk-result-value medium">18 sec</div>
              <div className="mk-result-desc">
                Under increased wind disturbances
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Robustness;