import { useCallback, useEffect, useState } from 'react';
import '../styles/setting.css';

const DEFAULT_ENVIRONMENT_CONFIG = {
  map_preset: 'Urban',
  building_density: 1,
  moving_obstacle_count: 0,
  wind_intensity: 0,
  goal_change_frequency: 0,
  max_episode_steps: 300,
};

const DEFAULT_RUNTIME_SETTINGS = {
  safe_distance_threshold: 2.0,
  collision_penalty_weight: 20,
  emergency_stop_threshold: 0.5,
  logging_frequency: 100,
  telemetry_sampling_rate: 10,
};

const DEFAULT_PPO_SETTINGS = {
  learning_rate: '0.0003',
  gamma: '0.99',
  clip_epsilon: '0.2',
  batch_size: '64',
  entropy_coefficient: '0.01',
  update_epochs: '4',
};

function formatMapPreset(value) {
  const labels = {
    urban: 'Urban',
    rural: 'Rural',
    natural: 'Natural',
    industrial: 'Industrial',
  };

  const normalized = String(value || 'Urban').toLowerCase();

  return labels[normalized] || String(value || 'Urban');
}

function displayValue(value, suffix = '') {
  if (value === undefined || value === null || value === '') {
    return '—';
  }

  return `${value}${suffix}`;
}

function getFirstAvailableValue(config, keys, fallback) {
  for (const key of keys) {
    if (config[key] !== undefined && config[key] !== null) {
      return config[key];
    }
  }

  return fallback;
}

function Setting() {
  const [activeTab, setActiveTab] = useState('env-settings');

  const [environmentSettings, setEnvironmentSettings] = useState(
    DEFAULT_ENVIRONMENT_CONFIG
  );

  const [runtimeSettings, setRuntimeSettings] = useState(
    DEFAULT_RUNTIME_SETTINGS
  );

  const [ppoSettings, setPpoSettings] = useState(DEFAULT_PPO_SETTINGS);

  const loadEnvironmentSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/environment/config');

      if (!res.ok) {
        throw new Error('Environment config API unavailable');
      }

      const data = await res.json();

      setEnvironmentSettings({
        map_preset: data.map_preset ?? DEFAULT_ENVIRONMENT_CONFIG.map_preset,
        building_density:
          data.building_density ?? DEFAULT_ENVIRONMENT_CONFIG.building_density,
        moving_obstacle_count:
          data.moving_obstacle_count ??
          DEFAULT_ENVIRONMENT_CONFIG.moving_obstacle_count,
        wind_intensity:
          data.wind_intensity ?? DEFAULT_ENVIRONMENT_CONFIG.wind_intensity,
        goal_change_frequency:
          data.goal_change_frequency ??
          DEFAULT_ENVIRONMENT_CONFIG.goal_change_frequency,
        max_episode_steps:
          data.max_episode_steps ??
          DEFAULT_ENVIRONMENT_CONFIG.max_episode_steps,
      });
    } catch (error) {
      console.warn('Use default environment settings:', error);
      setEnvironmentSettings(DEFAULT_ENVIRONMENT_CONFIG);
    }
  }, []);

  const loadRuntimeSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');

      if (!res.ok) {
        throw new Error('Runtime settings API unavailable');
      }

      const data = await res.json();
      const runtime = data.runtime_safety_settings || {};

      setRuntimeSettings({
        safe_distance_threshold:
          runtime.safe_distance_threshold ??
          DEFAULT_RUNTIME_SETTINGS.safe_distance_threshold,
        collision_penalty_weight:
          runtime.collision_penalty_weight ??
          DEFAULT_RUNTIME_SETTINGS.collision_penalty_weight,
        emergency_stop_threshold:
          runtime.emergency_stop_threshold ??
          DEFAULT_RUNTIME_SETTINGS.emergency_stop_threshold,
        logging_frequency:
          runtime.logging_frequency ??
          DEFAULT_RUNTIME_SETTINGS.logging_frequency,
        telemetry_sampling_rate:
          runtime.telemetry_sampling_rate ??
          DEFAULT_RUNTIME_SETTINGS.telemetry_sampling_rate,
      });
    } catch (error) {
      console.warn('Use default runtime settings:', error);
      setRuntimeSettings(DEFAULT_RUNTIME_SETTINGS);
    }
  }, []);

  const loadPpoSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/training/latest');

      if (!res.ok) {
        throw new Error('Training configuration API unavailable');
      }

      const data = await res.json();
      const config = data.config || {};

      setPpoSettings({
        learning_rate: String(
          getFirstAvailableValue(
            config,
            ['learning_rate'],
            DEFAULT_PPO_SETTINGS.learning_rate
          )
        ),
        gamma: String(
          getFirstAvailableValue(config, ['gamma'], DEFAULT_PPO_SETTINGS.gamma)
        ),
        clip_epsilon: String(
          getFirstAvailableValue(
            config,
            ['clip_epsilon', 'clip_ratio'],
            DEFAULT_PPO_SETTINGS.clip_epsilon
          )
        ),
        batch_size: String(
          getFirstAvailableValue(
            config,
            ['batch_size'],
            DEFAULT_PPO_SETTINGS.batch_size
          )
        ),
        entropy_coefficient: String(
          getFirstAvailableValue(
            config,
            ['entropy_coefficient', 'ent_coef'],
            DEFAULT_PPO_SETTINGS.entropy_coefficient
          )
        ),
        update_epochs: String(
          getFirstAvailableValue(
            config,
            ['update_epochs', 'n_epochs'],
            DEFAULT_PPO_SETTINGS.update_epochs
          )
        ),
      });
    } catch (error) {
      console.warn('Use default PPO settings:', error);
      setPpoSettings(DEFAULT_PPO_SETTINGS);
    }
  }, []);

  useEffect(() => {
    loadEnvironmentSettings();
    loadRuntimeSettings();
    loadPpoSettings();
  }, [loadEnvironmentSettings, loadRuntimeSettings, loadPpoSettings]);

  return (
    <div className="setting-page">
      <div className="mk-main-content">
        <div className="mk-settings-header">
          <div className="mk-settings-title">Research Settings</div>

          

          <div className="mk-readonly-notice">
            <span className="mk-readonly-lock">🔒</span>

            <span>
              These settings are read-only in the current version and will be
              editable in a future enhancement.
            </span>
          </div>
        </div>

        <div className="mk-tabs">
          <button
            type="button"
            className={`mk-tab ${
              activeTab === 'env-settings' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('env-settings')}
          >
            Environment Settings
          </button>

          <button
            type="button"
            className={`mk-tab ${
              activeTab === 'ppo-settings' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('ppo-settings')}
          >
            PPO Settings
          </button>

          <button
            type="button"
            className={`mk-tab ${
              activeTab === 'runtime-settings' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('runtime-settings')}
          >
            Runtime / Safety Settings
          </button>
        </div>

        {/* Environment */}
        <section
          className={`mk-tab-content ${
            activeTab === 'env-settings' ? 'active' : ''
          }`}
          id="env-settings"
        >
          <div className="mk-readonly-grid">
            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Map preset</div>
              <div className="mk-readonly-value">
                {formatMapPreset(environmentSettings.map_preset)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Building density</div>
              <div className="mk-readonly-value">
                {displayValue(environmentSettings.building_density, ' / 10')}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Moving obstacle count</div>
              <div className="mk-readonly-value">
                {displayValue(environmentSettings.moving_obstacle_count)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Wind intensity</div>
              <div className="mk-readonly-value">
                {displayValue(environmentSettings.wind_intensity, ' / 10')}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Goal change frequency</div>
              <div className="mk-readonly-value">
                {displayValue(environmentSettings.goal_change_frequency)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Max episode steps</div>
              <div className="mk-readonly-value">
                {displayValue(environmentSettings.max_episode_steps)}
              </div>
            </div>
          </div>
        </section>

        {/* PPO */}
        <section
          className={`mk-tab-content ${
            activeTab === 'ppo-settings' ? 'active' : ''
          }`}
          id="ppo-settings"
        >
          <div className="mk-readonly-grid">
            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Learning rate</div>
              <div className="mk-readonly-value">
                {displayValue(ppoSettings.learning_rate)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Gamma</div>
              <div className="mk-readonly-value">
                {displayValue(ppoSettings.gamma)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Clip epsilon</div>
              <div className="mk-readonly-value">
                {displayValue(ppoSettings.clip_epsilon)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Batch size</div>
              <div className="mk-readonly-value">
                {displayValue(ppoSettings.batch_size)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Entropy coefficient</div>
              <div className="mk-readonly-value">
                {displayValue(ppoSettings.entropy_coefficient)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Update epochs</div>
              <div className="mk-readonly-value">
                {displayValue(ppoSettings.update_epochs)}
              </div>
            </div>
          </div>
        </section>

        {/* Runtime / Safety */}
        <section
          className={`mk-tab-content ${
            activeTab === 'runtime-settings' ? 'active' : ''
          }`}
          id="runtime-settings"
        >
          <div className="mk-readonly-grid">
            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Safe distance threshold</div>
              <div className="mk-readonly-value">
                {displayValue(runtimeSettings.safe_distance_threshold)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">
                Collision penalty weight
              </div>
              <div className="mk-readonly-value">
                {displayValue(runtimeSettings.collision_penalty_weight)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">
                Emergency stop threshold
              </div>
              <div className="mk-readonly-value">
                {displayValue(runtimeSettings.emergency_stop_threshold)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">Logging frequency</div>
              <div className="mk-readonly-value">
                {displayValue(runtimeSettings.logging_frequency)}
              </div>
            </div>

            <div className="mk-readonly-item">
              <div className="mk-readonly-label">
                Telemetry sampling rate
              </div>
              <div className="mk-readonly-value">
                {displayValue(runtimeSettings.telemetry_sampling_rate)}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Setting;