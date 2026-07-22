import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/robustness.css';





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

const windLevelOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

const FIXED_OBSTACLE_DENSITY = 'Medium';

const RUN_DISPLAY_NAME = 'Current Benchmark';
const ALGORITHM_ORDER = ['PPO', 'A_STAR', 'DIJKSTRA', 'RRT'];

const CLASSICAL_ALGORITHMS = ['A_STAR', 'DIJKSTRA', 'RRT'];

function formatAlgorithmName(algorithm) {
  if (algorithm === 'A_STAR') {
    return 'A*';
  }

  if (algorithm === 'DIJKSTRA') {
    return 'Dijkstra';
  }

  return algorithm || '—';
}

function getBestClassicalAlgorithm(algorithms = {}) {
  const candidates = CLASSICAL_ALGORITHMS.map((algorithm) => ({
    algorithm,
    successRate: toNumber(algorithms?.[algorithm]?.success_rate),
  })).filter((item) => item.successRate !== null);

  return candidates.reduce((bestItem, currentItem) => {
    if (!bestItem || currentItem.successRate > bestItem.successRate) {
      return currentItem;
    }

    return bestItem;
  }, null);
}

function formatPpoAdvantage(advantage, bestAlgorithm) {
  const value = toNumber(advantage);

  if (value === null) {
    return '—';
  }

  const sign = value > 0 ? '+' : '';
  const bestLabel = bestAlgorithm
    ? ` vs ${formatAlgorithmName(bestAlgorithm)}`
    : '';

  return `${sign}${(value * 100).toFixed(1)} pp${bestLabel}`;
}

function getAdvantageClassFromValue(advantage) {
  const value = toNumber(advantage);

  if (value === null) {
    return 'medium';
  }

  if (value > 0) {
    return 'high';
  }

  if (value < 0) {
    return 'low';
  }

  return 'medium';
}
function formatRunLabel(runId) {
  return runId ? RUN_DISPLAY_NAME : '—';
}

function inferSwitchAlgorithm(item) {
  if (item.algorithm) {
    return item.algorithm;
  }

  if (item.model) {
    return item.model;
  }

  const text = `${item.experiment_id || ''} ${item.run_id || ''}`;

  if (text.includes('A_STAR')) {
    return 'A_STAR';
  }

  if (text.includes('DIJKSTRA')) {
    return 'DIJKSTRA';
  }

  if (text.includes('RRT')) {
    return 'RRT';
  }

  if (text.includes('PPO')) {
    return 'PPO';
  }

  return 'Unknown';
}

const mapVariantOptions = [
  { value: 'T1', label: 'T1 - Simple Open Urban Grid' },
  { value: 'T2', label: 'T2 - Medium City Block' },
];


 

   

function Robustness() {
  const navigate = useNavigate();

  const [windLevel, setWindLevel] = useState('medium');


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

  const selectedMap = mapVariantOptions.find(
    (item) => item.value === mapVariant
  );

  const selectedWind = windLevelOptions.find(
    (item) => item.value === windLevel
  );

  const mapVariantText = selectedMap
    ? selectedMap.label
    : 'T1 - Simple Open Urban Grid';

  const windLabel = selectedWind ? selectedWind.label : 'Medium';
  const obstacleDensityText = FIXED_OBSTACLE_DENSITY;
  const goalConfigurationText = 'Locked benchmark scenario';

  window.alert(
    'Robustness test started with configuration:\n' +
      'Wind Level: ' +
      windLabel +
      '\n' +
      'Obstacle Density: ' +
      obstacleDensityText +
      '\n' +
      'Goal Configuration: ' +
goalConfigurationText +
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

  const robustnessScenarioRows = useMemo(() => {
  const source = robustnessEvaluation?.scenario_performance || {};

  return Object.entries(source).map(([mapCode, algorithms]) => {
    const bestClassical = getBestClassicalAlgorithm(algorithms);
    const ppoSuccess = toNumber(algorithms?.PPO?.success_rate);

    const ppoAdvantage =
      ppoSuccess !== null && bestClassical
        ? ppoSuccess - bestClassical.successRate
        : null;

    return {
      mapCode,
      algorithms,
      ppoAdvantage,
      bestClassicalAlgorithm: bestClassical?.algorithm || null,
      isOverall: false,
    };
  });
}, [robustnessEvaluation]);

const oneSwitchOverallRow = useMemo(() => {
  const source = robustnessEvaluation?.scenario_performance || {};
  const scenarioGroups = Object.values(source);

  if (!scenarioGroups.length) {
    return null;
  }

  const algorithms = {};

  ALGORITHM_ORDER.forEach((algorithm) => {
    let total = 0;
    let successes = 0;

    scenarioGroups.forEach((scenarioAlgorithms) => {
      const metrics = scenarioAlgorithms?.[algorithm];

      const episodesTotal =
        toNumber(metrics?.episodes_total) ??
        toNumber(metrics?.n_trials) ??
        0;

      const successRate = toNumber(metrics?.success_rate);

      if (successRate === null || episodesTotal <= 0) {
        return;
      }

      total += episodesTotal;
      successes += successRate * episodesTotal;
    });

    algorithms[algorithm] = {
      success_rate: total > 0 ? successes / total : null,
      episodes_total: total,
    };
  });

  const bestClassical = getBestClassicalAlgorithm(algorithms);
  const ppoSuccess = toNumber(algorithms?.PPO?.success_rate);

  const ppoAdvantage =
    ppoSuccess !== null && bestClassical
      ? ppoSuccess - bestClassical.successRate
      : null;

  return {
    mapCode: 'One-switch Overall',
    algorithms,
    ppoAdvantage,
    bestClassicalAlgorithm: bestClassical?.algorithm || null,
    isOverall: true,
  };
}, [robustnessEvaluation]);

const stressMatrixRows = useMemo(() => {
  return oneSwitchOverallRow
    ? [...robustnessScenarioRows, oneSwitchOverallRow]
    : robustnessScenarioRows;
}, [robustnessScenarioRows, oneSwitchOverallRow]);

const switchReactionRows = useMemo(() => {
  const source = Array.isArray(robustnessEvaluation?.switch_log)
    ? robustnessEvaluation.switch_log
    : [];

  const grouped = {};

  source.forEach((item) => {
    const algorithm = inferSwitchAlgorithm(item);

    const switchId =
      item.switch_id ??
      item.switch_index ??
      item.switch_number ??
      '—';

    const key = [
      item.scenario_id || 'Unknown',
      algorithm,
      switchId,
      item.pre_switch_goal_id || '—',
      item.post_switch_goal_id || '—',
    ].join('|');

    if (!grouped[key]) {
      grouped[key] = {
        scenarioId: item.scenario_id || 'Unknown',
        algorithm,
        switchId,
        preGoal: item.pre_switch_goal_id || '—',
        postGoal: item.post_switch_goal_id || '—',
        count: 0,
        reactionTotal: 0,
        switchTimeTotal: 0,
        switchStepTotal: 0,
        distanceTotal: 0,
      };
    }

    grouped[key].count += 1;

    grouped[key].reactionTotal +=
      toNumber(item.reaction_delay_estimate) || 0;

    grouped[key].switchTimeTotal +=
      toNumber(item.switch_time) || 0;

    grouped[key].switchStepTotal +=
      toNumber(item.switch_timestep) || 0;

    grouped[key].distanceTotal +=
      toNumber(item.distance_to_active_goal_at_switch) || 0;
  });

  return Object.values(grouped).map((item) => ({
    ...item,
    avgReactionDelay: item.reactionTotal / item.count,
    avgSwitchTime: item.switchTimeTotal / item.count,
    avgSwitchTimestep: item.switchStepTotal / item.count,
    avgDistanceAtSwitch: item.distanceTotal / item.count,
  }));
}, [robustnessEvaluation]);
  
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

  <select
    className="mk-select"
    id="wind-level"
    value={windLevel}
    onChange={(event) => setWindLevel(event.target.value)}
  >
    {windLevelOptions.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>
</div>

            
              <div className="mk-control-group">
  <div className="mk-control-label">Obstacle Density</div>

  <div
    className="mk-fixed-control-value"
    id="obstacle-density"
    aria-readonly="true"
  >
    <span>Medium</span>
    <span className="mk-fixed-badge">Fixed</span>
  </div>
</div>

            <div className="mk-control-group">
  <div className="mk-control-label">Goal Configuration</div>

  <div
    className="mk-fixed-control-value"
    id="goal-configuration"
    aria-readonly="true"
  >
    <span>Locked benchmark scenario</span>
    <span className="mk-fixed-badge">Fixed</span>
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
    {mapVariantOptions.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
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
    {formatRunLabel(item.run_id)}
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

          <table className="mk-table mk-stress-comparison-table">
  <thead>
    <tr>
      <th>Scenario</th>

      {ALGORITHM_ORDER.map((algorithm) => (
        <th key={algorithm}>
          {formatAlgorithmName(algorithm)}
        </th>
      ))}

      <th>PPO Advantage</th>
    </tr>
  </thead>

  <tbody>
    {!stressMatrixRows.length && (
      <tr>
        <td colSpan={ALGORITHM_ORDER.length + 2}>
          {loadingResults
            ? 'Loading recorded robustness benchmark...'
            : 'No recorded robustness results available.'}
        </td>
      </tr>
    )}

    {stressMatrixRows.map((row) => (
      <tr
        key={row.mapCode}
        className={row.isOverall ? 'mk-overall-row' : ''}
      >
        <td>{row.mapCode}</td>

        {ALGORITHM_ORDER.map((algorithm) => (
          <td
            key={algorithm}
            className={algorithm === 'PPO' ? 'ppo-cell' : ''}
          >
            {formatPercent(row.algorithms?.[algorithm]?.success_rate)}
          </td>
        ))}

        <td
  className={
    row.isOverall
      ? getAdvantageClassFromValue(row.ppoAdvantage)
      : ''
  }
>
  {row.isOverall
    ? formatPpoAdvantage(
        row.ppoAdvantage,
        row.bestClassicalAlgorithm
      )
    : '—'}
</td>
      </tr>
    ))}
  </tbody>
</table>
        </div>

        <div className="mk-stress-matrix">
          <div className="mk-section-header">
            <div className="mk-section-title">
              Switch Reaction Summary
            </div>
          </div>

          <table className="mk-table mk-stress-comparison-table mk-switch-reaction-table">
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Algorithm</th>
                <th>Switch</th>
                <th>Switch Logs</th>
                <th>Avg Reaction Delay</th>
                <th>Avg Switch Time</th>
                <th>Avg Switch Step</th>
                <th>Distance at Switch</th>
              </tr>
            </thead>

            <tbody>
              {!switchReactionRows.length && (
                <tr>
                  <td colSpan="8">
                    {loadingResults
                      ? 'Loading switch reaction data...'
                      : 'No switch log data available.'}
                  </td>
                </tr>
              )}

              {switchReactionRows.map((row) => (
                <tr
                  key={`${row.scenarioId}-${row.algorithm}-${row.switchId}-${row.preGoal}-${row.postGoal}`}
                >
                  <td>{row.scenarioId}</td>

                  <td>{formatAlgorithmName(row.algorithm)}</td>

                  <td>
                    {row.switchId !== '—' ? `S${row.switchId}: ` : ''}
                    {row.preGoal} → {row.postGoal}
                  </td>

                  <td>{formatInteger(row.count)}</td>

                  <td>{formatSeconds(row.avgReactionDelay)}</td>

                  <td>{formatSeconds(row.avgSwitchTime)}</td>

                  <td>{formatInteger(row.avgSwitchTimestep)}</td>

                  <td>
                    {toNumber(row.avgDistanceAtSwitch) === null
                      ? '—'
                      : `${row.avgDistanceAtSwitch.toFixed(2)} m`}
                  </td>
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