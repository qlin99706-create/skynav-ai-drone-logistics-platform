import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/companyPortal.css';


// Company Portal Data Setup
// Define named delivery locations and their map coordinates.
// These coordinates are used to render pickup and destination points on the delivery map.
const namedLocations = {
  'warehouse a': { x: 70, y: 255 },
  'sector 7g': { x: 440, y: 88 },
  'hub west': { x: 95, y: 215 },
  'north plaza': { x: 420, y: 60 },
  'warehouse b': { x: 85, y: 265 },
  'central mall': { x: 405, y: 118 },
  'research lab': { x: 120, y: 230 },
  'city hospital': { x: 390, y: 95 },
  'tech park': { x: 180, y: 220 },
  'south station': { x: 360, y: 230 },
};


// Map Obstacle Configuration
// Define obstacle positions displayed on the live delivery map.
// These visual elements support the route and safety monitoring interface.
const scenarioObstacles = {
  static: [
    { x: 145, y: 155, w: 36, h: 36, cls: 'obs-static' },
    { x: 240, y: 185, w: 30, h: 50, cls: 'obs-static' },
    { x: 330, y: 85, w: 34, h: 30, cls: 'obs-static' },
  ],
};

// Initial Mission Records
// Provide the initial delivery mission records shown in the company portal table.
// These records allow the dashboard to display existing mission status before new submissions.
const initialMissions = [
  {
    missionId: 'M-2041',
    droneId: 'Drone-Alpha',
    pickup: 'Warehouse A',
    destination: 'Sector 7G',
    status: 'En Route',
    eta: '4 min',
    recipientStatus: 'Pending',
  },
  {
    missionId: 'M-2042',
    droneId: 'Drone-Beta',
    pickup: 'Hub West',
    destination: 'North Plaza',
    status: 'Delayed',
    eta: '8 min',
    recipientStatus: 'Not Confirmed',
  },
  {
    missionId: 'M-2043',
    droneId: 'Drone-Gamma',
    pickup: 'Warehouse B',
    destination: 'Central Mall',
    status: 'Delivered',
    eta: '--',
    recipientStatus: 'Received',
  },
];

// Route Calculation Utilities
// Utility functions for formatting time, generating SVG path strings,
// interpolating route points, and calculating delivery distance.
function getNowTime() {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function pointToPathString(points) {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

function interpolatePoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function buildRoute(start, goal) {
  return [
    { x: start.x, y: start.y },
    { x: start.x + 80, y: start.y - 35 },
    { x: start.x + 145, y: start.y - 57 },
    { x: start.x + 185, y: start.y - 79 },
    { x: start.x + 230, y: start.y - 105 },
    { x: goal.x - 60, y: goal.y + 30 },
    { x: goal.x, y: goal.y },
  ];
}

function buildActualPathPoints(routePoints, progress) {
  const segments = routePoints.length - 1;
  const total = progress * segments;
  const fullSegs = Math.floor(total);
  const partial = total - fullSegs;
  const actualPoints = [routePoints[0]];

  for (let i = 0; i < fullSegs; i += 1) {
    actualPoints.push(routePoints[i + 1]);
  }

  if (fullSegs < segments) {
    actualPoints.push(interpolatePoint(routePoints[fullSegs], routePoints[fullSegs + 1], partial));
  }

  return actualPoints;
}

function distanceKm(start, goal, progress) {
  const totalDist = Math.sqrt((goal.x - start.x) ** 2 + (goal.y - start.y) ** 2);
  return ((totalDist * (1 - progress)) / 100).toFixed(1);
}

// Location and Status Helpers
// Helper functions for resolving location coordinates and assigning visual status styles.
// These functions keep the mission table and map rendering logic organized.
function getLocationPoint(name, fallbackType = 'start') {
  const key = name.trim().toLowerCase();

  if (namedLocations[key]) {
    return namedLocations[key];
  }

  return fallbackType === 'start'
    ? { x: 60 + Math.floor(Math.random() * 120), y: 190 + Math.floor(Math.random() * 90) }
    : { x: 320 + Math.floor(Math.random() * 130), y: 50 + Math.floor(Math.random() * 120) };
}

function getStatusPillClass(status) {
  if (status === 'En Route') return 'status-pill pill-enroute';
  if (status === 'Delivered') return 'status-pill pill-delivered';
  if (status === 'Delayed') return 'status-pill pill-delayed';
  return 'status-pill pill-pending';
}

function getRecipientPillClass(status) {
  if (status === 'Received') return 'status-pill pill-delivered';
  return 'status-pill pill-pending';
}

// Company Portal Component
// Main company-side interface for creating delivery missions,
// monitoring live delivery progress, and reviewing recipient confirmation status.
function CompanyPortal() {
  const navigate = useNavigate();
  const activeAnimation = useRef(null);

  const [missionCounter, setMissionCounter] = useState(2044);
  const [missions, setMissions] = useState(initialMissions);
  const [missionSearchInput, setMissionSearchInput] = useState('');
  const [missionStatusFilter, setMissionStatusFilter] = useState('All');

  const [form, setForm] = useState({
    pickupPoint: '',
    dropoffPoint: '',
    recipientInput: '',
    phoneNumber: '',
    parcelType: 'Fragile Item',
    packageWeight: '',
    priorityLevel: 'Normal',
    deliveryWindow: '',
  });

  const [errors, setErrors] = useState({
    pickupError: false,
    dropoffError: false,
    recipientError: false,
    phoneError: false,
    weightError: false,
  });

  const [plannedPath, setPlannedPath] = useState('M 70 255 L 170 195 L 260 182 L 340 138 L 440 88');
  const [actualPath, setActualPath] = useState('M 70 255 L 150 220 L 215 198 L 255 176 L 300 150 L 380 118');

  const [startMarker, setStartMarker] = useState({
    x: 62,
    y: 248,
    labelX: 94,
    labelY: 258,
    label: 'Warehouse A',
  });

  const [goalMarker, setGoalMarker] = useState({
    x: 432,
    y: 82,
    labelX: 458,
    labelY: 82,
    label: 'Sector 7G',
  });

  const [droneMarker, setDroneMarker] = useState({
    x: 62,
    y: 248,
    labelX: 274,
    labelY: 172,
    label: 'Drone-Alpha',
  });

  const [metrics, setMetrics] = useState({
    currentPosition: 'Warehouse A → Sector 7G',
    distanceToGoal: '1.2 km',
    droneSpeed: '12.8 m/s',
    safetyStatus: 'Obstacle Avoiding',
    safetyColor: '#ffaa00',
  });

  const [deliveryStatus, setDeliveryStatus] = useState({
    missionStatus: 'En Route',
    droneHealth: 'Normal',
    batteryLevel: '78%',
    lastUpdate: '12:45 PM',
  });

  const [confirmation, setConfirmation] = useState({
    recipientName: 'Demo Recipient',
    confirmationStatus: 'Pending',
    otpCode: '482913',
    confirmationTime: '--',
    proofStatus: 'Awaiting confirmation',
    signatureStatus: 'Not captured',
  });

  const [progress, setProgress] = useState({
    submitted: { status: 'completed', time: '--' },
    assigned: { status: 'completed', time: '--' },
    transit: { status: 'active', time: '--' },
    arrived: { status: '', time: '--' },
    confirmed: { status: '', time: '--' },
  });

// Mission List Filtering
// Filter delivery missions based on the search keyword and selected mission status.
// The filtered result is used to update the mission table in real time.
  const filteredMissions = useMemo(() => {
    const keyword = missionSearchInput.trim().toLowerCase();

    return missions.filter((mission) => {
      const rowText = [
        mission.missionId,
        mission.droneId,
        mission.pickup,
        mission.destination,
        mission.status,
        mission.eta,
        mission.recipientStatus,
      ]
        .join(' ')
        .toLowerCase();

      const matchKeyword = !keyword || rowText.includes(keyword);
      const matchStatus = missionStatusFilter === 'All' || mission.status === missionStatusFilter;

      return matchKeyword && matchStatus;
    });
  }, [missions, missionSearchInput, missionStatusFilter]);


// User Session Control
// Clear the current user session and return the user to the login page.
  const logout = () => {
  sessionStorage.removeItem('skynav_current_user');
  navigate('/login');
};

  const clearFieldErrors = () => {
    setErrors({
      pickupError: false,
      dropoffError: false,
      recipientError: false,
      phoneError: false,
      weightError: false,
    });
  };

  const showError = (errorId, shouldShow) => {
    setErrors((prev) => ({
      ...prev,
      [errorId]: shouldShow,
    }));
  };

// Form Validation
// Validate delivery mission input fields before submission.
// Required fields include pickup point, drop-off point, recipient name, phone number, and package weight.
  const validateMissionForm = () => {
    clearFieldErrors();

    const pickup = form.pickupPoint.trim();
    const dropoff = form.dropoffPoint.trim();
    const recipient = form.recipientInput.trim();
    const phone = form.phoneNumber.trim();
    const weightValue = String(form.packageWeight).trim();
    const weight = Number(weightValue);

    let isValid = true;

    if (!pickup) {
      showError('pickupError', true);
      isValid = false;
    }

    if (!dropoff) {
      showError('dropoffError', true);
      isValid = false;
    }

    if (!recipient) {
      showError('recipientError', true);
      isValid = false;
    }

    if (!/^\d{8,11}$/.test(phone)) {
      showError('phoneError', true);
      isValid = false;
    }

    if (!weightValue || Number.isNaN(weight) || weight < 0.1 || weight > 5) {
      showError('weightError', true);
      isValid = false;
    }

    return isValid;
  };

// Mission Form Reset
// Clear all mission form inputs and reset validation error states.
  const clearMissionForm = () => {
    setForm({
      pickupPoint: '',
      dropoffPoint: '',
      recipientInput: '',
      phoneNumber: '',
      parcelType: 'Fragile Item',
      packageWeight: '',
      priorityLevel: 'Normal',
      deliveryWindow: '',
    });

    clearFieldErrors();
  };

  const sendSimulatedSMS = (recipientName, phoneNumber, missionId, pickup, destination) => {
    const displayName = recipientName || 'Recipient';
    const displayPhone = phoneNumber ? '+60' + phoneNumber : '+60 demo number';

    alert(
      'SMS sent successfully!\n\n' +
        'Recipient: ' +
        displayName +
        '\n' +
        'Phone: ' +
        displayPhone +
        '\n' +
        'Mission ID: ' +
        missionId +
        '\n' +
        'Route: ' +
        pickup +
        ' → ' +
        destination +
        '\n\n' +
        'Tracking link: https://skynav.demo/track/' +
        missionId
    );
  };

  const setDeliveryProgress = (stage) => {
    const steps = [
      { key: 'submitted' },
      { key: 'assigned' },
      { key: 'transit' },
      { key: 'arrived' },
      { key: 'confirmed' },
    ];

    const stageIndex = steps.findIndex((step) => step.key === stage);
    const now = getNowTime();

    setProgress((prev) => {
      const next = {};

      steps.forEach((step, index) => {
        if (index < stageIndex) {
          next[step.key] = {
            status: 'completed',
            time: prev[step.key]?.time === '--' ? now : prev[step.key]?.time,
          };
        } else if (index === stageIndex) {
          next[step.key] = {
            status: 'active',
            time: now,
          };
        } else {
          next[step.key] = {
            status: '',
            time: '--',
          };
        }
      });

      return next;
    });
  };

  const setMarkerPosition = (markerType, x, y, labelText, labelOffsetX = 18, labelOffsetY = -6) => {
    const markerData = {
      x: x - 8,
      y: y - 8,
      labelX: x + labelOffsetX,
      labelY: y + labelOffsetY,
      label: labelText,
    };

    if (markerType === 'start') {
      setStartMarker(markerData);
    }

    if (markerType === 'goal') {
      setGoalMarker(markerData);
    }

    if (markerType === 'drone') {
      setDroneMarker(markerData);
    }
  };

  const updateMissionPanel = (
    status,
    battery,
    distance,
    speed,
    safety,
    recipientStatus,
    proofStatus,
    confirmationTime
  ) => {
    setDeliveryStatus((prev) => ({
      ...prev,
      missionStatus: status,
      batteryLevel: battery,
      lastUpdate: getNowTime(),
    }));

    setMetrics((prev) => ({
      ...prev,
      distanceToGoal: distance,
      droneSpeed: speed,
      safetyStatus: safety,
      safetyColor: safety === 'Normal' ? '#00ff99' : '#ffaa00',
    }));

    setConfirmation((prev) => ({
      ...prev,
      confirmationStatus: recipientStatus,
      proofStatus,
      confirmationTime,
      signatureStatus:
        recipientStatus === 'Simulated Received' || recipientStatus === 'Received'
          ? 'Captured'
          : 'Not captured',
    }));
  };

  const resetForNewMission = (startName, destinationName, droneName = 'Demo-Drone') => {
    const start = getLocationPoint(startName, 'start');
    const goal = getLocationPoint(destinationName, 'goal');
    const routePoints = buildRoute(start, goal);

    setPlannedPath(
      pointToPathString([
        start,
        { x: start.x + 100, y: start.y - 60 },
        { x: start.x + 190, y: start.y - 73 },
        { x: start.x + 270, y: start.y - 117 },
        goal,
      ])
    );

    setActualPath(`M ${start.x} ${start.y}`);

    setMarkerPosition('start', start.x, start.y, startName || 'Start', 22, 10);
    setMarkerPosition('goal', goal.x, goal.y, destinationName || 'Destination', 18, -6);
    setMarkerPosition('drone', start.x + 185, start.y - 79, droneName, 26, -26);

    setConfirmation((prev) => ({
      ...prev,
      recipientName: form.recipientInput.trim() || 'Demo Recipient',
    }));

    return { start, goal, routePoints };
  };

  const animateMission = (startName, destinationName, droneName = 'Demo-Drone') => {
    if (activeAnimation.current) {
      clearInterval(activeAnimation.current);
      activeAnimation.current = null;
    }

    const { start, goal, routePoints } = resetForNewMission(startName, destinationName, droneName);

    setDeliveryProgress('transit');

    const totalSteps = 80;
    let step = 0;
    let battery = 82;

    updateMissionPanel(
      'In Transit',
      battery + '%',
      distanceKm(start, goal, 0) + ' km',
      '11.8 m/s',
      'Obstacle Avoiding',
      'Pending',
      'Awaiting confirmation',
      '--'
    );

    activeAnimation.current = setInterval(() => {
      step += 1;

      const progressValue = Math.min(step / totalSteps, 1);
      const actualPoints = buildActualPathPoints(routePoints, progressValue);
      const currentPoint = actualPoints[actualPoints.length - 1];

      setActualPath(pointToPathString(actualPoints));
      setMarkerPosition('drone', currentPoint.x, currentPoint.y, droneName, 26, -26);

      const distance = distanceKm(start, goal, progressValue) + ' km';
      const speed = (11.2 + Math.random() * 1.8).toFixed(1) + ' m/s';
      battery = Math.max(64, battery - 0.22);

      setMetrics((prev) => ({
        ...prev,
        currentPosition: `${startName} → ${destinationName} (${Math.round(progressValue * 100)}%)`,
      }));

      updateMissionPanel(
        progressValue < 1 ? 'In Transit' : 'Delivered',
        Math.round(battery) + '%',
        progressValue < 1 ? distance : '0.0 km',
        progressValue < 1 ? speed : '0.0 m/s',
        progressValue < 1 ? 'Obstacle Avoiding' : 'Delivered',
        progressValue < 1 ? 'Pending' : 'Simulated Received',
        progressValue < 1 ? 'Awaiting confirmation' : 'Confirmed',
        progressValue < 1 ? '--' : getNowTime()
      );

      if (progressValue >= 1) {
        setDeliveryProgress('confirmed');
        clearInterval(activeAnimation.current);
        activeAnimation.current = null;
      }
    }, 120);
  };

  const loadMission = (missionId, droneId, pickup, destination, status, eta, recipientStatus) => {
    animateMission(pickup, destination, droneId);
  };

  const startDemoMission = () => {
    if (!validateMissionForm()) {
      return;
    }

    const start = form.pickupPoint.trim();
    const destination = form.dropoffPoint.trim();
    const recipient = form.recipientInput.trim();
    const phone = form.phoneNumber.trim();

    const missionId = 'M-' + missionCounter;
    const nextCounter = missionCounter + 1;
    const droneId = 'Demo-Drone';

    setMissionCounter(nextCounter);

    const newMission = {
      missionId,
      droneId,
      pickup: start,
      destination,
      status: 'En Route',
      eta: '6 min',
      recipientStatus: 'Pending',
    };

    setMissions((prev) => [newMission, ...prev]);

    setMetrics({
      currentPosition: start + ' → ' + destination,
      distanceToGoal: 'Calculating...',
      droneSpeed: 'Preparing...',
      safetyStatus: 'Obstacle Avoiding',
      safetyColor: '#ffaa00',
    });

    setDeliveryStatus({
      missionStatus: 'En Route',
      droneHealth: 'Normal',
      batteryLevel: '82%',
      lastUpdate: getNowTime(),
    });

    setConfirmation({
      recipientName: recipient || 'Demo Recipient',
      confirmationStatus: 'Pending',
      otpCode: String(Math.floor(100000 + Math.random() * 900000)),
      confirmationTime: '--',
      proofStatus: 'Awaiting confirmation',
      signatureStatus: 'Not captured',
    });

    setDeliveryProgress('submitted');

    sendSimulatedSMS(recipient, phone, missionId, start, destination);

    animateMission(start, destination, droneId);
  };

  const resetMissionFilters = () => {
    setMissionSearchInput('');
    setMissionStatusFilter('All');
  };

  const exportMissionTable = () => {
    const header = [
      'Mission ID',
      'Drone ID',
      'Pickup Point',
      'Destination',
      'Current Status',
      'ETA',
      'Recipient Status',
    ];

    const rows = missions.map((mission) => [
      mission.missionId,
      mission.droneId,
      mission.pickup,
      mission.destination,
      mission.status,
      mission.eta,
      mission.recipientStatus,
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'delivery_missions.csv';
    link.click();

    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    JSON.parse(sessionStorage.getItem('skynav_current_user') || '{}');

    resetForNewMission('Warehouse A', 'Sector 7G', 'Drone-Alpha');

    setPlannedPath('M 70 255 L 170 195 L 260 182 L 340 138 L 440 88');
    setActualPath('M 70 255 L 150 220 L 215 198 L 255 176 L 300 150 L 380 118');

    setMetrics({
      currentPosition: 'Warehouse A → Sector 7G',
      distanceToGoal: '1.2 km',
      droneSpeed: '12.8 m/s',
      safetyStatus: 'Obstacle Avoiding',
      safetyColor: '#ffaa00',
    });

    setDeliveryStatus({
      missionStatus: 'En Route',
      droneHealth: 'Normal',
      batteryLevel: '78%',
      lastUpdate: '12:45 PM',
    });

    setDeliveryProgress('transit');

    return () => {
      if (activeAnimation.current) {
        clearInterval(activeAnimation.current);
      }
    };
  }, []);

  return (
    <div className="company-portal-page">
      <div className="cp-container">
        <header className="cp-topbar">
          <div className="cp-top-left">
            <div className="cp-logo">
              <div className="cp-logo-icon">SN</div>
              SkyNav Company Portal
            </div>
          </div>

          <div className="cp-top-right">
            <button
  className="cp-btn"
  type="button"
  onClick={() => navigate('/dashboard')}
>
  Research View
</button>
            <button className="cp-btn" type="button" onClick={logout}>
              Logout
            </button>
          </div>
        </header>

        <main className="cp-main">
          <div className="cp-grid">
            <section className="cp-card">
              <div className="cp-form-title-row">
                <div>
                  <div className="cp-card-title delivery-main-title">Create Delivery Mission</div>
                </div>
                <div className="cp-next-id" id="nextMissionId">
                  Next ID: M-{missionCounter}
                </div>
              </div>

              <div className="cp-create-mission-grid">
                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="pickupPoint">
                    Pickup Point
                  </label>
                  <input
                    className="cp-input"
                    id="pickupPoint"
                    type="text"
                    placeholder="Warehouse A"
                    value={form.pickupPoint}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, pickupPoint: event.target.value }))
                    }
                  />
                  <div className="cp-error" id="pickupError" style={{ display: errors.pickupError ? 'block' : 'none' }}>
                    Pickup point is required.
                  </div>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="dropoffPoint">
                    Drop-off Point
                  </label>
                  <input
                    className="cp-input"
                    id="dropoffPoint"
                    type="text"
                    placeholder="Sector 7G"
                    value={form.dropoffPoint}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, dropoffPoint: event.target.value }))
                    }
                  />
                  <div className="cp-error" id="dropoffError" style={{ display: errors.dropoffError ? 'block' : 'none' }}>
                    Drop-off point is required.
                  </div>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="recipientInput">
                    Recipient Name
                  </label>
                  <input
                    className="cp-input"
                    id="recipientInput"
                    type="text"
                    placeholder="Enter recipient name"
                    value={form.recipientInput}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, recipientInput: event.target.value }))
                    }
                  />
                  <div className="cp-error" id="recipientError" style={{ display: errors.recipientError ? 'block' : 'none' }}>
                    Recipient name is required.
                  </div>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="phoneNumber">
                    Phone No.
                  </label>
                  <div className="cp-phone-wrap">
                    <div className="cp-phone-prefix">+60</div>
                    <input
                      className="cp-input cp-phone-input"
                      id="phoneNumber"
                      type="text"
                      placeholder="123456789"
                      value={form.phoneNumber}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, phoneNumber: event.target.value }))
                      }
                    />
                  </div>
                  <div className="cp-error" id="phoneError" style={{ display: errors.phoneError ? 'block' : 'none' }}>
                    Enter 8 to 11 digits only.
                  </div>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="parcelType">
                    Parcel Type
                  </label>
                  <select
                    className="cp-input cp-select"
                    id="parcelType"
                    value={form.parcelType}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, parcelType: event.target.value }))
                    }
                  >
                    <option value="Document">Document</option>
                    <option value="Small Parcel">Small Parcel</option>
                    <option value="Medical Supply">Medical Supply</option>
                    <option value="Food Package">Food Package</option>
                    <option value="Fragile Item">Fragile Item</option>
                  </select>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="packageWeight">
                    Package Weight (kg)
                  </label>
                  <input
                    className="cp-input"
                    id="packageWeight"
                    type="number"
                    min="0.1"
                    max="5"
                    step="0.1"
                    placeholder="1.2"
                    value={form.packageWeight}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, packageWeight: event.target.value }))
                    }
                  />
                  <div className="cp-error" id="weightError" style={{ display: errors.weightError ? 'block' : 'none' }}>
                    Enter a weight between 0.1 and 5 kg.
                  </div>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="priorityLevel">
                    Priority
                  </label>
                  <select
                    className="cp-input cp-select"
                    id="priorityLevel"
                    value={form.priorityLevel}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, priorityLevel: event.target.value }))
                    }
                  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>

                <div className="cp-field-group">
                  <label className="cp-field-label" htmlFor="deliveryWindow">
                    Delivery Time Window
                  </label>
                  <input
                    className="cp-input"
                    id="deliveryWindow"
                    type="text"
                    placeholder="14:00 - 15:00"
                    value={form.deliveryWindow}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, deliveryWindow: event.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="cp-delivery-actions">
                <button className="cp-btn" type="button" onClick={clearMissionForm}>
                  Clear
                </button>
                <button className="cp-btn primary cp-delivery-btn" type="button" onClick={startDemoMission}>
                  Submit Delivery Mission
                </button>
              </div>

              <div className="cp-table-header">
                <div className="cp-card-title">Delivery Mission Table</div>
                <button className="cp-btn cp-export-btn" type="button" onClick={exportMissionTable}>
                  Export
                </button>
              </div>

              <div className="cp-table-toolbar">
                <input
                  className="cp-input"
                  id="missionSearchInput"
                  type="text"
                  placeholder="Search mission ID, drone, pickup, destination"
                  value={missionSearchInput}
                  onChange={(event) => setMissionSearchInput(event.target.value)}
                />

                <select
                  className="cp-input cp-select"
                  id="missionStatusFilter"
                  value={missionStatusFilter}
                  onChange={(event) => setMissionStatusFilter(event.target.value)}
                >
                  <option value="All">All Status</option>
                  <option value="En Route">En Route</option>
                  <option value="Delayed">Delayed</option>
                  <option value="Delivered">Delivered</option>
                </select>

                <button className="cp-btn" type="button" onClick={resetMissionFilters}>
                  Reset
                </button>
              </div>

              <div className="mission-table-wrap">
                <table id="missionTable">
                  <thead>
                    <tr>
                      <th>Mission ID</th>
                      <th>Drone ID</th>
                      <th>Pickup Point</th>
                      <th>Destination</th>
                      <th>Current Status</th>
                      <th>ETA</th>
                      <th>Recipient Status</th>
                    </tr>
                  </thead>
                  <tbody id="missionTableBody">
                    {filteredMissions.map((mission) => (
                      <tr
                        key={mission.missionId}
                        data-status={mission.status}
                        onClick={() =>
                          loadMission(
                            mission.missionId,
                            mission.droneId,
                            mission.pickup,
                            mission.destination,
                            mission.status,
                            mission.eta,
                            mission.recipientStatus
                          )
                        }
                      >
                        <td>{mission.missionId}</td>
                        <td>{mission.droneId}</td>
                        <td>{mission.pickup}</td>
                        <td>{mission.destination}</td>
                        <td>
                          <span className={getStatusPillClass(mission.status)}>{mission.status}</span>
                        </td>
                        <td>{mission.eta}</td>
                        <td>
                          <span className={getRecipientPillClass(mission.recipientStatus)}>
                            {mission.recipientStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="cp-card">
              <div className="cp-card-title">Live Delivery Trajectory</div>

              <div className="cp-map" style={{ marginTop: '14px' }} id="mapArea">
                <video className="cp-map-video" autoPlay muted loop playsInline>
                  <source src="/assets/videos/t3_demo.mp4" type="video/mp4" />
                  Your browser does not support the video tag.
                </video>

                <div id="obstacleLayer">
                  {scenarioObstacles.static.map((obs, index) => (
                    <div
                      key={index}
                      className={`obstacle ${obs.cls}`}
                      style={{
                        left: `${obs.x}px`,
                        top: `${obs.y}px`,
                        width: `${obs.w}px`,
                        height: `${obs.h}px`,
                      }}
                    />
                  ))}
                </div>

                <svg width="100%" height="100%" style={{ position: 'absolute', top: 0, left: 0 }} id="routeSvg">
                  <path
                    id="plannedPath"
                    d={plannedPath}
                    fill="none"
                    stroke="#666"
                    strokeWidth="3"
                    strokeDasharray="8 6"
                  />
                  <path id="actualPath" d={actualPath} fill="none" stroke="#00aaff" strokeWidth="3" />
                </svg>

                <div
                  className="cp-point cp-start"
                  id="startMarker"
                  style={{ left: `${startMarker.x}px`, top: `${startMarker.y}px` }}
                />
                <div
                  className="cp-map-label"
                  id="startLabel"
                  style={{ left: `${startMarker.labelX}px`, top: `${startMarker.labelY}px` }}
                >
                  {startMarker.label}
                </div>

                <div
                  className="cp-point cp-goal"
                  id="goalMarker"
                  style={{ left: `${goalMarker.x}px`, top: `${goalMarker.y}px` }}
                />
                <div
                  className="cp-map-label"
                  id="goalLabel"
                  style={{ left: `${goalMarker.labelX}px`, top: `${goalMarker.labelY}px`, display: 'none' }}
                >
                  {goalMarker.label}
                </div>

                <div
                  className="cp-point cp-drone"
                  id="droneMarker"
                  style={{ left: `${droneMarker.x}px`, top: `${droneMarker.y}px` }}
                />
                <div
                  className="cp-map-label"
                  id="droneLabel"
                  style={{ left: `${droneMarker.labelX}px`, top: `${droneMarker.labelY}px` }}
                >
                  {droneMarker.label}
                </div>
              </div>

              <div className="cp-metrics">
                <div className="cp-metric-box">
                  <div className="cp-metric-label">Current Position</div>
                  <div className="cp-metric-value" id="currentPosition">
                    {metrics.currentPosition}
                  </div>
                </div>
                <div className="cp-metric-box">
                  <div className="cp-metric-label">Distance to Destination</div>
                  <div className="cp-metric-value" id="distanceToGoal">
                    {metrics.distanceToGoal}
                  </div>
                </div>
                <div className="cp-metric-box">
                  <div className="cp-metric-label">Speed</div>
                  <div className="cp-metric-value" id="droneSpeed">
                    {metrics.droneSpeed}
                  </div>
                </div>
                <div className="cp-metric-box">
                  <div className="cp-metric-label">Safety Status</div>
                  <div className="cp-metric-value" id="safetyStatus" style={{ color: metrics.safetyColor }}>
                    {metrics.safetyStatus}
                  </div>
                </div>
              </div>

              <div className="cp-progress-block">
                <div className="cp-card-title">Delivery Progress</div>

                <div className="cp-progress-steps">
                  <div className={`cp-progress-step ${progress.submitted.status}`} id="progressTask">
                    <div className="cp-progress-dot" />
                    <div className="cp-progress-title">Task Submitted</div>
                    <div className="cp-progress-time" id="progressTaskTime">
                      {progress.submitted.time}
                    </div>
                  </div>

                  <div className={`cp-progress-step ${progress.assigned.status}`} id="progressDrone">
                    <div className="cp-progress-dot" />
                    <div className="cp-progress-title">Drone Assigned</div>
                    <div className="cp-progress-time" id="progressDroneTime">
                      {progress.assigned.time}
                    </div>
                  </div>

                  <div className={`cp-progress-step ${progress.transit.status}`} id="progressTransit">
                    <div className="cp-progress-dot" />
                    <div className="cp-progress-title">In Transit</div>
                    <div className="cp-progress-time" id="progressTransitTime">
                      {progress.transit.time}
                    </div>
                  </div>

                  <div className={`cp-progress-step ${progress.arrived.status}`} id="progressArrived">
                    <div className="cp-progress-dot" />
                    <div className="cp-progress-title">Arrived</div>
                    <div className="cp-progress-time" id="progressArrivedTime">
                      {progress.arrived.time}
                    </div>
                  </div>

                  <div className={`cp-progress-step ${progress.confirmed.status}`} id="progressConfirmed">
                    <div className="cp-progress-dot" />
                    <div className="cp-progress-title">Recipient Confirmed</div>
                    <div className="cp-progress-time" id="progressConfirmedTime">
                      {progress.confirmed.time}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="cp-card">
              <div className="cp-card-title">Delivery Status</div>

              <div className="cp-status-grid" style={{ marginTop: '14px' }}>
                <div className="cp-mini-card">
                  <div className="cp-mini-label">Mission Status</div>
                  <div className="cp-mini-value" id="missionStatus">
                    {deliveryStatus.missionStatus}
                  </div>
                </div>
                <div className="cp-mini-card">
                  <div className="cp-mini-label">Drone Health</div>
                  <div className="cp-mini-value" id="droneHealth">
                    {deliveryStatus.droneHealth}
                  </div>
                </div>
                <div className="cp-mini-card">
                  <div className="cp-mini-label">Battery</div>
                  <div className="cp-mini-value" id="batteryLevel">
                    {deliveryStatus.batteryLevel}
                  </div>
                </div>
                <div className="cp-mini-card">
                  <div className="cp-mini-label">Last Update</div>
                  <div className="cp-mini-value" id="lastUpdate">
                    {deliveryStatus.lastUpdate}
                  </div>
                </div>
              </div>
            </section>

            <section className="cp-card">
              <div className="cp-card-title">Recipient Confirmation</div>

              <div className="cp-confirmation-grid">
                <div className="cp-confirmation-box">
                  <div className="cp-confirmation-label">Recipient Name</div>
                  <div className="cp-confirmation-value" id="recipientName">
                    {confirmation.recipientName}
                  </div>
                </div>

                <div className="cp-confirmation-box">
                  <div className="cp-confirmation-label">Confirmation Status</div>
                  <div className="cp-confirmation-value" id="confirmationStatus">
                    {confirmation.confirmationStatus}
                  </div>
                </div>

                <div className="cp-confirmation-box">
                  <div className="cp-confirmation-label">OTP Code</div>
                  <div className="cp-confirmation-value" id="otpCode">
                    {confirmation.otpCode}
                  </div>
                </div>

                <div className="cp-confirmation-box">
                  <div className="cp-confirmation-label">Confirmation Time</div>
                  <div className="cp-confirmation-value" id="confirmationTime">
                    {confirmation.confirmationTime}
                  </div>
                </div>

                <div className="cp-confirmation-box cp-confirmation-wide">
                  <div className="cp-confirmation-label">Proof Status</div>
                  <div className="cp-confirmation-value" id="proofStatus">
                    {confirmation.proofStatus}
                  </div>
                </div>

                <div className="cp-confirmation-box cp-confirmation-wide">
                  <div className="cp-confirmation-label">Signature</div>
                  <div className="cp-confirmation-value" id="signatureStatus">
                    {confirmation.signatureStatus}
                  </div>
                </div>

                <div className="cp-proof-placeholder">Photo proof / signature placeholder</div>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

export default CompanyPortal;