import { useEffect, useRef, useState } from 'react';
import '../styles/training.css';

function setDisplayValue(value) {
  return value === undefined || value === null || value === '' ? '-' : value;
}

function formatNumber(value, digits = 2) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return '-';
  }

  return Number(value).toFixed(digits);
}

function formatPercent(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return '-';
  }

  return `${(Number(value) * 100).toFixed(1)}%`;
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url} failed: ${response.status}`);
  }

  return response.json();
}

function prepareCanvas(canvas) {
  if (!canvas) return null;

  const rect = canvas.getBoundingClientRect();
  const width = Math.max(rect.width, 300);
  const height = Math.max(rect.height, 160);

  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  return { canvas, ctx, width, height };
}

function drawLineChart(canvas, data, xKey, yKey, label) {
  const prepared = prepareCanvas(canvas);
  if (!prepared) return;

  const { ctx, width, height } = prepared;

  ctx.clearRect(0, 0, width, height);
  fillChartBackground(ctx, width, height);

  if (!data.length) {
    ctx.fillStyle = chartTheme.text;
    ctx.font = '14px Segoe UI';
    ctx.fillText('No chart data', 20, 30);
    return;
  }

  const padding = { left: 55, right: 20, top: 30, bottom: 40 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const xValues = data.map((item) => Number(item[xKey]));
  const yValues = data.map((item) => Number(item[yKey]));

  const xMin = Math.min(...xValues);
  const xMax = Math.max(...xValues);
  let yMin = Math.min(...yValues);
  let yMax = Math.max(...yValues);

  if (yMin === yMax) {
    yMin -= 1;
    yMax += 1;
  }

  const yPadding = (yMax - yMin) * 0.15;
  yMin -= yPadding;
  yMax += yPadding;

  function mapX(x) {
    if (xMax === xMin) return padding.left;
    return padding.left + ((x - xMin) / (xMax - xMin)) * chartWidth;
  }

  function mapY(y) {
    return padding.top + (1 - (y - yMin) / (yMax - yMin)) * chartHeight;
  }

  ctx.strokeStyle = chartTheme.grid;
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (chartHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
  }

  ctx.strokeStyle = chartTheme.axis;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, height - padding.bottom);
  ctx.lineTo(width - padding.right, height - padding.bottom);
  ctx.stroke();

  ctx.fillStyle = chartTheme.text;
  ctx.font = '12px Segoe UI';
  ctx.fillText(label, padding.left, 18);
  ctx.fillText(`Episode ${xMin}`, padding.left, height - 15);
  ctx.fillText(`Episode ${xMax}`, width - padding.right - 85, height - 15);
  ctx.fillText(formatNumber(yMax, 1), 8, padding.top + 5);
  ctx.fillText(formatNumber(yMin, 1), 8, height - padding.bottom);

  ctx.strokeStyle = chartTheme.blueLine;
ctx.lineWidth = 2;
ctx.beginPath();

  data.forEach((item, index) => {
    const x = mapX(Number(item[xKey]));
    const y = mapY(Number(item[yKey]));

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();

  ctx.fillStyle = chartTheme.blueLine;
  data.forEach((item) => {
    const x = mapX(Number(item[xKey]));
    const y = mapY(Number(item[yKey]));
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawSuccessCollisionChart(canvas, data) {
  const prepared = prepareCanvas(canvas);
  if (!prepared) return;

  const { ctx, width, height } = prepared;

  ctx.clearRect(0, 0, width, height);
  fillChartBackground(ctx, width, height);

  if (!data.length) {
    ctx.fillStyle = chartTheme.text;
    ctx.font = '14px Segoe UI';
    ctx.fillText('No chart data', 20, 30);
    return;
  }

  const padding = { left: 45, right: 20, top: 30, bottom: 35 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const xValues = data.map((item) => Number(item.episode));
  const xMin = Math.min(...xValues);
  const xMax = Math.max(...xValues);

  const maxCollision = Math.max(
    ...data.map((item) => Number(item.collision_count || 0)),
    1
  );

  const barWidth = (chartWidth / data.length) * 0.5;

  function mapX(x) {
    if (xMax === xMin) return padding.left;
    return padding.left + ((x - xMin) / (xMax - xMin)) * chartWidth;
  }

  function mapSuccessY(successRate) {
    return padding.top + (1 - Number(successRate)) * chartHeight;
  }

  function mapCollisionHeight(count) {
    return (Number(count) / maxCollision) * chartHeight;
  }

  ctx.strokeStyle = chartTheme.grid;
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (chartHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
  }

  ctx.fillStyle = chartTheme.redBar;
  data.forEach((item) => {
    const x = mapX(Number(item.episode));
    const h = mapCollisionHeight(item.collision_count || 0);
    ctx.fillRect(x - barWidth / 2, height - padding.bottom - h, barWidth, h);
  });

  ctx.strokeStyle = chartTheme.greenLine;
  ctx.lineWidth = 2;
  ctx.beginPath();

  data.forEach((item, index) => {
    const x = mapX(Number(item.episode));
    const y = mapSuccessY(item.success_rate || 0);

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();

  ctx.fillStyle = chartTheme.text;
  ctx.font = '12px Segoe UI';
  ctx.fillText('Success Rate / Collision Count', padding.left, 18);
  ctx.fillText('Green line = success rate', padding.left, height - 15);
  ctx.fillText('Red bars = collisions', width - 150, height - 15);
}

const chartTheme = {
  backgroundTop: 'rgba(7, 22, 42, 0.92)',
  backgroundBottom: 'rgba(5, 15, 31, 0.88)',
  grid: 'rgba(150, 210, 255, 0.16)',
  axis: 'rgba(190, 225, 255, 0.42)',
  text: 'rgba(255, 255, 255, 0.68)',
  title: 'rgba(255, 255, 255, 0.82)',
  blueLine: '#00aaff',
  cyanLine: '#00e5ff',
  greenLine: '#00ff88',
  redBar: '#ff4444',
  yellowText: '#ffff00',
};

function fillChartBackground(ctx, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);

  gradient.addColorStop(0, chartTheme.backgroundTop);
  gradient.addColorStop(1, chartTheme.backgroundBottom);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function Training() {
  const rewardChartRef = useRef(null);
  const episodeLengthChartRef = useRef(null);
  const successCollisionChartRef = useRef(null);

  const [currentTrainingData, setCurrentTrainingData] = useState(null);
  const [allTrainingRuns, setAllTrainingRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [loadError, setLoadError] = useState(false);

  const [detailRunId, setDetailRunId] = useState('');
  const [detailMetrics, setDetailMetrics] = useState(null);
  const [detailCheckpoints, setDetailCheckpoints] = useState([]);

  const config = currentTrainingData?.config || {};
  const summary = currentTrainingData?.summary || {};

  const renderCharts = (data) => {
    if (!data) return;

    drawLineChart(
      rewardChartRef.current,
      data.reward_history || [],
      'episode',
      'reward_mean',
      'Reward Mean'
    );

    drawLineChart(
      episodeLengthChartRef.current,
      data.episode_length_history || [],
      'episode',
      'avg_episode_length',
      'Avg Episode Length'
    );

    drawSuccessCollisionChart(
      successCollisionChartRef.current,
      data.success_collision_history || []
    );
  };

  const syncSelectedRun = (runId) => {
    if (runId) {
      setSelectedRunId(runId);
    }
  };

  const renderTrainingPage = (data) => {
    setCurrentTrainingData(data);
    syncSelectedRun(data.run_id);
  };

  const showRunDetails = async (runId) => {
    const metrics = await fetchJson(
      `/api/training/runs/${encodeURIComponent(runId)}`
    );

    const checkpoints = await fetchJson(
      `/api/training/runs/${encodeURIComponent(runId)}/checkpoints`
    );

    setDetailRunId(runId);
    setDetailMetrics(metrics);
    setDetailCheckpoints(checkpoints.checkpoints || []);
  };

  const loadTrainingRun = async (runId, openModal = true) => {
    try {
      const data = await fetchJson(
        `/api/training/runs/${encodeURIComponent(runId)}`
      );

      renderTrainingPage(data);
      syncSelectedRun(runId);

      if (openModal) {
        await showRunDetails(runId);
      }
    } catch (err) {
      console.error('Failed to load training run:', err);
    }
  };

  const closeModal = () => {
    setDetailRunId('');
    setDetailMetrics(null);
    setDetailCheckpoints([]);
  };

  useEffect(() => {
    async function initTrainingPage() {
      try {
        const runsData = await fetchJson('/api/training/runs');
        const runs = runsData.runs || [];

        setAllTrainingRuns(runs);

        const latestData = await fetchJson('/api/training/latest');
        renderTrainingPage(latestData);
        syncSelectedRun(latestData.run_id);
      } catch (err) {
        console.error('Failed to initialize training page:', err);
        setLoadError(true);
      }
    }

    initTrainingPage();
  }, []);

  useEffect(() => {
    if (!currentTrainingData) return undefined;

    const frameId = requestAnimationFrame(() => {
      renderCharts(currentTrainingData);
    });

    return () => cancelAnimationFrame(frameId);
  }, [currentTrainingData]);

  useEffect(() => {
    const handleResize = () => {
      if (currentTrainingData) {
        renderCharts(currentTrainingData);
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [currentTrainingData]);

  const detailConfig = detailMetrics?.config || {};
  const detailSummary = detailMetrics?.summary || {};
  const evalSummary = detailMetrics?.eval_summary || {};
  const hardSummary = detailMetrics?.eval_hard_summary || {};

  return (
    <div className="training-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">RL Training Dashboard</div>
          <div className="mk-page-subtitle">
            PPO Algorithm Training for Drone Navigation
          </div>
        </div>

        <div className="mk-training-run-selector">
  <label htmlFor="training-run-select">Training Run</label>

  <select
    id="training-run-select"
    className="mk-run-select"
    value={selectedRunId}
    onChange={(event) => {
      const selectedRun = event.target.value;
      if (selectedRun) {
        loadTrainingRun(selectedRun, false);
      }
    }}
  >
    {!allTrainingRuns.length && (
      <option value="">
        {loadError ? 'No runs found' : 'Loading runs...'}
      </option>
    )}

    {allTrainingRuns.map((run) => (
      <option key={run.run_id} value={run.run_id}>
        {`${run.run_id} | Reward ${formatNumber(
          run.mean_reward,
          2
        )} | Success ${formatPercent(run.success_rate)}`}
      </option>
    ))}
  </select>
</div>

        <div className="mk-training-config">
          <div className="mk-config-header">
            <div>
              Training Configuration -{' '}
              <span id="cfg-run-id" style={{ color: '#00aaff' }}>
                {currentTrainingData?.run_id || 'Loading...'}
              </span>
            </div>

            
          </div>

          <div className="mk-config-grid">
            <div className="mk-config-item">
              <div className="mk-config-label">Algorithm</div>
              <div className="mk-config-value" id="cfg-algorithm">
                {setDisplayValue(config.algorithm)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Environment Preset</div>
              <div className="mk-config-value" id="cfg-environment">
                {setDisplayValue(config.environment_preset)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Episode Range</div>
              <div className="mk-config-value" id="cfg-episode-range">
                {setDisplayValue(config.episode_range)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Current Episode</div>
              <div className="mk-config-value" id="cfg-current-episode">
                {setDisplayValue(config.current_episode)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Learning Rate</div>
              <div className="mk-config-value" id="cfg-learning-rate">
                {setDisplayValue(config.learning_rate)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Gamma</div>
              <div className="mk-config-value" id="cfg-gamma">
                {setDisplayValue(config.gamma)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Clip Ratio</div>
              <div className="mk-config-value" id="cfg-clip-ratio">
                {setDisplayValue(config.clip_ratio)}
              </div>
            </div>

            <div className="mk-config-item">
              <div className="mk-config-label">Batch Size</div>
              <div className="mk-config-value" id="cfg-batch-size">
                {setDisplayValue(config.batch_size)}
              </div>
            </div>
          </div>
        </div>

        <div className="mk-reward-chart">
          <div className="mk-chart-header">Reward Curve vs Episodes</div>
          <div className="mk-chart-container">
            <canvas ref={rewardChartRef} id="reward-chart" className="mk-training-canvas" />
          </div>
        </div>

        <div className="mk-metrics-cards">
          <div className="mk-metric-card">
            <div className="mk-metric-card-title">Mean Reward</div>
            <div className="mk-metric-card-value high" id="metric-mean-reward">
              {formatNumber(summary.mean_reward, 2)}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-card-title">Success Rate</div>
            <div className="mk-metric-card-value high" id="metric-success-rate">
              {formatPercent(summary.success_rate)}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-card-title">Collision Count</div>
            <div className="mk-metric-card-value low" id="metric-collision-count">
              {setDisplayValue(summary.collision_count)}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-card-title">Avg Episode Length</div>
            <div className="mk-metric-card-value medium" id="metric-avg-length">
              {`${summary.avg_episode_length ?? '-'} steps`}
            </div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-card-title">Convergence Status</div>
            <div
              className="mk-metric-card-value medium"
              id="metric-convergence-status"
            >
              {setDisplayValue(summary.convergence_status)}
            </div>
          </div>
        </div>

        <div className="mk-additional-charts">
          <div className="mk-chart-section">
            <div className="mk-chart-section-title">Episode Length Trend</div>
            <div className="mk-small-chart">
              <canvas
                ref={episodeLengthChartRef}
                id="episode-length-chart"
                className="mk-training-canvas"
              />
            </div>
          </div>

          <div className="mk-chart-section">
            <div className="mk-chart-section-title">
              Success Rate / Collision Count
            </div>
            <div className="mk-small-chart">
              <canvas
                ref={successCollisionChartRef}
                id="success-collision-chart"
                className="mk-training-canvas"
              />
            </div>
          </div>
        </div>

        <div className="mk-training-runs">
          <div className="mk-runs-header">Training Runs</div>

          <table className="mk-runs-table">
            <thead>
              <tr>
                <th>Run ID</th>
                <th>Episodes</th>
                <th>Mean Reward</th>
                <th>Success Rate</th>
                <th>Collisions</th>
                <th>Avg Length</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody id="training-runs-body">
              {loadError && (
                <tr>
                  <td colSpan="7" style={{ color: '#ff4444' }}>
                    Failed to load training data. Please check backend API and JSON files.
                  </td>
                </tr>
              )}

              {!loadError && !allTrainingRuns.length && (
                <tr>
                  <td colSpan="7">Loading training runs...</td>
                </tr>
              )}

              {!loadError &&
                allTrainingRuns.map((run) => (
                  <tr
                    key={run.run_id}
                    data-run-id={run.run_id}
                    className={selectedRunId === run.run_id ? 'active-row' : ''}
                    onClick={() => loadTrainingRun(run.run_id, true)}
                  >
                    <td>{run.run_id}</td>
                    <td>{run.current_episode ?? '-'}</td>
                    <td>{formatNumber(run.mean_reward, 2)}</td>
                    <td>{formatPercent(run.success_rate)}</td>
                    <td>{run.collision_count ?? '-'}</td>
                    <td>{`${run.avg_episode_length ?? '-'} steps`}</td>
                    <td>{run.convergence_status ?? '-'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className={`mk-modal ${detailRunId ? 'active' : ''}`} id="detail-modal">
          <div className="mk-modal-content">
            <div className="mk-modal-header">
              <div className="mk-modal-title">
                Training Details - <span id="modal-model-name">{detailRunId}</span>
              </div>
              <button className="mk-modal-close" type="button" onClick={closeModal}>
                ×
              </button>
            </div>

            <div className="mk-modal-body" id="modal-body">
              {detailMetrics && (
                <>
                  <p>
                    <strong>Run ID:</strong> {detailMetrics.run_id}
                  </p>
                  <p>
                    <strong>Model Version:</strong> {detailMetrics.model_version}
                  </p>
                  <p>
                    <strong>Algorithm:</strong> {detailConfig.algorithm}
                  </p>
                  <p>
                    <strong>Environment:</strong> {detailConfig.environment_preset}
                  </p>
                  <p>
                    <strong>Episode Range:</strong> {detailConfig.episode_range}
                  </p>
                  <p>
                    <strong>Mean Reward:</strong>{' '}
                    {formatNumber(detailSummary.mean_reward, 2)}
                  </p>
                  <p>
                    <strong>Training Success Rate:</strong>{' '}
                    {formatPercent(detailSummary.success_rate)}
                  </p>
                  <p>
                    <strong>Collision Count:</strong> {detailSummary.collision_count}
                  </p>
                  <p>
                    <strong>Normal Eval Success Rate:</strong>{' '}
                    {formatPercent(evalSummary.success_rate)}
                  </p>
                  <p>
                    <strong>Hard Eval Success Rate:</strong>{' '}
                    {formatPercent(hardSummary.success_rate)}
                  </p>

                  <h3 style={{ marginTop: '18px', color: '#00aaff' }}>
                    Saved Checkpoints
                  </h3>

                  <table className="mk-checkpoint-table">
                    <thead>
                      <tr>
                        <th>Episode</th>
                        <th>Reward Mean</th>
                        <th>Success Rate</th>
                        <th>Checkpoint Path</th>
                      </tr>
                    </thead>

                    <tbody>
                      {detailCheckpoints.length ? (
                        detailCheckpoints.map((cp, index) => (
                          <tr key={`${cp.checkpoint_path || cp.episode}-${index}`}>
                            <td>{cp.episode ?? '-'}</td>
                            <td>{formatNumber(cp.reward_mean, 2)}</td>
                            <td>{formatPercent(cp.success_rate)}</td>
                            <td>{cp.checkpoint_path ?? '-'}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4">No checkpoint data found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Training;