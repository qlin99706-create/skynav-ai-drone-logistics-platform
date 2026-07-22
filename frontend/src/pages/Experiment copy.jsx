import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/experiment.css';

// Scenario Data Normalization
// Convert raw scenario JSON data into a consistent frontend format.
function normalizeScenario(item, index) {
  return {
    id: index + 1,
    scenarioId: item.scenario_id || 'UNKNOWN',
    mapCode: item.map_code || 'N/A',
    split: (item.split || 'Unknown').toLowerCase(),
    splitLabel: item.split || 'Unknown',
    mapType: item.map_type || 'N/A',
    mapName: item.map_name || 'N/A',
    description: item.description || 'No description available.',
    difficulty: item.difficulty || 'N/A',
    obstacleDensity: item.obstacle_density || 'N/A',
    windLevel: item.wind_level || 'N/A',
    goalMode: item.goal_mode || 'N/A',
    routeType: item.route_type || 'N/A',
    episodes: item.episodes || 0,
    status: (item.status || 'Unknown').toLowerCase(),
    statusLabel: item.status || 'Unknown',
    mapVersion: item.map_version || 'N/A',
    configVersion: item.config_version || 'N/A',
    seed: item.seed ?? 'N/A',
    mapImage: item.map_image || '',
    startPosition: item.start_position || {},
  };
}

// Scenario Style Helpers
// Return CSS class names for scenario split and status labels.
function getSplitClass(split) {
  if (split === 'train') return 'split-train';
  if (split === 'validation') return 'split-validation';
  if (split === 'test') return 'split-test';
  if (split === 'robustness') return 'split-robustness';
  return 'split-train';
}

function getStatusClass(status) {
  if (status === 'ready') return 'status-ready';
  if (status === 'active') return 'status-active';
  if (status === 'review') return 'status-review';
  return 'status-ready';
}

// Map Image Path Helper
// Convert stored map image paths into valid frontend image URLs.
function getMapImageSrc(mapImage) {
  if (!mapImage) {
    return '';
  }

  if (
    mapImage.startsWith('/') ||
    mapImage.startsWith('http://') ||
    mapImage.startsWith('https://') ||
    mapImage.startsWith('data:')
  ) {
    return mapImage;
  }

  return `/${mapImage.replace(/^\.?\//, '')}`;
}

// Experiment Component
// Main interface for browsing simulation scenarios,
// filtering scenario records, and launching selected maps.
function Experiment() {
  const navigate = useNavigate();

  const [scenarios, setScenarios] = useState([]);
  const [summary, setSummary] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [splitFilter, setSplitFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [paginationMessage, setPaginationMessage] = useState('Loading scenarios...');
  const [selectedScenarioIds, setSelectedScenarioIds] = useState([]);
  const [detailScenario, setDetailScenario] = useState(null);
  const [previewScenario, setPreviewScenario] = useState(null);

// Scenario Filtering
// Filter scenarios by search keyword and dataset split.
// The filtered result is displayed in the scenario table.
  const filteredScenarios = useMemo(() => {
    const normalizedSearchTerm = searchTerm.toLowerCase().trim();

    return scenarios.filter((scenario) => {
      const searchText = [
        scenario.scenarioId,
        scenario.mapCode,
        scenario.mapName,
        scenario.mapType,
        scenario.routeType,
        scenario.splitLabel,
        scenario.goalMode,
        scenario.difficulty,
        scenario.obstacleDensity,
        scenario.windLevel,
      ]
        .join(' ')
        .toLowerCase();

      const searchMatch = searchText.includes(normalizedSearchTerm);
      const splitMatch = splitFilter === 'all' || scenario.split === splitFilter;

      return searchMatch && splitMatch;
    });
  }, [scenarios, searchTerm, splitFilter]);

// Scenario Dataset Loading
// Load scenario metadata from the backend API and prepare it for display.
  useEffect(() => {
    async function loadScenarioDataset() {
      try {
        const res = await fetch('/api/scenarios');
        const data = await res.json();

        const normalizedScenarios = (data.scenarios || []).map(normalizeScenario);

        setScenarios(normalizedScenarios);
        setSummary(data.summary || {});
        setPaginationMessage(
          `Showing ${normalizedScenarios.length} of ${normalizedScenarios.length} scenarios`
        );

        console.log('Woo scenarios loaded:', data);
      } catch (error) {
        console.error('Failed to load Woo scenarios:', error);
        setPaginationMessage('Failed to load scenarios from /api/scenarios');
      } finally {
        setLoading(false);
      }
    }

    loadScenarioDataset();
  }, []);

// Pagination Status Update
// Update the scenario count message when filters or loaded data change.
  useEffect(() => {
    if (!loading) {
      setPaginationMessage(
        `Showing ${filteredScenarios.length} of ${scenarios.length} scenarios`
      );
    }
  }, [filteredScenarios.length, scenarios.length, loading]);

// Scenario Summary Values
// Prepare total, train, validation, test, and robustness counts for summary cards
  const total = summary.total_scenarios ?? scenarios.length;
  const train =
    summary.train ?? scenarios.filter((scenario) => scenario.split === 'train').length;
  const validation =
    summary.validation ??
    scenarios.filter((scenario) => scenario.split === 'validation').length;
  const test =
    summary.test ?? scenarios.filter((scenario) => scenario.split === 'test').length;
  const robustness =
    summary.robustness ??
    scenarios.filter((scenario) => scenario.split === 'robustness').length;

  const isAllSelected =
    filteredScenarios.length > 0 &&
    filteredScenarios.every((scenario) => selectedScenarioIds.includes(scenario.id));

// Scenario Selection Helpers
// Manage scenario lookup, table filtering, and row checkbox selection.
  const getScenarioById = (id) => {
    return scenarios.find((scenario) => scenario.id === id);
  };

  const searchScenarios = () => {
    setPaginationMessage(
      `Showing ${filteredScenarios.length} of ${scenarios.length} scenarios`
    );
  };

  const filterBySplit = (value) => {
    setSplitFilter(value);
  };

  const toggleSelectAll = (checked) => {
    const filteredIds = filteredScenarios.map((scenario) => scenario.id);

    if (checked) {
      setSelectedScenarioIds((currentIds) => {
        return Array.from(new Set([...currentIds, ...filteredIds]));
      });
    } else {
      setSelectedScenarioIds((currentIds) => {
        return currentIds.filter((id) => !filteredIds.includes(id));
      });
    }
  };

  const toggleRowCheckbox = (id) => {
    setSelectedScenarioIds((currentIds) => {
      if (currentIds.includes(id)) {
        return currentIds.filter((currentId) => currentId !== id);
      }

      return [...currentIds, id];
    });
  };

// Open Scenario Handler
// Start the selected scenario from the backend and navigate to the Dashboard.
  const openScenario = async (id) => {
    const scenario = getScenarioById(id);
    if (!scenario) return;

    try {
      const res = await fetch('/api/simulation/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          map_code: scenario.mapCode,
        }),
      });

      if (!res.ok) {
        throw new Error(`Simulation start failed: ${res.status}`);
      }

      const data = await res.json();
      console.log('Simulation started from Experiment Manager:', data);

      if (window.parent && window.parent !== window) {
  window.parent.postMessage(
    {
      type: 'SKYNAV_OPEN_DASHBOARD',
      map_code: scenario.mapCode,
    },
    '*'
  );
} else {
  navigate(
    `/dashboard?map_code=${encodeURIComponent(
      scenario.mapCode
    )}&auto_start=1&v=${Date.now()}`
  );
}
    } catch (error) {
      console.error('Failed to open scenario:', error);
      alert('Failed to open scenario. Please check backend.');
    }
  };

// Scenario Detail and Preview Controls
// Open or close the scenario detail and preview modal windows.
  const viewScenarioDetails = (id) => {
    const scenario = getScenarioById(id);
    if (!scenario) return;

    setDetailScenario(scenario);
  };

  const handlePreviewScenario = (id) => {
    const scenario = getScenarioById(id);
    if (!scenario) return;

    setPreviewScenario(scenario);
  };

  const closeModal = () => {
    setDetailScenario(null);
    setPreviewScenario(null);
  };

// Detail Modal Data
// Prepare selected scenario information for the details modal.
  const detailItems = detailScenario
    ? [
        ['Scenario ID', detailScenario.scenarioId],
        ['Map Code', detailScenario.mapCode],
        ['Map Name', detailScenario.mapName],
        ['Split', detailScenario.splitLabel],
        ['Map Type', detailScenario.mapType],
        ['Difficulty', detailScenario.difficulty],
        ['Obstacle Density', detailScenario.obstacleDensity],
        ['Wind Level', detailScenario.windLevel],
        ['Goal Mode', detailScenario.goalMode],
        ['Route Type', detailScenario.routeType],
        ['Episodes', detailScenario.episodes],
        ['Seed', String(detailScenario.seed)],
        ['Description', detailScenario.description],
        ['Map Image', detailScenario.mapImage],
      ]
    : [];

// Experiment Page Layout
// Render scenario summary cards, search filters, scenario table,
// pagination information, and scenario detail/preview modals.
  return (
    <div className="experiment-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">Simulation Scenario Dataset</div>
          <div className="mk-page-subtitle">
            Predefined AirSim scenarios for training, validation, testing, and
            robustness analysis
          </div>
          <div className="mk-page-note">
            Each scenario template can generate multiple episodes by varying start
            points, destination points, wind conditions, and obstacle configurations.
          </div>
        </div>

        <div className="mk-summary-strip">
          <div className="mk-summary-grid">
            <div className="mk-summary-card">
              <div className="mk-summary-label">Total Scenarios</div>
              <div className="mk-summary-value">
                {loading ? 'Loading...' : total}
              </div>
            </div>

            <div className="mk-summary-card">
              <div className="mk-summary-label">Train</div>
              <div className="mk-summary-value">
                {loading ? 'Loading...' : train}
              </div>
            </div>

            <div className="mk-summary-card">
              <div className="mk-summary-label">Validation</div>
              <div className="mk-summary-value">
                {loading ? 'Loading...' : validation}
              </div>
            </div>

            <div className="mk-summary-card">
              <div className="mk-summary-label">Test</div>
              <div className="mk-summary-value">
                {loading ? 'Loading...' : test}
              </div>
            </div>

            <div className="mk-summary-card">
              <div className="mk-summary-label">Robustness</div>
              <div className="mk-summary-value">
                {loading ? 'Loading...' : robustness}
              </div>
            </div>
          </div>
        </div>

        <div className="mk-search-container">
          <input
            type="text"
            className="mk-search-input"
            placeholder="Search scenario ID, map type, route type, or split..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />

          <select
            className="mk-filter-select"
            value={splitFilter}
            onChange={(event) => filterBySplit(event.target.value)}
          >
            <option value="all">All Splits</option>
            <option value="train">Train</option>
            <option value="validation">Validation</option>
            <option value="test">Test</option>
            <option value="robustness">Robustness</option>
          </select>

          <button className="mk-search-btn" type="button" onClick={searchScenarios}>
            Search
          </button>
        </div>

        <div className="mk-data-table">
          <div className="mk-table-header">
            <div>
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={(event) => toggleSelectAll(event.target.checked)}
              />
            </div>
            <div>Scenario ID</div>
            <div>Split</div>
            <div>Map Type</div>
            <div>Obstacle Density</div>
            <div>Wind Level</div>
            <div>Goal Mode</div>
            <div>Route Type</div>
            <div>Episodes</div>
            <div>Status</div>
            <div>Actions</div>
          </div>

          <div>
            {filteredScenarios.length === 0 ? (
              <div className="mk-table-row">
                <div></div>
                <div>No scenarios found</div>
                <div></div>
                <div></div>
                <div></div>
                <div></div>
                <div></div>
                <div></div>
                <div></div>
                <div></div>
                <div></div>
              </div>
            ) : (
              filteredScenarios.map((scenario) => {
                const splitClass = getSplitClass(scenario.split);
                const statusClass = getStatusClass(scenario.status);
                const checked = selectedScenarioIds.includes(scenario.id);

                return (
                  <div
                    key={scenario.id}
                    className="mk-table-row"
                    data-id={scenario.id}
                    data-split={scenario.split}
                    onClick={() => viewScenarioDetails(scenario.id)}
                  >
                    <div>
                      <div
                        className={`mk-table-checkbox ${checked ? 'checked' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleRowCheckbox(scenario.id);
                        }}
                      ></div>
                    </div>

                    <div>
                      {scenario.scenarioId}
                      <br />
                      <span style={{ color: '#888', fontSize: '10px' }}>
                        {scenario.mapCode} · {scenario.mapName}
                      </span>
                    </div>

                    <div>
                      <span className={`mk-split-pill ${splitClass}`}>
                        {scenario.splitLabel}
                      </span>
                    </div>

                    <div>{scenario.mapType}</div>
                    <div>{scenario.obstacleDensity}</div>
                    <div>{scenario.windLevel}</div>
                    <div>{scenario.goalMode}</div>
                    <div>{scenario.routeType}</div>
                    <div>{scenario.episodes} generated episodes</div>

                    <div>
                      <span className={`mk-status-pill ${statusClass}`}>
                        {scenario.statusLabel}
                      </span>
                    </div>

                    <div className="mk-table-actions">
                      <button
                        className="mk-table-action-btn"
                        type="button"
                        style={{ borderColor: '#00aaff', color: '#00aaff' }}
                        onClick={(event) => {
                          event.stopPropagation();
                          openScenario(scenario.id);
                        }}
                      >
                        Open
                      </button>

                      <button
                        className="mk-table-action-btn"
                        type="button"
                        style={{ borderColor: '#ffcc00', color: '#ffcc00' }}
                        onClick={(event) => {
                          event.stopPropagation();
                          handlePreviewScenario(scenario.id);
                        }}
                      >
                        Preview
                      </button>

                      <button
                        className="mk-table-action-btn"
                        type="button"
                        style={{ borderColor: '#00ff00', color: '#00ff00' }}
                        onClick={(event) => {
                          event.stopPropagation();
                          viewScenarioDetails(scenario.id);
                        }}
                      >
                        Details
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="mk-pagination-info">{paginationMessage}</div>

        <div className="mk-pagination-controls">
          <button className="mk-pagination-btn active" type="button" disabled>
            Page 1
          </button>
        </div>
      </div>

      {detailScenario && (
        <div className="mk-modal-overlay" onClick={closeModal}>
          <div className="mk-modal" onClick={(event) => event.stopPropagation()}>
            <div className="mk-modal-header">
              <div className="mk-modal-title">
                Scenario Details · {detailScenario.scenarioId}
              </div>
              <button
                className="mk-modal-close"
                type="button"
                onClick={closeModal}
              >
                ×
              </button>
            </div>

            <div className="mk-modal-body">
              <div className="mk-detail-grid">
                {detailItems.map(([label, value]) => (
                  <div className="mk-detail-card" key={label}>
                    <div className="mk-detail-label">{label}</div>
                    <div className="mk-detail-value">{value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {previewScenario && (
        <div className="mk-modal-overlay" onClick={closeModal}>
          <div className="mk-modal" onClick={(event) => event.stopPropagation()}>
            <div className="mk-modal-header">
              <div className="mk-modal-title">
                Scenario Preview · {previewScenario.scenarioId}
              </div>
              <button
                className="mk-modal-close"
                type="button"
                onClick={closeModal}
              >
                ×
              </button>
            </div>

            <div className="mk-modal-body">
              <div className="mk-preview-layout">
                <div className="mk-real-map-preview">
                  <img
                    src={getMapImageSrc(previewScenario.mapImage)}
                    alt={`${previewScenario.scenarioId} map preview`}
                  />
                </div>

                <div className="mk-preview-info">
                  <div className="mk-preview-card">
                    <h4>Scenario Description</h4>
                    <p>{previewScenario.description}</p>
                  </div>

                  <div className="mk-preview-card">
                    <h4>Intended Use</h4>
                    <p>
                      {previewScenario.mapName} is used for{' '}
                      {previewScenario.splitLabel.toLowerCase()} episodes in the{' '}
                      {previewScenario.mapType} AirSim map.
                    </p>
                  </div>

                  <div className="mk-preview-card">
                    <h4>Generated Episode Logic</h4>
                    <ul>
                      <li>Map code: {previewScenario.mapCode}</li>
                      <li>Difficulty: {previewScenario.difficulty}</li>
                      <li>Obstacle density: {previewScenario.obstacleDensity}</li>
                      <li>Wind level: {previewScenario.windLevel}</li>
                      <li>Goal mode: {previewScenario.goalMode}</li>
                      <li>Route type: {previewScenario.routeType}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Experiment;