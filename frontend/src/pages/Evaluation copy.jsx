import '../styles/evaluation.css';

function Evaluation() {
  return (
    <div className="evaluation-page">
      <div className="mk-main-content">
        <div className="mk-page-header">
          <div className="mk-page-title">Evaluation &amp; Comparison</div>
          <div className="mk-page-subtitle">
            Analyze performance metrics and compare different runs
          </div>
        </div>

        <div className="mk-metrics-grid">
          <div className="mk-metric-card">
            <div className="mk-metric-label">Success Rate</div>
            <div className="mk-metric-value high">92%</div>
            <div className="mk-metric-change">+5% from baseline</div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-label">Collision Rate</div>
            <div className="mk-metric-value low">5%</div>
            <div className="mk-metric-change">-8% from baseline</div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-label">Path Efficiency</div>
            <div className="mk-metric-value high">88%</div>
            <div className="mk-metric-change">+12% from baseline</div>
          </div>

          <div className="mk-metric-card">
            <div className="mk-metric-label">Time to Reach Goal</div>
            <div className="mk-metric-value medium">14 sec</div>
            <div className="mk-metric-change">-3 sec from baseline</div>
          </div>
        </div>

        <div className="mk-chart-section">
          <div className="mk-section-header">
            <div className="mk-section-title">
              PPO vs Classical Planning Algorithms
            </div>

            <div className="mk-section-actions">
              <select className="mk-form-input">
                <option value="success">Success Rate</option>
                <option value="collision">Collision Rate</option>
                <option value="efficiency">Path Efficiency</option>
                <option value="time">Time to Goal</option>
              </select>
            </div>
          </div>

          <div className="mk-chart-container">
            <svg
              className="mk-tech-chart"
              viewBox="45 25 810 310"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
  <linearGradient id="panelBg" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0%" stopColor="rgba(4,12,24,0.92)" />
    <stop offset="100%" stopColor="rgba(5,18,34,0.78)" />
  </linearGradient>

  <linearGradient id="plotBg" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0%" stopColor="rgba(7,22,42,0.88)" />
    <stop offset="100%" stopColor="rgba(6,18,34,0.72)" />
  </linearGradient>

  <linearGradient id="barPPO" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0%" stopColor="#006f9f" />
    <stop offset="55%" stopColor="#00aaff" />
    <stop offset="100%" stopColor="#7fdcff" />
  </linearGradient>

  <linearGradient id="barAStar" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0%" stopColor="#008c3a" />
    <stop offset="55%" stopColor="#00cc66" />
    <stop offset="100%" stopColor="#78e6a3" />
  </linearGradient>

  <linearGradient id="barDijkstra" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0%" stopColor="#9a8500" />
    <stop offset="55%" stopColor="#d6c400" />
    <stop offset="100%" stopColor="#fff06a" />
  </linearGradient>

  <linearGradient id="barRRT" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0%" stopColor="#9b1c1c" />
    <stop offset="55%" stopColor="#d93434" />
    <stop offset="100%" stopColor="#ff7777" />
  </linearGradient>
</defs>

              <rect
  x="45"
  y="25"
  width="810"
  height="300"
  fill="url(#panelBg)"
  stroke="rgba(135,205,255,0.12)"
  strokeWidth="1"
/>

              <rect
  x="85"
  y="55"
  width="735"
  height="235"
  fill="url(#plotBg)"
  stroke="rgba(135,205,255,0.10)"
  strokeWidth="1"
/>

              <line
                x1="150"
                y1="90"
                x2="760"
                y2="90"
                stroke="#33383d"
                strokeWidth="1"
                strokeDasharray="5 7"
                opacity="0.7"
              />
              <line
                x1="150"
                y1="135"
                x2="760"
                y2="135"
                stroke="#33383d"
                strokeWidth="1"
                strokeDasharray="5 7"
                opacity="0.55"
              />
              <line
                x1="150"
                y1="180"
                x2="760"
                y2="180"
                stroke="#33383d"
                strokeWidth="1"
                strokeDasharray="5 7"
                opacity="0.45"
              />
              <line
                x1="150"
                y1="225"
                x2="760"
                y2="225"
                stroke="#33383d"
                strokeWidth="1"
                strokeDasharray="5 7"
                opacity="0.35"
              />

              <line
                x1="150"
                y1="70"
                x2="150"
                y2="250"
                stroke="#59636d"
                strokeWidth="2"
              />
              <line
                x1="150"
                y1="250"
                x2="790"
                y2="250"
                stroke="#59636d"
                strokeWidth="2"
              />

              <text
                x="115"
                y="160"
                fill="#9aa6b2"
                fontSize="16"
                textAnchor="middle"
                transform="rotate(-90,115,160)"
              >
                Performance (%)
              </text>

              <rect x="215" y="58" width="78" height="192" fill="url(#barPPO)" />
              <rect
                x="235"
                y="74"
                width="12"
                height="154"
                fill="#d8e4ec"
                opacity="0.14"
              />
              <text x="254" y="45" fill="#e8edf2" fontSize="16" textAnchor="middle">
                92
              </text>
              <text x="254" y="272" fill="#e8edf2" fontSize="16" textAnchor="middle">
                PPO
              </text>

              <rect x="355" y="72" width="78" height="178" fill="url(#barAStar)" />
              <rect
                x="375"
                y="88"
                width="12"
                height="142"
                fill="#e0ebe4"
                opacity="0.14"
              />
              <text x="394" y="59" fill="#e8edf2" fontSize="16" textAnchor="middle">
                85
              </text>
              <text x="394" y="272" fill="#e8edf2" fontSize="16" textAnchor="middle">
                A*
              </text>

              <rect
                x="495"
                y="66"
                width="78"
                height="184"
                fill="url(#barDijkstra)"
              />
              <rect
                x="515"
                y="82"
                width="12"
                height="148"
                fill="#e5e1f0"
                opacity="0.14"
              />
              <text x="534" y="53" fill="#e8edf2" fontSize="16" textAnchor="middle">
                88
              </text>
              <text x="534" y="272" fill="#e8edf2" fontSize="15" textAnchor="middle">
                Dijkstra
              </text>

              <rect x="635" y="94" width="78" height="156" fill="url(#barRRT)" />
              <rect
                x="655"
                y="110"
                width="12"
                height="122"
                fill="#eee7dc"
                opacity="0.14"
              />
              <text x="674" y="81" fill="#e8edf2" fontSize="16" textAnchor="middle">
                76
              </text>
              <text x="674" y="272" fill="#e8edf2" fontSize="16" textAnchor="middle">
                RRT
              </text>

              <text x="450" y="328" fill="#9aa6b2" fontSize="16" textAnchor="middle">
                Algorithms
              </text>
            </svg>
          </div>
        </div>

        <div className="mk-comparison-table">
          <div className="mk-section-header">
            <div className="mk-section-title">Scenario Performance Comparison</div>
          </div>

          <table className="mk-table">
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Success Rate</th>
                <th>Collision Rate</th>
                <th>Path Efficiency</th>
                <th>Time to Goal</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td>Urban Canyon</td>
                <td>85%</td>
                <td>8%</td>
                <td>82%</td>
                <td>16 sec</td>
              </tr>

              <tr>
                <td>Open Field</td>
                <td>98%</td>
                <td>1%</td>
                <td>95%</td>
                <td>10 sec</td>
              </tr>

              <tr>
                <td>Forest Environment</td>
                <td>78%</td>
                <td>15%</td>
                <td>75%</td>
                <td>20 sec</td>
              </tr>

              <tr>
                <td>Urban Area</td>
                <td>90%</td>
                <td>6%</td>
                <td>88%</td>
                <td>14 sec</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mk-replay-section">
          <div className="mk-section-header">
            <div className="mk-section-title">Episode Replay Thumbnails</div>
          </div>

          <div className="mk-thumbnail-grid">
            <div className="mk-thumbnail-card">
              <div className="mk-thumbnail-image">
                <img
                  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='120' viewBox='0 0 200 120'%3E%3Crect width='200' height='120' fill='%23333'/%3E%3Ccircle cx='50' cy='60' r='5' fill='%2300ff00'/%3E%3Cpath d='M50,60 L100,40 L150,50' stroke='%2300aaff' stroke-width='2' fill='none'/%3E%3Crect x='100' y='80' width='20' height='30' fill='%23444'/%3E%3Crect x='140' y='70' width='15' height='40' fill='%23444'/%3E%3Ctext x='100' y='60' fill='%23ffffff' font-size='12' text-anchor='middle'%3EEpisode 125%3C/text%3E%3C/svg%3E"
                  alt="Episode 125"
                />
              </div>
              <div className="mk-thumbnail-info">
                <div className="mk-thumbnail-title">Episode 125</div>
                <div className="mk-thumbnail-meta">Urban Canyon • Success</div>
              </div>
            </div>

            <div className="mk-thumbnail-card">
              <div className="mk-thumbnail-image">
                <img
                  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='120' viewBox='0 0 200 120'%3E%3Crect width='200' height='120' fill='%23333'/%3E%3Ccircle cx='40' cy='60' r='5' fill='%2300ff00'/%3E%3Cpath d='M40,60 L80,50 L120,55 L160,45' stroke='%2300aaff' stroke-width='2' fill='none'/%3E%3Ctext x='100' y='60' fill='%23ffffff' font-size='12' text-anchor='middle'%3EEpisode 180%3C/text%3E%3C/svg%3E"
                  alt="Episode 180"
                />
              </div>
              <div className="mk-thumbnail-info">
                <div className="mk-thumbnail-title">Episode 180</div>
                <div className="mk-thumbnail-meta">Open Field • Success</div>
              </div>
            </div>

            <div className="mk-thumbnail-card">
              <div className="mk-thumbnail-image">
                <img
                  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='120' viewBox='0 0 200 120'%3E%3Crect width='200' height='120' fill='%23333'/%3E%3Ccircle cx='60' cy='60' r='5' fill='%23ff0000'/%3E%3Cpath d='M60,60 L90,40 L120,50 L140,30' stroke='%23ff4444' stroke-width='2' fill='none'/%3E%3Crect x='120' y='60' width='15' height='30' fill='%23444'/%3E%3Ctext x='100' y='60' fill='%23ffffff' font-size='12' text-anchor='middle'%3EEpisode 220%3C/text%3E%3C/svg%3E"
                  alt="Episode 220"
                />
              </div>
              <div className="mk-thumbnail-info">
                <div className="mk-thumbnail-title">Episode 220</div>
                <div className="mk-thumbnail-meta">Forest Environment • Collision</div>
              </div>
            </div>

            <div className="mk-thumbnail-card">
              <div className="mk-thumbnail-image">
                <img
                  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='120' viewBox='0 0 200 120'%3E%3Crect width='200' height='120' fill='%23333'/%3E%3Ccircle cx='50' cy='60' r='5' fill='%2300ff00'/%3E%3Cpath d='M50,60 L100,55 L150,60' stroke='%2300aaff' stroke-width='2' fill='none'/%3E%3Crect x='90' y='70' width='10' height='20' fill='%23444'/%3E%3Crect x='130' y='65' width='12' height='25' fill='%23444'/%3E%3Ctext x='100' y='60' fill='%23ffffff' font-size='12' text-anchor='middle'%3EEpisode 250%3C/text%3E%3C/svg%3E"
                  alt="Episode 250"
                />
              </div>
              <div className="mk-thumbnail-info">
                <div className="mk-thumbnail-title">Episode 250</div>
                <div className="mk-thumbnail-meta">Urban Area • Success</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mk-run-comparison">
          <div className="mk-section-header">
            <div className="mk-section-title">Run Comparison</div>
          </div>

          <div className="mk-run-grid">
            <div className="mk-run-card">
              <div className="mk-run-header">
                <div className="mk-run-title">Best Run</div>
                <div className="mk-run-status success">Success</div>
              </div>

              <div className="mk-run-metrics">
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Success Rate:</span>
                  <span className="mk-run-metric-value">100%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Collision Rate:</span>
                  <span className="mk-run-metric-value">0%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Path Efficiency:</span>
                  <span className="mk-run-metric-value">95%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Time to Goal:</span>
                  <span className="mk-run-metric-value">10 sec</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Episode:</span>
                  <span className="mk-run-metric-value">180</span>
                </div>
              </div>
            </div>

            <div className="mk-run-card">
              <div className="mk-run-header">
                <div className="mk-run-title">Median Run</div>
                <div className="mk-run-status medium">Medium</div>
              </div>

              <div className="mk-run-metrics">
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Success Rate:</span>
                  <span className="mk-run-metric-value">85%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Collision Rate:</span>
                  <span className="mk-run-metric-value">8%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Path Efficiency:</span>
                  <span className="mk-run-metric-value">82%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Time to Goal:</span>
                  <span className="mk-run-metric-value">16 sec</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Episode:</span>
                  <span className="mk-run-metric-value">125</span>
                </div>
              </div>
            </div>

            <div className="mk-run-card">
              <div className="mk-run-header">
                <div className="mk-run-title">Failure Run</div>
                <div className="mk-run-status failure">Failure</div>
              </div>

              <div className="mk-run-metrics">
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Success Rate:</span>
                  <span className="mk-run-metric-value">0%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Collision Rate:</span>
                  <span className="mk-run-metric-value">100%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Path Efficiency:</span>
                  <span className="mk-run-metric-value">45%</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Time to Goal:</span>
                  <span className="mk-run-metric-value">N/A</span>
                </div>
                <div className="mk-run-metric">
                  <span className="mk-run-metric-label">Episode:</span>
                  <span className="mk-run-metric-value">220</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Evaluation;