import { useEffect, useMemo, useState } from 'react';
import '../styles/runtime.css';

const RUN_DISPLAY_NAME = 'Current Benchmark';

function formatRunLabel(runId) {
  return runId ? RUN_DISPLAY_NAME : '--';
}

function normalizeAlert(item, index, runId) {
  const position = item.position || {};

  return {
    id: item.failure_id || `ALT-${runId}-${index + 1}`,
    runId,
    alertId: item.failure_id || `ALT-${String(index + 1).padStart(3, '0')}`,
    episode: item.episode ?? '--',
    model: item.model || '--',
    map: item.map || item.scenario_id || '--',
    scenarioId: item.scenario_id || '--',
    timestep: item.timestep ?? '--',
    alertType: item.failure_type || '--',
    finalDistance: item.final_distance_to_goal,
    position: {
      x: position.x ?? '--',
      y: position.y ?? '--',
      z: position.z ?? '--',
    },
  };
}

function formatDistance(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return '--';
  }

  return `${numericValue.toFixed(2)} m`;
}

function AlertTypeText({ type }) {
  const normalizedType = String(type || '').toLowerCase();

  const classMap = {
    collision: 'mk-alert-collision',
    oob: 'mk-alert-oob',
    timeout: 'mk-alert-timeout',
  };

  return (
    <span className={classMap[normalizedType] || 'mk-alert-default'}>
      {type || '--'}
    </span>
  );
}


function matchesAlert(alert, keyword) {
  if (!keyword) {
    return true;
  }

  const searchText = [
    alert.runId,
    alert.alertId,
    alert.model,
    alert.map,
    alert.scenarioId,
    alert.episode,
    alert.timestep,
    alert.alertType,
  ]
    .join(' ')
    .toLowerCase();

  return searchText.includes(keyword.toLowerCase());
}
function Runtime() {
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState('');


  const [alerts, setAlerts] = useState([]);

const [searchInput, setSearchInput] = useState('');
const [appliedSearch, setAppliedSearch] = useState('');

const [isSearching, setIsSearching] = useState(false);
const [searchMessage, setSearchMessage] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [detailAlert, setDetailAlert] = useState(null);

  const loadRuns = async () => {
    try {
      setLoading(true);
      setLoadError('');

      const response = await fetch('/api/evaluation/runs', {
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error(`Unable to load runs: ${response.status}`);
      }

      const data = await response.json();

      const runIds = Array.isArray(data.runs)
        ? data.runs
            .map((item) =>
              typeof item === 'string' ? item : item?.run_id
            )
            .filter(Boolean)
        : [];

      setRuns(runIds);

      const defaultRunId =
        data.default_run_id && runIds.includes(data.default_run_id)
          ? data.default_run_id
          : runIds[0] || '';

      setSelectedRunId(defaultRunId);

      if (!defaultRunId) {
        setAlerts([]);
        setLoading(false);
      }
    } catch (error) {
      console.error('Failed to load runs:', error);

      setLoadError(error.message || 'Unable to load benchmark runs.');
      setRuns([]);
      setSelectedRunId('');
      setAlerts([]);
      setLoading(false);
    }
  };

  const loadAlerts = async (runId) => {
    if (!runId) {
      setAlerts([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setLoadError('');

      const response = await fetch(
        `/api/evaluation/runs/${encodeURIComponent(runId)}/failure-cases`,
        {
          cache: 'no-store',
        }
      );

      if (!response.ok) {
        throw new Error(`Unable to load alerts: ${response.status}`);
      }

      const data = await response.json();

      const rawAlerts = Array.isArray(data.failure_cases)
        ? data.failure_cases
        : [];

      const normalizedAlerts = rawAlerts.map((item, index) =>
        normalizeAlert(item, index, runId)
      );

      setAlerts(normalizedAlerts);
    } catch (error) {
      console.error('Failed to load alerts:', error);

      setLoadError(error.message || 'Unable to load safety alerts.');
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRuns();
  }, []);

  useEffect(() => {
    if (!selectedRunId) {
      return;
    }

    setSearchInput('');
setAppliedSearch('');
setSearchMessage('');
setIsSearching(false);
loadAlerts(selectedRunId);
  }, [selectedRunId]);

  const visibleAlerts = useMemo(() => {
    const keyword = appliedSearch.trim().toLowerCase();

    if (!keyword) {
      return alerts;
    }

    return alerts.filter((alert) => matchesAlert(alert, keyword));
  }, [alerts, appliedSearch]);

  const summary = useMemo(() => {
    return {
      total: alerts.length,
      collisions: alerts.filter(
        (item) => String(item.alertType).toLowerCase() === 'collision'
      ).length,
      oob: alerts.filter(
        (item) => String(item.alertType).toLowerCase() === 'oob'
      ).length,
      timeouts: alerts.filter(
        (item) => String(item.alertType).toLowerCase() === 'timeout'
      ).length,
    };
  }, [alerts]);

  const searchAlerts = () => {
  if (isSearching) {
    return;
  }

  const keyword = searchInput.trim().toLowerCase();

  setIsSearching(true);
  setSearchMessage('Searching alerts...');

  window.setTimeout(() => {
    const matchedCount = alerts.filter((alert) =>
      matchesAlert(alert, keyword)
    ).length;

    setAppliedSearch(keyword);

    if (keyword) {
      setSearchMessage(
        `Search complete · ${matchedCount} ${
          matchedCount === 1 ? 'alert' : 'alerts'
        } found`
      );
    } else {
      setSearchMessage(`Search cleared · ${alerts.length} alerts shown`);
    }

    setIsSearching(false);
  }, 700);
};

  const viewDetails = (id) => {
    const selectedAlert = alerts.find((item) => item.id === id);

    if (selectedAlert) {
      setDetailAlert(selectedAlert);
    }
  };

  const closeModal = () => {
    setDetailAlert(null);
  };

  return (
    <div className="runtime-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">
            Runtime Safety &amp; Alert Monitor
          </div>

          
        </div>

        <div className="mk-report-summary-grid">
          <div className="mk-report-summary-card">
            <div className="mk-report-summary-label">Safety Alerts</div>
            <div className="mk-report-summary-value">
              {loading ? '...' : summary.total}
            </div>
          </div>

          <div className="mk-report-summary-card">
            <div className="mk-report-summary-label">Collisions</div>
            <div className="mk-report-summary-value mk-alert-collision">
              {loading ? '...' : summary.collisions}
            </div>
          </div>

          <div className="mk-report-summary-card">
            <div className="mk-report-summary-label">Out of Bounds</div>
            <div className="mk-report-summary-value mk-alert-oob">
              {loading ? '...' : summary.oob}
            </div>
          </div>

          <div className="mk-report-summary-card">
            <div className="mk-report-summary-label">Timeouts</div>
            <div className="mk-report-summary-value mk-alert-timeout">
              {loading ? '...' : summary.timeouts}
            </div>
          </div>
        </div>

        <div className="mk-search-container">
          <select
            className="mk-run-select"
            value={selectedRunId}
            onChange={(event) => setSelectedRunId(event.target.value)}
          >
            {runs.length === 0 ? (
              <option value="">No runs available</option>
            ) : (
              runs.map((runId) => (
  <option key={runId} value={runId}>
    {formatRunLabel(runId)}
  </option>
))
            )}
          </select>

          <input
            type="text"
            className="mk-search-input"
            placeholder="Search model, map, episode, alert type, or run ID..."
            value={searchInput}
            onChange={(event) => {
  setSearchInput(event.target.value);
  setSearchMessage('');
}}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                searchAlerts();
              }
            }}
          />

          <button
  className="mk-search-btn"
  type="button"
  onClick={searchAlerts}
  disabled={isSearching}
>
  {isSearching ? 'Searching...' : 'Search'}
</button>
                </div>

        {searchMessage && (
          <div
            className={
              isSearching
                ? 'mk-search-feedback mk-search-feedback-loading'
                : 'mk-search-feedback'
            }
            role="status"
            aria-live="polite"
          >
            {isSearching && <span className="mk-search-spinner" />}
            {searchMessage}
          </div>
        )}

        <div className="mk-data-table">
          <div className="mk-table-header">
            <div>Run ID</div>
            <div>Episode</div>
            <div>Time Step</div>
            <div>Model</div>
            <div>Map</div>
            <div>Alert Type</div>
            <div>Final Distance</div>
            <div>Actions</div>
          </div>

          {loading ? (
            <div
              className="mk-table-row"
              style={{ gridTemplateColumns: '1fr' }}
            >
              <div className="mk-empty-message">
                Loading safety alerts...
              </div>
            </div>
          ) : loadError ? (
            <div
              className="mk-table-row"
              style={{ gridTemplateColumns: '1fr' }}
            >
              <div className="mk-error-message">{loadError}</div>
            </div>
          ) : visibleAlerts.length === 0 ? (
            <div
              className="mk-table-row"
              style={{ gridTemplateColumns: '1fr' }}
            >
              <div className="mk-empty-message">
                No safety alerts match this search.
              </div>
            </div>
          ) : (
            visibleAlerts.map((alert) => (
              <div
                className="mk-table-row"
                key={alert.id}
                onClick={() => viewDetails(alert.id)}
              >
                <div>{formatRunLabel(alert.runId)}</div>
                <div>{alert.episode}</div>
                <div>{alert.timestep}</div>
                <div>{alert.model}</div>
                <div>{alert.map}</div>

                <div>
                  <AlertTypeText type={alert.alertType} />
                </div>

                <div>{formatDistance(alert.finalDistance)}</div>

                <div className="mk-table-actions">
                  <button
                    className="mk-table-action-btn view"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      viewDetails(alert.id);
                    }}
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mk-pagination">
          <div className="mk-pagination-info">
            Showing {visibleAlerts.length} of {alerts.length} safety alerts
for {formatRunLabel(selectedRunId)}.
          </div>
        </div>
      </div>

      <div
        className={detailAlert ? 'mk-modal active' : 'mk-modal'}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeModal();
          }
        }}
      >
        <div className="mk-modal-content">
          <div className="mk-modal-header">
            <div className="mk-modal-title">Safety Alert Details</div>

            <button
              className="mk-modal-close"
              type="button"
              onClick={closeModal}
            >
              ×
            </button>
          </div>

          <div className="mk-modal-body">
            {detailAlert && (
              <>
                <p>
                  <strong>Run:</strong> {formatRunLabel(detailAlert.runId)}
                </p>

                <p>
                  <strong>Alert ID:</strong> {detailAlert.alertId}
                </p>

                <p>
                  <strong>Model:</strong> {detailAlert.model}
                </p>

                <p>
                  <strong>Map:</strong> {detailAlert.map}
                </p>

                <p>
                  <strong>Scenario ID:</strong> {detailAlert.scenarioId}
                </p>

                <p>
                  <strong>Episode:</strong> {detailAlert.episode}
                </p>

                <p>
                  <strong>Time Step:</strong> {detailAlert.timestep}
                </p>

                <p>
                  <strong>Alert Type:</strong>{' '}
                  <AlertTypeText type={detailAlert.alertType} />
                </p>

                <p>
                  <strong>Final Distance to Goal:</strong>{' '}
                  {formatDistance(detailAlert.finalDistance)}
                </p>

                <p>
                  <strong>Position:</strong>{' '}
                  x={detailAlert.position.x}, y={detailAlert.position.y},
                  z={detailAlert.position.z}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Runtime;