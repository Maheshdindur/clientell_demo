import React from 'react';

export function ResultCard({ analysisResult, isLoading, error }) {
  if (isLoading) {
    return (
      <div className="card result-card loading-card">
        <div className="loading-content">
          <div className="pulse-spinner"></div>
          <div className="loading-title">Traversing CRM Dependency Graph...</div>
          <p className="loading-subtitle">
            Evaluating explicitly declared trigger fields, reachable automations, cycles, and multi-writer paths.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card result-card error-card">
        <div className="error-icon">⚠️</div>
        <div className="error-title">Analysis Service Unavailable</div>
        <p className="error-message">{error}</p>
        <p className="error-hint">Check that the FastAPI server is running on http://127.0.0.1:8000.</p>
      </div>
    );
  }

  if (!analysisResult) {
    return (
      <div className="card result-card empty-card">
        <div className="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
          </svg>
        </div>
        <div className="empty-title">Ready for Pre-Execution Analysis</div>
        <p className="empty-text">Select a scenario and click <strong>Analyze before execution</strong> to inspect modeled dependencies.</p>
      </div>
    );
  }

  const { risk_level, metrics, cycles, multiple_writer_conflicts } = analysisResult;

  let riskClass = 'risk-low';
  let riskTitle = 'LOW RISK DETECTED';
  let riskSummary = 'No modeled recursive dependency or multiple-writer conflict detected.';

  if (risk_level === 'HIGH') {
    riskClass = 'risk-high';
    riskTitle = 'HIGH RISK DETECTED';
    if (cycles.length > 0) {
      riskSummary = 'Potential recursive dependency loop detected. Review the modeled dependency path before execution.';
    } else if (multiple_writer_conflicts.length > 0) {
      riskSummary = 'Potential multiple-writer conflict detected. Multiple reachable automations write to the same target field.';
    } else {
      riskSummary = 'High downstream dependency risk modeled.';
    }
  } else if (risk_level === 'MEDIUM') {
    riskClass = 'risk-medium';
    riskTitle = 'MEDIUM RISK DETECTED';
    riskSummary = 'Multi-hop downstream cascade detected. Review affected downstream fields.';
  }

  return (
    <div className={`card result-card ${riskClass}`}>
      <div className="result-header">
        <div className="section-eyebrow">STEP 2: PRE-EXECUTION FINDINGS</div>
        <div className="risk-banner">
          <span className={`risk-pill ${riskClass}`}>{risk_level} RISK</span>
          <h2 className="risk-title">{riskTitle}</h2>
        </div>
        <p className="risk-summary">{riskSummary}</p>
      </div>

      {/* Metrics Row */}
      <div className="metrics-grid">
        <div className="metric-box">
          <div className="metric-value">{metrics.directly_triggered_automations_count}</div>
          <div className="metric-label">Direct Triggers</div>
        </div>
        <div className="metric-box">
          <div className="metric-value">{metrics.reachable_automations_count}</div>
          <div className="metric-label">Reachable Automations</div>
        </div>
        <div className="metric-box">
          <div className="metric-value">{metrics.reachable_fields_count}</div>
          <div className="metric-label">Downstream Fields</div>
        </div>
        <div className="metric-box">
          <div className="metric-value highlight">
            {cycles.length > 0
              ? `${metrics.reachable_cycles_count} Cycle`
              : multiple_writer_conflicts.length > 0
              ? `${metrics.multiple_writer_conflicts_count} Conflict`
              : `Depth ${metrics.max_cascade_depth}`}
          </div>
          <div className="metric-label">
            {cycles.length > 0
              ? 'Dependency Cycles'
              : multiple_writer_conflicts.length > 0
              ? 'Multi-Writer Conflicts'
              : 'Max Cascade Depth'}
          </div>
        </div>
      </div>

      {/* Why Was This Flagged? */}
      <div className="why-flagged-section">
        <div className="why-flagged-title">
          <span className="why-icon">🔍</span>
          <span>WHY WAS THIS FLAGGED?</span>
        </div>

        {cycles.length > 0 && (
          <div className="flag-detail-card cycle-flag">
            <div className="flag-label">Potential Recursive Dependency Cycle:</div>
            <div className="cycle-path-stepper">
              {cycles[0].cycle_path.map((step, idx, arr) => (
                <React.Fragment key={idx}>
                  <div className={`step-pill ${idx === 0 || idx === arr.length - 1 ? 'step-root' : ''}`}>
                    {step}
                  </div>
                  {idx < arr.length - 1 && <span className="step-arrow">↓</span>}
                </React.Fragment>
              ))}
            </div>
            <div className="flag-explanation">
              Modifying <code>{cycles[0].cycle_path[0]}</code> triggers automations that eventually write back to <code>{cycles[0].cycle_path[cycles[0].cycle_path.length - 1]}</code>, creating a modeled execution loop.
            </div>
          </div>
        )}

        {multiple_writer_conflicts.length > 0 && (
          <div className="flag-detail-card conflict-flag">
            <div className="flag-label">Potential Multiple-Writer Conflict:</div>
            {multiple_writer_conflicts.map((conflict, idx) => (
              <div key={idx} className="conflict-box">
                <div className="conflict-field">
                  Target Field: <code>{conflict.field}</code>
                </div>
                <div className="conflict-writers">
                  <span className="conflict-writers-label">Competing Automations:</span>
                  <ul>
                    {conflict.writing_automations.map((w, wIdx) => (
                      <li key={wIdx}><strong>{w}</strong> (writes to {conflict.field})</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}

        {cycles.length === 0 && multiple_writer_conflicts.length === 0 && (
          <div className="flag-detail-card safe-flag">
            <div className="safe-message">
              ✓ No modeled recursive dependencies or multiple-writer collisions were detected for this proposed action.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
