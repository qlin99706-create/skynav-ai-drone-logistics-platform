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

const RECORDED_DEMO_ROUTE = {
  pickup: 'Warehouse A',
  dropoff: 'Sector 7G',
  videoSrc: '/assets/videos/t2_demo.mp4',
};


const DEMO_PICKUP_POINTS = [
  RECORDED_DEMO_ROUTE.pickup,
];

const DEMO_DROPOFF_POINTS = [
  RECORDED_DEMO_ROUTE.dropoff,
];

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
const initialMissions = [];

// Route Calculation Utilities
// Utility functions for formatting time, generating SVG path strings,
// interpolating route points, and calculating delivery distance.
function getNowTime() {
  const now = new Date();

  return now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function parseDeliveryWindow(value) {
  const match = String(value || '')
    .trim()
    .match(
      /^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)$/
    );

  if (!match) {
    return null;
  }

  const startMinutes =
    Number(match[1]) * 60 + Number(match[2]);

  const endMinutes =
    Number(match[3]) * 60 + Number(match[4]);

  if (endMinutes <= startMinutes) {
    return null;
  }

  return {
    startMinutes,
    endMinutes,
  };
}

function formatMinutesToTime(totalMinutes) {
  const normalizedMinutes =
    ((totalMinutes % 1440) + 1440) % 1440;

  const hours = Math.floor(normalizedMinutes / 60);
  const minutes = normalizedMinutes % 60;

  return (
    String(hours).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0')
  );
}

function buildDemoProgressTimes(deliveryWindow) {
  const range = parseDeliveryWindow(deliveryWindow);

  if (!range) {
    return null;
  }

  const duration =
    range.endMinutes - range.startMinutes;

  const getTimeAtProgress = (ratio) => {
    const minutes =
      range.startMinutes +
      Math.round(duration * ratio);

    return formatMinutesToTime(minutes);
  };

  return {
    submitted: getTimeAtProgress(0),
    assigned: getTimeAtProgress(0.1),
    transit: getTimeAtProgress(0.25),
    arrived: getTimeAtProgress(0.85),
    confirmed: getTimeAtProgress(0.95),
  };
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
function getLocationPoint(name) {
  const key = String(name || '').trim().toLowerCase();

  return namedLocations[key] || null;
}

function getStatusPillClass(status) {
  if (status === 'En Route') return 'status-pill pill-enroute';
  if (status === 'Delivered') return 'status-pill pill-delivered';
  if (status === 'Delayed') return 'status-pill pill-delayed';
  return 'status-pill pill-pending';
}

function getRecipientPillClass(status) {
  if (status === 'Received' || status === 'Confirmed') {
    return 'status-pill pill-delivered';
  }

  return 'status-pill pill-pending';
}

// Company Portal Component
// Main company-side interface for creating delivery missions,
// monitoring live delivery progress, and reviewing recipient confirmation status.
function CompanyPortal() {
  const navigate = useNavigate();

const activeAnimation = useRef(null);
const videoRef = useRef(null);

const [isMissionActive, setIsMissionActive] = useState(false);
const [videoDuration, setVideoDuration] = useState(9.6);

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
  currentPosition: '--',
  distanceToGoal: '--',
  droneSpeed: '0.0 m/s',
  safetyStatus: 'Standby',
  safetyColor: '#aaaaaa',
});

  const [deliveryStatus, setDeliveryStatus] = useState({
  missionStatus: 'Idle',
  droneHealth: 'Normal',
  batteryLevel: '--',
  lastUpdate: '--',
});

  const [confirmation, setConfirmation] = useState({
  recipientName: '--',
  confirmationStatus: '--',
  otpCode: '--',
  confirmationTime: '--',
  proofStatus: '--',
  signatureStatus: '--',
});

  const [progress, setProgress] = useState({
  submitted: { status: '', time: '--' },
  assigned: { status: '', time: '--' },
  transit: { status: '', time: '--' },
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

    if (!DEMO_PICKUP_POINTS.includes(pickup)) {
  showError('pickupError', true);
  isValid = false;
}

    if (!DEMO_DROPOFF_POINTS.includes(dropoff)) {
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

const startRecordedReplay = () => {
  const video = videoRef.current;

  if (!video) {
    console.error('Backup replay video element is not available.');
    return;
  }

  // Stop any previous playback and restart from the beginning.
  video.pause();
  video.currentTime = 0;

  setIsMissionActive(true);

  const playPromise = video.play();

  if (playPromise !== undefined) {
    playPromise.catch((error) => {
      console.error('Unable to play backup replay video:', error);
      setIsMissionActive(false);
    });
  }
};

const stopRecordedReplay = () => {
  const video = videoRef.current;

  if (video) {
    video.pause();
    video.currentTime = 0;
  }

  setIsMissionActive(false);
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

  const setDeliveryProgress = (
  stage,
  stageTime,
  markCurrentAsCompleted = false
) => {
  const steps = [
    { key: 'submitted' },
    { key: 'assigned' },
    { key: 'transit' },
    { key: 'arrived' },
    { key: 'confirmed' },
  ];

  const stageIndex = steps.findIndex(
    (step) => step.key === stage
  );

  if (stageIndex === -1) {
    console.error(
      'Unknown delivery progress stage:',
      stage
    );

    return;
  }

  const displayTime = stageTime || '--';

  setProgress((prev) => {
    const next = {};

    steps.forEach((step, index) => {
      const previousTime =
        prev[step.key]?.time || '--';

      if (
        index < stageIndex ||
        (
          markCurrentAsCompleted &&
          index === stageIndex
        )
      ) {
        next[step.key] = {
          status: 'completed',

          // Keep the previously assigned simulated time.
          time:
            previousTime !== '--'
              ? previousTime
              : displayTime,
        };
      } else if (index === stageIndex) {
        next[step.key] = {
          status: 'active',
          time: displayTime,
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
  safetyColor:
    safety === 'Normal' || safety === 'Delivered'
      ? '#00ff99'
      : '#ffaa00',
}));

    setConfirmation((prev) => ({
      ...prev,
      confirmationStatus: recipientStatus,
      proofStatus,
      confirmationTime,
      signatureStatus:
  recipientStatus === 'Confirmed' ||
  recipientStatus === 'Received' ||
  recipientStatus === 'Simulated Received'
    ? 'Captured'
    : 'Not captured',
    }));
  };

  const resetForNewMission = (startName, destinationName, droneName = 'Demo-Drone') => {
  const start = getLocationPoint(startName);
  const goal = getLocationPoint(destinationName);

  if (!start || !goal) {
    console.error('Undefined delivery location selected:', {
      startName,
      destinationName,
    });

    return null;
  }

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

    

    return { start, goal, routePoints };
  };

  const animateMission = (
  missionId,
  startName,
  destinationName,
  droneName = 'Demo-Drone',
  demoProgressTimes
) => {
  if (activeAnimation.current) {
    clearInterval(activeAnimation.current);
    activeAnimation.current = null;
  }

  // Only the recorded fixed route is supported.
  const isRecordedRoute =
    startName === RECORDED_DEMO_ROUTE.pickup &&
    destinationName === RECORDED_DEMO_ROUTE.dropoff;

  if (!isRecordedRoute) {
    console.error(
      'The backup replay only supports:',
      `${RECORDED_DEMO_ROUTE.pickup} → ${RECORDED_DEMO_ROUTE.dropoff}`
    );

    return;
  }

  const missionData = resetForNewMission(
    startName,
    destinationName,
    droneName
  );

  if (!missionData) {
    return;
  }

  const { start, goal, routePoints } = missionData;

  // Start the recorded video only after a mission begins.
  startRecordedReplay();

  /*
   * When a mission starts or is replayed, reset the matching
   * mission row to the in-progress state.
   */
  setMissions((prevMissions) =>
    prevMissions.map((mission) =>
      mission.missionId === missionId
        ? {
            ...mission,
            status: 'En Route',
            recipientStatus: 'Pending',
          }
        : mission
    )
  );

  let assignedMarked = false;
let transitMarked = false;
let arrivedMarked = false;

const intervalMs = 120;

const totalSteps = Math.max(
  1,
  Math.ceil((videoDuration * 1000) / intervalMs)
);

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

    if (
  !assignedMarked &&
  progressValue >= 0.05
) {
  setDeliveryProgress(
    'assigned',
    demoProgressTimes.assigned
  );

  assignedMarked = true;
}

if (
  !transitMarked &&
  progressValue >= 0.15
) {
  setDeliveryProgress(
    'transit',
    demoProgressTimes.transit
  );

  transitMarked = true;
}

if (
  !arrivedMarked &&
  progressValue >= 0.9
) {
  setDeliveryProgress(
    'arrived',
    demoProgressTimes.arrived
  );

  arrivedMarked = true;
}

    const actualPoints = buildActualPathPoints(
      routePoints,
      progressValue
    );

    const currentPoint = actualPoints[actualPoints.length - 1];

    setActualPath(pointToPathString(actualPoints));

    setMarkerPosition(
      'drone',
      currentPoint.x,
      currentPoint.y,
      droneName,
      26,
      -26
    );

    const distance =
      distanceKm(start, goal, progressValue) + ' km';

    const speed =
      (11.2 + Math.random() * 1.8).toFixed(1) + ' m/s';

    battery = Math.max(64, battery - 0.22);

    setMetrics((prev) => ({
      ...prev,
      currentPosition:
        `${startName} → ${destinationName} ` +
        `(${Math.round(progressValue * 100)}%)`,
    }));

    updateMissionPanel(
      progressValue < 1 ? 'In Transit' : 'Delivered',
      Math.round(battery) + '%',
      progressValue < 1 ? distance : '0.0 km',
      progressValue < 1 ? speed : '0.0 m/s',
      progressValue < 1 ? 'Obstacle Avoiding' : 'Delivered',

      // Recipient confirmation status
      progressValue < 1 ? 'Pending' : 'Confirmed',

      // Proof status
      progressValue < 1
        ? 'Awaiting confirmation'
        : 'Confirmed',

      // Simulated confirmation time
progressValue < 1
  ? '--'
  : demoProgressTimes.confirmed
    );

    if (progressValue >= 1) {
      setDeliveryProgress(
  'confirmed',
  demoProgressTimes.confirmed,
  true
);

      /*
       * This is the key fix:
       * update the corresponding record inside the mission table.
       */
      setMissions((prevMissions) =>
        prevMissions.map((mission) =>
          mission.missionId === missionId
            ? {
                ...mission,
                status: 'Delivered',
                eta: '--',
                recipientStatus: 'Confirmed',
              }
            : mission
        )
      );

      stopRecordedReplay();

      clearInterval(activeAnimation.current);
      activeAnimation.current = null;
    }
  }, intervalMs);
};

 
  

  const startDemoMission = () => {
  if (isMissionActive) {
    alert('A delivery mission is already in progress.');
    return;
  }

  if (!validateMissionForm()) {
  return;
}

const selectedDeliveryWindow =
  form.deliveryWindow.trim();

if (!parseDeliveryWindow(selectedDeliveryWindow)) {
  alert(
    'Please enter a valid delivery time window, for example: 15:00 - 16:00.'
  );
  return;
}

const demoProgressTimes =
  buildDemoProgressTimes(
    selectedDeliveryWindow
  );

if (!demoProgressTimes) {
  alert(
    'Unable to generate demo progress times.'
  );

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

    setDeliveryProgress(
  'submitted',
  demoProgressTimes.submitted
);

    
    sendSimulatedSMS(
  recipient,
  phone,
  missionId,
  start,
  destination
);

animateMission(
  missionId,
  start,
  destination,
  droneId,
  demoProgressTimes
);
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
  JSON.parse(
    sessionStorage.getItem('skynav_current_user') || '{}'
  );

  const video = videoRef.current;

  if (video) {
    video.pause();
    video.currentTime = 0;
  }

  return () => {
    if (activeAnimation.current) {
      clearInterval(activeAnimation.current);
      activeAnimation.current = null;
    }

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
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

  <select
  className="cp-input cp-select"
  id="pickupPoint"
  value={form.pickupPoint}
  onChange={(event) =>
    setForm((prev) => ({
      ...prev,
      pickupPoint: event.target.value,
    }))
  }
>
  <option value="" disabled>
    Select a pickup point
  </option>

  {DEMO_PICKUP_POINTS.map((point) => (
    <option key={point} value={point}>
      {point}
    </option>
  ))}
</select>

  <div
    className="cp-error"
    id="pickupError"
    style={{ display: errors.pickupError ? 'block' : 'none' }}
  >
    Please select a predefined pickup point.
  </div>
</div>

                <div className="cp-field-group">
  <label className="cp-field-label" htmlFor="dropoffPoint">
    Drop-off Point
  </label>

  <select
  className="cp-input cp-select"
  id="dropoffPoint"
  value={form.dropoffPoint}
  onChange={(event) =>
    setForm((prev) => ({
      ...prev,
      dropoffPoint: event.target.value,
    }))
  }
>
  <option value="" disabled>
    Select a drop-off point
  </option>

  {DEMO_DROPOFF_POINTS.map((point) => (
    <option key={point} value={point}>
      {point}
    </option>
  ))}
</select>

  <div
    className="cp-error"
    id="dropoffError"
    style={{ display: errors.dropoffError ? 'block' : 'none' }}
  >
    Please select a predefined drop-off point.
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
                <button
  className="cp-btn primary cp-delivery-btn"
  type="button"
  onClick={startDemoMission}
  disabled={isMissionActive}
>
  {isMissionActive
    ? 'Mission in Progress'
    : 'Submit Delivery Mission'}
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
  {filteredMissions.length === 0 ? (
    <tr className="cp-empty-mission-row">
      <td colSpan={7}>
  {missions.length === 0
    ? 'No delivery missions yet.'
    : 'No missions match the current filters.'}
</td>
    </tr>
  ) : (
    filteredMissions.map((mission) => (
      <tr
        key={mission.missionId}
        data-status={mission.status}
      >
        <td>{mission.missionId}</td>
        <td>{mission.droneId}</td>
        <td>{mission.pickup}</td>
        <td>{mission.destination}</td>

        <td>
          <span
            className={getStatusPillClass(
              mission.status
            )}
          >
            {mission.status}
          </span>
        </td>

        <td>{mission.eta}</td>

        <td>
          <span
            className={getRecipientPillClass(
              mission.recipientStatus
            )}
          >
            {mission.recipientStatus}
          </span>
        </td>
      </tr>
    ))
  )}
</tbody>
                </table>
              </div>
            </section>

            <section className="cp-card">
              <div className="cp-card-title">Live Delivery Trajectory</div>

              <div className="cp-map" style={{ marginTop: '14px' }} id="mapArea">
                <video
  ref={videoRef}
  className={`cp-map-video ${
    isMissionActive ? 'is-active' : ''
  }`}
  muted
  playsInline
  preload="auto"
  onLoadedMetadata={(event) => {
    const duration = event.currentTarget.duration;

    if (Number.isFinite(duration) && duration > 0) {
      setVideoDuration(duration);
    }
  }}
>
  <source
    src={RECORDED_DEMO_ROUTE.videoSrc}
    type="video/mp4"
  />

  Your browser does not support the video tag.
</video>

{!isMissionActive && (
  <div className="cp-no-active-mission">
    <div className="cp-no-active-message">
      No active delivery mission
    </div>
  </div>
)}

{isMissionActive && (
  <div className="cp-recorded-replay-label">
    Recorded Backup Replay
  </div>
)}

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