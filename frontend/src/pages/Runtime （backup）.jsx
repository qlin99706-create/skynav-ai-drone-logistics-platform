import { useEffect, useState } from 'react';
import '../styles/runtime.css';

function normalizeAlert(alert, index) {
  return {
    id: index + 1,
    alertId: alert.alert_id || 'ALT-' + String(index + 1).padStart(3, '0'),
    episodeId: alert.episode_id || '--',
    timeStep: alert.timestep ?? '--',
    alertType: alert.alert_type || '--',
    severity: String(alert.severity || 'Low').toLowerCase(),
    trigger: alert.trigger_condition || '--',
    status: String(alert.status || 'Active').toLowerCase(),
    actionTaken: alert.action_taken || '--',
    inspectAvailable: alert.inspect_available ?? true,
    replayAvailable: alert.replay_available ?? false,
  };
}

function formatBound(boundsData, key) {
  const bound = boundsData?.bounds?.[key];

  if (!bound) {
    return '--';
  }

  return bound.min + ' to ' + bound.max + ' ' + (bound.unit || '');
}

function SeverityText({ severity }) {
  const severityMap = {
    critical: {
      className: 'mk-severity-critical',
      text: 'Critical',
    },
    high: {
      className: 'mk-severity-high',
      text: 'High',
    },
    medium: {
      className: 'mk-severity-medium',
      text: 'Medium',
    },
    low: {
      className: 'mk-severity-low',
      text: 'Low',
    },
  };

  const item = severityMap[severity];

  if (!item) {
    return severity;
  }

  return <span className={item.className}>{item.text}</span>;
}

function StatusText({ status }) {
  const statusMap = {
    active: {
      className: 'mk-status-active',
      text: 'Active',
    },
    resolved: {
      className: 'mk-status-resolved',
      text: 'Resolved',
    },
    reviewed: {
      className: 'mk-status-ignored',
      text: 'Reviewed',
    },
  };

  const item = statusMap[status];

  if (!item) {
    return status;
  }

  return <span className={item.className}>{item.text}</span>;
}

function Runtime() {
  const [alertData, setAlertData] = useState([]);
  const [displayAlerts, setDisplayAlerts] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectAllChecked, setSelectAllChecked] = useState(false);
  const [paginationInfo, setPaginationInfo] = useState('Showing 1-10 of 45 alerts');
  const [activePage, setActivePage] = useState('1');

  const [detailAlert, setDetailAlert] = useState(null);
  const [rawAction, setRawAction] = useState({});
  const [filteredAction, setFilteredAction] = useState({});
  const [actionBounds, setActionBounds] = useState({});

  const loadRuntimeAlerts = async () => {
    try {
      const res = await fetch('/api/runtime/alerts');

      if (!res.ok) {
        throw new Error('runtime alerts API unavailable');
      }

      const data = await res.json();
      const alerts = Array.isArray(data.alerts) ? data.alerts : [];

      const normalizedAlerts = alerts.map(normalizeAlert);

      setAlertData(normalizedAlerts);
      setDisplayAlerts(normalizedAlerts);
      setSelectedIds([]);
      setSelectAllChecked(false);

      if (normalizedAlerts.length === 0) {
        setPaginationInfo('Showing 0 of 0 alerts');
      } else {
        setPaginationInfo(
          'Showing 1-' +
            normalizedAlerts.length +
            ' of ' +
            normalizedAlerts.length +
            ' alerts'
        );
      }

      console.log('Runtime alerts loaded:', normalizedAlerts);
    } catch (error) {
      console.warn('Failed to load runtime alerts:', error);
    }
  };

  useEffect(() => {
    loadRuntimeAlerts();

    const timer = setInterval(() => {
      loadRuntimeAlerts();
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const toggleSelectAll = () => {
    const nextChecked = !selectAllChecked;

    setSelectAllChecked(nextChecked);

    if (nextChecked) {
      setSelectedIds(displayAlerts.map((alertItem) => alertItem.id));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleRowCheckbox = (id) => {
    setSelectedIds((currentIds) => {
      if (currentIds.includes(id)) {
        return currentIds.filter((itemId) => itemId !== id);
      }

      return [...currentIds, id];
    });
  };

  const searchAlerts = () => {
    const searchTerm = searchInput.toLowerCase();

    if (searchTerm === '') {
      setDisplayAlerts(alertData);
      return;
    }

    const filteredAlerts = alertData.filter((alert) => {
      return (
        alert.episodeId.toLowerCase().includes(searchTerm) ||
        alert.alertType.toLowerCase().includes(searchTerm) ||
        alert.severity.toLowerCase().includes(searchTerm) ||
        alert.status.toLowerCase().includes(searchTerm)
      );
    });

    setDisplayAlerts(filteredAlerts);
  };

  const viewDetails = async (id) => {
    const alert = alertData.find((item) => item.id === id);

    if (!alert) return;

    let nextRawAction = {};
    let nextFilteredAction = {};
    let nextActionBounds = {};

    try {
      const [rawRes, filteredRes, boundsRes] = await Promise.all([
        fetch('/api/action/raw'),
        fetch('/api/action/filtered'),
        fetch('/api/action/bounds'),
      ]);

      nextRawAction = rawRes.ok ? await rawRes.json() : {};
      nextFilteredAction = filteredRes.ok ? await filteredRes.json() : {};
      nextActionBounds = boundsRes.ok ? await boundsRes.json() : {};
    } catch (error) {
      console.warn('Failed to load action details:', error);
    }

    setDetailAlert(alert);
    setRawAction(nextRawAction);
    setFilteredAction(nextFilteredAction);
    setActionBounds(nextActionBounds);
  };

  const replayAlert = (id) => {
    const alertItem = alertData.find((item) => item.id === id);

    if (alertItem) {
      window.alert(`Replaying alert: ${alertItem.episodeId} - ${alertItem.alertType}`);
    }
  };

  const markReviewed = (id) => {
    const alertItem = alertData.find((item) => item.id === id);

    if (alertItem) {
      const nextAlertData = alertData.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            status: 'reviewed',
          };
        }

        return item;
      });

      setAlertData(nextAlertData);
      setDisplayAlerts(nextAlertData);

      window.alert(
        `Alert marked as reviewed: ${alertItem.episodeId} - ${alertItem.alertType}`
      );
    }
  };

  const closeModal = () => {
    setDetailAlert(null);
    setRawAction({});
    setFilteredAction({});
    setActionBounds({});
  };

  const handlePaginationClick = (pageText) => {
    setActivePage(pageText);
    window.alert(`Switch to page ${pageText}`);
  };

  return (
    <div className="runtime-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">Runtime Safety &amp; Alert Monitor</div>
          <div className="mk-page-subtitle">
            Real-time monitoring of navigation safety and risk alerts
          </div>
        </div>

        <div className="mk-search-container">
          <input
            type="text"
            className="mk-search-input"
            id="search-input"
            placeholder="Search by episode ID, alert type or severity..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />

          <button className="mk-search-btn" type="button" onClick={searchAlerts}>
            Search
          </button>
        </div>

        <div className="mk-data-table" id="runtime-alert-table">
          <div className="mk-table-header">
            <div>
              <input
                type="checkbox"
                id="select-all"
                checked={selectAllChecked}
                onChange={toggleSelectAll}
              />
            </div>
            <div>Episode ID</div>
            <div>Time Step</div>
            <div>Alert Type</div>
            <div>Severity</div>
            <div>Trigger Condition</div>
            <div>Status</div>
            <div>Actions</div>
          </div>

          {displayAlerts.length === 0 ? (
            <div className="mk-table-row" style={{ gridTemplateColumns: '1fr' }}>
              <div style={{ color: '#aaa', padding: '10px' }}>
                No active runtime alerts. Start the simulation or trigger a risk
                condition to generate alerts.
              </div>
            </div>
          ) : (
            displayAlerts.map((alertItem) => (
              <div
                className="mk-table-row"
                data-id={alertItem.id}
                key={alertItem.id}
                onClick={() => viewDetails(alertItem.id)}
              >
                <div>
                  <div
                    className={
                      selectedIds.includes(alertItem.id)
                        ? 'mk-table-checkbox checked'
                        : 'mk-table-checkbox'
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleRowCheckbox(alertItem.id);
                    }}
                  />
                </div>

                <div>{alertItem.episodeId}</div>
                <div>{alertItem.timeStep}</div>
                <div>{alertItem.alertType}</div>
                <div>
                  <SeverityText severity={alertItem.severity} />
                </div>
                <div>{alertItem.trigger}</div>
                <div>
                  <StatusText status={alertItem.status} />
                </div>

                <div className="mk-table-actions">
                  <button
                    className="mk-table-action-btn view"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      viewDetails(alertItem.id);
                    }}
                  >
                    Inspect
                  </button>

                  <button
                    className="mk-table-action-btn resolve"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      replayAlert(alertItem.id);
                    }}
                  >
                    Replay
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mk-pagination">
          <div className="mk-pagination-info">{paginationInfo}</div>

          <div className="mk-pagination-controls">
            <button className="mk-pagination-btn" type="button" disabled>
              Previous
            </button>

            {['1', '2', '3', '4', '5'].map((page) => (
              <button
                className={
                  activePage === page
                    ? 'mk-pagination-btn active'
                    : 'mk-pagination-btn'
                }
                type="button"
                key={page}
                onClick={() => handlePaginationClick(page)}
              >
                {page}
              </button>
            ))}

            <button
              className={
                activePage === 'Next'
                  ? 'mk-pagination-btn active'
                  : 'mk-pagination-btn'
              }
              type="button"
              onClick={() => handlePaginationClick('Next')}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <div
        className={detailAlert ? 'mk-modal active' : 'mk-modal'}
        id="detail-modal"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeModal();
          }
        }}
      >
        <div className="mk-modal-content">
          <div className="mk-modal-header">
            <div className="mk-modal-title">
              Alert Details -{' '}
              <span id="modal-episode-id">{detailAlert?.episodeId || ''}</span>
            </div>

            <button className="mk-modal-close" type="button" onClick={closeModal}>
              ×
            </button>
          </div>

          <div className="mk-modal-body" id="modal-body">
            {detailAlert && (
              <>
                <p>
                  <strong>Episode ID:</strong> {detailAlert.episodeId}
                </p>
                <p>
                  <strong>Time Step:</strong> {detailAlert.timeStep}
                </p>
                <p>
                  <strong>Alert Type:</strong> {detailAlert.alertType}
                </p>
                <p>
                  <strong>Severity:</strong>{' '}
                  <SeverityText severity={detailAlert.severity} />
                </p>
                <p>
                  <strong>Trigger Condition:</strong> {detailAlert.trigger}
                </p>
                <p>
                  <strong>Status:</strong>{' '}
                  <StatusText status={detailAlert.status} />
                </p>
                <p>
                  <strong>Action Taken:</strong> {detailAlert.actionTaken}
                </p>

                <hr style={{ border: '1px solid #333', margin: '14px 0' }} />

                <p>
                  <strong>Raw PPO Action:</strong>
                </p>
                <p>Thrust: {rawAction.thrust ?? '--'}</p>
                <p>Roll Command: {rawAction.roll_command ?? '--'}</p>
                <p>Pitch Command: {rawAction.pitch_command ?? '--'}</p>
                <p>Yaw Command: {rawAction.yaw_command ?? '--'}</p>

                <p>
                  <strong>Filtered Action:</strong>
                </p>
                <p>Intervention: {filteredAction.intervention ?? '--'}</p>
                <p>
                  Intervention Type: {filteredAction.intervention_type ?? '--'}
                </p>
                <p>Trigger Reason: {filteredAction.trigger_reason ?? '--'}</p>

                <p>
                  <strong>Action Bounds:</strong>
                </p>
                <p>Thrust: {formatBound(actionBounds, 'thrust')}</p>
                <p>Roll: {formatBound(actionBounds, 'roll_command')}</p>
                <p>Pitch: {formatBound(actionBounds, 'pitch_command')}</p>
                <p>Yaw: {formatBound(actionBounds, 'yaw_command')}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Runtime;