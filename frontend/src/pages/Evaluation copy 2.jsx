import { useEffect, useMemo, useState } from 'react';
import '../styles/evaluation.css';

const ALGORITHM_ORDER = ['PPO', 'A_STAR', 'DIJKSTRA', 'RRT'];

const METRIC_OPTIONS = {
  success: {
    key: 'success_rate',
    label: 'Success Rate',
    axisLabel: 'Success Rate (%)',
    type: 'rate',
  },
  collision: {
    key: 'collision_rate',
    label: 'Collision Rate',
    axisLabel: 'Collision Rate (%)',
    type: 'rate',
  },
  efficiency: {
    key: 'path_efficiency',
    label: 'Path Efficiency',
    axisLabel: 'Path Efficiency (%)',
    type: 'rate',
  },
  time: {
    key: 'avg_time_to_goal_sec',
    label: 'Average Time to Goal',
    axisLabel: 'Average Time to Goal (sec)',
    type: 'seconds',
  },
};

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

function formatAlgorithmName(algorithm) {
  if (algorithm === 'A_STAR') {
    return 'A*';
  }

  if (algorithm === 'DIJKSTRA') {
    return 'Dijkstra';
  }

  return algorithm || 'Unknown';
}

function pickHighest(items, key) {
  return items.reduce((bestItem, currentItem) => {
    const currentValue = toNumber(currentItem?.[key]);
    const bestValue = toNumber(bestItem?.[key]);

    if (currentValue === null) {
      return bestItem;
    }

    if (bestValue === null || currentValue > bestValue) {
      return currentItem;
    }

    return bestItem;
  }, null);
}

function pickLowest(items, key) {
  return items.reduce((bestItem, currentItem) => {
    const currentValue = toNumber(currentItem?.[key]);
    const bestValue = toNumber(bestItem?.[key]);

    if (currentValue === null) {
      return bestItem;
    }

    if (bestValue === null || currentValue < bestValue) {
      return currentItem;
    }

    return bestItem;
  }, null);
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

function Evaluation() {
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [benchmark, setBenchmark] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [selectedMetric, setSelectedMetric] = useState('success');
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadEvaluationMetadata() {
      try {
        setMetadataLoading(true);
        setLoadError('');

        const [runsData, benchmarkData] = await Promise.all([
          fetchJson('/api/evaluation/runs'),
          fetchJson('/api/evaluation/benchmark-scenarios'),
        ]);

        if (cancelled) {
          return;
        }

        const availableRuns = Array.isArray(runsData?.runs)
          ? runsData.runs
          : [];

        setRuns(availableRuns);
        setBenchmark(benchmarkData);

        const defaultRunId = runsData?.default_run_id;

        const selectedDefaultExists = availableRuns.some(
          (item) => item.run_id === defaultRunId
        );

        setSelectedRunId(
          selectedDefaultExists
            ? defaultRunId
            : availableRuns[0]?.run_id || ''
        );
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load evaluation metadata:', error);
          setLoadError(error.message || 'Failed to load evaluation metadata.');
        }
      } finally {
        if (!cancelled) {
          setMetadataLoading(false);
        }
      }
    }

    loadEvaluationMetadata();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedRunId) {
      return undefined;
    }

    let cancelled = false;

    async function loadSelectedEvaluationRun() {
      try {
        setEvaluationLoading(true);
        setLoadError('');
        setEvaluation(null);

        const result = await fetchJson(
          `/api/evaluation/runs/${encodeURIComponent(selectedRunId)}`
        );

        if (!cancelled) {
          setEvaluation(result);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load evaluation result:', error);
          setLoadError(error.message || 'Failed to load selected evaluation run.');
        }
      } finally {
        if (!cancelled) {
          setEvaluationLoading(false);
        }
      }
    }

    loadSelectedEvaluationRun();

    return () => {
      cancelled = true;
    };
  }, [selectedRunId]);

  const summary = evaluation?.summary || {};

  const baselineRows = useMemo(() => {
    const source = Array.isArray(evaluation?.baseline_comparison)
      ? evaluation.baseline_comparison
      : [];

    return ALGORITHM_ORDER.map((algorithm) =>
      source.find((item) => item?.algorithm === algorithm)
    ).filter(Boolean);
  }, [evaluation]);

  const classicalBaselines = useMemo(
    () => baselineRows.filter((item) => item.algorithm !== 'PPO'),
    [baselineRows]
  );

  const bestClassicalSuccess = useMemo(
    () => pickHighest(classicalBaselines, 'success_rate'),
    [classicalBaselines]
  );

  const lowestClassicalCollision = useMemo(
    () => pickLowest(classicalBaselines, 'collision_rate'),
    [classicalBaselines]
  );

  const bestClassicalEfficiency = useMemo(
    () => pickHighest(classicalBaselines, 'path_efficiency'),
    [classicalBaselines]
  );

  const fastestClassicalTime = useMemo(
    () => pickLowest(classicalBaselines, 'avg_time_to_goal_sec'),
    [classicalBaselines]
  );

  const lockedScenarios = Array.isArray(benchmark?.locked_test_set)
    ? benchmark.locked_test_set
    : [];

  const scenarioRows = useMemo(() => {
    const scenarioPerformance = evaluation?.scenario_performance || {};

    return Object.entries(scenarioPerformance).map(
      ([mapCode, algorithms]) => {
        const benchmarkScenario = lockedScenarios.find(
          (item) => item?.map_code === mapCode
        );

        return {
          mapCode,
          scenarioName: benchmarkScenario?.scenario_name || mapCode,
          difficulty: benchmarkScenario?.difficulty || '—',
          metrics: algorithms?.PPO || {},
        };
      }
    );
  }, [evaluation, lockedScenarios]);

  const metricDefinition = METRIC_OPTIONS[selectedMetric];

  const chartBars = useMemo(() => {
    return ALGORITHM_ORDER.map((algorithm) => {
      const source = baselineRows.find(
        (item) => item?.algorithm === algorithm
      );

      if (!source) {
        return null;
      }

      const rawValue = toNumber(source[metricDefinition.key]) || 0;

      return {
        algorithm,
        rawValue,
        displayValue:
          metricDefinition.type === 'rate'
            ? formatPercent(rawValue)
            : formatSeconds(rawValue),
      };
    }).filter(Boolean);
  }, [baselineRows, metricDefinition]);

  const chartMaxValue =
    metricDefinition.type === 'rate'
      ? 1
      : Math.max(...chartBars.map((item) => item.rawValue), 1);

  const gradientByAlgorithm = {
    PPO: 'url(#barPPO)',
    A_STAR: 'url(#barAStar)',
    DIJKSTRA: 'url(#barDijkstra)',
    RRT: 'url(#barRRT)',
  };

  const selectedRun = runs.find((item) => item.run_id === selectedRunId);

  return (
    <div className="evaluation-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">Evaluation &amp; Comparison</div>

          <div className="mk-page-subtitle">
            Locked benchmark evaluation results for PPO and classical planners
          </div>
        </div>

        {loadError && (
          <div className="mk-metric-change" role="alert">
            {loadError}
          </div>
        )}

        <div className="mk-metrics-grid">
          <div className="mk-metric-card">
            <div className="mk-metric-label">PPO Success Rate</div>

            <div className="mk-metric-value high">
              {formatPercent(summary.success_rate)}
            </div>

            <div className="mk-metric-change">
              Best classical:{' '}
              {bestClassicalSuccess
                ? `${formatAlgorithmName(bestClassicalSuccess.algorithm)} ${formatPercent(
                    bestClassicalSuccess.success_rate
                  )}`
                : '—'}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-label">PPO Collision Rate</div>

            <div className="mk-metric-value low">
              {formatPercent(summary.collision_rate)}
            </div>

            <div className="mk-metric-change">
              Lowest classical:{' '}
              {lowestClassicalCollision
                ? `${formatAlgorithmName(
                    lowestClassicalCollision.algorithm
                  )} ${formatPercent(lowestClassicalCollision.collision_rate)}`
                : '—'}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-label">PPO Path Efficiency</div>

            <div className="mk-metric-value high">
              {formatPercent(summary.path_efficiency)}
            </div>

            <div className="mk-metric-change">
              Best classical:{' '}
              {bestClassicalEfficiency
                ? `${formatAlgorithmName(
                    bestClassicalEfficiency.algorithm
                  )} ${formatPercent(bestClassicalEfficiency.path_efficiency)}`
                : '—'}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-label">Average Time to Goal</div>

            <div className="mk-metric-value medium">
              {formatSeconds(summary.avg_time_to_goal_sec)}
            </div>

            <div className="mk-metric-change">
              Fastest classical:{' '}
              {fastestClassicalTime
                ? `${formatAlgorithmName(
                    fastestClassicalTime.algorithm
                  )} ${formatSeconds(fastestClassicalTime.avg_time_to_goal_sec)}`
                : '—'}
            </div>
          </div>
        </div>

        <div className="mk-chart-section">

          <div className="mk-section-header">
            <div className="mk-section-title">
              PPO vs Classical Planning Algorithms
            </div>

            <div className="mk-section-actions">
              <select
                className="mk-form-input"
                value={selectedRunId}
                onChange={(event) => setSelectedRunId(event.target.value)}
                disabled={metadataLoading || !runs.length}
                aria-label="Evaluation run"
              >
                {!runs.length && <option value="">Loading runs...</option>}

                {runs.map((item) => (
  <option key={item.run_id} value={item.run_id}>
    {item.run_id}
  </option>
))}
              </select>

              
            </div>
          </div>

          <div className="mk-chart-container">
  <div className="mk-chart-overlay-controls">
    <select
      className="mk-form-input"
      value={selectedMetric}
      onChange={(event) => setSelectedMetric(event.target.value)}
      aria-label="Chart metric"
    >
      <option value="success">Success Rate</option>
      <option value="collision">Collision Rate</option>
      <option value="efficiency">Path Efficiency</option>
      <option value="time">Time to Goal</option>
    </select>
  </div>

  <svg
    className="mk-tech-chart"
    viewBox="45 25 810 310"
    xmlns="http://www.w3.org/2000/svg"
  >
              <defs>
                <linearGradient id="panelBg" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(4,12,24,0.92)" />
                  <stop offset="100%" stopColor="rgba(5,18,34,0.78)" />
                </linearGradient>

                <linearGradient id="plotBg" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(7,22,42,0.88)" />
                  <stop offset="100%" stopColor="rgba(6,18,34,0.72)" />
                </linearGradient>

                <linearGradient id="barPPO" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#006f9f" />
                  <stop offset="55%" stopColor="#00aaff" />
                  <stop offset="100%" stopColor="#7fdcff" />
                </linearGradient>

                <linearGradient id="barAStar" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#008c3a" />
                  <stop offset="55%" stopColor="#00cc66" />
                  <stop offset="100%" stopColor="#78e6a3" />
                </linearGradient>

                <linearGradient
                  id="barDijkstra"
                  x1="0"
                  y1="1"
                  x2="0"
                  y2="0"
                >
                  <stop offset="0%" stopColor="#9a8500" />
                  <stop offset="55%" stopColor="#d6c400" />
                  <stop offset="100%" stopColor="#fff06a" />
                </linearGradient>

                <linearGradient id="barRRT" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#9b1c1c" />
                  <stop offset="55%" stopColor="#d93434" />
                  <stop offset="100%" stopColor="#ff7777" />
                </linearGradient>
              </defs>

              <rect
                x="45"
                y="25"
                width="810"
                height="300"
                fill="url(#panelBg)"
                stroke="rgba(135,205,255,0.12)"
                strokeWidth="1"
              />

              <rect
                x="85"
                y="55"
                width="735"
                height="235"
                fill="url(#plotBg)"
                stroke="rgba(135,205,255,0.10)"
                strokeWidth="1"
              />

              {[90, 135, 180, 225].map((y, index) => (
                <line
                  key={y}
                  x1="150"
                  y1={y}
                  x2="760"
                  y2={y}
                  stroke="#33383d"
                  strokeWidth="1"
                  strokeDasharray="5 7"
                  opacity={0.7 - index * 0.12}
                />
              ))}

              <line
                x1="150"
                y1="70"
                x2="150"
                y2="250"
                stroke="#59636d"
                strokeWidth="2"
              />

              <line
                x1="150"
                y1="250"
                x2="790"
                y2="250"
                stroke="#59636d"
                strokeWidth="2"
              />

              <text
                x="115"
                y="160"
                fill="#9aa6b2"
                fontSize="14"
                textAnchor="middle"
                transform="rotate(-90,115,160)"
              >
                {metricDefinition.axisLabel}
              </text>

              {!chartBars.length && (
                <text
                  x="470"
                  y="165"
                  fill="#9aa6b2"
                  fontSize="16"
                  textAnchor="middle"
                >
                  {evaluationLoading ? 'Loading benchmark data...' : 'No chart data'}
                </text>
              )}

              {chartBars.map((bar, index) => {
                const x = 215 + index * 140;
                const height =
                  chartMaxValue > 0
                    ? Math.max((bar.rawValue / chartMaxValue) * 180, 2)
                    : 0;

                const y = 250 - height;
                const labelY = Math.max(y - 10, 48);

                return (
                  <g key={bar.algorithm}>
                    <rect
                      x={x}
                      y={y}
                      width="78"
                      height={height}
                      fill={gradientByAlgorithm[bar.algorithm] || '#00aaff'}
                    />

                    <text
                      x={x + 39}
                      y={labelY}
                      fill="#e8edf2"
                      fontSize="14"
                      textAnchor="middle"
                    >
                      {bar.displayValue}
                    </text>

                    <text
                      x={x + 39}
                      y="272"
                      fill="#e8edf2"
                      fontSize="15"
                      textAnchor="middle"
                    >
                      {formatAlgorithmName(bar.algorithm)}
                    </text>
                  </g>
                );
              })}

              <text
                x="450"
                y="314"
                fill="#9aa6b2"
                fontSize="15"
                textAnchor="middle"
              >
                Algorithms
              </text>
            </svg>
          </div>
        </div>

        <div className="mk-comparison-table">


          <div className="mk-section-header">
            <div className="mk-section-title">
              PPO Scenario Performance
            </div>
          </div>

          <table className="mk-table">
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Success Rate</th>
                <th>Collision Rate</th>
                <th>Path Efficiency</th>
                <th>Time to Goal</th>
                <th>Episodes</th>
              </tr>
            </thead>

            <tbody>
              {!scenarioRows.length && (
                <tr>
                  <td colSpan="6">
                    {evaluationLoading
                      ? 'Loading benchmark scenarios...'
                      : 'No PPO scenario results available.'}
                  </td>
                </tr>
              )}

              {scenarioRows.map((row) => (
                <tr key={row.mapCode}>
                  <td>
                    {row.scenarioName}
                    <br />
                    <small>{row.mapCode}</small>
                  </td>

                  <td>{formatPercent(row.metrics.success_rate)}</td>
                  <td>{formatPercent(row.metrics.collision_rate)}</td>
                  <td>{formatPercent(row.metrics.path_efficiency)}</td>
                  <td>{formatSeconds(row.metrics.avg_time_to_goal_sec)}</td>
                  <td>{formatInteger(row.metrics.episodes_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mk-run-comparison">
          <div className="mk-section-header">
            <div className="mk-section-title">Benchmark Context</div>
          </div>

          <div className="mk-run-grid">
            <div className="mk-run-card">
              <div className="mk-run-header">
                <div className="mk-run-title">Selected PPO Run</div>
                <div className="mk-run-status success">PPO</div>
              </div>

              <div className="mk-run-metrics">
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Run ID:</span>
                  <span className="mk-run-metric-value">
                    {selectedRunId || '—'}
                  </span>
                </div>

                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Model Version:</span>
                  <span className="mk-run-metric-value">
                    {selectedRun?.model_version || evaluation?.model_version || 'ppo_v1'}
                  </span>
                </div>

                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Checkpoint Episode:</span>
                  <span className="mk-run-metric-value">
                    {formatInteger(evaluation?.evaluated_checkpoint_episode)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mk-run-card">
              <div className="mk-run-header">
                <div className="mk-run-title">Best Classical Baseline</div>
                <div className="mk-run-status medium">Comparison</div>
              </div>

              <div className="mk-run-metrics">
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Algorithm:</span>
                  <span className="mk-run-metric-value">
                    {bestClassicalSuccess
                      ? formatAlgorithmName(bestClassicalSuccess.algorithm)
                      : '—'}
                  </span>
                </div>

                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Success Rate:</span>
                  <span className="mk-run-metric-value">
                    {formatPercent(bestClassicalSuccess?.success_rate)}
                  </span>
                </div>

                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Episodes:</span>
                  <span className="mk-run-metric-value">
                    {formatInteger(bestClassicalSuccess?.episodes_total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mk-run-card">
              <div className="mk-run-header">
                <div className="mk-run-title">Evaluation Coverage</div>
                <div className="mk-run-status success">Locked</div>
              </div>

              <div className="mk-run-metrics">
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Benchmark:</span>
                  <span className="mk-run-metric-value">
                    {benchmark?.benchmark_version || 'bench_v1'}
                  </span>
                </div>

                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Locked Scenarios:</span>
                  <span className="mk-run-metric-value">
                    {lockedScenarios.length || '—'}
                  </span>
                </div>

                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">PPO Episodes:</span>
                  <span className="mk-run-metric-value">
                    {formatInteger(summary.episodes_total)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mk-run-comparison">
          <div className="mk-section-header">
            <div className="mk-section-title">Locked Benchmark Test Set</div>
          </div>

          <div className="mk-run-grid">
            {!lockedScenarios.length && (
              <div className="mk-run-card">
                <div className="mk-run-title">No benchmark scenario metadata found.</div>
              </div>
            )}

            {lockedScenarios.map((scenario) => (
              <div className="mk-run-card" key={scenario.scenario_id}>
                <div className="mk-run-header">
                  <div className="mk-run-title">{scenario.scenario_name}</div>

                  <div className="mk-run-status success">
                    {scenario.locked ? 'LOCKED' : 'OPEN'}
                  </div>
                </div>

                <div className="mk-run-metrics">
                  <div className="mk-run-metric">
                    <span className="mk-run-metric-label">Map:</span>
                    <span className="mk-run-metric-value">
                      {scenario.map_code}
                    </span>
                  </div>

                  <div className="mk-run-metric">
                    <span className="mk-run-metric-label">Difficulty:</span>
                    <span className="mk-run-metric-value">
                      {scenario.difficulty}
                    </span>
                  </div>

                  <div className="mk-run-metric">
                    <span className="mk-run-metric-label">Episodes:</span>
                    <span className="mk-run-metric-value">
                      {scenario.num_episodes}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Evaluation;