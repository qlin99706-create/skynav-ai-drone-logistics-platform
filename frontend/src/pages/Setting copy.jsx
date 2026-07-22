import { useCallback, useEffect, useState } from 'react';
import '../styles/setting.css';

const DEFAULT_ENVIRONMENT_CONFIG = {
  type: 'environment.config',
  map_preset: 'Urban',
  building_density: 1,
  moving_obstacle_count: 0,
  wind_intensity: 0,
  goal_change_frequency: 0,
  max_episode_steps: 300,
  available_map_presets: ['Urban', 'Rural', 'Natural', 'Industrial'],
  available_goal_modes: ['Static', 'Dynamic', 'Random'],
  note: 'Current demo uses Urban / AirSim Blocks as the active environment preset. Other presets are reserved for future scenario extensions.',
};

const DEFAULT_RUNTIME_SETTINGS = {
  type: 'settings.config',
  runtime_safety_settings: {
    safe_distance_threshold: 2.0,
    collision_penalty_weight: 20,
    emergency_stop_threshold: 0.5,
    logging_frequency: 100,
    telemetry_sampling_rate: 10,
  },
};

const DEFAULT_PPO_SETTINGS = {
  learning_rate: '0.0003',
  gamma: '0.99',
  clip_epsilon: '0.2',
  batch_size: '64',
  entropy_coefficient: '0.01',
  update_epochs: '4',
};

function normalizePresetValue(value) {
  if (!value) {
    return 'urban';
  }

  return String(value).toLowerCase();
}

function getPresetLabel(value) {
  const map = {
    urban: 'Urban',
    rural: 'Rural',
    natural: 'Natural',
    industrial: 'Industrial',
  };

  return map[value] || 'Urban';
}

function Setting() {
  const [activeTab, setActiveTab] = useState('env-settings');

  const [environmentForm, setEnvironmentForm] = useState({
    map_preset: 'urban',
    building_density: 1,
    moving_obstacle_count: 0,
    wind_intensity: 0,
    goal_change_frequency: 0,
    max_episode_steps: 300,
  });

  const [runtimeForm, setRuntimeForm] = useState({
    safe_distance_threshold: 2.0,
    collision_penalty_weight: 20,
    emergency_stop_threshold: 0.5,
    logging_frequency: 100,
    telemetry_sampling_rate: 10,
  });

  const [ppoForm, setPpoForm] = useState(DEFAULT_PPO_SETTINGS);

  const fillEnvironmentSettingsForm = useCallback((config) => {
    const currentPreset = normalizePresetValue(config.map_preset || 'Urban');
    const availablePresetValues = ['urban', 'rural', 'natural', 'industrial'];

    setEnvironmentForm({
      map_preset: availablePresetValues.includes(currentPreset)
        ? currentPreset
        : 'urban',
      building_density: config.building_density ?? 1,
      moving_obstacle_count: config.moving_obstacle_count ?? 0,
      wind_intensity: config.wind_intensity ?? 0,
      goal_change_frequency: config.goal_change_frequency ?? 0,
      max_episode_steps: config.max_episode_steps ?? 300,
    });
  }, []);

  const collectEnvironmentSettingsForm = useCallback(() => {
    return {
      type: 'environment.config',
      map_preset: getPresetLabel(environmentForm.map_preset),
      building_density: Number(environmentForm.building_density),
      moving_obstacle_count: Number(environmentForm.moving_obstacle_count),
      wind_intensity: Number(environmentForm.wind_intensity),
      goal_change_frequency: Number(environmentForm.goal_change_frequency),
      max_episode_steps: Number(environmentForm.max_episode_steps),
      available_map_presets: ['Urban', 'Rural', 'Natural', 'Industrial'],
      available_goal_modes: ['Static', 'Dynamic', 'Random'],
      note: 'Environment configuration saved from Settings page.',
    };
  }, [environmentForm]);

  const loadEnvironmentSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/environment/config');

      if (!res.ok) {
        throw new Error('Environment config API unavailable');
      }

      const data = await res.json();

      fillEnvironmentSettingsForm(data);

      console.log('Environment settings loaded:', data);
    } catch (error) {
      console.warn('Use default environment settings:', error);

      fillEnvironmentSettingsForm(DEFAULT_ENVIRONMENT_CONFIG);
    }
  }, [fillEnvironmentSettingsForm]);

  const saveEnvironmentSettings = useCallback(async (config) => {
    try {
      const res = await fetch('/api/environment/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      });

      if (!res.ok) {
        throw new Error('Failed to save environment config');
      }

      const data = await res.json();

      alert(
        'Environment settings saved.\n\n' +
          'Map preset: ' +
          config.map_preset +
          '\n' +
          'Building density: ' +
          config.building_density +
          '\n' +
          'Moving obstacle count: ' +
          config.moving_obstacle_count +
          '\n' +
          'Wind intensity: ' +
          config.wind_intensity +
          '\n' +
          'Goal change frequency: ' +
          config.goal_change_frequency +
          '\n' +
          'Max episode steps: ' +
          config.max_episode_steps
      );

      console.log('Environment settings saved:', data);
    } catch (error) {
      console.error('Environment settings save failed:', error);

      alert(
        'Environment settings could not be saved to backend.\n' +
          'Please check /api/environment/config.'
      );
    }
  }, []);

  const fillRuntimeSettingsForm = useCallback((settings) => {
    const runtime = settings.runtime_safety_settings || {};

    setRuntimeForm({
      safe_distance_threshold: runtime.safe_distance_threshold ?? 2.0,
      collision_penalty_weight: runtime.collision_penalty_weight ?? 20,
      emergency_stop_threshold: runtime.emergency_stop_threshold ?? 0.5,
      logging_frequency: runtime.logging_frequency ?? 100,
      telemetry_sampling_rate: runtime.telemetry_sampling_rate ?? 10,
    });
  }, []);

  const collectRuntimeSettingsForm = useCallback(() => {
    return {
      type: 'settings.config',
      runtime_safety_settings: {
        safe_distance_threshold: Number(runtimeForm.safe_distance_threshold),
        collision_penalty_weight: Number(runtimeForm.collision_penalty_weight),
        emergency_stop_threshold: Number(runtimeForm.emergency_stop_threshold),
        logging_frequency: Number(runtimeForm.logging_frequency),
        telemetry_sampling_rate: Number(runtimeForm.telemetry_sampling_rate),
      },
    };
  }, [runtimeForm]);

  const collectPpoSettingsForm = useCallback(() => {
  return {
    learning_rate: Number(ppoForm.learning_rate),
    gamma: Number(ppoForm.gamma),
    clip_epsilon: Number(ppoForm.clip_epsilon),
    batch_size: Number(ppoForm.batch_size),
    entropy_coefficient: Number(ppoForm.entropy_coefficient),
    update_epochs: Number(ppoForm.update_epochs),
  };
}, [ppoForm]);

  const loadRuntimeSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');

      if (!res.ok) {
        throw new Error('Settings API unavailable');
      }

      const data = await res.json();

      fillRuntimeSettingsForm(data);

      console.log('Runtime settings loaded:', data);
    } catch (error) {
      console.warn('Use default runtime settings:', error);

      fillRuntimeSettingsForm(DEFAULT_RUNTIME_SETTINGS);
    }
  }, [fillRuntimeSettingsForm]);

  const saveRuntimeSettings = useCallback(async (settings) => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      });

      if (!res.ok) {
        throw new Error('Failed to save runtime settings');
      }

      const data = await res.json();

      alert(
        'Runtime safety settings saved.\n\n' +
          'Safe distance threshold: ' +
          settings.runtime_safety_settings.safe_distance_threshold +
          '\n' +
          'Collision penalty weight: ' +
          settings.runtime_safety_settings.collision_penalty_weight +
          '\n' +
          'Emergency stop threshold: ' +
          settings.runtime_safety_settings.emergency_stop_threshold +
          '\n' +
          'Logging frequency: ' +
          settings.runtime_safety_settings.logging_frequency +
          '\n' +
          'Telemetry sampling rate: ' +
          settings.runtime_safety_settings.telemetry_sampling_rate
      );

      console.log('Runtime settings saved:', data);
    } catch (error) {
      console.error('Runtime settings save failed:', error);

      alert(
        'Runtime settings could not be saved to backend.\n' +
          'Please check /api/settings.'
      );
    }
  }, []);

  useEffect(() => {
    loadEnvironmentSettings();
    loadRuntimeSettings();
  }, [loadEnvironmentSettings, loadRuntimeSettings]);

  const handleEnvironmentSubmit = (event) => {
    event.preventDefault();

    const config = collectEnvironmentSettingsForm();

    saveEnvironmentSettings(config);
  };

  const handleRuntimeSubmit = (event) => {
    event.preventDefault();

    const settings = collectRuntimeSettingsForm();

    saveRuntimeSettings(settings);
  };

  

  const handlePpoSubmit = (event) => {
  event.preventDefault();

  const settings = collectPpoSettingsForm();

  alert(
    'PPO settings saved.\n\n' +
      'Learning rate: ' +
      settings.learning_rate +
      '\n' +
      'Gamma: ' +
      settings.gamma +
      '\n' +
      'Clip epsilon: ' +
      settings.clip_epsilon +
      '\n' +
      'Batch size: ' +
      settings.batch_size +
      '\n' +
      'Entropy coefficient: ' +
      settings.entropy_coefficient +
      '\n' +
      'Update epochs: ' +
      settings.update_epochs
  );

  console.log('PPO settings saved:', settings);
};

const handlePpoCancel = () => {
  setPpoForm(DEFAULT_PPO_SETTINGS);
};

  return (
    <div className="setting-page">
      <div className="mk-main-content">
        <div className="mk-settings-header">
          <div className="mk-settings-title">Research Settings</div>
          <div className="mk-settings-subtitle">
            Configure research parameters and experiment settings
          </div>
        </div>

        <div className="mk-tabs">
          <button
            type="button"
            className={`mk-tab ${activeTab === 'env-settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('env-settings')}
          >
            Environment Settings
          </button>

          <button
            type="button"
            className={`mk-tab ${activeTab === 'ppo-settings' ? 'active' : ''}`}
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

        <div
          className={`mk-tab-content ${
            activeTab === 'env-settings' ? 'active' : ''
          }`}
          id="env-settings"
        >
          <form
            className="mk-settings-form"
            id="environment-settings-form"
            onSubmit={handleEnvironmentSubmit}
          >
            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="map-preset">
                Map preset
              </label>
              <select
                className="mk-form-input"
                id="map-preset"
                value={environmentForm.map_preset}
                onChange={(event) =>
                  setEnvironmentForm((prev) => ({
                    ...prev,
                    map_preset: event.target.value,
                  }))
                }
              >
                <option value="urban">Urban</option>
                <option value="rural">Rural</option>
                <option value="natural">Natural</option>
                <option value="industrial">Industrial</option>
              </select>
            </div>

            <div className="mk-form-group">
              <div className="mk-form-label-row">
                <label className="mk-form-label" htmlFor="building-density">
                  Building density
                </label>
                <span className="mk-range-value" id="building-density-value">
                  {environmentForm.building_density} / 10
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={environmentForm.building_density}
                className="mk-form-input"
                id="building-density"
                onChange={(event) =>
                  setEnvironmentForm((prev) => ({
                    ...prev,
                    building_density: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="moving-obstacle-count">
                Moving obstacle count
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={environmentForm.moving_obstacle_count}
                className="mk-form-input"
                id="moving-obstacle-count"
                onChange={(event) =>
                  setEnvironmentForm((prev) => ({
                    ...prev,
                    moving_obstacle_count: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <div className="mk-form-label-row">
                <label className="mk-form-label" htmlFor="wind-intensity">
                  Wind intensity
                </label>
                <span className="mk-range-value" id="wind-intensity-value">
                  {environmentForm.wind_intensity} / 10
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                value={environmentForm.wind_intensity}
                className="mk-form-input"
                id="wind-intensity"
                onChange={(event) =>
                  setEnvironmentForm((prev) => ({
                    ...prev,
                    wind_intensity: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="goal-change-frequency">
                Goal change frequency
              </label>

              <input
                type="number"
                min="0"
                max="100"
                value={environmentForm.goal_change_frequency}
                className="mk-form-input"
                id="goal-change-frequency"
                onChange={(event) =>
                  setEnvironmentForm((prev) => ({
                    ...prev,
                    goal_change_frequency: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="max-episode-steps">
                Max episode steps
              </label>
              <input
                type="number"
                min="100"
                max="10000"
                value={environmentForm.max_episode_steps}
                className="mk-form-input"
                id="max-episode-steps"
                onChange={(event) =>
                  setEnvironmentForm((prev) => ({
                    ...prev,
                    max_episode_steps: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-actions">
              <button
                type="button"
                className="mk-form-btn cancel"
                id="cancel-environment-settings"
                onClick={loadEnvironmentSettings}
              >
                Cancel
              </button>
              <button type="submit" className="mk-form-btn save">
                Save Environment Settings
              </button>
            </div>
          </form>
        </div>

        <div
          className={`mk-tab-content ${
            activeTab === 'ppo-settings' ? 'active' : ''
          }`}
          id="ppo-settings"
        >
          <form className="mk-settings-form" onSubmit={handlePpoSubmit}>
            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="learning-rate">
                Learning rate
              </label>
              <input
  type="number"
  step="0.00001"
  min="0.00001"
  max="0.1"
  value={ppoForm.learning_rate}
  className="mk-form-input"
  id="learning-rate"
  onChange={(event) =>
    setPpoForm((prev) => ({
      ...prev,
      learning_rate: event.target.value,
    }))
  }
/>
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="gamma">
                Gamma
              </label>
              <input
  type="number"
  step="0.01"
  min="0.8"
  max="0.9999"
  value={ppoForm.gamma}
  className="mk-form-input"
  id="gamma"
  onChange={(event) =>
    setPpoForm((prev) => ({
      ...prev,
      gamma: event.target.value,
    }))
  }
/>
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="clip-epsilon">
                Clip epsilon
              </label>
              <input
  type="number"
  step="0.01"
  min="0.1"
  max="0.3"
  value={ppoForm.clip_epsilon}
  className="mk-form-input"
  id="clip-epsilon"
  onChange={(event) =>
    setPpoForm((prev) => ({
      ...prev,
      clip_epsilon: event.target.value,
    }))
  }
/>
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="batch-size">
                Batch size
              </label>
              <input
  type="number"
  min="16"
  max="256"
  value={ppoForm.batch_size}
  className="mk-form-input"
  id="batch-size"
  onChange={(event) =>
    setPpoForm((prev) => ({
      ...prev,
      batch_size: event.target.value,
    }))
  }
/>
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="entropy-coefficient">
                Entropy coefficient
              </label>
              <input
  type="number"
  step="0.001"
  min="0.001"
  max="0.1"
  value={ppoForm.entropy_coefficient}
  className="mk-form-input"
  id="entropy-coefficient"
  onChange={(event) =>
    setPpoForm((prev) => ({
      ...prev,
      entropy_coefficient: event.target.value,
    }))
  }
/>
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="update-epochs">
                Update epochs
              </label>
              <input
  type="number"
  min="1"
  max="10"
  value={ppoForm.update_epochs}
  className="mk-form-input"
  id="update-epochs"
  onChange={(event) =>
    setPpoForm((prev) => ({
      ...prev,
      update_epochs: event.target.value,
    }))
  }
/>
            </div>

            <div className="mk-form-actions">
  <button
    type="button"
    className="mk-form-btn cancel"
    onClick={handlePpoCancel}
  >
    Cancel
  </button>
  <button type="submit" className="mk-form-btn save">
    Save PPO Settings
  </button>
</div>
          </form>
        </div>

        <div
          className={`mk-tab-content ${
            activeTab === 'runtime-settings' ? 'active' : ''
          }`}
          id="runtime-settings"
        >
          <form
            className="mk-settings-form"
            id="runtime-settings-form"
            onSubmit={handleRuntimeSubmit}
          >
            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="safe-distance-threshold">
                Safe distance threshold
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="10"
                value={runtimeForm.safe_distance_threshold}
                className="mk-form-input"
                id="safe-distance-threshold"
                onChange={(event) =>
                  setRuntimeForm((prev) => ({
                    ...prev,
                    safe_distance_threshold: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="collision-penalty-weight">
                Collision penalty weight
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="100"
                value={runtimeForm.collision_penalty_weight}
                className="mk-form-input"
                id="collision-penalty-weight"
                onChange={(event) =>
                  setRuntimeForm((prev) => ({
                    ...prev,
                    collision_penalty_weight: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="emergency-stop-threshold">
                Emergency stop threshold
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="5"
                value={runtimeForm.emergency_stop_threshold}
                className="mk-form-input"
                id="emergency-stop-threshold"
                onChange={(event) =>
                  setRuntimeForm((prev) => ({
                    ...prev,
                    emergency_stop_threshold: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="logging-frequency">
                Logging frequency
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={runtimeForm.logging_frequency}
                className="mk-form-input"
                id="logging-frequency"
                onChange={(event) =>
                  setRuntimeForm((prev) => ({
                    ...prev,
                    logging_frequency: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-group">
              <label className="mk-form-label" htmlFor="telemetry-sampling-rate">
                Telemetry sampling rate
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={runtimeForm.telemetry_sampling_rate}
                className="mk-form-input"
                id="telemetry-sampling-rate"
                onChange={(event) =>
                  setRuntimeForm((prev) => ({
                    ...prev,
                    telemetry_sampling_rate: event.target.value,
                  }))
                }
              />
            </div>

            <div className="mk-form-actions">
              <button
                type="button"
                className="mk-form-btn cancel"
                id="cancel-runtime-settings"
                onClick={loadRuntimeSettings}
              >
                Cancel
              </button>
              <button type="submit" className="mk-form-btn save">
                Save Runtime Settings
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Setting;