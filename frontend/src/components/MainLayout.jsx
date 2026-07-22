import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import '../styles/layout.css';

const menuItems = [
  { to: '/dashboard', icon: '📊', label: 'Dashboard' },
  { to: '/experiment', icon: '🏙️', label: 'Experiment Manager' },
  { to: '/drone', icon: '🚁', label: 'Drone Monitor' },
  { to: '/training', icon: '🎯', label: 'Training' },
  { to: '/runtime', icon: '📈', label: 'Runtime Safety & Alert Monitor' },
  { to: '/evaluation', icon: '📋', label: 'Evaluation & Comparison' },
  { to: '/robustness', icon: '🛡️', label: 'Robustness Testing' },
  { to: '/setting', icon: '⚙️', label: 'Settings' },
];

function MainLayout() {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [showVersion, setShowVersion] = useState(false);

  return (
    <div className={`mk-container ${collapsed ? 'collapsed' : ''}`}>
      <div className="mk-top-bar">
        <div className="mk-top-bar-left">
          <div
            className="mk-top-icon"
            onClick={() => setCollapsed((value) => !value)}
            title="Toggle Sidebar"
          >
            ☰
          </div>

          <div className="mk-logo">
            <div className="mk-logo-icon">SN</div>
            SkyNav
          </div>

          <div className="mk-title">DRL Drone Navigation System</div>
        </div>

        <div className="mk-top-bar-right">
          <div
            className="mk-top-icon"
            onClick={() => setShowVersion(true)}
            title="Version Information"
          >
            i
          </div>

          <div
            className="mk-top-icon"
            onClick={() => navigate('/setting')}
            title="Settings"
          >
            ⚙
          </div>

          <div className="mk-top-icon" title="Tools">
            🔧
          </div>

          <div
            className="mk-top-icon"
            onClick={() => navigate('/login')}
            title="Logout"
          >
            🚪
          </div>
        </div>
      </div>

      <div className="mk-sidebar">
        {menuItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            data-tooltip={item.label}
            title={item.label}
            className={({ isActive }) =>
              isActive ? 'mk-sidebar-item active' : 'mk-sidebar-item'
            }
          >
            <div className="mk-sidebar-icon">{item.icon}</div>
            <span className="mk-sidebar-text">{item.label}</span>
          </NavLink>
        ))}
      </div>

      <main className="mk-page-content">
        <Outlet />
      </main>

      {showVersion && (
        <div className="mk-modal active" onClick={() => setShowVersion(false)}>
          <div className="mk-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="mk-modal-header">
              <div className="mk-modal-title">Version Information</div>

              <button
                className="mk-modal-close"
                type="button"
                onClick={() => setShowVersion(false)}
              >
                ×
              </button>
            </div>

            <div className="mk-modal-body">
              <h3 style={{ color: '#17cfff', marginBottom: '15px' }}>
                SkyNav AI
              </h3>

              <p>
                <strong>Version:</strong> 1.0.0
              </p>

              <p>
                <strong>Date:</strong> 2026-03-07
              </p>

              <p>
                <strong>Description:</strong> DRL Drone Navigation System
              </p>

              <p>
                <strong>Development Team:</strong> AI Navigation Team
              </p>

              <p>
                <strong>Copyright:</strong> © 2026 SkyNav AI
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MainLayout;