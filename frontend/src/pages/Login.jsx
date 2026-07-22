import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import '../styles/auth.css';

// Login Component
// Render the login page and handle user authentication routing.
function Login() {
  const navigate = useNavigate();
  const location = useLocation();

// Login Form State
// Store login form inputs, selected user role, remember-me option,
// and password reset modal state.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('research');
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

// Registered User Prefill
// Load the last registered user from route state or local storage
// and prefill the login form when available.
  useEffect(() => {
    const userFromRoute = location.state?.registeredUser || null;

    const userFromStorage = JSON.parse(
      localStorage.getItem('skynav_last_registered_user') || 'null'
    );

    const lastRegisteredUser = userFromRoute || userFromStorage;

    if (lastRegisteredUser) {
      setEmail(lastRegisteredUser.email || '');
      setPassword(lastRegisteredUser.password || '');
      setRole(lastRegisteredUser.role || 'research');
    }
  }, [location.state]);

// Login Submission Handler
// Validate the entered login information against locally stored users.
// After login, redirect users based on their selected role.
  const handleLogin = (e) => {
    e.preventDefault();

    const users = JSON.parse(
      localStorage.getItem('skynav_registered_users') || '[]'
    );

    const matchedUser = users.find(
      (user) =>
        user.email === email.trim() &&
        user.password === password &&
        user.role === role
    );

    const demoUser = matchedUser
      ? {
          name: matchedUser.name || matchedUser.email,
          email: matchedUser.email,
          role: matchedUser.role,
        }
      : {
          name: email || 'Demo User',
          email: email || 'demo@skynav.com',
          role,
        };

    sessionStorage.setItem('skynav_current_user', JSON.stringify(demoUser));

    if (demoUser.role === 'company') {
      navigate('/company-portal');
    } else {
      navigate('/dashboard');
    }
  };

// Password Reset Handler
// Handle the reset-password form and display a confirmation message
// when a valid email address is provided.
  const handleReset = () => {
    if (resetEmail.trim()) {
      alert('Password reset link has been sent to your email address.');
      setShowForgotModal(false);
      setResetEmail('');
    } else {
      alert('Please enter a valid email address.');
    }
  };

// Login Page Layout
// Render the SkyNav login card, email/password fields,
// role selector, remember-me option, and navigation to registration.
  return (
    <div className="auth-page">
      <div className="mk-login-container">
        <div className="mk-login-card">
          <div className="mk-login-header">
            <div className="mk-logo">
              <div className="mk-logo-icon">SN</div>
              SkyNav Dynamics
            </div>

            <div className="mk-login-title">Welcome Back</div>
            <div className="mk-login-subtitle">Sign in to your account</div>
          </div>

          <form onSubmit={handleLogin}>
            <div className="mk-form-group">
              <label className="mk-form-label">Email</label>
              <input
                type="email"
                className="mk-form-input"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label">Password</label>
              <input
                type="password"
                className="mk-form-input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label">Identify Role</label>

              <div className="role-selector">
                <label className="mk-radio-group">
                  <input
                    type="radio"
                    name="userRole"
                    value="research"
                    checked={role === 'research'}
                    onChange={() => setRole('research')}
                  />
                  <span>Researcher</span>
                </label>

                <label className="mk-radio-group">
                  <input
                    type="radio"
                    name="userRole"
                    value="company"
                    checked={role === 'company'}
                    onChange={() => setRole('company')}
                  />
                  <span>Company</span>
                </label>
              </div>
            </div>

            <div className="mk-form-options">
              <label className="mk-checkbox-container">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Remember me
              </label>

              <span
                className="mk-forgot-link"
                onClick={() => setShowForgotModal(true)}
              >
                Forgot password?
              </span>
            </div>

            <button type="submit" className="mk-login-btn">
              Log In
            </button>
          </form>

          <button
            className="mk-signup-btn"
            type="button"
            onClick={() => navigate('/register')}
          >
            Sign Up
          </button>
        </div>
      </div>

      {showForgotModal && (
        <div
          className="mk-modal-overlay"
          style={{ display: 'flex' }}
          onClick={() => setShowForgotModal(false)}
        >
          <div
            className="mk-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mk-modal-header">Reset Password</div>

            <p className="mk-modal-description">
              Enter your email address to receive a password reset link.
            </p>

            <input
              type="email"
              className="mk-form-input"
              placeholder="email@example.com"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />

            <div className="mk-modal-footer">
              <button
                className="btn-cancel"
                type="button"
                onClick={() => setShowForgotModal(false)}
              >
                Cancel
              </button>

              <button
                className="mk-login-btn"
                type="button"
                style={{ margin: 0, flex: 2, fontSize: '14px' }}
                onClick={handleReset}
              >
                Send Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;