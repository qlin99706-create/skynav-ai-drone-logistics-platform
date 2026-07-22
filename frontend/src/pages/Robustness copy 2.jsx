import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/robustness.css';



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

function toNumber(value) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function formatPercent(value) {
  const numberValue = toNumber(value);

  if (numberValue === null) {
    return '—';
  }

  return `${(numberValue * 100).toFixed(1)}%`;
}

function formatSeconds(value) {
  const numberValue = toNumber(value);

  if (numberValue === null) {
    return '—';
  }

  return `${numberValue.toFixed(2)} sec`;
}

function formatInteger(value) {
  const numberValue = toNumber(value);

  if (numberValue === null) {
    return '—';
  }

  return Math.round(numberValue).toString();
}

function formatPercentagePointDifference(currentValue, baselineValue) {
  const current = toNumber(currentValue);
  const baseline = toNumber(baselineValue);

  if (current === null || baseline === null) {
    return '—';
  }

  const difference = (current - baseline) * 100;
  const sign = difference > 0 ? '+' : '';

  return `${sign}${difference.toFixed(1)} pp`;
}

function getDifferenceClass(currentValue, baselineValue) {
  const current = toNumber(currentValue);
  const baseline = toNumber(baselineValue);

  if (current === null || baseline === null) {
    return 'medium';
  }

  if (current > baseline) {
    return 'high';
  }

  if (current < baseline) {
    return 'low';
  }

  return 'medium';
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    let detail = '';

    try {
      const errorData = await response.json();
      detail = errorData?.detail ? `: ${errorData.detail}` : '';
    } catch {
      detail = '';
    }

    throw new Error(`${url} failed with status ${response.status}${detail}`);
  }

  return response.json();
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


 

   

function Robustness() {
  const navigate = useNavigate();

  const [windLevel, setWindLevel] = useState('3');
  const [obstacleDensity, setObstacleDensity] = useState('medium');
  const [goalMode, setGoalMode] = useState('static');
  const [mapVariant, setMapVariant] = useState('T2');

  const [evaluationRuns, setEvaluationRuns] = useState([]);
const [selectedRunId, setSelectedRunId] = useState('');
const [standardEvaluation, setStandardEvaluation] = useState(null);
const [robustnessEvaluation, setRobustnessEvaluation] = useState(null);
const [loadingResults, setLoadingResults] = useState(false);
const [loadError, setLoadError] = useState('');

useEffect(() => {
  let cancelled = false;

  async function loadEvaluationRuns() {
    try {
      setLoadError('');

      const runsData = await fetchJson('/api/evaluation/runs');

      if (cancelled) {
        return;
      }

      const availableRuns = Array.isArray(runsData?.runs)
        ? runsData.runs
        : [];

      setEvaluationRuns(availableRuns);

      const defaultRunId = runsData?.default_run_id;

      const defaultExists = availableRuns.some(
        (item) => item.run_id === defaultRunId
      );

      setSelectedRunId(
        defaultExists
          ? defaultRunId
          : availableRuns[0]?.run_id || ''
      );
    } catch (error) {
      if (!cancelled) {
        console.error('Failed to load robustness run index:', error);
        setLoadError(error.message || 'Failed to load evaluation runs.');
      }
    }
  }

  loadEvaluationRuns();

  return () => {
    cancelled = true;
  };
}, []);

useEffect(() => {
  if (!selectedRunId) {
    return undefined;
  }

  let cancelled = false;

  async function loadRecordedRobustnessResults() {
    try {
      setLoadingResults(true);
      setLoadError('');
      setStandardEvaluation(null);
      setRobustnessEvaluation(null);

      const [normalData, robustData] = await Promise.all([
        fetchJson(
          `/api/evaluation/runs/${encodeURIComponent(selectedRunId)}`
        ),
        fetchJson(
          `/api/evaluation/runs/${encodeURIComponent(
            selectedRunId
          )}/robustness`
        ),
      ]);

      if (!cancelled) {
        setStandardEvaluation(normalData);
        setRobustnessEvaluation(robustData);
      }
    } catch (error) {
      if (!cancelled) {
        console.error('Failed to load recorded robustness results:', error);

        setLoadError(
          error.message || 'Failed to load recorded robustness results.'
        );
      }
    } finally {
      if (!cancelled) {
        setLoadingResults(false);
      }
    }
  }

  loadRecordedRobustnessResults();

  return () => {
    cancelled = true;
  };
}, [selectedRunId]);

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


  const robustSummary = robustnessEvaluation?.summary || {};
  const standardSummary = standardEvaluation?.summary || {};

  const standardScenarioPerformance =
    standardEvaluation?.scenario_performance || {};

  const robustnessScenarioRows = Object.entries(
    robustnessEvaluation?.scenario_performance || {}
  ).map(([mapCode, algorithms]) => ({
    mapCode,
    robustnessPpo: algorithms?.PPO || {},
    standardPpo: standardScenarioPerformance?.[mapCode]?.PPO || {},
  }));
  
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

  <div style={{ width: '320px' }}>
    <select
      className="mk-select"
      value={selectedRunId}
      onChange={(event) => setSelectedRunId(event.target.value)}
      disabled={!evaluationRuns.length}
      aria-label="Recorded benchmark run"
    >
      {!evaluationRuns.length && (
        <option value="">Loading evaluation runs...</option>
      )}

      {evaluationRuns.map((item) => (
        <option key={item.run_id} value={item.run_id}>
  {item.run_id}
</option>
      ))}
    </select>
  </div>
</div>

{loadError && (
  <div
    className="mk-result-desc"
    role="alert"
    style={{ marginBottom: '16px', color: '#ff9f9f' }}
  >
    {loadError}
  </div>
)}

          <table className="mk-table">
            <thead>
              <tr>
  <th>Scenario</th>
  <th>PPO Success Rate</th>
  <th>Collision Rate</th>
  <th>Path Efficiency</th>
  <th>Time to Goal</th>
  <th>Δ Success vs Standard</th>
  <th>Episodes</th>
</tr>
            </thead>

            <tbody>
  {!robustnessScenarioRows.length && (
    <tr>
      <td colSpan="7">
        {loadingResults
          ? 'Loading recorded robustness benchmark...'
          : 'No recorded robustness results available.'}
      </td>
    </tr>
  )}

  {robustnessScenarioRows.map((row) => (
    <tr key={row.mapCode}>
      <td>{row.mapCode}</td>

      <td>{formatPercent(row.robustnessPpo.success_rate)}</td>

      <td>{formatPercent(row.robustnessPpo.collision_rate)}</td>

      <td>{formatPercent(row.robustnessPpo.path_efficiency)}</td>

      <td>
        {formatSeconds(row.robustnessPpo.avg_time_to_goal_sec)}
      </td>

      <td
        className={getDifferenceClass(
          row.robustnessPpo.success_rate,
          row.standardPpo.success_rate
        )}
      >
        {formatPercentagePointDifference(
          row.robustnessPpo.success_rate,
          row.standardPpo.success_rate
        )}
      </td>

      <td>{formatInteger(row.robustnessPpo.episodes_total)}</td>
    </tr>
  ))}
</tbody>
          </table>
        </div>

        <div className="mk-test-results">
          <div className="mk-section-header">
            <div className="mk-section-title">
  Recorded PPO Robustness Summary
</div>
          </div>

          <div className="mk-results-grid">
  <div className="mk-result-card">
    <div className="mk-result-header">PPO Success Rate</div>

    <div className="mk-result-value high">
      {formatPercent(robustSummary.success_rate)}
    </div>

    <div className="mk-result-desc">
      Standard evaluation: {formatPercent(standardSummary.success_rate)}
    </div>
  </div>

  <div className="mk-result-card">
    <div className="mk-result-header">PPO Collision Rate</div>

    <div className="mk-result-value medium">
      {formatPercent(robustSummary.collision_rate)}
    </div>

    <div className="mk-result-desc">
      Standard evaluation: {formatPercent(standardSummary.collision_rate)}
    </div>
  </div>

  <div className="mk-result-card">
    <div className="mk-result-header">PPO Path Efficiency</div>

    <div className="mk-result-value medium">
      {formatPercent(robustSummary.path_efficiency)}
    </div>

    <div className="mk-result-desc">
      Average time to goal:{' '}
      {formatSeconds(robustSummary.avg_time_to_goal_sec)}
    </div>
  </div>
</div>
        </div>
      </div>
    </div>
  );
}

export default Robustness;