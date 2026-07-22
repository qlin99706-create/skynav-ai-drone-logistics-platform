import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/auth.css';

function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('research');

  const saveRegisteredUserLocally = (newUser) => {
    const existingUsers = JSON.parse(
      localStorage.getItem('skynav_registered_users') || '[]'
    );

    const updatedUsers = [
      ...existingUsers.filter((user) => user.email !== newUser.email),
      newUser,
    ];

    localStorage.setItem(
      'skynav_registered_users',
      JSON.stringify(updatedUsers)
    );

    localStorage.setItem(
      'skynav_last_registered_user',
      JSON.stringify(newUser)
    );
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    const newUser = {
      name: name.trim(),
      email: email.trim(),
      password,
      role,
    };

    if (!newUser.name || !newUser.email || !newUser.password) {
      alert('Please fill in all required fields.');
      return;
    }

    /*
      先保存到 localStorage。
      这样即使后端接口暂时失败，Login 页面也能自动填入刚刚注册的账号。
    */
    saveRegisteredUserLocally(newUser);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newUser),
      });

      const result = await response.json().catch(() => ({}));

      if (result.success === false) {
        console.warn('Backend registration returned failed:', result.message);
      }
    } catch (error) {
      console.warn('Backend register API unavailable, local register still saved:', error);
    }

    alert('Account created successfully. Please log in.');

    navigate('/login', {
      replace: true,
      state: {
        registeredUser: newUser,
      },
    });
  };

  return (
    <div className="auth-page">
      <div className="mk-login-container">
        <div className="mk-login-card">
          <div className="mk-login-header">
            <div className="mk-logo">
              <div className="mk-logo-icon">SN</div>
              SkyNav Dynamics
            </div>

            <div className="mk-login-title">Create Account</div>
            <div className="mk-login-subtitle">
              Sign up to access your workspace
            </div>
          </div>

          <form onSubmit={handleRegister}>
            <div className="mk-form-group">
              <label className="mk-form-label">Name</label>
              <input
                type="text"
                className="mk-form-input"
                placeholder="Enter your name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label">Email</label>
              <input
                type="email"
                className="mk-form-input"
                placeholder="Enter your email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label">Password</label>
              <input
                type="password"
                className="mk-form-input"
                placeholder="Create password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label">Account Role</label>

              <div className="role-selector">
                <label className="mk-radio-group">
                  <input
                    type="radio"
                    name="role"
                    value="research"
                    checked={role === 'research'}
                    onChange={() => setRole('research')}
                  />
                  <span>Researcher</span>
                </label>

                <label className="mk-radio-group">
                  <input
                    type="radio"
                    name="role"
                    value="company"
                    checked={role === 'company'}
                    onChange={() => setRole('company')}
                  />
                  <span>Company</span>
                </label>
              </div>

              <div className="role-note">
                Researcher accounts enter the DRL research dashboard. Company
                accounts enter the delivery monitoring portal.
              </div>
            </div>

            <button type="submit" className="mk-login-btn">
              Create Account
            </button>
          </form>

          <button
            className="mk-back-btn"
            type="button"
            onClick={() => navigate('/login')}
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
}

export default Register;