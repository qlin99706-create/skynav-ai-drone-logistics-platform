import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import MainLayout from './components/MainLayout';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Drone from './pages/Drone';
import Runtime from './pages/Runtime';
import Training from './pages/Training';
import Experiment from './pages/Experiment';
import Evaluation from './pages/Evaluation';
import Robustness from './pages/Robustness';
import Setting from './pages/Setting';
import CompanyPortal from './pages/CompanyPortal';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/login.html" element={<Navigate to="/login" replace />} />
<Route path="/register.html" element={<Navigate to="/register" replace />} />
<Route path="/index.html" element={<Navigate to="/dashboard" replace />} />

<Route path="/Dashboard.html" element={<Navigate to="/dashboard" replace />} />
<Route path="/Drone.html" element={<Navigate to="/drone" replace />} />
<Route path="/Experiment.html" element={<Navigate to="/experiment" replace />} />
<Route path="/Training.html" element={<Navigate to="/training" replace />} />
<Route path="/Runtime.html" element={<Navigate to="/runtime" replace />} />
<Route path="/evaluation.html" element={<Navigate to="/evaluation" replace />} />
<Route path="/robustness.html" element={<Navigate to="/robustness" replace />} />
<Route path="/setting.html" element={<Navigate to="/setting" replace />} />
<Route path="/company_portal.html" element={<Navigate to="/company-portal" replace />} />

        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/drone" element={<Drone />} />
          <Route path="/runtime" element={<Runtime />} />
          <Route path="/training" element={<Training />} />
          <Route path="/experiment" element={<Experiment />} />
          <Route path="/evaluation" element={<Evaluation />} />
          <Route path="/robustness" element={<Robustness />} />
          <Route path="/setting" element={<Setting />} />
        </Route>

        <Route path="/company-portal" element={<CompanyPortal />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;